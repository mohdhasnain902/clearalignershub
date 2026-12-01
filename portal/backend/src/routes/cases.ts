// ============================================================================
// Patient cases — Phase 4 Step 3 (recon §4.8, ARCH §5–8, blueprint §4.2–4.3,
// DATA-MODEL §5, FRONTEND-PROMPT §9/§12). Hand-rolled (NOT the generic crud
// factory): multipart uploads, 62-key detail projection, Q4/Q5/Q6 writers.
//
// Endpoints (recon §4.8 exact paths):
//   GET    /patient_cases?…                       list (paginator, §5.5 rows)
//   POST   /patient_cases/store                   multipart create
//   GET    /patient_cases/:guid                   detail (62 keys, §5.6)
//   POST   /patient_cases/update/:guid            multipart update (POST-only)
//   DELETE /patient_cases/:guid                   soft delete
//   POST   /patient_cases/case_assign_to          Q5: status 2 + planner + history
//   POST   /patient_cases/update_patient_case_status  Q4/Q6 via statusMachine
//   GET    /patient_cases/verified_by_client/:guid    inert stub (ARCH §5)
//   GET    /patient_case/completed_cases          status-18 list
//   GET    /cases_histories?…                     §5.9 reduced rows
//   GET    /check_case_id/:caseId                 uniqueness probe
//   GET    /user/treatment-planners[?caseUid=]    planner dropdown (D15)
//   GET    /user/treatment-planners-quality-check QA dropdown (D15)
//   GET    /files/:guid                           authenticated file serve
//
// Conventions: envelope {message,data,status}; lists = Laravel paginator;
// writes POST-only; soft deletes; IDs = guid in URLs (id accepted). Files on
// local disk under STORAGE_DIR/<caseGuid>/ — NEVER static-exposed (ARCH §8);
// served only via GET /files/:guid with a bearer token (D16 dual resolution).
// ============================================================================
import { Router } from "express";
import type { Request } from "express";
import multer from "multer";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ok, fail, asyncHandler } from "../lib/envelope.js";
import { requireAuth, type AuthContext } from "../lib/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { paginate, parsePage } from "../lib/paginate.js";
import { activeMatch, iso, assertUnique } from "../lib/crud.js";
import { caseFilters, historyFilters } from "../lib/filters.js";
import {
  applyStatusChange,
  availableTransitions,
  StatusMachineError,
  STATUS_LABELS,
  STATUS,
} from "../lib/statusMachine.js";
import { caseScopeWhere, canAccessCase } from "../lib/caseAccess.js";

export const casesRouter = Router(); // mounted /api/patient_cases
export const caseMiscRouter = Router(); // mounted /api  (/cases_histories, /check_case_id, /files)
export const completedCasesRouter = Router(); // mounted /api/patient_case
export const userCaseExtrasRouter = Router(); // mounted /api/user (planner dropdowns)

const gate = (action: string) => [requireAuth, requirePermission(`patient-cases-${action}`)];

// ---------------------------------------------------------------------------
// §10 sortable headers (full-scope extension 2026-10-19) — shared by the 3
// case list routes (GET /patient_cases, /patient_case/completed_cases,
// /cases_histories). Whitelisted snake_case query key → Prisma scalar column;
// no raw input reaches Prisma (users.ts SORT pattern). Relation sorts
// (Clinic/Planner usernames) are NOT sortable — scalar columns only (pinned
// deviation, see IMPLEMENTATION_LOG). Unknown key / missing dir → the pre-sort
// default `{ createdAt: "desc" }` so existing order is byte-preserved —
// applies to completed_cases + cases_histories; the MAIN list (GET /
// patient_cases) routes the unsorted/unknown case to the bucket default
// below instead (user decision 2026-10-20, FP §10).
// ---------------------------------------------------------------------------
const CASE_SORT: Record<string, string> = {
  id: "id",
  case_id: "caseId",
  status: "status",
  case_category: "caseCategory",
  name: "name", // patient-name column
  email: "email",
  gender: "gender",
  case_priority: "casePriority",
  start_date_time: "startDateDateTime",
  created_at: "createdAt",
  updated_at: "updatedAt",
};
function caseOrderBy(req: Request) {
  const key = String(req.query.sort_by ?? req.query.sort ?? "");
  const dir = String(req.query.order ?? req.query.direction ?? "asc").toLowerCase();
  return CASE_SORT[key]
    ? { [CASE_SORT[key]]: dir === "desc" ? ("desc" as const) : ("asc" as const) }
    : ({ createdAt: "desc" as const });
}

// ---------------------------------------------------------------------------
// §10 bucket default order — MAIN case list only (user decision 2026-10-20).
// When no whitelisted sort key is present, order by urgency bucket instead of
// plain createdAt desc:
//   0 = status NEW_CASE (1)                       1 = casePriority "urgent"
//   2 = casePriority "modification"               3 = status {7, 9, 10, 15}
//   4 = everything else
// Within a bucket: createdAt desc, id desc tiebreak (newest first).
// Prisma has no CASE-expression orderBy → sort ids in JS (keys-only select
// over the already-filtered set), page them, then hydrate the page rows by id
// (portal-scale sets; ordering is preserved explicitly, never by Prisma).
// Only GET /patient_cases uses this — completed_cases/history stay createdAt
// desc (scoped change).
// ---------------------------------------------------------------------------
const bucketOf = (c: { status: number; casePriority: string | null }): number => {
  if (c.status === STATUS.NEW_CASE) return 0;
  if (c.casePriority === "urgent") return 1;
  if (c.casePriority === "modification") return 2;
  if (
    c.status === STATUS.PENDING_ORTHO_CHECK ||
    c.status === STATUS.PENDING_STEP_FILES ||
    c.status === STATUS.PENDING_CONTAINER_FILES ||
    c.status === STATUS.APPROVE_PLAN
  )
    return 3;
  return 4;
};

