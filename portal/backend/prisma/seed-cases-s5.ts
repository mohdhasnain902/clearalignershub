// prisma/seed-cases-s5.ts — S5 cases-list dummy-data matrix (FRONTEND-PROMPT §6).
//
// Run:  npx tsx prisma/seed-cases-s5.ts        (from portal/backend; dev PG up)
// Idempotent: deletes prior S5-* rows, DEMO-* rows, the bare 'E2E share seed'
// rows the dashboard-tile e2e created (empty caseId, pollute the S5 list) and
// test-only junk cases (STL-* fixtures, TRAV* garbage rows) — including their
// storage/<guid>/ dirs — then re-inserts the matrix with start_date_time
// relative to NOW so the countdown colors stay correct across re-runs.
// User rule (2026-10-22): data that exists ONLY for tests gets wiped; real
// data (the OnyxCeph3 STL exports) lives IN this demo matrix — see STL_ATTACH
// below, which copies docs/0006-AG_*.stl + docs/0007-JC_*.stl onto S5-001
// (2 tiles) and S5-002 (4 tiles) so they survive every re-seed and can be
// checked manually in the UI.
//
// Matrix covers: every Map B label incl. quirks (5/15/19) + status 16 →
// 'Unknown'; quick-filter presets (urgent=3, modification=2, status 4, status
// 5); countdown colors red/yellow/green + expired-0; parseInt('Express…')
// expected_time; planner present/absent; client present (clinic filter);
// >1 row-set for paginator (16 rows @ per_page=5 → 4 pages); date_from/to
// (two rows created 2 days ago); case_type (3-3)/(5-5)/Full arch correction.

import { PrismaClient } from '@prisma/client'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const prisma = new PrismaClient()

// Byte sources: repo-root docs/ (real OnyxCeph3 exports). Dest: backend
// storage/<case-guid>/ — the exact dir the upload route + /files download
// endpoint use (same layout e2e-stl-files.mjs asserts against).
const DOCS = new URL('../../../docs/', import.meta.url).pathname
const STORAGE = new URL('../storage/', import.meta.url).pathname

// Fixed anchor users created by prisma/seed.ts (RBAC seed).
const SUPER = 389 // superadmin — created_user.username renders as Clinic
const CLIENT = 390 // testclient — planner + owning client for clinic filter

const HOUR = 3600_000
const DAY = 24 * HOUR

// Shared createdAt for every row except an explicit override (S5-011 = −2d).
// Equal stamps make the bucket order fall through to the id desc tiebreak,
// which is deterministic because autoincrement assigns ids in ROWS order.
const SEED_T0 = Date.now()

// ISO-ish string the bundle countdown parses (space-separated SQL datetime).
const at = (deltaMs: number) => new Date(Date.now() + deltaMs).toISOString()

interface SeedRow {
  caseId: string
  status: number
  casePriority?: string
  caseCategory?: string
  caseCategoryType?: string
  expectedTime?: string
  startDateDateTime?: string
  caseType?: string
  name: string
  email?: string
  age?: number
  gender?: string
  clientId?: number
  plannerId?: number | null
  createdAt?: Date
}

