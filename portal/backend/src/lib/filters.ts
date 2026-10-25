// Query filters — blueprint §4.3 exact param names (incl. sic `is_prority_cases`).
// Each helper returns a Prisma `where` fragment; routes OR-in IDOR scoping.
// Mapping decisions (recon §4.3 + DATA-MODEL L46 + QA §9 L97):
//   - `case_completed` is an ALIAS of `status` (quick-filter presets
//     case_completed=4/5 == status 4 "Need More Info" / 5 "Case updated by ortho").
//   - `is_prority_cases=1`  → casePriority = "urgent"      (DATA-MODEL L46)
//   - `is_modification_cases=1` → casePriority = "modification"
//     Values "0"/absent = no-op (flag only activates on =1; QA §9 L97).
//   - `clinic_name` matches the OWNING client user's clinicName (cases have no
//     own clinic column — schema relation `client` added Phase 4).
//   - `date_from` / `date_to` bound createdAt (original: created_at between).
import type { Prisma } from "@prisma/client";

const ins = (v: string) => ({ contains: v, mode: "insensitive" as const });

function intOrNull(v: unknown): number | null {
  const n = Number.parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : null;
}

function clinicWhere(clinic: string): Prisma.PatientCaseWhereInput {
  return {
    OR: [
      { client: { clinicName: ins(clinic) } },
      { creator: { clinicName: ins(clinic) } },
    ],
  };
}

function dateRange(from: unknown, to: unknown): Prisma.PatientCaseWhereInput {
  const w: Prisma.PatientCaseWhereInput = {};
  const gte = from ? new Date(String(from)) : null;
  const lte = to ? new Date(String(to)) : null;
  // Invalid dates are ignored (Laravel Carbon would 500/blank — we fail soft,
  // QA only pins valid ranges).
  if (gte && !Number.isNaN(gte.getTime())) w.createdAt = { ...(w.createdAt as object), gte } as never;
  if (lte && !Number.isNaN(lte.getTime())) {
    // Inclusive end-of-day when a bare date (YYYY-MM-DD) is sent.
    // MUST be setUTCHours: new Date("YYYY-MM-DD") parses as UTC midnight, so
    // local setHours would shift the window by the host offset (UTC+5 host
    // closed the day at 18:59Z — cases created 19:00–24:00Z were filtered
    // out; regressed phase3-parity date-range test during that window).
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) lte.setUTCHours(23, 59, 59, 999);
    w.createdAt = { ...(w.createdAt as object), lte } as never;
  }
  return w;
}

export function caseFilters(query: Record<string, unknown>): Prisma.PatientCaseWhereInput {
  const where: Prisma.PatientCaseWhereInput = { deletedAt: null };

  const status = intOrNull(query.status);
  const completed = intOrNull(query.case_completed); // alias of status (QA §9)
  const st = status ?? completed;
  if (st != null) where.status = st;

  if (query.patient_name) where.name = ins(String(query.patient_name));
  if (query.case_type) where.caseType = String(query.case_type);

  // OR-groups are collected then AND-ed together (never flat-merged into one
  // `where.OR`): clinic_name and search each widen on their own columns, but
  // both must hold — a flat OR would let a search match leak past the clinic
  // scope (and vice versa).
  const orGroups: Prisma.PatientCaseWhereInput[] = [];
  if (query.clinic_name) orGroups.push(clinicWhere(String(query.clinic_name)));
  // Free-text `search` (blueprint §4.3) — patient name / case id, same clause
  // the history list already had; now shared by /patient_cases too.
  if (query.search) {
    const s = String(query.search);
    orGroups.push({ OR: [{ name: ins(s) }, { caseId: ins(s) }] });
  }
  if (orGroups.length) where.AND = orGroups;

  if (String(query.is_prority_cases) === "1") where.casePriority = "urgent";
  if (String(query.is_modification_cases) === "1") where.casePriority = "modification";

  Object.assign(where, dateRange(query.date_from, query.date_to));
  return where;
}

// /cases_histories — identical surface now (search lives in caseFilters);
// kept as a named wrapper so the history route reads domain-correct.
export function historyFilters(query: Record<string, unknown>): Prisma.PatientCaseWhereInput {
  return caseFilters(query);
}

// /users — `search` hits username / first / last / email (recon §4.3).
export function userFilters(query: Record<string, unknown>): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = { deletedAt: null };
  if (query.search) {
    const s = String(query.search);
    where.OR = [
      { username: ins(s) },
      { firstName: ins(s) },
      { lastName: ins(s) },
      { email: ins(s) },
    ];
  }
  return where;
}