/** Page ids under the bucket default (see bucketOf). `where` is the caller's scoped filter. */
async function bucketDefaultIds(where: unknown, skip: number, take: number): Promise<number[]> {
  const keys = await prisma.patientCase.findMany({
    where: where as never,
    select: { id: true, status: true, casePriority: true, createdAt: true },
  });
  keys.sort(
    (a, b) =>
      bucketOf(a) - bucketOf(b) ||
      b.createdAt.getTime() - a.createdAt.getTime() ||
      b.id - a.id,
  );
  return keys.slice(skip, skip + take).map((k) => k.id);
}

// ---------------------------------------------------------------------------
// File storage (ARCH §8): STORAGE_DIR/<caseGuid>/<uuid><ext>, 200 MB cap,
// STL/ZIP/PDF/JPG/PNG/WebP allow-list. memoryStorage then explicit disk write
// — the case guid must exist before the directory can be chosen (same pattern
// as profile-pic upload in auth.ts).
// ---------------------------------------------------------------------------
const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR ?? "storage");
const MAX_UPLOAD = 200 * 1024 * 1024; // 200 MB (ARCH §8 — STL archives are large)
const ALLOWED_EXT = new Set([".stl", ".zip", ".pdf", ".jpg", ".jpeg", ".png", ".webp"]);

// F-14: uploads go to a temp dir, not RAM (files + fields are also capped —
// memoryStorage with an unlimited file count was a trivial OOM).
export const tmpUploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(os.tmpdir(), "cah-uploads");
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, _file, cb) => cb(null, randomUUID()),
});

const caseUpload = multer({
  storage: tmpUploadStorage,
  limits: { fileSize: MAX_UPLOAD, files: 15, fields: 60 },
  fileFilter: (_req, file, cb) => {
    // STL mime is unreliable (often application/octet-stream) → ext allow-list.
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXT.has(ext)) return cb(null, true);
    cb(new Error("Only STL, ZIP, PDF, JPG, PNG, WebP files are allowed"));
  },
});

// Multer errors → envelope (LIMIT_FILE_SIZE → 413, filter → 422) — auth.ts pattern.
function handleCaseUpload(req: Request, res: any, next: any) {
  caseUpload.any()(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return fail(res, 413, "File must be 200 MB or smaller");
      }
      return fail(res, 422, (err as Error).message || "Upload failed");
    }
    // N-03: multer writes to the temp dir before any validation runs, and only
    // saveToCaseDir() unlinks. A rejected request (4xx) or an unused field would
    // leave up to 15 × 200 MB behind per attempt, so reap whatever is still in
    // the temp dir once the response is finished. Files already moved into
    // storage were unlinked by saveToCaseDir and are no-ops here.
    res.on("finish", () => {
      for (const f of (req.files as Express.Multer.File[] | undefined) ?? []) {
        if (f.path) fs.rm(f.path, { force: true }, () => {});
      }
    });
    return next();
  });
}

/** Move an uploaded file into storage/<caseGuid>/; returns the stored name. */
export function saveToCaseDir(caseGuid: string, file: Express.Multer.File): string {
  const ext = path.extname(file.originalname).toLowerCase() || ".bin";
  const dir = path.join(STORAGE_DIR, caseGuid);
  fs.mkdirSync(dir, { recursive: true });
  const stored = `${randomUUID()}${ext}`;
  const dest = path.join(dir, stored);
  if (file.path) {
    // tmp → storage may cross volumes; copy then drop the temp file.
    fs.copyFileSync(file.path, dest);
    fs.unlinkSync(file.path);
  } else {
    fs.writeFileSync(dest, file.buffer);
  }
  return stored;
}

const pickFiles = (files: Express.Multer.File[] | undefined, ...names: string[]) =>
  (files ?? []).filter((f) => names.includes(f.fieldname));

const firstOf = (files: Express.Multer.File[] | undefined, ...names: string[]) =>
  pickFiles(files, ...names)[0];

// ---------------------------------------------------------------------------
// Body schemas (multipart text fields arrive as strings). Only `name` is
// server-required (recon §8: Patient Name ✅); the rest mirror the form but
// stay optional server-side (original Laravel validation was never captured).
// age/case_version/scan_version must be ints when present (422 otherwise).
// ---------------------------------------------------------------------------
const scalarSchema = z.object({
  // required_error: Zod v3 default is bare "Required"; Laravel parity needs the field name.
  name: z
    .string({ required_error: "The name field is required." })
    .trim()
    .min(1, "The name field is required."),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  gender: z.string().trim().optional(),
  age: z.coerce.number().int("The age must be an integer.").optional().nullable(),
  patient_location: z.string().trim().optional(),
  case_type: z.string().trim().optional(),
  arch: z.string().trim().optional(),
  expected_time: z.string().trim().optional(),
  tooth_label_format: z.string().trim().optional(),
  attachments: z.string().trim().optional(),
  ipr: z.string().trim().optional(),
  extraction: z.string().trim().optional(),
  chief_complaint: z.string().optional(),
  treatment_plan: z.string().optional(),
  case_id: z.string().trim().optional(),
  case_category: z.string().trim().optional(),
  case_category_type: z.string().trim().optional(),
  case_priority: z.string().trim().optional(),
  case_doctor: z.string().trim().optional(),
  start_date_time: z.string().trim().optional(),
  stl_files_storage_location: z.string().trim().optional(),
  setup_type: z.string().trim().optional(),
  case_version: z.coerce.number().int().optional().nullable(),
  scan_version: z.coerce.number().int().optional().nullable(),
  client_id: z.coerce.number().int().optional().nullable(),
  sub_client_id: z.coerce.number().int().optional().nullable(),
});
type ScalarBody = z.infer<typeof scalarSchema>;

