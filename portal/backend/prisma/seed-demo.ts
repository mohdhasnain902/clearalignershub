// prisma/seed-demo.ts — DEMO dummy data for manual app browsing.
//
// Run:  npx tsx prisma/seed-demo.ts          (after seed-cases-s5.ts or standalone)
// Idempotent: wipes prior DEMO-* plans/simulations/approvals/cases + demo
// notifications first (FK order: Simulation → CasePlan → PendingApproval →
// PatientCase — all four RESTRICT against PatientCase or each other).
//
// Coverage (every portal feature gets browsable rows — 15+ each):
//   users 13 demo accounts (all roles) + superadmin + testclient = 15 total,
//   roles 7 RBAC + 8 "Demo …" padding roles = 15, permissions 80 (seeded),
//   teams 15 + UserTeam memberships, sub clients 15 (owned by demo-client)
//   + attached to 4 demo cases, case plans 15 (+ simulations + dummy ipr
//   PDFs so the View button streams 200), cases 20 (incl. 2 more status-18
//   for Completed Cases), approvals 15, notifications 15 (all READ).
//
// E2E SAFETY CONTRACT (e2e-cases / e2e-dashboard / e2e-shell count pins):
//   - casePriority NEVER 'urgent' | 'modification'  (quick filters pin 3 / 2)
//   - status NEVER 4 | 5 | 17                       (quick filters pin 1 / 1)
//   - clientId NEVER 390 (testclient)               (client scope pins "1-3 of 3")
//   - createdBy NEVER 390 (client scope = createdBy OR clientId OR subClient)
//   - sub clients owned by demo-client, NEVER 390   (subClient in client scope)
//   - demo notifications are created READ            (badge chip pins)
// Dashboard e2e is safe: share math is computed from the rendered total.
// e2e-cases TOTAL pins ("1-12 of 12", row presence on page 1) DO break while
// demo rows are loaded — restore the pristine e2e matrix with:
//     npx tsx prisma/seed-cases-s5.ts   (wipes DEMO-* plans/approvals/cases)
// Teams/SubClients/Users are NOT wiped by that restore (case-count pins do
// not look at them) — they persist across e2e cycles by design.

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import path from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'

const prisma = new PrismaClient()

// Runtime ids — assigned in main() after upserting superadmin + testclient.
// Old dev-DB literals (1 / 390) FK-crash fresh volumes: PatientCase.plannerId
// → User is a real relation and no user 390 exists on first boot.
let SUPER = 0
let CLIENT = 0 // testclient (never a demo clientId — e2e scope pin)
const PASS = 'E2eShellPass123!' // same as every e2e account — easy manual login
const HOUR = 3600_000
const DAY = 24 * HOUR

// Storage root — matches the app: config resolves STORAGE_DIR=./storage
// against the process cwd (run this seed from portal/backend, as documented).
const STORAGE_DIR = path.resolve(process.cwd(), 'storage')

// Look up a just-created case row's id by its caseId.
const byCaseId = (rows: Array<{ id: number; caseId: string }>, caseId: string): number => {
  const found = rows.find((r) => r.caseId === caseId)
  if (!found) throw new Error(`seed-demo: case row ${caseId} not created`)
  return found.id
}

// ISO-ish string the bundle countdown parses (space-separated SQL datetime).
const at = (deltaMs: number) => new Date(Date.now() + deltaMs).toISOString()

interface DemoUser {
  email: string
  username: string
  firstName: string
  lastName: string
  roleId: number
  clinicName?: string
}

