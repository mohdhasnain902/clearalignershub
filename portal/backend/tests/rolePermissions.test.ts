// 2026-10-20 extension tests — role↔permission assignment (rolesExtrasRouter)
// + permission-derived stage visibility (STATUS_PERM_SCOPE / statusesVisibleTo
// wired through caseScope). NOT casesportal parity; plan-approved scope.
// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { createApp } from "../src/index.js";
import { statusesVisibleTo, STATUS_PERM_SCOPE } from "../src/lib/statusMachine.js";

const RP = "rp"; // fixture prefix (wipe in before/after)
const ADMIN = { username: "rpadmin", email: "rpadmin@example.com", password: "RpAdmin-Pass-9" };
// Stage role holds ONLY ready-for-qa → visibility must be [1,2,5,6]+archive.
const STAGE = { username: "rpstage", email: "rpstage@example.com", password: "RpStage-Pass-9" };
// Empty role holds NO perms → sees nothing.
const EMPTY = { username: "rpempty", email: "rpempty@example.com", password: "RpEmpty-Pass-9" };

let server: import("node:http").Server;
let base: string;
let adminToken = "";
let stageToken = "";
let emptyToken = "";
let stageRoleId = 0;
let emptyRoleId = 0;
let readyForQaPermId = 0;
let updateCaseInfoPermId = 0;
let listPermId = 0;
let detailPermId = 0;
let updatePermId = 0;
let caseIds: number[] = [];