// snake_case body → Prisma column (explicit map — never spread user input,
// users.ts precedent). Empty strings → undefined (leave column untouched on
// update / default on create).
const SCALAR_MAP: Record<keyof Omit<ScalarBody, "client_id" | "sub_client_id" | "age" | "case_version" | "scan_version">, string> = {
  name: "name",
  email: "email",
  phone: "phone",
  gender: "gender",
  patient_location: "patientLocation",
  case_type: "caseType",
  arch: "arch",
  expected_time: "expectedTime",
  tooth_label_format: "toothLabelFormat",
  attachments: "attachments",
  ipr: "ipr",
  extraction: "extraction",
  chief_complaint: "chiefComplaint",
  treatment_plan: "treatmentPlan",
  case_id: "caseId",
  case_category: "caseCategory",
  case_category_type: "caseCategoryType",
  case_priority: "casePriority",
  case_doctor: "caseDoctor",
  start_date_time: "startDateDateTime",
  stl_files_storage_location: "stlFilesStorageLocation",
  setup_type: "setupType",
};

function scalarsToPrisma(body: Partial<ScalarBody>, mode: "create" | "update"): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [key, col] of Object.entries(SCALAR_MAP)) {
    const v = (body as Record<string, unknown>)[key];
    if (v == null || v === "") {
      if (mode === "create") continue; // leave Prisma defaults / null
      continue; // update: absent/empty = don't touch
    }
    data[col] = v;
  }
  for (const [key, col] of [
    ["age", "age"],
    ["case_version", "caseVersion"],
    ["scan_version", "scanVersion"],
  ] as const) {
    const v = (body as Record<string, unknown>)[key];
    if (v != null && v !== "") data[col] = Number(v);
  }
  return data;
}

/** True when the actor may only ever act on their own cases ("own" and nothing wider). */
const isOwnOnly = (a: AuthContext) =>
  a.caseScopes.includes("own") && !a.caseScopes.some((s) => s === "all" || s === "stage");

// client_id resolution: own-scope users always own what they create (F-16 —
// they must not be able to hand a case to another user); staff may pick any
// active "own"-scope (client) user.
async function resolveClientId(body: Partial<ScalarBody>, actor: AuthContext): Promise<number | null> {
  if (isOwnOnly(actor)) return actor.userId;
  if (body.client_id != null) {
    const u = await prisma.user.findFirst({
      where: {
        id: body.client_id,
        deletedAt: null,
        is_active: 1,
        roles: { some: { role: { caseScope: "own", deletedAt: null } } },
      },
    });
    if (!u) throw new StatusMachineError(422, "The selected client id is invalid.");
    return u.id;
  }
  return null;
}

// A sub-client must exist and, for own-scope users, belong to them (F-16).
// N-08: a sub_client *user* is a member of a parent client, so the parent's id
// is an allowed owner too — otherwise a legitimate sub_client user is rejected.
async function assertSubClient(subClientId: number | null | undefined, actor: AuthContext) {
  if (subClientId == null) return;
  const parentClientId = (actor.user.clientId as number | null) ?? null;
  const owners = isOwnOnly(actor)
    ? parentClientId != null
      ? [actor.userId, parentClientId]
      : [actor.userId]
    : undefined;
  const sc = await prisma.subClient.findFirst({
    where: { id: subClientId, deletedAt: null, ...(owners ? { clientId: { in: owners } } : {}) },
  });
  if (!sc) throw new StatusMachineError(422, "The selected sub client id is invalid.");
}

// ---------------------------------------------------------------------------
// Row projections (recon §5.5 / §5.6 / §5.9 — snake_case, exact key sets).
// ---------------------------------------------------------------------------
const isoOr = (d: Date | null | undefined) => (d ? iso(d) : null);

/** Reduced user brief for embedded case users (D12: not the full §5.3 object). */
function userBrief(u: any) {
  if (!u) return null;
  return {
    id: u.id,
    guid: u.guid,
    username: u.username,
    first_name: u.firstName,
    last_name: u.lastName,
    full_name: u.fullName,
    email: u.email,
    profile_pic: u.profilePic,
    clinic_name: u.clinicName,
    status: u.status,
    // G5: primary (first) role name — same convention as fullUserJson; null
    // when the include did not load roles (defensive, matches original nulls).
    role_name: u.roles?.[0]?.role?.name ?? null,
  };
}

const imageJson = (r: any) => ({
  id: r.id,
  guid: r.guid,
  p_case_id: r.pCaseId,
  file_name: r.fileName,
  type: r.type,
  order: r.order,
  status: r.status,
  created_at: iso(r.createdAt),
  updated_at: iso(r.updatedAt),
});

const pdfJson = (r: any) => ({
  id: r.id,
  guid: r.guid,
  case_id: r.caseId,
  file_name: r.fileName,
  created_at: iso(r.createdAt),
  updated_at: iso(r.updatedAt),
});

const statusUserJson = (r: any) => ({
  id: r.id,
  guid: r.guid,
  p_case_id: r.pCaseId,
  user_id: r.userId,
  // G3: actor who performed the transition (bundle reads it only for the
  // client-branch 288 gate on status 15; null for pre-column rows).
  created_by: r.createdBy ?? null,
  case_status: r.caseStatus,
  status: r.status,
  created_at: iso(r.createdAt),
  updated_at: iso(r.updatedAt),
  user_detail: userBrief(r.user),
  cases_status_users_comments: (r.comments ?? []).map((c: any) => ({
    id: c.id,
    guid: c.guid,
    body: c.body,
    // G2: the bundle reads comment text from `comments` (dangerouslySetInnerHTML
    // on e.comments); `body` kept because recon captures used it as source.
    comments: c.body,
    created_at: iso(c.createdAt),
  })),
});

/** §5.5 list row — exact capture key set. */
function listRow(r: any) {
  return {
    id: r.id,
    guid: r.guid,
    client_id: r.clientId,
    planner_id: r.plannerId,
    case_id: r.caseId,
    status: r.status,
    case_category: r.caseCategory,
    case_category_type: r.caseCategoryType,
    case_priority: r.casePriority,
    expected_time: r.expectedTime,
    start_date_time: r.startDateDateTime,
    name: r.name,
    email: r.email,
    age: r.age,
    gender: r.gender,
    chief_complaint: r.chiefComplaint,
    case_type: r.caseType,
    assign_to: r.assignTo,
    created_at: iso(r.createdAt),
    created_by: r.createdBy,
    created_user: userBrief(r.creator),
    planner: userBrief(r.planner),
  };
}