// Two extra accounts → Users page content + own-scope demo (role 6 = client).
const USERS: DemoUser[] = [
  {
    email: 'demo-client@demo.test',
    username: 'demo-client',
    firstName: 'Demo',
    lastName: 'Clinic',
    roleId: 6, // client
    clinicName: 'Demo Dental Studio',
  },
  {
    email: 'demo-planner@demo.test',
    username: 'demo-planner',
    firstName: 'Demo',
    lastName: 'Planner',
    roleId: 4, // treatment_planner
  },
  // Four more → Users page shows every non-admin role + QA/planner dropdowns
  // gain realistic entries (NO e2e count pins any user dropdown — verified).
  {
    email: 'demo-qc@demo.test',
    username: 'demo-qc',
    firstName: 'Demo',
    lastName: 'QC',
    roleId: 3, // quality_check
  },
  {
    email: 'demo-post@demo.test',
    username: 'demo-post',
    firstName: 'Demo',
    lastName: 'Post',
    roleId: 5, // post_processing
  },
  {
    email: 'demo-submit@demo.test',
    username: 'demo-submit',
    firstName: 'Demo',
    lastName: 'Submitter',
    roleId: 2, // case_submission
  },
  {
    email: 'demo-subuser@demo.test',
    username: 'demo-subuser',
    firstName: 'Demo',
    lastName: 'SubUser',
    roleId: 7, // sub_client
  },
  // 7 more staff accounts → /users page totals 15 rows (super+testclient+13).
  // Spread across every staff role so role dropdowns & team lists look full.
  { email: 'demo-staff-1@demo.test',  username: 'demo-staff-1',  firstName: 'Ava',   lastName: 'Nguyen',    roleId: 4 },
  { email: 'demo-staff-2@demo.test',  username: 'demo-staff-2',  firstName: 'Ben',   lastName: 'Carter',    roleId: 4 },
  { email: 'demo-staff-3@demo.test',  username: 'demo-staff-3',  firstName: 'Cara',  lastName: 'Diaz',      roleId: 3 },
  { email: 'demo-staff-4@demo.test',  username: 'demo-staff-4',  firstName: 'Dev',   lastName: 'Patel',     roleId: 3 },
  { email: 'demo-staff-5@demo.test',  username: 'demo-staff-5',  firstName: 'Elena', lastName: 'Rossi',     roleId: 5 },
  { email: 'demo-staff-6@demo.test',  username: 'demo-staff-6',  firstName: 'Farid', lastName: 'Khan',      roleId: 2 },
  { email: 'demo-staff-7@demo.test',  username: 'demo-staff-7',  firstName: 'Grace', lastName: 'Kim',       roleId: 7 },
]

interface DemoRow {
  caseId: string
  status: number // 1,2,3,6..16,18,19 — never 4/5/17 (e2e pins)
  casePriority?: 'high' | 'medium' | 'low' // never urgent/modification (e2e pins)
  caseCategory?: string
  caseCategoryType?: string
  expectedTime?: string
  startDateDateTime?: string
  caseType?: string
  name: string
  email: string
  age: number
  gender: string
  clientId?: number // never 390 (e2e client-scope pin)
  plannerId?: number | null
  createdBy?: number
  createdAt: Date
}

const DAY_AGO = (d: number) => new Date(Date.now() - d * DAY)