async function createUser(u: { username: string; email: string; password: string }) {
  return prisma.user.create({
    data: {
      username: u.username,
      email: u.email,
      passwordHash: await bcrypt.hash(u.password, 10),
      firstName: "Role",
      lastName: "Perm",
      fullName: "Role Perm",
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

function call(token: string | null, path: string, init: RequestInit = {}) {
  return fetch(`${base}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.body && !(init.body instanceof FormData) ? { "content-type": "application/json" } : {}),
    },
  });
}

const j = (r: Response) => r.json();

async function wipeFixtures() {
  const users = await prisma.user.findMany({ where: { username: { startsWith: RP } } });
  const ids = users.map((u) => u.id);
  // Cases FIRST — PatientCase_createdBy_fkey is RESTRICT; a crashed prior run
  // leaves cases that would block the user delete below.
  await prisma.patientCase.deleteMany({
    where: { OR: [{ createdBy: { in: ids } }, { name: { startsWith: "RP " } }] },
  });
  caseIds = [];
  if (ids.length) {
    await prisma.userRole.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  // Roles LAST, after their pivot rows. Fetch by NAME (tracked ids are 0 on a
  // crashed-run before-hook wipe) so leftover RolePermission rows can't block
  // the RESTRICT delete.
  const roles = await prisma.role.findMany({ where: { name: { startsWith: RP } } });
  const roleIds = roles.map((r) => r.id);
  if (roleIds.length) {
    await prisma.rolePermission.deleteMany({ where: { roleId: { in: roleIds } } });
  }
  await prisma.role.deleteMany({ where: { name: { startsWith: RP } } });
}

test.before(async () => {
  // Clean up any leftovers from a crashed run FIRST (roles may still hold the
  // pivot rows), then build.
  stageRoleId = 0;
  emptyRoleId = 0;
  await wipeFixtures();

  const [admin, stage, empty] = await Promise.all([createUser(ADMIN), createUser(STAGE), createUser(EMPTY)]);
  const superAdmin = await prisma.role.findUniqueOrThrow({ where: { name: "super_admin" } });
  const [stageRole, emptyRole] = await Promise.all([
    prisma.role.create({ data: { name: `${RP}_stage`, guardName: "web" } }),
    prisma.role.create({ data: { name: `${RP}_empty`, guardName: "web" } }),
  ]);
  stageRoleId = stageRole.id;
  emptyRoleId = emptyRole.id;
  const [rfq, uci, pl, pd, pu] = await Promise.all([
    prisma.permission.findUniqueOrThrow({ where: { name: "ready-for-qa" } }),
    prisma.permission.findUniqueOrThrow({ where: { name: "update-case-info" } }),
    prisma.permission.findUniqueOrThrow({ where: { name: "patient-cases-list" } }),
    prisma.permission.findUniqueOrThrow({ where: { name: "patient-cases-detail" } }),
    prisma.permission.findUniqueOrThrow({ where: { name: "patient-cases-update" } }),
  ]);
  readyForQaPermId = rfq.id;
  updateCaseInfoPermId = uci.id;
  listPermId = pl.id;
  detailPermId = pd.id;
  updatePermId = pu.id;
  await prisma.rolePermission.createMany({
    data: [{ roleId: stageRole.id, permissionId: rfq.id }],
  });
  await prisma.userRole.createMany({
    data: [
      { userId: admin.id, roleId: superAdmin.id },
      { userId: stage.id, roleId: stageRole.id },
      { userId: empty.id, roleId: emptyRole.id },
    ],
  });

  // Two cases for visibility: status 1 (visible to stage) + status 7 (not).
  const [c1, c7] = await Promise.all([
    prisma.patientCase.create({ data: { createdBy: admin.id, name: "RP Intake Case", status: 1 } }),
    prisma.patientCase.create({ data: { createdBy: admin.id, name: "RP Ortho Case", status: 7 } }),
  ]);
  caseIds = [c1.id, c7.id];

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, resolve);
  });
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  adminToken = await login(ADMIN.email, ADMIN.password);
  stageToken = await login(STAGE.email, STAGE.password);
  emptyToken = await login(EMPTY.email, EMPTY.password);
});

test.after(async () => {
  await wipeFixtures();
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
});

// ---- pure: statusesVisibleTo ----------------------------------------------
test("statusesVisibleTo: super_admin / client / sub_client → null (no filter)", () => {
  assert.equal(statusesVisibleTo(["super_admin"], []), null);
  assert.equal(statusesVisibleTo(["client"], []), null);
  assert.equal(statusesVisibleTo(["sub_client"], ["ready-for-qa"]), null);
  assert.equal(statusesVisibleTo(["client", "quality_check"], []), null); // client branch wins
});

test("statusesVisibleTo: no mapped perms → []; archive NOT added", () => {
  assert.deepEqual(statusesVisibleTo(["case_submission"], []), []);
  assert.deepEqual(statusesVisibleTo(["case_submission"], ["patient-cases-list"]), []); // unmapped slug
});

test("statusesVisibleTo: ready-for-qa-only → [1,2,5,6]+18+19; union is a union", () => {
  assert.deepEqual(statusesVisibleTo(["quality_check"], ["ready-for-qa"]), [1, 2, 5, 6, 18, 19]);
  // update-case-info adds 4 (no dupes, archive still appended once)
  assert.deepEqual(statusesVisibleTo(["x"], ["ready-for-qa", "update-case-info"]), [1, 2, 4, 5, 6, 18, 19]);
});

test("STATUS_PERM_SCOPE: every mapped slug has statuses inside the enum + no 17", () => {
  const valid = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19]);
  for (const [slug, list] of Object.entries(STATUS_PERM_SCOPE)) {
    assert.ok(list.length > 0, `${slug} must be non-empty`);
    for (const s of list) assert.ok(valid.has(s), `${slug} contains invalid status ${s}`);
    assert.ok(!list.includes(17), `${slug} must not map dead status 17`);
  }
});

// ---- GET /roles/:id/permissions --------------------------------------------
test("roles-perms GET: super_admin sees attached rows (snake_case guard_name)", async () => {
  const r = await call(adminToken, `/api/roles/${stageRoleId}/permissions`);
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.equal(b.status, 200); // envelope is {message,data,status} — no `ok` key
  assert.equal(b.data.length, 1);
  assert.deepEqual(Object.keys(b.data[0]).sort(), ["guard_name", "id", "name"]);
  assert.equal(b.data[0].name, "ready-for-qa");
});

test("roles-perms GET: unknown role → 404; no token → 401; stage role → 403", async () => {
  assert.equal((await call(adminToken, "/api/roles/999999/permissions")).status, 404);
  assert.equal((await call(null, "/api/roles/1/permissions")).status, 401);
  // stage role lacks roles-detail (only ready-for-qa) → 403 standard message
  const r = await call(stageToken, `/api/roles/${emptyRoleId}/permissions`);
  assert.equal(r.status, 403);
  const b = await j(r);
  assert.equal(b.message, "This action is unauthorized.");
});

// ---- PUT /roles/:id/permissions --------------------------------------------
test("roles-perms PUT: replace set → 200 + persisted; GET reflects new set", async () => {
  const r = await call(adminToken, `/api/roles/${stageRoleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permission_ids: [readyForQaPermId, updateCaseInfoPermId] }),
  });
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.equal(b.data.length, 2);
  const names = b.data.map((p: any) => p.name).sort();
  assert.deepEqual(names, ["ready-for-qa", "update-case-info"]);

  const g = await j(await call(adminToken, `/api/roles/${stageRoleId}/permissions`));
  assert.equal(g.data.length, 2, "GET must reflect the replaced set");
});

test("roles-perms PUT: empty array clears; GET → []", async () => {
  const r = await call(adminToken, `/api/roles/${emptyRoleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permission_ids: [] }),
  });
  assert.equal(r.status, 200);
  assert.equal((await j(r)).data.length, 0);
  const g = await j(await call(adminToken, `/api/roles/${emptyRoleId}/permissions`));
  assert.equal(g.data.length, 0);
});

test("roles-perms PUT: unknown permission id → 422 + set unchanged (transactional)", async () => {
  // stage currently has 2 perms (ready-for-qa, update-case-info) from earlier test
  const r = await call(adminToken, `/api/roles/${stageRoleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permission_ids: [readyForQaPermId, 999999] }),
  });
  assert.equal(r.status, 422);
  const b = await j(r);
  assert.match(b.message, /do not exist/i);
  const g = await j(await call(adminToken, `/api/roles/${stageRoleId}/permissions`));
  assert.equal(g.data.length, 2, "failed PUT must not clear existing set");
});