/** §5.9 case-history reduced row. */
function historyRow(r: any) {
  return {
    id: r.id,
    guid: r.guid,
    name: r.name,
    case_id: r.caseId,
    gender: r.gender,
    status: r.status,
    case_priority: r.casePriority,
    start_date_time: r.startDateDateTime,
    created_at: iso(r.createdAt),
  };
}

/** §5.6 detail — 62 top-level keys (incl. sic stl_byte_scan_file). */
function caseDetailJson(r: any) {
  return {
    id: r.id,
    guid: r.guid,
    created_by: r.createdBy,
    client_id: r.clientId,
    sub_client_id: r.subClientId,
    verified_by_client: r.verifiedByClient,
    new_status_label: STATUS_LABELS[r.status] ?? null, // D17: alias of status_label
    status: r.status,
    status_label: STATUS_LABELS[r.status] ?? null,
    case_id: r.caseId,
    case_category: r.caseCategory,
    case_category_type: r.caseCategoryType,
    case_priority: r.casePriority,
    expected_time: r.expectedTime,
    start_date_time: r.startDateDateTime,
    case_doctor: r.caseDoctor,
    case_version: r.caseVersion,
    scan_version: r.scanVersion,
    arch: r.arch,
    case_type: r.caseType,
    tooth_label_format: r.toothLabelFormat,
    setup_type: r.setupType,
    attachments: r.attachments,
    extraction: r.extraction,
    ipr: r.ipr,
    name: r.name,
    email: r.email,
    phone: r.phone,
    age: r.age,
    gender: r.gender,
    patient_location: r.patientLocation,
    treatment_plan: r.treatmentPlan,
    treatment_plan_image: r.treatmentPlanImage,
    treatment_plan_pdf: r.treatmentPlanPdf,
    treatment_plan_zip: r.treatmentPlanZip,
    chief_complaint: r.chiefComplaint,
    chief_complaint_image: r.chiefComplaintImage,
    chief_complaint_pdf: r.chiefComplaintPdf,
    chief_complaint_zip: r.chiefComplaintZip,
    stl_files_storage_location: r.stlFilesStorageLocation,
    stl_upper_file: r.stlUpperFile,
    stl_lower_file: r.stlLowerFile,
    stl_byte_scan_file: r.stlBiteScanFile, // sic: API key = byte, column = Bite
    stl_byte_scan_file2: r.stlBiteScanFile2,
    planner_id: r.plannerId,
    assign_to: r.assignTo,
    qa_id: r.qaId,
    post_processing_id: r.postProcessingId,
    stl_file_by_post_processing: r.stlFileByPostProcessing,
    container_file_by_post_processing: r.containerFileByPostProcessing,
    stl_file_by_post_processing_we_transfer_link: r.stlFileByPostProcessingWeTransferLink,
    start_date_time_timestamp_string: r.startDateDateTime ?? null, // D18: passthrough
    created_by_admin: r.createdByAdmin,
    deleted_at: isoOr(r.deletedAt),
    updated_at: iso(r.updatedAt),
    created_at: iso(r.createdAt),
    users: null, // capture had null — no frontend consumer documented
    images: (r.images ?? []).map(imageJson),
    xrays: (r.xrays ?? []).map(imageJson),
    pdfs: (r.pdfs ?? []).map(pdfJson),
    created_user: userBrief(r.creator),
    case_plans: (r.casePlans ?? []).map((p: any) => ({
      id: p.id,
      guid: p.guid,
      p_case_id: p.pCaseId,
      status: p.status,
      created_at: iso(p.createdAt),
    })),
    case_status_users: (r.caseStatusUsers ?? []).map(statusUserJson),
    planner: userBrief(r.planner),
    qa: userBrief(r.qa),
    post_processing: userBrief(r.postProcessor),
  };
}

// G5: embedded users load roles so userBrief.role_name is populated (the
// original Laravel User model always carried role_name on serialization).
const userWithRoles = { include: { roles: { include: { role: true } } } } as const;

const detailInclude = {
  images: { orderBy: { order: "asc" as const } },
  xrays: { orderBy: { order: "asc" as const } },
  pdfs: true,
  casePlans: true,
  caseStatusUsers: {
    include: {
      user: userWithRoles,
      comments: { orderBy: { createdAt: "asc" as const } },
    },
    orderBy: { createdAt: "asc" as const },
  },
  creator: userWithRoles,
  client: userWithRoles,
  planner: userWithRoles,
  qa: userWithRoles,
  postProcessor: userWithRoles,
} as const;

const listInclude = { creator: userWithRoles, planner: userWithRoles } as const;

// ---------------------------------------------------------------------------
// Lookup + IDOR scope (QA §10: client A must not reach client B's case).
// One rule for every route: lib/caseAccess.caseScopeWhere (Role.caseScope).
// ---------------------------------------------------------------------------
async function findCase(param: string) {
  const q = String(param);
  const where = /^\d+$/.test(q) ? { id: Number(q) } : { guid: q };
  return prisma.patientCase.findFirst({ where: { deletedAt: null, ...where }, include: detailInclude });
}

function scopedWhere(actor: AuthContext, filters: Record<string, unknown>) {
  const scope = caseScopeWhere(actor);
  return Object.keys(scope).length > 0 ? { AND: [filters, scope] } : filters;
}

/** Case lookup that also enforces the actor's scope. null ⇒ 404 (no existence leak). */
async function findScopedCase(actor: AuthContext, param: string) {
  const kase = await findCase(param);
  if (!kase) return null;
  return (await canAccessCase(actor, kase.id)) ? kase : null;
}

