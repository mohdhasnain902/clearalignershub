// Phase 3 parity — remaining checklist gaps (FRONTEND-PROMPT + QA checklist).
// Covers: upload cap 413, path-traversal filename neutralization, soft-delete
// login/list exclusion, /cases_histories filters, V() texts for statuses not
// covered by the statusMachine lifecycle test, case-plans multi-row/zip/edit/
// delete, D6 usama perm, D2 single /login.
// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { createApp } from "../src/index.js";
import { legacyRole, wipeLegacyRoles } from "./helpers/legacyRoles.js";
import {
  V_EVENT_TEXT,
  applyStatusChange,
  type Actor,
} from "../src/lib/statusMachine.js";

const P3 = "p3"; // fixture prefix
const ROLES = "p3r"; // T1: fixture roles holding the OLD default grants

const ADMIN = { username: "p3admin", email: "p3admin@example.com", password: "P3Admin-Pass-9" };
const SUBMIT = { username: "p3submit", email: "p3submit@example.com", password: "P3Submit-Pass-9" };
const CLIENT = { username: "p3client", email: "p3client@example.com", password: "P3Client-Pass-9" };
const POSTU = { username: "p3post", email: "p3post@example.com", password: "P3Post-Pass-9" };
const PLANNER = { username: "p3plan", email: "p3plan@example.com", password: "P3Plan-Pass-9" };
const QA = { username: "p3qa", email: "p3qa@example.com", password: "P3Qa-Pass-9" };

let server: import("node:http").Server;
let base: string;
let adminToken = "";
let submitToken = "";
let clientToken = "";
let postToken = "";
let adminId = 0;
let clientId = 0;
let plannerId = 0;
let qaId = 0;
let postId = 0;

async function createUser(u: { username: string; email: string; password: string }) {
  return prisma.user.create({
    data: {
      username: u.username,
      email: u.email,
      passwordHash: await bcrypt.hash(u.password, 10),
      firstName: "Phase3",
      lastName: "Parity",
      fullName: `Phase3 ${u.username}`,
      is_active: 1,
    },
  });
}

async function login(email: string, password: string): Promise<string> {
  const r = await fetch(`${base}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const b = await r.json();
  assert.equal(r.status, 200, `login failed: ${JSON.stringify(b)}`);
  return b.data.token;
}

function call(token: string | null, pathName: string, init: RequestInit = {}) {
  return fetch(`${base}${pathName}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.body && !(init.body instanceof FormData) && !(init.body instanceof Blob)
        ? { "content-type": "application/json" }
        : {}),
    },
  });
}

const j = (r: Response) => r.json();

function multipart(
  fields: Record<string, string>,
  files: { field: string; name: string; type: string; body: Uint8Array }[] = []
) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  for (const f of files) fd.append(f.field, new Blob([f.body], { type: f.type }), f.name);
  return fd;
}