const ROWS: SeedRow[] = [
  // --- countdown: 1h remaining → red (<=8h) + urgent preset + (3-3) type ---
  {
    caseId: 'S5-001', status: 1, casePriority: 'urgent',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-7 * HOUR),
    caseType: '(3-3)', name: 'Patient One', email: 'one@e2e.test',
    age: 30, gender: 'Female', clientId: CLIENT, plannerId: CLIENT,
  },
  // --- countdown: 11h → yellow (<=16h) + planner, no client + (5-5) ---
  {
    caseId: 'S5-002', status: 3, casePriority: 'high',
    caseCategory: 'Aligner', caseCategoryType: 'Refinement',
    expectedTime: '16 hrs', startDateDateTime: at(-5 * HOUR),
    caseType: '(5-5)', name: 'Patient Two', email: 'two@e2e.test',
    age: 25, gender: 'Male', plannerId: CLIENT,
  },
  // --- status 5 → Map B 'Case Updated by Ortho' + quick filter Updated By Ortho ---
  {
    caseId: 'S5-003', status: 5, casePriority: 'medium',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-1 * HOUR),
    caseType: 'Full arch correction', name: 'Patient Three', email: 'three@e2e.test',
    age: 41, gender: 'Female',
  },
  // --- status 4 → quick filter Need More Info; 22h → green ---
  {
    caseId: 'S5-004', status: 4, casePriority: 'low',
    caseCategory: 'Aligner', caseCategoryType: 'Retainer',
    expectedTime: '24 hrs', startDateDateTime: at(-2 * HOUR),
    caseType: '(3-3)', name: 'Patient Four', email: 'four@e2e.test',
    age: 19, gender: 'Male', clientId: CLIENT, plannerId: CLIENT,
  },
  // --- priority modification → quick filter Cases Modifications; 4h red ---
  {
    caseId: 'S5-005', status: 15, casePriority: 'modification',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-4 * HOUR),
    name: 'Patient Five', email: 'five@e2e.test', age: 33, gender: 'Female',
    plannerId: CLIENT,
  },
  // --- status 16 → Map B has no key → cell must render 'Unknown' (§11.4 Q1) ---
  {
    caseId: 'S5-006', status: 16, casePriority: 'urgent',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-20 * HOUR), // expired → 0h 0m 0s red
    name: 'Patient Six', email: 'six@e2e.test', age: 28, gender: 'Male',
    plannerId: CLIENT,
  },
  // --- status 18 'Case completed' ---
  {
    caseId: 'S5-007', status: 18, casePriority: 'low',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-50 * HOUR),
    name: 'Patient Seven', email: 'seven@e2e.test', age: 45, gender: 'Female',
  },
  // --- status 19 → Map B 'Case Canceled' ---
  {
    caseId: 'S5-008', status: 19, casePriority: 'low',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-50 * HOUR),
    name: 'Patient Eight', email: 'eight@e2e.test', age: 22, gender: 'Male',
  },
  // --- status 7; 10h → yellow ---
  {
    caseId: 'S5-009', status: 7, casePriority: 'high',
    caseCategory: 'Aligner', caseCategoryType: 'Refinement',
    expectedTime: '16 hrs', startDateDateTime: at(-6 * HOUR),
    name: 'Patient Nine', email: 'nine@e2e.test', age: 36, gender: 'Female',
    plannerId: CLIENT,
  },
  // --- expected_time 'Express setup delivery: 8 hrs' → parseInt() of the
  // LEADING token is NaN (string starts with 'E') → remainingMs fail-softs
  // to 0 → '0h 0m 0s' red (documented deviation vs bundle's 'NaNh NaNm NaNs').
  {
    caseId: 'S5-010', status: 10, casePriority: 'medium',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: 'Express setup delivery: 8 hrs', startDateDateTime: at(-3 * HOUR),
    name: 'Patient Ten', email: 'ten@e2e.test', age: 31, gender: 'Male',
    plannerId: CLIENT,
  },
  // --- expired (started 48h ago) → clamped 0h 0m 0s; created 2d ago → date filters ---
  {
    caseId: 'S5-011', status: 9, casePriority: 'urgent',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-48 * HOUR),
    name: 'Patient Eleven', email: 'eleven@e2e.test', age: 27, gender: 'Female',
    plannerId: CLIENT, createdAt: new Date(Date.now() - 2 * DAY),
  },
  // --- modification #2 + owning client (clinic filter positive path) ---
  {
    caseId: 'S5-012', status: 2, casePriority: 'modification',
    caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '16 hrs', startDateDateTime: at(-1 * HOUR),
    name: 'Patient Twelve', email: 'twelve@e2e.test', age: 50, gender: 'Male',
    clientId: CLIENT,
  },
]

