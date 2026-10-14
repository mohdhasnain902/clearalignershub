// Phase 4 Step 2 — resource CRUD parity tests (roles, permissions, teams,
// sub-clients, users). Covers: envelope, paginator, 401/403/404/422 contracts,
// soft-delete exclusion, unique validation, M2M links, search/sort, self-delete
// guard, and the /roles top-level `role` quirk. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { createApp } from "../src/index.js";

const ADMIN = { username: "p4admin", email: "p4admin@example.com", password: "Admin-Pass-77" };
const LIMITED = { username: "p4limited", email: "p4limited@example.com", password: "Limited-Pass-7" };
const P4 = "p4"; // prefix for all fixture rows (cleanup in after)

let server: import("node:http").Server;
let base: string;
let adminToken = "";
let limitedToken = "";
let limitedUserId = 0;

async function createUser(u: { username: string; email: string; password: string }) {
  return prisma.user.create({
    data: {
      username: u.username,
      email: u.email,
      passwordHash: await bcrypt.hash(u.password, 10),
      firstName: "Phase",
      lastName: "Four",
      fullName: "Phase Four",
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
      ...(init.body && !(init.body instanceof FormData)
        ? { "content-type": "application/json" }
        : {}),
    },
  });
}

const j = (r: Response) => r.json();

// Idempotent fixture wipe: FK order is SubClient→UserTeam→UserRole→User, then
// Role/Team. Also used at start so a previously-crashed run can't block reruns.
async function wipeFixtures() {
  const users = await prisma.user.findMany({ where: { username: { startsWith: P4 } } });
  const ids = users.map((u) => u.id);
  await prisma.subClient.deleteMany({ where: { name: { startsWith: P4 } } });
  if (ids.length) {
    await prisma.userRole.deleteMany({ where: { userId: { in: ids } } });
    await prisma.userTeam.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.role.deleteMany({ where: { name: { startsWith: P4 } } });
  await prisma.team.deleteMany({ where: { name: { startsWith: P4 } } });
}

test.before(async () => {
  await wipeFixtures();
  const [admin, limited] = await Promise.all([createUser(ADMIN), createUser(LIMITED)]);
  limitedUserId = limited.id;
  const [superAdmin, caseSubmission] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { name: "super_admin" } }),
    prisma.role.findUniqueOrThrow({ where: { name: "case_submission" } }),
  ]);
  await prisma.userRole.createMany({
    data: [
      { userId: admin.id, roleId: superAdmin.id },
      { userId: limited.id, roleId: caseSubmission.id },
    ],
  });
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, resolve);
  });
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  adminToken = await login(ADMIN.email, ADMIN.password);
  limitedToken = await login(LIMITED.email, LIMITED.password);
});

test.after(async () => {
  await wipeFixtures();
  // fetch's keep-alive pool would otherwise block close() forever (undici holds
  // idle sockets open) — destroy them explicitly.
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) =>
    server.close((e) => (e ? reject(e) : resolve()))
  );
});

// ---- auth gates -------------------------------------------------------------
test("401: no token on /roles → envelope 401", async () => {
  const r = await call(null, "/api/roles");
  assert.equal(r.status, 401);
  const b = await j(r);
  assert.deepEqual(Object.keys(b).sort(), ["data", "message", "status"]);
  assert.equal(b.message, "Unauthenticated.");
  assert.equal(b.data, null);
});

test("403: case_submission on /roles (no roles-list) → 403 standard message", async () => {
  const r = await call(limitedToken, "/api/roles");
  assert.equal(r.status, 403);
  const b = await j(r);
  assert.equal(b.message, "This action is unauthorized.");
  assert.equal(b.status, 403);
});

test("403: case_submission has users-list but NOT users-store/detail", async () => {
  const list = await call(limitedToken, "/api/users");
  assert.equal(list.status, 200, "case_submission must be able to list users");
  const store = await call(limitedToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({ username: "x", email: "x@x.co", password: "12345678", first_name: "a", last_name: "b" }),
  });
  assert.equal(store.status, 403);
  const detail = await call(limitedToken, "/api/users/1");
  assert.equal(detail.status, 403);
});

test("403: case_submission on team assign (teams-assings-to-users absent)", async () => {
  const r = await call(limitedToken, "/api/team/assign-teams", {
    method: "POST",
    body: JSON.stringify({ user_id: 1, team_ids: [1] }),
  });
  assert.equal(r.status, 403);
  const b = await j(r);
  assert.equal(b.message, "This action is unauthorized.");
});