async function wipeFixtures() {
  const users = await prisma.user.findMany({ where: { username: { startsWith: P3 } } });
  const ids = users.map((u) => u.id);
  const cases = await prisma.patientCase.findMany({
    where: {
      OR: [
        { name: { startsWith: P3 } },
        { caseId: { startsWith: P3 } },
        ...(ids.length ? [{ createdBy: { in: ids } }] : []),
      ],
    },
    select: { id: true, guid: true },
  });
  const caseIds = cases.map((c) => c.id);
  const guids = cases.map((c) => c.guid);
  if (caseIds.length) {
    await prisma.caseStatusComment.deleteMany({
      where: { caseStatusUser: { pCaseId: { in: caseIds } } },
    });
    await prisma.caseStatusUser.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.image.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.xray.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.pdf.deleteMany({ where: { caseId: { in: caseIds } } });
    await prisma.casePlan.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.patientCase.deleteMany({ where: { id: { in: caseIds } } });
  }
  const storage = process.env.STORAGE_DIR ?? path.resolve("storage");
  for (const g of guids) fs.rmSync(path.join(storage, g), { recursive: true, force: true });
  if (ids.length) {
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
    await prisma.userRole.deleteMany({ where: { userId: { in: ids } } });
    await prisma.userPermission.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  // T1: fixture roles last — user_roles reference them.
  await wipeLegacyRoles(ROLES);
}

// ---- setup ------------------------------------------------------------------
test.before(async () => {
  await wipeFixtures();
  const [admin, submit, client, post, planner, qa] = await Promise.all([
    createUser(ADMIN),
    createUser(SUBMIT),
    createUser(CLIENT),
    createUser(POSTU),
    createUser(PLANNER),
    createUser(QA),
  ]);
  adminId = admin.id;
  clientId = client.id;
  plannerId = planner.id;
  qaId = qa.id;
  postId = post.id;
  const [superAdmin, caseSubmission, clientRole, postRole, plannerRole, qaRole] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { name: "super_admin" } }),
    legacyRole(ROLES, "case_submission"),
    legacyRole(ROLES, "client"),
    legacyRole(ROLES, "post_processing"),
    legacyRole(ROLES, "treatment_planner"),
    legacyRole(ROLES, "quality_check"),
  ]);
  await prisma.userRole.createMany({
    data: [
      { userId: admin.id, roleId: superAdmin.id },
      { userId: submit.id, roleId: caseSubmission.id },
      { userId: client.id, roleId: clientRole.id },
      { userId: post.id, roleId: postRole.id },
      { userId: planner.id, roleId: plannerRole.id },
      { userId: qa.id, roleId: qaRole.id },
    ],
  });
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, resolve);
  });
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  adminToken = await login(ADMIN.email, ADMIN.password);
  submitToken = await login(SUBMIT.email, SUBMIT.password);
  clientToken = await login(CLIENT.email, CLIENT.password);
  postToken = await login(POSTU.email, POSTU.password);
});

test.after(async () => {
  await wipeFixtures();
  if (server) {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});

// ---- helpers ----------------------------------------------------------------
async function createCase(caseIdStr: string, name: string, status = 1, priority = "low") {
  const r = await call(adminToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({
      name,
      case_id: caseIdStr,
      case_priority: priority,
    }),
  });
  const b = await j(r);
  assert.equal(r.status, 200, `case store failed: ${JSON.stringify(b)}`);
  const row = b.data as { id: number; guid: string; case_id: string };
  // The store route hardcodes status NEW_CASE (parity with Sic) — fixture
  // statuses for filter tests are arranged with a direct DB write instead.
  if (status !== 1) await setCaseStatusDirect(row.id, status);
  return row;
}

async function setCaseStatusDirect(id: number, status: number) {
  // Direct DB write for arranging history-filter fixtures (not a transition test).
  await prisma.patientCase.update({ where: { id }, data: { status } });
}

// Q6_ROUTING reads the role pointers (plannerId/qaId/clientId/postProcessingId)
// off the row when a transition lands; store creates the fixture without
// client_id, so seed all four pointers directly before applyStatusChange runs.
async function setRolePointers(id: number) {
  await prisma.patientCase.update({
    where: { id },
    data: { plannerId, qaId, clientId, postProcessingId: postId },
  });
}

// Actor stubs for applyStatusChange (mirrors statusMachine.test.ts pattern).
const ACTOR_ADMIN: Actor = {
  userId: 0, // set per-test from adminId
  username: ADMIN.username,
  roles: ["super_admin"],
  permissions: [
    "ready-for-qa", "reject-planner-case", "approve-planner-case", "need-more-case-info",
    "update-case-info", "need-case-modification", "approve-case-by-ortho", "case-complete",
    "upload-stl-file", "upload-container-file", "case-step-files-modification",
    "case-container-files-modification", "case-approve-plan", "case-direct-print-ready", "case-cancel",
  ],
};
const ACTOR_ORTHO: Actor = {
  userId: 0,
  username: CLIENT.username,
  roles: ["client"],
  permissions: [
    "approve-case-by-ortho", "case-complete", "update-case-info", "need-case-modification",
    "case-step-files-modification", "case-container-files-modification",
  ],
};
const ACTOR_POST: Actor = {
  userId: 0,
  username: POSTU.username,
  roles: ["post_processing"],
  permissions: ["upload-stl-file", "upload-container-file"],
};