// File-attachment side effects shared by store + update. Scalar STL/attachment
// columns are overwritten when a replacement file arrives; multi-file
// xray_images[]/patient_images[] always APPEND rows (recon never captured the
// original's replace semantics — append is the safe parity default, D20).
async function applyUploads(
  caseId: number,
  caseGuid: string,
  files: Express.Multer.File[],
  mode: "create" | "update"
): Promise<Record<string, unknown>> {
  const up: Record<string, unknown> = {};

  const stlMap: [string[], string][] = [
    [["stl_upper_file", "stl_upper_file[]"], "stlUpperFile"],
    [["stl_lower_file", "stl_lower_file[]"], "stlLowerFile"],
    [["stl_bite_scan_file", "stl_bite_scan_file[]"], "stlBiteScanFile"],
    [["stl_bite_scan_file2", "stl_bite_scan_file2[]"], "stlBiteScanFile2"],
  ];
  for (const [names, col] of stlMap) {
    const f = firstOf(files, ...names);
    if (f) up[col] = saveToCaseDir(caseGuid, f);
  }

  // Chief-complaint / treatment-plan attachment: one file each, routed to the
  // Image/Pdf/Zip column by extension (recon §8: PDF / ZIP / Image widgets).
  const routeAttachment = (f: Express.Multer.File | undefined, base: "chiefComplaint" | "treatmentPlan") => {
    if (!f) return;
    const ext = path.extname(f.originalname).toLowerCase();
    const stored = saveToCaseDir(caseGuid, f);
    if (ext === ".pdf") up[`${base}Pdf`] = stored;
    else if (ext === ".zip") up[`${base}Zip`] = stored;
    else up[`${base}Image`] = stored;
  };
  routeAttachment(firstOf(files, "chief_complaint_file", "chief_complaint_file[]"), "chiefComplaint");
  routeAttachment(firstOf(files, "treatment_plan_file", "treatment_plan_file[]"), "treatmentPlan");

  // Multi-file galleries → Xray / Image rows.
  for (const f of pickFiles(files, "xray_images", "xray_images[]")) {
    await prisma.xray.create({
      data: { pCaseId: caseId, fileName: saveToCaseDir(caseGuid, f), type: f.mimetype },
    });
  }
  for (const f of pickFiles(files, "patient_images", "patient_images[]")) {
    await prisma.image.create({
      data: { pCaseId: caseId, fileName: saveToCaseDir(caseGuid, f), type: f.mimetype },
    });
  }
  void mode; // semantics documented in D20 — rows always append
  return up;
}

// ===========================================================================
// GET /patient_cases — paginated §5.5 list (perm patient-cases-list).
// Filters: blueprint §4.3 params via caseFilters (incl. sic is_prority_cases).
// ===========================================================================
casesRouter.get(
  "/",
  ...gate("list"),
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePage(req);
    const where = scopedWhere(req.auth!, caseFilters(req.query as Record<string, unknown>));

    // §10: explicit whitelisted sort → normal Prisma path (order unchanged).
    const sortKey = String(req.query.sort_by ?? req.query.sort ?? "");
    if (CASE_SORT[sortKey]) {
      const [rows, total] = await Promise.all([
        prisma.patientCase.findMany({
          where: where as never,
          include: listInclude,
          orderBy: caseOrderBy(req),
          skip,
          take,
        }),
        prisma.patientCase.count({ where: where as never }),
      ]);
      return ok(res, paginate(rows.map(listRow), total, page, perPage, req.path));
    }

    // §10 bucket default (2026-10-20): ids first (bucket + createdAt desc),
    // hydrate the page by id — `where` carries the client scope, so the id
    // set is already authorized.
    const [pageIds, total] = await Promise.all([
      bucketDefaultIds(where, skip, take),
      prisma.patientCase.count({ where: where as never }),
    ]);
    const found = pageIds.length
      ? await prisma.patientCase.findMany({
          where: { id: { in: pageIds } } as never,
          include: listInclude,
        })
      : [];
    const byId = new Map(found.map((r) => [r.id, r]));
    const rows = pageIds.flatMap((id) => byId.get(id) ?? []);
    return ok(res, paginate(rows.map(listRow), total, page, perPage, req.path));
  })
);

// ===========================================================================
// POST /patient_cases/store — multipart create (perm patient-cases-store).
// D21: super_admin must supply case_id (recon §8 "Case Id | yes (super_admin)");
// others may omit it. D14: duplicate case_id → 422 Laravel-style.
// ===========================================================================
casesRouter.post(
  "/store",
  ...gate("store"),
  handleCaseUpload,
  asyncHandler(async (req, res) => {
    const parsed = scalarSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    const body = parsed.data;

    if (req.auth!.roleNames.includes("super_admin") && !body.case_id) {
      return fail(res, 422, "The case id field is required.");
    }
    if (body.case_id) {
      const dupe = await assertUnique(
        prisma.patientCase,
        "caseId",
        body.case_id,
        "The case id has already been taken."
      );
      if (dupe) return fail(res, 422, dupe);
    }
    const clientId = await resolveClientId(body, req.auth!);
    await assertSubClient(body.sub_client_id, req.auth!);

    // Create scalars first so the row guid exists → files land in its dir.
    const row = await prisma.patientCase.create({
      data: {
        ...scalarsToPrisma(body, "create"),
        createdBy: req.auth!.userId,
        clientId,
        subClientId: body.sub_client_id ?? null,
        status: STATUS.NEW_CASE,
      } as never,
    });

    const up = await applyUploads(row.id, row.guid, req.files as Express.Multer.File[], "create");
    const fresh =
      Object.keys(up).length > 0
        ? await prisma.patientCase.update({ where: { id: row.id }, data: up as never, include: detailInclude })
        : await prisma.patientCase.findUniqueOrThrow({ where: { id: row.id }, include: detailInclude });

    return ok(res, caseDetailJson(fresh), "Case created", 200);
  })
);

// ===========================================================================
// GET /patient_cases/:guid — 62-key detail (perm patient-cases-detail, IDOR).
// Registered AFTER the literal POST routes so Express never shadows them.
// ===========================================================================
casesRouter.get(
  "/:id",
  ...gate("detail"),
  asyncHandler(async (req, res) => {
    const kase = await findScopedCase(req.auth!, req.params.id!);
    if (!kase) return fail(res, 404, "Not found");
    return ok(res, caseDetailJson(kase));
  })
);