test("roles-perms PUT: missing/malformed body → 422; unknown role → 404; stage → 403", async () => {
  const bad = await call(adminToken, `/api/roles/${stageRoleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permission_ids: ["x"] }),
  });
  assert.equal(bad.status, 422);
  const noBody = await call(adminToken, `/api/roles/${stageRoleId}/permissions`, { method: "PUT" });
  assert.equal(noBody.status, 422);
  const missing = await call(adminToken, "/api/roles/999999/permissions", {
    method: "PUT",
    body: JSON.stringify({ permission_ids: [] }),
  });
  assert.equal(missing.status, 404);
  const forbidden = await call(stageToken, `/api/roles/${emptyRoleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permission_ids: [readyForQaPermId] }),
  });
  assert.equal(forbidden.status, 403);
});

// ---- stage visibility (caseScope wiring) ------------------------------------
// Route gates run BEFORE scope (parity, unchanged): list/detail/update need
// patient-cases-{list,detail,update}. So visibility fixtures attach those AND
// the stage-mapping perm — proving scope filters AFTER the gate passes.
test("visibility list: stage role sees status-1 case, not status-7 (gate passes, scope filters)", async () => {
  await call(adminToken, `/api/roles/${stageRoleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permission_ids: [readyForQaPermId, listPermId, detailPermId, updatePermId] }),
  });
  const stage = await j(await call(stageToken, "/api/patient_cases?paginate=yes"));
  assert.equal(stage.status, 200);
  const names = stage.data.data.map((c: any) => c.name);
  assert.ok(names.includes("RP Intake Case"), `stage must see status-1 case, got: ${names}`);
  assert.ok(!names.includes("RP Ortho Case"), `stage must NOT see status-7 case, got: ${names}`);
});

test("visibility list: super_admin sees BOTH cases", async () => {
  const admin = await j(await call(adminToken, "/api/patient_cases?paginate=yes"));
  const names = admin.data.data.map((c: any) => c.name);
  assert.ok(names.includes("RP Intake Case"));
  assert.ok(names.includes("RP Ortho Case"));
});

test("visibility list: list-capable role with NO stage perms sees NOTHING", async () => {
  // Can pass the list gate but maps to no statuses → statusesVisibleTo([])=[].
  await call(adminToken, `/api/roles/${emptyRoleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permission_ids: [listPermId, detailPermId, updatePermId] }),
  });
  const b = await j(await call(emptyToken, "/api/patient_cases?paginate=yes"));
  assert.equal(b.status, 200);
  assert.equal(b.data.data.length, 0, "no stage perms → zero cases visible");
});

test("visibility detail: stage → status-1 200, status-7 404; empty → both 404", async () => {
  const cases = await prisma.patientCase.findMany({ where: { id: { in: caseIds } } });
  const intake = cases.find((c) => c.status === 1)!;
  const ortho = cases.find((c) => c.status === 7)!;
  assert.equal((await call(stageToken, `/api/patient_cases/${intake.guid}`)).status, 200);
  assert.equal((await call(stageToken, `/api/patient_cases/${ortho.guid}`)).status, 404);
  assert.equal((await call(emptyToken, `/api/patient_cases/${intake.guid}`)).status, 404);
  assert.equal((await call(adminToken, `/api/patient_cases/${ortho.guid}`)).status, 200);
});

test("visibility update gate: stage PUT status-7 case → 404 (status filter blocks write)", async () => {
  const ortho = await prisma.patientCase.findFirstOrThrow({ where: { id: caseIds[1] } });
  const r = await call(stageToken, `/api/patient_cases/update/${ortho.guid}`, {
    method: "POST",
    body: JSON.stringify({ name: "should not land" }),
  });
  assert.equal(r.status, 404);
  const fresh = await prisma.patientCase.findUniqueOrThrow({ where: { id: ortho.id } });
  assert.equal(fresh.name, "RP Ortho Case", "name must be untouched");
});