// ===========================================================================
// §8:89 — Upload cap 200 MB → 413 envelope
// ===========================================================================
test("upload cap: file > 200 MB → 413 File must be 200 MB or smaller", async () => {
  const c = await createCase(`${P3}-cap-1`, "P3 Cap Patient");
  // multer memoryStorage hits LIMIT_FILE_SIZE while streaming → the update
  // route's handleCaseUpload answers 413 before any DB write. The 200 MB + 1
  // byte body is a single Blob — undici spools large Blobs to a temp file, so
  // the client never materializes the full 200 MB in JS heap.
  const OVER = 200 * 1024 * 1024 + 1;
  const big = new Blob([new Uint8Array(OVER)], { type: "application/octet-stream" });
  const fd = new FormData();
  fd.append("name", "P3 Cap");
  fd.append("case_id", `${P3}-cap-1`);
  fd.append("stl_upper_file", big, "cap.stl");
  const r = await call(adminToken, `/api/patient_cases/update/${c.guid}`, {
    method: "POST",
    body: fd,
  });
  assert.equal(r.status, 413, `expected 413, got ${r.status}`);
  const b = await j(r);
  assert.equal(b.message, "File must be 200 MB or smaller");
  assert.equal(b.status, 413);
});

// ===========================================================================
// §10:108 — Path-traversal filename neutralized (UUID rename under storage/)
// ===========================================================================
test("path traversal: originalname '../../evil.stl' → stored as UUID under storage/<guid>/", async () => {
  const c = await createCase(`${P3}-trav-1`, "P3 Traversal Patient");
  const storage = process.env.STORAGE_DIR ?? path.resolve("storage");
  const evilOutside = path.resolve(storage, "..", "evil.stl"); // would be project root
  const fd = multipart(
    { name: "P3 Trav", case_id: `${P3}-trav-1` },
    [{ field: "stl_upper_file", name: "../../../evil.stl", type: "application/octet-stream", body: new Uint8Array([1, 2, 3]) }]
  );
  const r = await call(adminToken, `/api/patient_cases/update/${c.guid}`, {
    method: "POST",
    body: fd,
  });
  assert.equal(r.status, 200, `upload failed: ${JSON.stringify(await j(r))}`);
  // No file escaped the case dir:
  assert.equal(fs.existsSync(evilOutside), false, "traversal wrote outside storage");
  // Stored file is UUID-named under storage/<caseGuid>/:
  const dir = path.join(storage, c.guid);
  const entries = fs.readdirSync(dir).filter((f) => f.endsWith(".stl"));
  assert.equal(entries.length, 1);
  assert.match(entries[0]!, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.stl$/);
  // DB column points at the UUID name, not the raw originalname:
  const kase = await prisma.patientCase.findUniqueOrThrow({ where: { id: c.id } });
  assert.equal(kase.stlUpperFile, entries[0]);
  assert.ok(!kase.stlUpperFile!.includes(".."), "DB path contains traversal");
});