// ===========================================================================
// GET /patient_cases/:guid/transitions — the status menu the API would accept
// for this actor (F-10: stops the SPA keeping its own copy of the matrix).
// ===========================================================================
casesRouter.get(
  "/:id/transitions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const kase = await findScopedCase(req.auth!, req.params.id!);
    if (!kase) return fail(res, 404, "Not found");
    const actor = {
      userId: req.auth!.userId,
      username: req.auth!.user.username,
      roles: req.auth!.roleNames,
      permissions: req.auth!.permSlugs,
    };
    return ok(res, availableTransitions(actor, kase.status));
  })
);

// ===========================================================================
// POST /patient_cases/update/:guid — multipart update (perm patient-cases-update).
// ===========================================================================
casesRouter.post(
  "/update/:id",
  ...gate("update"),
  handleCaseUpload,
  asyncHandler(async (req, res) => {
    const kase = await findScopedCase(req.auth!, req.params.id!);
    if (!kase) return fail(res, 404, "Not found");
    if (kase.status === STATUS.CASE_COMPLETED || kase.status === STATUS.CASE_CANCELLED) {
      return fail(res, 422, "Completed or cancelled cases cannot be edited.");
    }

    const parsed = scalarSchema.partial().safeParse(req.body);
    if (!parsed.success) return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    const body = parsed.data;

    // case_id uniqueness on change (guid preserved — QA §8).
    if (body.case_id && body.case_id !== kase.caseId) {
      const dupe = await assertUnique(
        prisma.patientCase,
        "caseId",
        body.case_id,
        "The case id has already been taken.",
        kase.id
      );
      if (dupe) return fail(res, 422, dupe);
    }

    const data = scalarsToPrisma(body, "update");
    if (body.client_id != null && !isOwnOnly(req.auth!)) {
      data.clientId = await resolveClientId(body, req.auth!);
    }
    if (body.sub_client_id != null) {
      await assertSubClient(body.sub_client_id, req.auth!);
      data.subClientId = body.sub_client_id;
    }

    await prisma.patientCase.update({ where: { id: kase.id }, data: data as never });
    const up = await applyUploads(kase.id, kase.guid, req.files as Express.Multer.File[], "update");
    if (Object.keys(up).length) {
      await prisma.patientCase.update({ where: { id: kase.id }, data: up as never });
    }

    const fresh = await prisma.patientCase.findUniqueOrThrow({ where: { id: kase.id }, include: detailInclude });
    return ok(res, caseDetailJson(fresh), "Case updated");
  })
);

// ===========================================================================
// DELETE /patient_cases/:guid — soft delete (perm patient-cases-delete).
// ===========================================================================
casesRouter.delete(
  "/:id",
  ...gate("delete"),
  asyncHandler(async (req, res) => {
    const kase = await findScopedCase(req.auth!, req.params.id!);
    if (!kase) return fail(res, 404, "Not found");
    await prisma.patientCase.update({ where: { id: kase.id }, data: { deletedAt: new Date() } });
    return ok(res, null, "Case deleted");
  })
);

// ===========================================================================
// POST /patient_cases/case_assign_to — Q5 (blueprint §362, ARCH): body
// { p_case_id, assign_to | user_id, p_case_status? } → plannerId = assign_to
// or user_id, history row with comment `Case is assigned to <planner>`.
// Status bump: only auto-bumps 1→2 (client/ortho unassigned); does NOT force
// status = 2 always (p_case_status may carry the current status as a no-op).
// Target must hold the treatment_planner role (D22).
// ===========================================================================
// Who may be assigned = holds ALL listed permissions (capability, not role
// name — F-06/F-11). F-11: qaId / postProcessingId had NO writer, so "Ready
// For QA" (target 3) and 13/14 always failed with 422.
const ASSIGN_KINDS = {
  planner: { column: "plannerId", caps: ["approve-planner-case", "case-plans-store"] },
  qa: { column: "qaId", caps: ["reject-planner-case", "ready-for-qa"] },
  post_processing: { column: "postProcessingId", caps: ["upload-stl-file", "upload-container-file"] },
} as const;
type AssignKind = keyof typeof ASSIGN_KINDS;

function usersWithAllPerms(caps: readonly string[]) {
  return {
    deletedAt: null,
    is_active: 1,
    AND: caps.map((slug) => ({
      roles: {
        some: {
          role: {
            deletedAt: null,
            permissions: { some: { permission: { name: slug, deletedAt: null } } },
          },
        },
      },
    })),
  };
}