async function main() {
  // Give the client user a clinic name so clinic_name filter has a positive path.
  await prisma.user.update({ where: { id: CLIENT }, data: { clinicName: 'Test Clinic' } })

  // Clean prior S5 rows + DEMO browse rows + bare dashboard-e2e share seeds +
  // test-only junk (STL-* fixture cases the old e2e created, TRAV* garbage
  // rows from an aborted run). FK order: Simulation → CasePlan →
  // PendingApproval → PatientCase — all RESTRICT (Simulation.casePlanId,
  // CasePlan.pCaseId, PendingApproval.caseId → PatientCase.id); wrong order =
  // Prisma FK error 23001.
  // DEMO-* wipe = e2e restore: seed-demo.ts loads browse data (cases, plans,
  // simulations) that breaks the e2e total-count pins and would block the
  // case deleteMany, this seed puts the pristine 12-row matrix back.
  const wipeTarget = {
    OR: [
      { caseId: { startsWith: 'S5-' } },
      { caseId: { startsWith: 'DEMO-' } },
      { caseId: { startsWith: 'STL-' } }, // old STL fixture cases — now live in S5-001/002
      { caseId: { startsWith: 'TRAV' } }, // TRAV-* + TRAV2-* test garbage
      // Dashboard-e2e share seeds carry a NULL caseId + that name prefix.
      { name: { startsWith: 'E2E share seed' } },
    ],
  }
  // Collect guids first so their storage/<guid>/ dirs die with the rows
  // (rule: test-only data is deleted, not left orphaned on disk).
  const doomed = await prisma.patientCase.findMany({
    where: wipeTarget,
    select: { guid: true },
  })
  const planIds = (
    await prisma.casePlan.findMany({
      where: { pCase: wipeTarget },
      select: { id: true },
    })
  ).map((p) => p.id)
  await prisma.simulation.deleteMany({ where: { casePlanId: { in: planIds } } })
  await prisma.casePlan.deleteMany({ where: { id: { in: planIds } } })
  await prisma.pendingApproval.deleteMany({ where: { pCase: wipeTarget } })
  // App-written children of PatientCase with no onDelete cascade (RESTRICT):
  // Q4 status history (CaseStatusComment → CaseStatusUser) and file uploads
  // (Image/Xray/Pdf). e2e status transitions + manual uploads create these
  // live, so a re-seed must wipe them before the cases themselves —
  // docs/regression-s5-seed-case-status-user-fk.md.
  await prisma.caseStatusComment.deleteMany({
    where: { caseStatusUser: { pCase: wipeTarget } },
  })
  await prisma.caseStatusUser.deleteMany({ where: { pCase: wipeTarget } })
  await prisma.image.deleteMany({ where: { pCase: wipeTarget } })
  await prisma.xray.deleteMany({ where: { pCase: wipeTarget } })
  await prisma.pdf.deleteMany({ where: { pCase: wipeTarget } })
  const delShare = await prisma.patientCase.deleteMany({ where: wipeTarget })
  // Remove the wiped cases' file dirs (recursive, force = missing dir OK).
  for (const { guid } of doomed) {
    fs.rmSync(path.join(STORAGE, guid), { recursive: true, force: true })
  }

  // Serial inserts (not Promise.all) so createdAt is assigned in ROWS order.
  // All non-overridden rows share one timestamp → within-bucket order is the
  // id desc tiebreak (newest id first), which is deterministic because Prisma
  // autoincrement assigns ids in ROWS order. That is the order the e2e header
  // seed matrix pins (b2 = 012,005; b3 = 010,009; b4 = 008..002). S5-011
  // overrides createdAt to −2d so it sits after S5-006 in b1 and exercises the
  // date_from filter.
  const created = []
  for (let i = 0; i < ROWS.length; i++) {
    const r = ROWS[i]
    created.push(
      await prisma.patientCase.create({
        data: {
          createdBy: SUPER,
          caseId: r.caseId,
          status: r.status,
          casePriority: r.casePriority ?? null,
          caseCategory: r.caseCategory ?? null,
          caseCategoryType: r.caseCategoryType ?? null,
          expectedTime: r.expectedTime ?? null,
          startDateDateTime: r.startDateDateTime ?? null,
          caseType: r.caseType ?? null,
          name: r.name,
          email: r.email ?? null,
          age: r.age ?? null,
          gender: r.gender ?? null,
          clientId: r.clientId ?? null,
          plannerId: r.plannerId ?? null,
          createdAt: r.createdAt ?? new Date(SEED_T0),
        },
      }),
    )
  }

  // ── real STL attachments INSIDE the demo matrix (user decision 2026-10-22) ──
  // "keep the stl files in the 12 demo cases, not the test ones / any suitable
  // case". Byte sources = repo docs/ (OnyxCeph3 exports). Stored names are
  // fresh uuid.stl — byte-identical shape to what applyUploads() produces, so
  // CaseDetailPage tiles + /files download + e2e-stl-files assertions all work.
  // Column names are the Prisma field names (wire keys differ: detail JSON
  // exposes bite fields as stl_byte_scan_file(2) — see cases.ts:440 quirk).
  const STL_ATTACH: Record<string, [string, string][]> = {
    // S5-001 → AG export: 2 tiles (Upper + Lower)
    'S5-001': [
      ['stlUpperFile', '0006-AG_OnyxCeph3_Export Step 1 of 25 Upper.stl'],
      ['stlLowerFile', '0006-AG_OnyxCeph3_Export Step 1 of 25 Lower.stl'],
    ],
    // S5-002 → JC export: 4 tiles (Upper + Lower + Bite1 + Bite2)
    'S5-002': [
      ['stlUpperFile', '0007-JC_OnyxCeph3_Export Step 1 of 25 Upper Step 1 of 5 Upper.stl'],
      ['stlLowerFile', '0007-JC_OnyxCeph3_Export Step 1 of 5 Lower.stl'],
      ['stlBiteScanFile', '0007-JC_OnyxCeph3_Export Step 1 of 25 Upper Step 1 of 5 Lower.stl'],
      ['stlBiteScanFile2', '0007-JC_OnyxCeph3_Export Step 1 of 5 Upper.stl'],
    ],
  }
  for (const [caseId, files] of Object.entries(STL_ATTACH)) {
    const row = created.find((r) => r.caseId === caseId)
    if (!row) throw new Error(`STL_ATTACH target ${caseId} missing from inserted rows`)
    const data: Record<string, string> = {}
    for (const [col, src] of files) {
      const stored = `${crypto.randomUUID()}.stl`
      const dir = path.join(STORAGE, row.guid)
      fs.mkdirSync(dir, { recursive: true })
      fs.copyFileSync(path.join(DOCS, src), path.join(dir, stored))
      data[col] = stored
    }
    await prisma.patientCase.update({ where: { id: row.id }, data: data as never })
    console.log(`seed-cases-s5: attached ${files.length} STL file(s) to ${caseId}`)
  }

  const total = await prisma.patientCase.count({ where: { deletedAt: null } })
  console.log(`seed-cases-s5: deleted ${delShare.count} stale row(s), inserted ${created.length}, live total ${total}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