// ---- roles happy path -------------------------------------------------------
test("roles: list paginator shape + top-level `role` quirk + seeded rows", async () => {
  const b = await j(await call(adminToken, "/api/roles?current_page=1&paginate=yes"));
  assert.equal(b.status, 200);
  assert.equal(b.role, "super_admin"); // recon §5.4 quirk
  const p = b.data;
  for (const k of [
    "current_page", "data", "first_page_url", "from", "last_page", "last_page_url",
    "links", "next_page_url", "path", "per_page", "prev_page_url", "to", "total",
  ]) {
    assert.ok(k in p, `paginator missing ${k}`);
  }
  assert.ok(p.data.length >= 7, "seeded roles present");
  const role = p.data.find((r: any) => r.name === "super_admin");
  assert.ok(role);
  for (const k of ["id", "guid", "name", "guard_name", "created_at", "updated_at", "deleted_at"]) {
    assert.ok(k in role, `role row missing ${k}`);
  }
  assert.equal(role.guard_name, "web");
  assert.equal(role.deleted_at, null);
});

let createdRoleGuid = "";
let createdRoleId = 0;

test("roles: store → shape; duplicate → 422; detail by guid and id", async () => {
  const r = await call(adminToken, "/api/roles/store", {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-role`, guard_name: "web" }),
  });
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.equal(b.data.name, `${P4}-role`);
  createdRoleGuid = b.data.guid;
  createdRoleId = b.data.id;

  const dupe = await call(adminToken, "/api/roles/store", {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-role` }),
  });
  assert.equal(dupe.status, 422);
  assert.equal((await j(dupe)).message, "The name has already been taken.");

  const byGuid = await call(adminToken, `/api/roles/${createdRoleGuid}`);
  assert.equal(byGuid.status, 200);
  const byId = await call(adminToken, `/api/roles/${createdRoleId}`);
  assert.equal(byId.status, 200);
  assert.equal((await j(byId)).data.guid, createdRoleGuid);

  const missing = await call(adminToken, "/api/roles/999999999");
  assert.equal(missing.status, 404);
});

test("roles: update/:id → 200; delete → 404 after; excluded from list", async () => {
  const u = await call(adminToken, `/api/roles/update/${createdRoleId}`, {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-role-renamed` }),
  });
  assert.equal(u.status, 200);
  assert.equal((await j(u)).data.name, `${P4}-role-renamed`);

  const d = await call(adminToken, `/api/roles/${createdRoleGuid}`, { method: "DELETE" });
  assert.equal(d.status, 200);

  const after = await call(adminToken, `/api/roles/${createdRoleGuid}`);
  assert.equal(after.status, 404, "soft-deleted row must 404");

  const list = await j(await call(adminToken, "/api/roles?per_page=100"));
  assert.ok(!list.data.data.some((r: any) => r.id === createdRoleId), "excluded from list");
});

// ---- permissions ------------------------------------------------------------
test("permissions: list rows carry created_at/updated_at (§5.4)", async () => {
  const b = await j(await call(adminToken, "/api/permissions?per_page=100"));
  assert.equal(b.status, 200);
  assert.equal(b.data.total, 80, "seeded permission count");
  const row = b.data.data[0];
  for (const k of ["id", "guid", "name", "guard_name", "created_at", "updated_at", "deleted_at"]) {
    assert.ok(k in row, `permission row missing ${k}`);
  }
  assert.ok(row.created_at && row.updated_at, "timestamps must be non-null after backfill");
  const detail = await call(adminToken, `/api/permissions/${row.guid}`);
  assert.equal(detail.status, 200);
});

// ---- teams + membership extras ---------------------------------------------
let teamGuid = "";
let teamId = 0;

test("teams: store → get-teams-detail shows assigned user → remove → empty", async () => {
  const r = await call(adminToken, "/api/teams/store", {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-team`, status: 1 }),
  });
  assert.equal(r.status, 200);
  const body = await j(r);
  // §5.4 exact key set (no deleted_at on Team rows)
  assert.deepEqual(Object.keys(body.data).sort(), [
    "created_at", "created_by", "guid", "id", "logo", "name", "status", "updated_at",
  ]);
  assert.equal(body.data.created_by > 0, true, "created_by stamped from auth");
  teamGuid = body.data.guid;
  teamId = body.data.id;

  const assign = await call(adminToken, "/api/team/assign-teams", {
    method: "POST",
    body: JSON.stringify({ user_id: limitedUserId, team_ids: [teamId] }),
  });
  assert.equal(assign.status, 200);

  const detail = await j(await call(adminToken, `/api/team/get-teams-detail/${teamGuid}`));
  assert.equal(detail.data.id, teamId);
  assert.equal(detail.data.users.length, 1);
  assert.equal(detail.data.users[0].id, limitedUserId);

  const remove = await call(adminToken, "/api/team/remove-teams", {
    method: "POST",
    body: JSON.stringify({ user_id: limitedUserId, team_ids: [teamId] }),
  });
  assert.equal(remove.status, 200);
  const after = await j(await call(adminToken, `/api/team/get-teams-detail/${teamId}`));
  assert.equal(after.data.users.length, 0);
});