casesRouter.post(
  "/case_assign_to",
  ...gate("case-assign-to"),
  asyncHandler(async (req, res) => {
    const pCaseId = String(req.body?.p_case_id ?? "");
    // Frontend sends user_id; older callers sent assign_to — accept both.
    const rawAssign = req.body?.user_id ?? req.body?.assign_to;
    const assignTo = Number(rawAssign);
    const kind = String(req.body?.assign_role ?? "planner") as AssignKind;
    if (!pCaseId) return fail(res, 422, "The p case id field is required.");
    // N-02: `in` also matches Object.prototype keys ("constructor", "toString"),
    // which then index a non-config and throw a 500.
    if (!Object.hasOwn(ASSIGN_KINDS, kind)) return fail(res, 422, "The assign role is invalid.");
    if (!Number.isInteger(assignTo) || assignTo <= 0) {
      return fail(res, 422, "The selected assign to is invalid.");
    }

    const kase = await findScopedCase(req.auth!, pCaseId);
    if (!kase) return fail(res, 404, "Case not found");
    if (kase.status === STATUS.CASE_COMPLETED || kase.status === STATUS.CASE_CANCELLED) {
      return fail(res, 422, "Completed or cancelled cases cannot be reassigned.");
    }

    const cfg = ASSIGN_KINDS[kind];
    const target = await prisma.user.findFirst({ where: { id: assignTo, ...usersWithAllPerms(cfg.caps) } });
    if (!target) return fail(res, 422, "The selected assign to is invalid.");

    // Only bump 1→2 on planner assignment (Q5). Other statuses keep their
    // current value — p_case_status is a parity no-op.
    const nextStatus =
      kind === "planner" && kase.status === STATUS.NEW_CASE ? STATUS.IN_PLANNING : kase.status;

    const label = target.fullName || target.username;
    const result = await prisma.$transaction(async (tx) => {
      await tx.patientCase.update({
        where: { id: kase.id },
        data: { [cfg.column]: target.id, status: nextStatus },
      });
      // Q4: every case-status write lands a history row server-side.
      const row = await tx.caseStatusUser.create({
        data: { pCaseId: kase.id, userId: target.id, caseStatus: nextStatus, createdBy: req.auth!.userId },
      });
      const c = await tx.caseStatusComment.create({
        data: {
          caseStatusUserId: row.id,
          body: kind === "planner" ? `Case is assigned to ${label}` : `Case is assigned to ${label} (${kind})`,
        },
      });
      // F-28: the assignee's bell should light up too.
      await tx.notification.create({
        data: {
          title: `Case ${kase.caseId ?? kase.id} assigned`,
          body: `Case is assigned to you (${kind})`,
          urlAction: `/case-detail/${kase.guid}`,
          userId: target.id,
          createdBy: req.auth!.userId,
        },
      });
      return { statusUserId: row.id, commentId: c.id };
    });

    const fresh = await prisma.patientCase.findUniqueOrThrow({ where: { id: kase.id }, include: detailInclude });
    return ok(res, { ...caseDetailJson(fresh), _assign: result }, "Case assigned");
  })
);

// ===========================================================================
// POST /patient_cases/update_patient_case_status — Q4/Q6 writer.
// Multipart/JSON body: p_case_id, case_status, comments (optional), user_id
// (accepted for parity but IGNORED — Q6 routing is server-authoritative).
// Per-transition permission + from-status + D1/D3 gates live in the status
// machine; guard blocks are 403 (ARCH §6). No route-level permission slug
// (the 9 workflow perms are checked per transition).
// ===========================================================================
const statusSchema = z.object({
  p_case_id: z.string().min(1, "The p case id field is required."),
  case_status: z.coerce.number().int("The case status must be an integer."),
  comments: z.string().optional(),
  user_id: z.union([z.string(), z.number()]).optional(), // parity field — ignored (D23)
  // Form B (post-processing): we-transfer link as text field.
  stl_file_by_post_processing_we_transfer_link: z.string().optional(),
  // Form B file is uploaded via multipart — read from req.files, not body.
});

casesRouter.post(
  "/update_patient_case_status",
  requireAuth,
  handleCaseUpload,
  asyncHandler(async (req, res) => {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    const { p_case_id, case_status: to, comments } = parsed.data;

    if (!(to in STATUS_LABELS)) {
      return fail(res, 422, "The selected case status is invalid."); // 17 included — dead value
    }

    const kase = await findScopedCase(req.auth!, p_case_id);
    if (!kase) return fail(res, 404, "Case not found");

    const actor = {
      userId: req.auth!.userId,
      username: req.auth!.user.username,
      roles: req.auth!.roleNames,
      permissions: req.auth!.permSlugs,
    };
    const userComments = comments && comments.trim() !== "" ? [comments] : [];

    // Form B extras: file (multipart field stl_file_by_post_processing) OR
    // WeTransfer link. Persisted on the case row after a successful status
    // change (same request, post-transaction — parity with original Laravel
    // which stored the file during the same POST but not inside the status tx).
    const formBFile = firstOf(req.files as Express.Multer.File[] | undefined, "stl_file_by_post_processing");
    const formBLink = String(req.body?.stl_file_by_post_processing_we_transfer_link ?? "").trim();

    try {
      const result = await applyStatusChange(prisma, { caseId: kase.id, to, actor, userComments });

      // Persist Form B extras only when provided (Form A sends neither).
      if (formBFile || formBLink) {
        const update: Record<string, string | null> = {};
        if (formBFile) {
          // Store under the same case dir used by other scalar file columns.
          update.stlFileByPostProcessing = saveToCaseDir(kase.guid, formBFile);
        }
        if (formBLink) {
          update.stlFileByPostProcessingWeTransferLink = formBLink;
        }
        await prisma.patientCase.update({ where: { id: kase.id }, data: update });
      }

      const fresh = await prisma.patientCase.findUniqueOrThrow({ where: { id: kase.id }, include: detailInclude });
      return ok(
        res,
        {
          ...caseDetailJson(fresh),
          _status_change: result, // statusUserId/commentIds — QA asserts writers landed
        },
        "Status updated"
      );
    } catch (e) {
      if (e instanceof StatusMachineError) return fail(res, e.httpStatus, e.message);
      throw e;
    }
  })
);

// ===========================================================================
// GET /patient_cases/verified_by_client/:guid — inert stub (ARCH §5: 0
// frontend callers in the shipped bundle; route exists for template parity).
// ===========================================================================
casesRouter.get(
  "/verified_by_client/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const kase = await findCase(req.params.id!);
    if (!kase) return fail(res, 404, "Not found");
    return ok(res, { verified_by_client: kase.verifiedByClient });
  })
);

// ===========================================================================
// GET /patient_case/completed_cases — status-18 list (§4.8 path is singular
// `patient_case`). Same §5.5 rows + scope as /patient_cases.
// ===========================================================================
completedCasesRouter.get(
  "/completed_cases",
  requireAuth,
  requirePermission("patient-cases-list"),
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePage(req);
    const effective = {
      AND: [
        caseFilters(req.query as Record<string, unknown>),
        { status: STATUS.CASE_COMPLETED, deletedAt: null },
        caseScopeWhere(req.auth!),
      ],
    } as never;
    const [rows, total] = await Promise.all([
      prisma.patientCase.findMany({ where: effective, include: listInclude, orderBy: caseOrderBy(req), skip, take }),
      prisma.patientCase.count({ where: effective }),
    ]);
    return ok(res, paginate(rows.map(listRow), total, page, perPage, req.path));
  })
);