// ===========================================================================
// §10:111 — Soft-deleted user: login 401 + list exclusion
// ===========================================================================
test("soft-deleted user: login → 401; list excludes deletedAt rows", async () => {
  const victim = await createUser({ username: `${P3}victim`, email: `${P3}victim@example.com`, password: "P3Victim-Pass-9" });
  const victimToken = await login(victim.email, "P3Victim-Pass-9"); // pre-delete login works
  void victimToken;
  // Admin soft-deletes the victim:
  const del = await call(adminToken, `/api/users/${victim.id}`, { method: "DELETE" });
  assert.equal(del.status, 200);
  const row = await prisma.user.findUniqueOrThrow({ where: { id: victim.id } });
  assert.ok(row.deletedAt, "deletedAt not set");
  assert.equal(row.is_active, 0);
  // Login now → 401 (same generic envelope as bad password):
  const r = await fetch(`${base}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: victim.email, password: "P3Victim-Pass-9" }),
  });
  assert.equal(r.status, 401);
  // List excludes the soft-deleted row:
  const list = await call(adminToken, `/api/users?search=${P3}victim`);
  assert.equal(list.status, 200);
  const b = await j(list);
  const emails = (b.data.data as any[]).map((u) => u.email);
  assert.ok(!emails.includes(victim.email), "soft-deleted user still in list");
  // Cleanup (user already deleted; just ensure wipeFixtures doesn't trip on it):
  await prisma.user.delete({ where: { id: victim.id } }).catch(() => {});
});

// ===========================================================================
// §9:95 — /cases_histories filters (search, status, case_completed alias,
// date range, is_prority_cases)
// ===========================================================================
test("/cases_histories filters: search, status, case_completed, is_prority_cases, date range", async () => {
  // Create 3 cases with different statuses / priorities to filter against.
  const c1 = await createCase(`${P3}-hist-1`, "P3 Hist Alpha", 1, "urgent");
  const c2 = await createCase(`${P3}-hist-2`, "P3 Hist Beta", 4, "low");
  const c3 = await createCase(`${P3}-hist-3`, "P3 Hist Gamma", 5, "modification");
  void c3;

  // search=P3 Hist Alpha → only c1:
  const s = await call(adminToken, "/api/cases_histories?search=P3 Hist Alpha");
  assert.equal(s.status, 200);
  const sb = await j(s);
  const scaseIds = (sb.data.data as any[]).map((r) => r.case_id);
  assert.deepEqual(scaseIds, [`${P3}-hist-1`], `search returned ${scaseIds}`);

  // status=4 → only c2:
  const st = await call(adminToken, "/api/cases_histories?status=4");
  const stb = await j(st);
  const stIds = (stb.data.data as any[]).map((r) => r.case_id);
  assert.ok(stIds.includes(`${P3}-hist-2`), "status=4 missing c2");
  assert.ok(!stIds.includes(`${P3}-hist-1`), "status=4 leaked c1");

  // case_completed=4 (alias of status) → same result as status=4:
  const cc = await call(adminToken, "/api/cases_histories?case_completed=4");
  const ccb = await j(cc);
  const ccIds = (ccb.data.data as any[]).map((r) => r.case_id);
  assert.deepEqual(ccIds.sort(), stIds.sort(), "case_completed alias mismatch");

  // is_prority_cases=1 → only urgent (c1):
  const pr = await call(adminToken, "/api/cases_histories?is_prority_cases=1");
  const prb = await j(pr);
  const prIds = (prb.data.data as any[]).map((r) => r.case_id);
  assert.ok(prIds.includes(`${P3}-hist-1`), "is_prority_cases missing urgent case");
  assert.ok(!prIds.includes(`${P3}-hist-2`), "is_prority_cases leaked non-urgent");

  // date range: today only (all 3 created just now):
  const today = new Date().toISOString().slice(0, 10);
  const dt = await call(adminToken, `/api/cases_histories?date_from=${today}&date_to=${today}`);
  assert.equal(dt.status, 200);
  const dtb = await j(dt);
  const dtIds = (dtb.data.data as any[]).map((r) => r.case_id);
  assert.ok(dtIds.includes(`${P3}-hist-1`), "date range missing today's case");
});

// ===========================================================================
// §9:101 — V() texts for statuses 5/8/10/12/14/18/19 (18 covered in lifecycle)
// ===========================================================================
test("V() comments: statuses 5, 8, 10, 12, 14, 19 (18 already in statusMachine lifecycle)", async () => {
  ACTOR_ADMIN.userId = adminId;
  ACTOR_ORTHO.userId = clientId;
  ACTOR_POST.userId = 0; // set below from post user id
  const postUser = await prisma.user.findFirstOrThrow({ where: { username: POSTU.username } });
  ACTOR_POST.userId = postUser.id;

  // --- Status 5 (Case Updated by Ortho) via 1→4→5:
  const c5 = await createCase(`${P3}-v5`, "P3 V5 Patient");
  await setRolePointers(c5.id);
  await applyStatusChange(prisma, { caseId: c5.id, to: 4, actor: { ...ACTOR_ADMIN, userId: adminId } });
  const r5 = await applyStatusChange(prisma, { caseId: c5.id, to: 5, actor: ACTOR_ORTHO });
  assert.equal(r5.commentIds.length, 1, "status 5 should produce V() comment");
  const c5row = await prisma.caseStatusComment.findUnique({ where: { id: r5.commentIds[0]! } });
  assert.equal(c5row!.body, V_EVENT_TEXT[5]);

  // --- Status 8 (Need Modifications) via 1→3→7→8:
  const c8 = await createCase(`${P3}-v8`, "P3 V8 Patient");
  await setRolePointers(c8.id);
  await applyStatusChange(prisma, { caseId: c8.id, to: 3, actor: { ...ACTOR_ADMIN, userId: adminId } });
  await applyStatusChange(prisma, { caseId: c8.id, to: 7, actor: { ...ACTOR_ADMIN, userId: adminId } });
  const r8 = await applyStatusChange(prisma, { caseId: c8.id, to: 8, actor: ACTOR_ORTHO });
  assert.equal(r8.commentIds.length, 1, "status 8 should produce V() comment");
  const c8row = await prisma.caseStatusComment.findUnique({ where: { id: r8.commentIds[0]! } });
  assert.equal(c8row!.body, V_EVENT_TEXT[8]);

  // --- Status 10 (Need Container Files) via 1→3→7→10:
  const c10 = await createCase(`${P3}-v10`, "P3 V10 Patient");
  await setRolePointers(c10.id);
  await applyStatusChange(prisma, { caseId: c10.id, to: 3, actor: { ...ACTOR_ADMIN, userId: adminId } });
  await applyStatusChange(prisma, { caseId: c10.id, to: 7, actor: { ...ACTOR_ADMIN, userId: adminId } });
  const r10 = await applyStatusChange(prisma, { caseId: c10.id, to: 10, actor: ACTOR_ORTHO });
  assert.equal(r10.commentIds.length, 1, "status 10 should produce V() comment");
  const c10row = await prisma.caseStatusComment.findUnique({ where: { id: r10.commentIds[0]! } });
  assert.equal(c10row!.body, V_EVENT_TEXT[10]);

  // --- Status 12 (Container Files Ready) via →10→12 (Form B upload-container-file):
  const r12 = await applyStatusChange(prisma, { caseId: c10.id, to: 12, actor: ACTOR_POST });
  assert.equal(r12.commentIds.length, 1, "status 12 should produce V() comment");
  const c12row = await prisma.caseStatusComment.findUnique({ where: { id: r12.commentIds[0]! } });
  assert.equal(c12row!.body, V_EVENT_TEXT[12]);

  // --- Status 14 (Need Container Files Modification) via →12→14:
  const r14 = await applyStatusChange(prisma, { caseId: c10.id, to: 14, actor: ACTOR_ORTHO });
  assert.equal(r14.commentIds.length, 1, "status 14 should produce V() comment");
  const c14row = await prisma.caseStatusComment.findUnique({ where: { id: r14.commentIds[0]! } });
  assert.equal(c14row!.body, V_EVENT_TEXT[14]);

  // --- Status 19 (Cancel Case) via 1→3→7→19 (D1 super_admin only):
  const c19 = await createCase(`${P3}-v19`, "P3 V19 Patient");
  await setRolePointers(c19.id);
  await applyStatusChange(prisma, { caseId: c19.id, to: 3, actor: { ...ACTOR_ADMIN, userId: adminId } });
  await applyStatusChange(prisma, { caseId: c19.id, to: 7, actor: { ...ACTOR_ADMIN, userId: adminId } });
  const r19 = await applyStatusChange(prisma, { caseId: c19.id, to: 19, actor: { ...ACTOR_ADMIN, userId: adminId } });
  assert.equal(r19.commentIds.length, 1, "status 19 should produce V() comment");
  const c19row = await prisma.caseStatusComment.findUnique({ where: { id: r19.commentIds[0]! } });
  assert.equal(c19row!.body, V_EVENT_TEXT[19]);
});

// ===========================================================================
// Case plans — multi-row create (2 files), zip on first row, edit, delete
// ===========================================================================
test("case_plans: multi-row create (2 files) + zip on row 0 + edit + delete", async () => {
  const c = await createCase(`${P3}-plan-1`, "P3 Plan Patient");
  const caseGuidLocal = c.guid;

  // --- Multi-row create: 2 rows × ipr_chart_files[i] + shared zip → row 0:
  const pdf0 = new TextEncoder().encode("%PDF-1.4 p3-chart-0");
  const pdf1 = new TextEncoder().encode("%PDF-1.4 p3-chart-1");
  const zipBody = new TextEncoder().encode("PK\x03\x04p3-zip");
  const fd = multipart(
    {
      p_case_id: caseGuidLocal,
      case_plans: JSON.stringify([
        { text_notes: "row zero", upper_aligner_count: 20, lower_aligner_count: 18 },
        { text_notes: "row one", upper_aligner_count: 22, lower_aligner_count: 20 },
      ]),
    },
    [
      { field: "ipr_chart_files[0]", name: "chart0.pdf", type: "application/pdf", body: pdf0 },
      { field: "ipr_chart_files[1]", name: "chart1.pdf", type: "application/pdf", body: pdf1 },
      { field: "ipr_chart_zip", name: "bundle.zip", type: "application/zip", body: zipBody },
    ]
  );
  const r = await call(adminToken, "/api/case_plans/upload", { method: "POST", body: fd });
  const b = await j(r);
  assert.equal(r.status, 200, `multi-row upload failed: ${JSON.stringify(b)}`);
  assert.equal(b.data.length, 2, "expected 2 rows from multi-row upload");
  const row0 = b.data[0];
  const row1 = b.data[1];
  assert.equal(row0.text_notes, "row zero");
  assert.equal(row1.text_notes, "row one");
  assert.ok(row0.ipr_chart, "row0 missing ipr_chart");
  assert.ok(row1.ipr_chart, "row1 missing ipr_chart");
  assert.ok(row0.zip_file, "row0 missing zip_file (shared zip attaches to first row)");
  assert.equal(row1.zip_file, null, "row1 should NOT get the shared zip");

  // --- Edit single-row via POST /case_plans/upload/:id (replace chart):
  const editFd = multipart(
    { text_notes: "edited row zero" },
    [{ field: "ipr_chart", name: "edited.pdf", type: "application/pdf", body: new TextEncoder().encode("%PDF-1.4 edited") }]
  );
  const er = await call(adminToken, `/api/case_plans/upload/${row0.id}`, { method: "POST", body: editFd });
  const eb = await j(er);
  assert.equal(er.status, 200, `edit failed: ${JSON.stringify(eb)}`);
  assert.equal(eb.data.text_notes, "edited row zero");
  assert.ok(eb.data.ipr_chart, "edit should replace ipr_chart");
  assert.notEqual(eb.data.ipr_chart, row0.ipr_chart, "edit should store new chart name");

  // --- Delete row1 (files stay on disk — delete semantics are "files kept"):
  const dr = await call(adminToken, `/api/case_plans/${row1.id}`, { method: "DELETE" });
  assert.equal(dr.status, 200, `delete failed: ${JSON.stringify(await j(dr))}`);
  const after = await call(adminToken, `/api/case_plans/${caseGuidLocal}`);
  const ab = await j(after);
  const remainingIds = (ab.data as any[]).map((p) => p.id);
  assert.ok(!remainingIds.includes(row1.id), "row1 not deleted");
  assert.ok(remainingIds.includes(row0.id), "row0 should remain");
  // row1's chart file still on disk (files kept on delete):
  const storage = process.env.STORAGE_DIR ?? path.resolve("storage");
  const chartOnDisk = path.join(storage, caseGuidLocal, row1.ipr_chart);
  assert.equal(fs.existsSync(chartOnDisk), true, "delete should keep files on disk");
});

// ===========================================================================
// D6 — usama permission exists in DB, no route requires it
// ===========================================================================
test("D6: usama permission exists in seed, no route requires it", async () => {
  // usama slug is in the Permission table (seeded):
  const usama = await prisma.permission.findFirst({ where: { name: "usama" } });
  assert.ok(usama, "usama permission missing from Permission table");
  // No HTTP route path contains 'usama' — grep-style check on route files:
  const routesDir = path.resolve(import.meta.dirname, "../src/routes");
  const files = fs.readdirSync(routesDir).filter((f) => f.endsWith(".ts"));
  for (const f of files) {
    const content = fs.readFileSync(path.join(routesDir, f), "utf8");
    // Only flag requirePermission("usama") or requirePermission('usama'):
    assert.ok(
      !content.includes('requirePermission("usama")') && !content.includes("requirePermission('usama')"),
      `route file ${f} requires usama permission`
    );
  }
});

// ===========================================================================
// D2 — single /login route, no white-label /login/:clientFrontend variants
// ===========================================================================
test("D2: only /api/login exists; /api/login/something → 404 (no white-label)", async () => {
  // The canonical route:
  const r = await fetch(`${base}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "", password: "" }),
  });
  // Empty creds → 401 or 422, NOT 404 — proves the route exists:
  assert.ok(r.status === 401 || r.status === 422, `unexpected status ${r.status}`);
  // A white-label variant path → 404 (no such route registered):
  const r2 = await fetch(`${base}/api/login/some-clinic`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "", password: "" }),
  });
  assert.equal(r2.status, 404, "white-label /login/:x route should not exist");
});