test("teams: assign with unknown user → 404; bad body → 422", async () => {
  const notFound = await call(adminToken, "/api/team/assign-teams", {
    method: "POST",
    body: JSON.stringify({ user_id: 999999999, team_ids: [teamId] }),
  });
  assert.equal(notFound.status, 404);
  const bad = await call(adminToken, "/api/team/assign-teams", {
    method: "POST",
    body: JSON.stringify({ user_id: limitedUserId, team_ids: [] }),
  });
  assert.equal(bad.status, 422);
});

// ---- sub-clients ------------------------------------------------------------
test("sub-clients: store requires client_id (422); happy path list+detail", async () => {
  const missing = await call(adminToken, "/api/sub-clients/store", {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-sub` }),
  });
  assert.equal(missing.status, 422);

  const okRes = await call(adminToken, "/api/sub-clients/store", {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-sub`, client_id: limitedUserId, status: 1 }),
  });
  assert.equal(okRes.status, 200);
  const row = (await j(okRes)).data;
  assert.equal(row.client_id, limitedUserId);

  const list = await j(await call(adminToken, "/api/sub-clients?per_page=100"));
  assert.ok(list.data.data.some((s: any) => s.guid === row.guid));
  const detail = await call(adminToken, `/api/sub-clients/${row.guid}`);
  assert.equal(detail.status, 200);
});

// ---- users ------------------------------------------------------------------
let newUserGuid = "";
let newUserId = 0;

test("users: store validations (dupe user/email, short password) + happy path", async () => {
  const short = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}u1`, email: `${P4}u1@example.com`, password: "short",
      first_name: "New", last_name: "User",
    }),
  });
  assert.equal(short.status, 422);

  const dupU = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: ADMIN.username, email: `${P4}other@example.com`, password: "Valid-Pass-9",
      first_name: "D", last_name: "U",
    }),
  });
  assert.equal(dupU.status, 422);
  assert.equal((await j(dupU)).message, "The username has already been taken.");

  const dupE = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}u2`, email: ADMIN.email, password: "Valid-Pass-9",
      first_name: "D", last_name: "E",
    }),
  });
  assert.equal(dupE.status, 422);
  assert.equal((await j(dupE)).message, "The email has already been taken.");

  const planner = await prisma.role.findUniqueOrThrow({ where: { name: "treatment_planner" } });
  const r = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}u1`, email: `${P4}u1@example.com`, password: "Valid-Pass-9",
      first_name: "Crud", last_name: "Tester", roles: [planner.id],
    }),
  });
  assert.equal(r.status, 200);
  const body = await j(r);
  assert.equal(body.data.role_name, "treatment_planner");
  assert.ok(Array.isArray(body.data.permissions) && body.data.permissions.length > 0);
  assert.ok("cases_count" in body.data, "§5.3 count fields present");
  newUserGuid = body.data.guid;
  newUserId = body.data.id;
});

test("users: detail shape, search filter, sort, update roles → role_name null", async () => {
  const detail = await j(await call(adminToken, `/api/users/${newUserGuid}`));
  for (const k of ["username", "full_name", "role_name", "permissions", "roles", "teams", "cases_count", "device_token"]) {
    assert.ok(k in detail.data, `detail missing ${k}`);
  }
  assert.equal(detail.data.device_token, null, "parity key (no column)");

  const byId = await call(adminToken, `/api/users/${newUserId}`);
  assert.equal(byId.status, 200);

  const search = await j(await call(adminToken, `/api/users?search=${P4}u1`));
  assert.ok(search.data.data.every((u: any) => u.email.includes(P4)));
  assert.ok(search.data.data.some((u: any) => u.email === `${P4}u1@example.com`));

  const sorted = await call(adminToken, "/api/users?sort_by=first_name&order=desc");
  assert.equal(sorted.status, 200);

  // Remove the role → role_name becomes null (roles[] sent = replace semantics)
  const up = await call(adminToken, `/api/users/update/${newUserId}`, {
    method: "POST",
    body: JSON.stringify({ roles: [], teams: [] }),
  });
  assert.equal(up.status, 200);
  assert.equal((await j(up)).data.role_name, null);
});

test("users: paginator beyond last page → empty data, no 500", async () => {
  const b = await j(await call(adminToken, "/api/users?current_page=99999"));
  assert.equal(b.status, 200);
  assert.deepEqual(b.data.data, []);
  assert.equal(b.data.current_page, 99999);
});

test("users: self-delete blocked (422); other user deleted → 404 after", async () => {
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN.email } });
  const self = await call(adminToken, `/api/users/${admin.id}`, { method: "DELETE" });
  assert.equal(self.status, 422);
  assert.equal((await j(self)).message, "You cannot delete your own account.");

  const other = await call(adminToken, `/api/users/${newUserGuid}`, { method: "DELETE" });
  assert.equal(other.status, 200);
  const after = await call(adminToken, `/api/users/${newUserGuid}`);
  assert.equal(after.status, 404);
});