// 18 rows: every status the S5 matrix does NOT cover (6,8,11,12,13,14) plus
// fresh copies of the common ones; countdown spans red/yellow/green/expired.
// Builder (not a module const): reads SUPER/CLIENT at call time — a module
// const would freeze the dev-DB ids at import, before main() assigns them.
const buildRows = (): DemoRow[] => [
  // --- statuses with no S5 counterpart (tile coverage) ---------------------
  { caseId: 'DEMO-001', status: 6, casePriority: 'medium', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-7 * HOUR), caseType: '(3-3)',
    name: 'Demo Patient One', email: 'p1@demo.test', age: 34, gender: 'Female',
    clientId: 0, plannerId: CLIENT, createdAt: DAY_AGO(0.2) }, // clientId set post-upsert
  { caseId: 'DEMO-002', status: 8, casePriority: 'high', caseCategory: 'Aligner', caseCategoryType: 'Refinement',
    expectedTime: '16 hrs', startDateDateTime: at(-5 * HOUR), caseType: '(5-5)',
    name: 'Demo Patient Two', email: 'p2@demo.test', age: 29, gender: 'Male',
    // createdBy must stay SUPER: client scope = createdBy OR clientId OR
    // subClient — createdBy=390 would leak into testclient's "1-3 of 3" pin.
    plannerId: null, createdAt: DAY_AGO(0.6) },
  { caseId: 'DEMO-003', status: 11, casePriority: 'low', caseCategory: 'Retainer', caseCategoryType: 'Retainer',
    expectedTime: '24 hrs', startDateDateTime: at(-2 * HOUR), caseType: 'Full arch correction',
    name: 'Demo Patient Three', email: 'p3@demo.test', age: 41, gender: 'Female',
    plannerId: CLIENT, createdAt: DAY_AGO(1) },
  { caseId: 'DEMO-004', status: 12, casePriority: 'medium', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '48 hrs', startDateDateTime: at(-6 * HOUR), caseType: '(3-3)',
    name: 'Demo Patient Four', email: 'p4@demo.test', age: 22, gender: 'Male',
    plannerId: null, createdAt: DAY_AGO(1.5) },
  { caseId: 'DEMO-005', status: 13, casePriority: 'high', caseCategory: 'Aligner', caseCategoryType: 'Refinement',
    expectedTime: '8 hrs', startDateDateTime: at(-8 * HOUR), // expired → 0h red
    name: 'Demo Patient Five', email: 'p5@demo.test', age: 37, gender: 'Female',
    plannerId: CLIENT, createdAt: DAY_AGO(2) },
  { caseId: 'DEMO-006', status: 14, casePriority: 'low', caseCategory: 'Retainer', caseCategoryType: 'Retainer',
    expectedTime: '72 hrs', startDateDateTime: at(-3 * HOUR), caseType: '(5-5)',
    name: 'Demo Patient Six', email: 'p6@demo.test', age: 52, gender: 'Male',
    plannerId: null, createdAt: DAY_AGO(2.5) },

  // --- common statuses, varied countdown colours ---------------------------
  { caseId: 'DEMO-007', status: 1, casePriority: 'high', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-1 * HOUR), caseType: '(3-3)',
    name: 'Demo Patient Seven', email: 'p7@demo.test', age: 31, gender: 'Female',
    plannerId: null, createdAt: DAY_AGO(3) },
  { caseId: 'DEMO-008', status: 1, casePriority: 'medium', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '24 hrs', startDateDateTime: at(-1 * HOUR),
    name: 'Demo Patient Eight', email: 'p8@demo.test', age: 26, gender: 'Male',
    clientId: 0, plannerId: CLIENT, createdAt: DAY_AGO(3.5) }, // clientId post-upsert
  { caseId: 'DEMO-009', status: 2, casePriority: 'low', caseCategory: 'Aligner', caseCategoryType: 'Refinement',
    expectedTime: '16 hrs', startDateDateTime: at(-10 * HOUR), caseType: '(5-5)',
    name: 'Demo Patient Nine', email: 'p9@demo.test', age: 45, gender: 'Female',
    plannerId: null, createdAt: DAY_AGO(4) },
  { caseId: 'DEMO-010', status: 3, casePriority: 'high', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-3 * HOUR),
    name: 'Demo Patient Ten', email: 'p10@demo.test', age: 33, gender: 'Male',
    plannerId: CLIENT, createdAt: DAY_AGO(4.5) },
  { caseId: 'DEMO-011', status: 7, casePriority: 'medium', caseCategory: 'Aligner', caseCategoryType: 'Retainer',
    expectedTime: '48 hrs', startDateDateTime: at(-4 * HOUR), caseType: 'Full arch correction',
    name: 'Demo Patient Eleven', email: 'p11@demo.test', age: 60, gender: 'Female',
    plannerId: null, createdAt: DAY_AGO(5) },
  { caseId: 'DEMO-012', status: 9, casePriority: 'low', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: 'Express setup delivery: 4 hrs', startDateDateTime: at(-1 * HOUR), // parseInt NaN → 0h clamp
    name: 'Demo Patient Twelve', email: 'p12@demo.test', age: 28, gender: 'Male',
    plannerId: CLIENT, createdAt: DAY_AGO(5.5) },
  { caseId: 'DEMO-013', status: 10, casePriority: 'medium', caseCategory: 'Aligner', caseCategoryType: 'Refinement',
    expectedTime: '16 hrs', startDateDateTime: at(-2 * HOUR),
    name: 'Demo Patient Thirteen', email: 'p13@demo.test', age: 39, gender: 'Female',
    plannerId: null, createdAt: DAY_AGO(6) },
  { caseId: 'DEMO-014', status: 15, casePriority: 'high', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '24 hrs', startDateDateTime: at(-20 * HOUR), // expired → red
    name: 'Demo Patient Fourteen', email: 'p14@demo.test', age: 24, gender: 'Male',
    clientId: 0, plannerId: CLIENT, createdAt: DAY_AGO(7) },
  { caseId: 'DEMO-015', status: 16, casePriority: 'low', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '72 hrs', startDateDateTime: at(-10 * HOUR), caseType: '(3-3)',
    name: 'Demo Patient Fifteen', email: 'p15@demo.test', age: 47, gender: 'Female',
    plannerId: null, createdAt: DAY_AGO(8) },
  { caseId: 'DEMO-016', status: 18, casePriority: 'medium', caseCategory: 'Retainer', caseCategoryType: 'Retainer',
    expectedTime: '8 hrs', startDateDateTime: at(-60 * HOUR),
    name: 'Demo Patient Sixteen', email: 'p16@demo.test', age: 35, gender: 'Male',
    plannerId: null, createdAt: DAY_AGO(9) },
  { caseId: 'DEMO-017', status: 19, casePriority: 'low', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '8 hrs', startDateDateTime: at(-60 * HOUR),
    name: 'Demo Patient Seventeen', email: 'p17@demo.test', age: 30, gender: 'Female',
    plannerId: CLIENT, createdAt: DAY_AGO(9.5) },
  { caseId: 'DEMO-018', status: 2, casePriority: 'high', caseCategory: 'Aligner', caseCategoryType: 'Refinement',
    expectedTime: '16 hrs', startDateDateTime: at(-4 * HOUR), caseType: '(5-5)',
    name: 'Demo Patient Eighteen', email: 'p18@demo.test', age: 56, gender: 'Male',
    plannerId: null, createdAt: DAY_AGO(10) },

  // --- Completed Cases page: 2 more status-18 rows (low/medium = no
  //     quick-filter pin risk) so /completed-cases has a small list -------
  { caseId: 'DEMO-019', status: 18, casePriority: 'medium', caseCategory: 'Aligner', caseCategoryType: 'Initial',
    expectedTime: '24 hrs', startDateDateTime: at(-80 * HOUR),
    name: 'Demo Patient Nineteen', email: 'p19@demo.test', age: 31, gender: 'Female',
    plannerId: null, createdAt: DAY_AGO(11) },
  { caseId: 'DEMO-020', status: 18, casePriority: 'low', caseCategory: 'Retainer', caseCategoryType: 'Retainer',
    expectedTime: '48 hrs', startDateDateTime: at(-90 * HOUR),
    name: 'Demo Patient Twenty', email: 'p20@demo.test', age: 45, gender: 'Male',
    plannerId: CLIENT, createdAt: DAY_AGO(11.5) },
]