// ===========================================================================
// GET /cases_histories — §5.9 reduced rows. No permission slug exists for the
// /history screen (recon §7) → requireAuth + IDOR scope only (D24).
// ===========================================================================
caseMiscRouter.get(
  "/cases_histories",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePage(req);
    const where = scopedWhere(req.auth!, historyFilters(req.query as Record<string, unknown>));
    const [rows, total] = await Promise.all([
      prisma.patientCase.findMany({
        where: where as never,
        orderBy: caseOrderBy(req),
        skip,
        take,
      }),
      prisma.patientCase.count({ where: where as never }),
    ]);
    return ok(res, paginate(rows.map(historyRow), total, page, perPage, req.path));
  })
);

// ===========================================================================
// GET /check_case_id/:caseId — uniqueness probe for the create-form Case Id
// field (recon §8). D14: response shape never captured → { case_id, exists }.
// ===========================================================================
caseMiscRouter.get(
  "/check_case_id/:caseId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const caseId = String(req.params.caseId ?? "");
    // Spans deleted rows too — matches assertUnique + the DB @unique (a
    // deleted-held id must read exists:true or the form offers an id the
    // store then rejects; see docs/regression-unique-check-soft-deleted-rows.md).
    const hit = await prisma.patientCase.findFirst({ where: { caseId }, select: { id: true } });
    return ok(res, { case_id: caseId, exists: hit != null });
  })
);

// ===========================================================================
// GET /user/assignable/:kind + legacy planner/QA aliases — SPA dropdowns.
// Capability-derived (F-06/F-11): one list per assignable slot, gated by the
// assign permission (users without it have no business pulling staff emails).
// ===========================================================================
async function assignable(kind: AssignKind) {
  const rows = await prisma.user.findMany({
    where: usersWithAllPerms(ASSIGN_KINDS[kind].caps),
    orderBy: { fullName: "asc" },
  });
  return rows.map(userBrief);
}
const assignGate = [requireAuth, requirePermission("patient-cases-case-assign-to")];

userCaseExtrasRouter.get(
  "/user/assignable/:kind",
  ...assignGate,
  asyncHandler(async (req, res) => {
    const kind = req.params.kind as AssignKind;
    if (!Object.hasOwn(ASSIGN_KINDS, kind)) return fail(res, 404, "Not found");
    return ok(res, await assignable(kind));
  })
);
// Legacy aliases keep the current SPA working.
userCaseExtrasRouter.get(
  "/user/treatment-planners",
  ...assignGate,
  asyncHandler(async (_req, res) => ok(res, await assignable("planner")))
);
userCaseExtrasRouter.get(
  "/user/treatment-planners-quality-check",
  ...assignGate,
  asyncHandler(async (_req, res) => ok(res, await assignable("qa")))
);

// ===========================================================================
// GET /files/:guid — authenticated file serve (ARCH §8: never static-expose
// storage/). D16 dual resolution: (1) Image/Xray/Pdf row by guid → that file
// under its case dir; (2) PatientCase guid + ?field=<whitelisted scalar column>
// for STL/attachment columns that have no row of their own. Bearer token via
// header (FP §12: SPA uses fetch-blob, never ?token= in URLs).
// ===========================================================================
const SCALAR_FILE_FIELDS = new Set([
  "stl_upper_file",
  "stl_lower_file",
  "stl_bite_scan_file",
  "stl_bite_scan_file2",
  "stl_file_by_post_processing",
  "container_file_by_post_processing",
  "treatment_plan_pdf",
  "treatment_plan_zip",
  "treatment_plan_image",
  "chief_complaint_pdf",
  "chief_complaint_zip",
  "chief_complaint_image",
]);

// snake_case request field → Prisma camelCase column (files ?field= lookup).
const snakeToCamel = new Map(
  [...SCALAR_FILE_FIELDS].map((f) => [f, f.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())])
);

function streamFile(res: any, abs: string) {
  if (!fs.existsSync(abs)) return false;
  res.sendFile(abs, (err: unknown) => {
    if (err) console.error("files send error", err);
  });
  return true;
}

// Exported for the /uploads/* file routes (casePlans, pendingApprovals — D-4B-2):
// same disk layout + stream + related-users access matrix.
export { STORAGE_DIR, streamFile };

caseMiscRouter.get(
  "/files/:guid",
  requireAuth,
  asyncHandler(async (req, res) => {
    const guid = String(req.params.guid);

    // (1) row-backed files (images, xrays, pdfs)
    const [img, xray, pdf] = await Promise.all([
      prisma.image.findFirst({ where: { guid }, include: { pCase: true } }),
      prisma.xray.findFirst({ where: { guid }, include: { pCase: true } }),
      prisma.pdf.findFirst({ where: { guid }, include: { pCase: true } }),
    ]);
    const row = img ?? xray ?? pdf;
    if (row) {
      // F-05: any logged-in user could download any patient's file by guid.
      if (!(await canAccessCase(req.auth!, row.pCase.id))) return fail(res, 404, "File not found");
      const abs = path.join(STORAGE_DIR, row.pCase.guid, row.fileName);
      if (streamFile(res, abs)) return;
      return fail(res, 404, "File not found");
    }

    // (2) scalar columns on the case itself (?field=…)
    // Prisma returns camelCase (stlUpperFile); request uses snake_case (parity).
    const field = String(req.query.field ?? "");
    if (SCALAR_FILE_FIELDS.has(field)) {
      const col = snakeToCamel.get(field) ?? field;
      const kase = await prisma.patientCase.findFirst({ where: { guid, deletedAt: null } });
      if (kase && !(await canAccessCase(req.auth!, kase.id))) return fail(res, 404, "File not found");
      const fileName = kase ? (kase as unknown as Record<string, string | null>)[col] : null;
      if (kase && fileName) {
        const abs = path.join(STORAGE_DIR, kase.guid, fileName);
        if (streamFile(res, abs)) return;
      }
    }
    return fail(res, 404, "File not found");
  })
);