async function main() {
  const hash = await bcrypt.hash(PASS, 10)

  // --- 0. superadmin + testclient (header: 13 demo + 2 = 15 users) ---------
  // Login surface for e2e + delivery printouts; ids feed SUPER/CLIENT used as
  // createdBy/plannerId below. Same PASS as every demo/e2e account.
  const superUser = await prisma.user.upsert({
    where: { email: 'super@clearalignershub.test' },
    update: { username: 'super' },
    create: {
      username: 'super',
      email: 'super@clearalignershub.test',
      passwordHash: hash,
      firstName: 'Super',
      lastName: 'Admin',
      fullName: 'Super Admin',
      createdBy: 1, // plain Int, no FK (schema User.createdBy) — safe on empty DB
    },
  })
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: superUser.id, roleId: 1 } },
    update: {},
    create: { userId: superUser.id, roleId: 1 },
  })
  SUPER = superUser.id
  const testClientUser = await prisma.user.upsert({
    where: { email: 'client@clearalignershub.test' },
    update: { username: 'testclient' },
    create: {
      username: 'testclient',
      email: 'client@clearalignershub.test',
      passwordHash: hash,
      firstName: 'Test',
      lastName: 'Client',
      fullName: 'Test Client',
      createdBy: superUser.id,
    },
  })
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: testClientUser.id, roleId: 6 } },
    update: {},
    create: { userId: testClientUser.id, roleId: 6 },
  })
  CLIENT = testClientUser.id
  // Built after ids are known — ROWS entries pin plannerId: CLIENT.
  const ROWS = buildRows()

  // --- 1. Demo users (upsert by email) + roles ------------------------------
  const ids: Record<string, number> = {}
  for (const u of USERS) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { username: u.username, clinicName: u.clinicName ?? null },
      create: {
        username: u.username,
        email: u.email,
        passwordHash: hash,
        firstName: u.firstName,
        lastName: u.lastName,
        fullName: `${u.firstName} ${u.lastName}`,
        clinicName: u.clinicName ?? null,
        createdBy: SUPER,
      },
    })
    ids[u.email] = user.id
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: u.roleId } },
      update: {},
      create: { userId: user.id, roleId: u.roleId },
    })
  }
  const DEMO_CLIENT = ids['demo-client@demo.test']
  const DEMO_QC = ids['demo-qc@demo.test']
  const DEMO_POST = ids['demo-post@demo.test']
  const DEMO_SUBMIT = ids['demo-submit@demo.test']
  const DEMO_SUBUSER = ids['demo-subuser@demo.test']
  const PLANNER = ids['demo-planner@demo.test']
  const STAFF_IDS = [ids['demo-staff-1@demo.test'], ids['demo-staff-2@demo.test'],
    ids['demo-staff-3@demo.test'], ids['demo-staff-4@demo.test'],
    ids['demo-staff-5@demo.test'], ids['demo-staff-6@demo.test'],
    ids['demo-staff-7@demo.test']]

  // --- 1b. Extra "Demo …" roles → /roles page totals 15 (7 RBAC + 8) --------
  // Idempotent by unique Role.name. No permissions attached (padding rows).
  const EXTRA_ROLES = [
    'Demo Receptionist', 'Demo Billing', 'Demo Auditor', 'Demo Trainer',
    'Demo Regional Lead', 'Demo Quality Manager', 'Demo Sales Rep', 'Demo Support Agent',
  ]
  for (const name of EXTRA_ROLES) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, guardName: 'web' },
    })
  }

  // --- 2. Teams (idempotent by name — Team.name is NOT unique) -------------
  // 15 teams → /teams page has 15 rows; memberships spread across users.
  const teamByName = async (name: string) => {
    const found = await prisma.team.findFirst({ where: { name } })
    // Match the real assign-teams endpoint: memberships live ONLY in
    // UserTeam (user.teamId scalar is not written by the app).
    return found ?? prisma.team.create({ data: { name, createdBy: SUPER } })
  }
  const TEAM_NAMES = [
    'Demo Aligner Team', 'Demo QC Squad',
    'Demo Front Desk', 'Demo Lab A', 'Demo Lab B', 'Demo Night Shift',
    'Demo Sales West', 'Demo Sales East', 'Demo Support Tier 1', 'Demo Support Tier 2',
    'Demo Training Cohort', 'Demo Regional North', 'Demo Regional South',
    'Demo Billing Desk', 'Demo Onboarding Squad',
  ]
  const teams: Array<{ id: number }> = []
  for (const name of TEAM_NAMES) teams.push(await teamByName(name))
  // Spread: each staff user joins 2 different teams (round-robin).
  const memberships: Array<[number, number]> = []
  const allDemo = [DEMO_SUBMIT, PLANNER, DEMO_QC, DEMO_POST, DEMO_SUBUSER, ...STAFF_IDS]
  for (let i = 0; i < allDemo.length; i++) {
    memberships.push([allDemo[i], teams[i % teams.length].id])
    memberships.push([allDemo[i], teams[(i + 5) % teams.length].id])
  }
  for (const [userId, teamId] of memberships) {
    await prisma.userTeam.upsert({
      where: { userId_teamId: { userId, teamId } },
      update: {},
      create: { userId, teamId },
    })
  }

  // --- 3. Sub clients — owned by demo-client, NEVER 390 (client scope) -----
  // 15 sub clients → /sub-clients page has 15 rows; first 3 still used for
  // case-attachment below (alpha/beta/gamma).
  const subByName = async (name: string) => {
    const found = await prisma.subClient.findFirst({ where: { name, clientId: DEMO_CLIENT } })
    return found ?? prisma.subClient.create({ data: { name, clientId: DEMO_CLIENT, createdBy: SUPER } })
  }
  const SUB_NAMES = [
    'Demo Sub Clinic Alpha', 'Demo Sub Clinic Beta', 'Demo Sub Clinic Gamma',
    'Demo Sub Clinic Delta', 'Demo Sub Clinic Epsilon', 'Demo Sub Clinic Zeta',
    'Demo Sub Clinic Eta', 'Demo Sub Clinic Theta', 'Demo Sub Clinic Iota',
    'Demo Sub Clinic Kappa', 'Demo Sub Clinic Lambda', 'Demo Sub Clinic Mu',
    'Demo Sub Clinic Nu', 'Demo Sub Clinic Xi', 'Demo Sub Clinic Omicron',
  ]
  const subs: Array<{ id: number }> = []
  for (const name of SUB_NAMES) subs.push(await subByName(name))
  const subAlpha = subs[0]
  const subBeta = subs[1]
  const subGamma = subs[2]

  // --- 4. Wipe prior demo content — FK order matters -----------------------
  // Simulation → CasePlan → PendingApproval → PatientCase: every link above
  // PatientCase is RESTRICT; wrong order = Prisma FK error 23001.
  const demoCaseIds = (
    await prisma.patientCase.findMany({
      where: { caseId: { startsWith: 'DEMO-' } },
      select: { id: true },
    })
  ).map((c) => c.id)
  const demoPlanIds = (
    await prisma.casePlan.findMany({
      where: { pCaseId: { in: demoCaseIds } },
      select: { id: true },
    })
  ).map((p) => p.id)
  await prisma.simulation.deleteMany({ where: { casePlanId: { in: demoPlanIds } } })
  await prisma.casePlan.deleteMany({ where: { id: { in: demoPlanIds } } })
  await prisma.pendingApproval.deleteMany({
    where: { pCase: { caseId: { startsWith: 'DEMO-' } } },
  })
  // Same RESTRICT children as seed-cases-s5 (Q4 status history + file
  // uploads) — no onDelete cascade; wipe before the cases themselves.
  const demoPc = { caseId: { startsWith: 'DEMO-' } }
  await prisma.caseStatusComment.deleteMany({
    where: { caseStatusUser: { pCase: demoPc } },
  })
  await prisma.caseStatusUser.deleteMany({ where: { pCase: demoPc } })
  await prisma.image.deleteMany({ where: { pCase: demoPc } })
  await prisma.xray.deleteMany({ where: { pCase: demoPc } })
  await prisma.pdf.deleteMany({ where: { pCase: demoPc } })
  const delCases = await prisma.patientCase.deleteMany({
    where: { caseId: { startsWith: 'DEMO-' } },
  })
  const delNotifs = await prisma.notification.deleteMany({
    where: { title: { startsWith: 'Demo note' } },
  })

  // --- 5. Demo cases (clientId 0 placeholder → real demo-client id) ---------
  const created = await Promise.all(
    ROWS.map((r) =>
      prisma.patientCase.create({
        data: {
          createdBy: r.createdBy ?? SUPER,
          caseId: r.caseId,
          status: r.status,
          casePriority: r.casePriority ?? null,
          caseCategory: r.caseCategory ?? null,
          caseCategoryType: r.caseCategoryType ?? null,
          expectedTime: r.expectedTime ?? null,
          startDateDateTime: r.startDateDateTime ?? null,
          caseType: r.caseType ?? null,
          name: r.name,
          email: r.email,
          age: r.age,
          gender: r.gender,
          clientId: r.clientId === 0 ? DEMO_CLIENT : r.clientId ?? null,
          plannerId: r.plannerId ?? null,
          createdAt: r.createdAt,
        },
      }),
    ),
  )

  // --- 5b. Attach sub clients to 4 demo cases (rows WITHOUT a clientId, so
  //     a case carries exactly one owner — matches the real data shape) ------
  const attach: Array<[string, number]> = [
    ['DEMO-002', subAlpha.id],
    ['DEMO-003', subBeta.id],
    ['DEMO-004', subGamma.id],
    ['DEMO-005', subAlpha.id],
  ]
  for (const [caseId, subClientId] of attach) {
    await prisma.patientCase.update({
      where: { id: byCaseId(created, caseId) },
      data: { subClientId },
    })
  }

  // --- 6. Approvals on demo cases (statuses "1" / "0" / null) ---------------
  // 15 approvals across DEMO-001..015 so /approvals page has 15 rows.
  // Cycle status: approved ("1"), cancelled ("0"), pending (null).
  const APPROVAL_STATUSES = ['1', '0', null] as const
  const APPROVAL_COMMENTS = [
    'Approved — plan looks good.',
    'Cancelled — needs revised simulation.',
    'Pending — awaiting ortho review.',
  ]
  const approvalsData = []
  for (let i = 1; i <= 15; i++) {
    const caseId = `DEMO-${String(i).padStart(3, '0')}`
    const kase = created.find((c) => c.caseId === caseId)
    if (!kase) continue
    const sIdx = (i - 1) % 3
    approvalsData.push({
      caseId: kase.id,
      status: APPROVAL_STATUSES[sIdx],
      createdBy: SUPER,
      simulationLinkUrl: i % 2 === 0 ? `http://localhost:5174/sim/${caseId.toLowerCase()}` : null,
      comments: `Demo approval #${i} — ${APPROVAL_COMMENTS[sIdx]}`,
    })
  }
  await prisma.pendingApproval.createMany({ data: approvalsData })

  // --- 7. Case plans + simulations + dummy ipr PDFs --------------------------
  // status stays 1 = the default the real POST /case_plans/store writes.
  interface DemoPlan {
    caseId: string
    upper: number
    lower: number
    notes?: string
    simUrl?: string
    ipr?: string // dummy PDF filename → View button (GET /uploads/pdf/:name)
    sims?: Array<{ url: string; fileName: string }>
  }
  const PLANS: DemoPlan[] = [
    // 15 plans on DEMO-001..015 — /case_plans browsing + history-detail tabs
    // have content for most demo cases. Varied aligner counts, notes, sims,
    // IPR PDFs so View/History buttons all have something to load.
    { caseId: 'DEMO-001', upper: 22, lower: 18,
      notes: 'Demo plan — initial alignment, 22 upper / 18 lower aligners.',
      simUrl: 'http://localhost:5174/sim/demo-001',
      ipr: 'demo-ipr-001.pdf',
      sims: [
        { url: 'http://localhost:5174/sim/demo-001-a.mp4', fileName: 'demo-001-a.mp4' },
        { url: 'http://localhost:5174/sim/demo-001-b.mp4', fileName: 'demo-001-b.mp4' },
      ] },
    { caseId: 'DEMO-002', upper: 16, lower: 16,
      notes: 'Demo plan — refinement, 16/16, IPR chart attached.',
      ipr: 'demo-ipr-002.pdf',
      sims: [{ url: 'http://localhost:5174/sim/demo-002.mp4', fileName: 'demo-002.mp4' }] },
    { caseId: 'DEMO-003', upper: 20, lower: 14, notes: 'Demo plan — retainer case, uneven counts.',
      sims: [{ url: 'http://localhost:5174/sim/demo-003.mp4', fileName: 'demo-003.mp4' }] },
    { caseId: 'DEMO-004', upper: 18, lower: 18, notes: 'Demo plan — standard 18/18 initial.',
      simUrl: 'http://localhost:5174/sim/demo-004' },
    { caseId: 'DEMO-005', upper: 24, lower: 20, notes: 'Demo plan — high aligner count refinement.',
      ipr: 'demo-ipr-005.pdf',
      sims: [{ url: 'http://localhost:5174/sim/demo-005.mp4', fileName: 'demo-005.mp4' }] },
    { caseId: 'DEMO-006', upper: 12, lower: 12, notes: 'Demo plan — short retainer series.' },
    { caseId: 'DEMO-007', upper: 24, lower: 24, notes: 'Demo plan — counts only, no files uploaded yet.' },
    { caseId: 'DEMO-008', upper: 20, lower: 16, notes: 'Demo plan — moderate correction 20/16.',
      sims: [{ url: 'http://localhost:5174/sim/demo-008.mp4', fileName: 'demo-008.mp4' }] },
    { caseId: 'DEMO-009', upper: 15, lower: 15, notes: 'Demo plan — equal counts refinement.',
      simUrl: 'http://localhost:5174/sim/demo-009' },
    { caseId: 'DEMO-010', upper: 26, lower: 22, notes: 'Demo plan — extended series, 26/22.',
      ipr: 'demo-ipr-010.pdf',
      sims: [{ url: 'http://localhost:5174/sim/demo-010.mp4', fileName: 'demo-010.mp4' }] },
    { caseId: 'DEMO-011', upper: 10, lower: 10, notes: 'Demo plan — quick retainer touch-up.' },
    { caseId: 'DEMO-012', upper: 22, lower: 18, notes: 'Demo plan — express setup, 22/18.',
      simUrl: 'http://localhost:5174/sim/demo-012' },
    { caseId: 'DEMO-013', upper: 19, lower: 17, notes: 'Demo plan — refinement with IPR.',
      ipr: 'demo-ipr-013.pdf',
      sims: [{ url: 'http://localhost:5174/sim/demo-013.mp4', fileName: 'demo-013.mp4' }] },
    { caseId: 'DEMO-014', upper: 28, lower: 24, notes: 'Demo plan — maximum series 28/24.',
      sims: [{ url: 'http://localhost:5174/sim/demo-014.mp4', fileName: 'demo-014.mp4' }] },
    { caseId: 'DEMO-015', upper: 14, lower: 14, notes: 'Demo plan — moderate retainer 14/14.' },
  ]
  // Minimal valid PDF (PDF 1.1, single empty page) — View fetches it as a
  // blob; browser PDF.js renders it without error.
  const MINI_PDF = [
    '%PDF-1.1',
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj',
    'trailer<</Root 1 0 R>>',
    '%%EOF',
  ].join('\n')
  for (const p of PLANS) {
    const kase = created.find((c) => c.caseId === p.caseId)!
    const plan = await prisma.casePlan.create({
      data: {
        pCaseId: kase.id,
        upperAlignerCount: p.upper,
        lowerAlignerCount: p.lower,
        textNotes: p.notes ?? null,
        simulationLinkUrl: p.simUrl ?? null,
        iprChart: p.ipr ?? null,
        createdBy: SUPER,
      },
    })
    if (p.sims?.length) {
      await prisma.simulation.createMany({
        data: p.sims.map((s) => ({ casePlanId: plan.id, ...s })),
      })
    }
    if (p.ipr) {
      // Storage layout = STORAGE_DIR/<caseGuid>/<name> (cases.ts files route).
      const dir = path.join(STORAGE_DIR, kase.guid)
      mkdirSync(dir, { recursive: true })
      writeFileSync(path.join(dir, p.ipr), MINI_PDF)
    }
  }

  // --- 8. Notifications — created READ so the sidebar badge pins hold -------
  // 15 rows spread across SUPER / demo-client / demo-qc / demo-post so the
  // notifications page has content in every role's scope.
  const NOTIFS: Array<{ title: string; body: string; userId: number }> = [
    { title: 'Demo note 1 — dashboard overview refreshed',
      body: 'Dummy notification #1 for manual browsing.', userId: SUPER },
    { title: 'Demo note 2 — new treatment plan uploaded',
      body: 'Dummy notification #2 for manual browsing.', userId: SUPER },
    { title: 'Demo note 3 — QC rejected a case',
      body: 'Dummy notification #3 for manual browsing.', userId: SUPER },
    { title: 'Demo note 4 — container files ready',
      body: 'Dummy notification #4 for manual browsing.', userId: SUPER },
    { title: 'Demo note 5 — planner assigned',
      body: 'Dummy notification #5 for manual browsing.', userId: SUPER },
    { title: 'Demo note 6 — client requested modification',
      body: 'Dummy notification #6 for manual browsing.', userId: SUPER },
    // Per-user rows so /notifications has content when browsing AS those users
    // (title prefix keeps them inside the "Demo note" wipe set).
    { title: 'Demo note 7 — client welcome message',
      body: 'Welcome — demo client account is ready.', userId: DEMO_CLIENT },
    { title: 'Demo note 8 — QC queue ready for review',
      body: 'Two demo cases are waiting for QC.', userId: DEMO_QC },
    { title: 'Demo note 9 — simulation ready for post-processing',
      body: 'Three simulations rendered overnight.', userId: DEMO_POST },
    { title: 'Demo note 10 — new cases assigned to you',
      body: 'You have 4 new treatment plans to draft.', userId: PLANNER },
    { title: 'Demo note 11 — submission received',
      body: 'Case DEMO-007 was submitted successfully.', userId: DEMO_SUBMIT },
    { title: 'Demo note 12 — approval decision needed',
      body: 'Two pending approvals need your review.', userId: DEMO_CLIENT },
    { title: 'Demo note 13 — QC pass',
      body: 'Batch of 5 cases passed quality check.', userId: DEMO_QC },
    { title: 'Demo note 14 — files uploaded to storage',
      body: 'IPR PDFs and simulations are now available.', userId: SUPER },
    { title: 'Demo note 15 — weekly digest',
      body: '15 cases in flight, 3 awaiting client approval.', userId: SUPER },
  ]
  await prisma.notification.createMany({
    data: NOTIFS.map((n) => ({
      title: n.title,
      body: n.body,
      urlAction: '/dashboard',
      userId: n.userId,
      isRead: 1,
      isReadAdmin: 1,
      createdBy: SUPER,
    })),
  })

  const total = await prisma.patientCase.count({ where: { deletedAt: null } })
  const [teamCount, subCount, planCount, userCount, roleCount, notifCount, approvalCount] =
    await Promise.all([
      prisma.team.count(),
      prisma.subClient.count({ where: { deletedAt: null } }),
      prisma.casePlan.count(),
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.role.count(),
      prisma.notification.count(),
      prisma.pendingApproval.count(),
    ])
  console.log(
    `seed-demo: users=${userCount} roles=${roleCount} teams=${teamCount} sub_clients=${subCount} ` +
      `case_plans=${planCount} notifs=${notifCount} approvals=${approvalCount} | ` +
      `deleted ${delCases.count} old case(s)/${delNotifs.count} notif(s), ` +
      `inserted ${created.length} cases, live total ${total}`,
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
