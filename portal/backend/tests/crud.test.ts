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
    await prisma.userPermission.deleteMany({ where: { userId: { in: ids } } });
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
  assert.equal(role.guard_name, "api"); // live portal guard (recon 2026-10-21)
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

// ---- unique check spans soft-deleted rows ----------------------------------
// Regression: assertUnique filtered deletedAt:null while the DB @unique does
// not → a deleted-held value passed the check then 500'd on P2002 (active
// dupe = 422, deleted dupe = 500). See
// docs/regression-unique-check-soft-deleted-rows.md.
test("unique check spans soft-deleted rows: role name / user reuse → 422 not 500", async () => {
  // role: create → soft-delete → recreate same name
  const cr = await call(adminToken, "/api/roles/store", {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-soft-role`, guard_name: "web" }),
  });
  assert.equal(cr.status, 200);
  const rg = (await j(cr)).data.guid;
  const rd = await call(adminToken, `/api/roles/${rg}`, { method: "DELETE" });
  assert.equal(rd.status, 200);
  const again = await call(adminToken, "/api/roles/store", {
    method: "POST",
    body: JSON.stringify({ name: `${P4}-soft-role`, guard_name: "web" }),
  });
  assert.equal(again.status, 422, "soft-deleted role name must still be taken");
  assert.equal((await j(again)).message, "The name has already been taken.");

  // user: create → soft-delete → recreate same username+email
  const u0 = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}softu`, email: `${P4}softu@example.com`, password: "Valid-Pass-9",
      first_name: "S", last_name: "F",
    }),
  });
  assert.equal(u0.status, 200);
  const ug = (await j(u0)).data.guid;
  const ud = await call(adminToken, `/api/users/${ug}`, { method: "DELETE" });
  assert.equal(ud.status, 200);
  const uAgain = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}softu`, email: `${P4}softu@example.com`, password: "Valid-Pass-9",
      first_name: "S", last_name: "F",
    }),
  });
  assert.equal(uAgain.status, 422, "soft-deleted username must still be taken");
  assert.equal((await j(uAgain)).message, "The username has already been taken.");
});

// ---- §10 list parity: generic search / sort (T1) ----------------------------
// crudRouter's list must honour `search` (case-insensitive contains over the
// group's label column) and whitelisted `sort_by`/`order`, falling back to
// id asc on an unknown key instead of 500-ing (B1–B2).
test("generic list: search filters by name (case-insensitive); miss → 200/0", async () => {
  const hit = await j(await call(adminToken, "/api/roles?search=SUPER_"));
  assert.equal(hit.status, 200);
  assert.ok(hit.data.data.length >= 1, "expected seeded super_admin role");
  // every returned row actually contains the needle — proves the list is
  // filtered, not an unfiltered page with a matching row by luck
  assert.ok(
    hit.data.data.every((r: any) => r.name.toLowerCase().includes("super_")),
    "search must filter rows server-side"
  );

  const miss = await j(await call(adminToken, "/api/roles?search=zzz-no-such-role-zzz"));
  assert.equal(miss.status, 200);
  assert.equal(miss.data.total, 0, "count() must be filtered too");
  assert.deepEqual(miss.data.data, []);
});

test("generic list: sort_by=id&order=desc honored; unknown key → id asc (no 500)", async () => {
  const desc = await j(await call(adminToken, "/api/roles?sort_by=id&order=desc&per_page=100"));
  assert.equal(desc.status, 200);
  const ids = desc.data.data.map((r: any) => r.id);
  assert.ok(ids.length >= 2, "need ≥2 roles to observe ordering");
  for (let i = 1; i < ids.length; i++) {
    assert.ok(ids[i] <= ids[i - 1], `desc violated at ${i}: ${ids[i - 1]} → ${ids[i]}`);
  }

  // `guard_name` IS whitelisted for roles (§10 sortFields) and all rows tie at
  // "web" (unstable order) — probe a truly unknown key for the fallback path.
  const bad = await j(await call(adminToken, "/api/roles?sort_by=ghost_column&order=desc&per_page=100"));
  assert.equal(bad.status, 200, "unknown sort key must not 500");
  const fb = bad.data.data.map((r: any) => r.id);
  for (let i = 1; i < fb.length; i++) {
    assert.ok(fb[i] >= fb[i - 1], `fallback violated at ${i}: ${fb[i - 1]} → ${fb[i]}`);
  }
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

// ---- P4c: direct per-user permission grants (UserPermission) ----------------
// Contract: permissions[] on store/update is a slug list replaced wholesale;
// GET permissions = role-union ∪ direct; unknown slug → 422 with NO side effects.
test("P4c: store with direct grants → GET union = role ∪ direct; unknown slug → 422, no orphan", async () => {
  // unknown slug on store → 422 BEFORE the user row exists (resolve-first ordering)
  const bad = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}perm-bad`, email: `${P4}perm-bad@example.com`, password: "Valid-Pass-9",
      first_name: "Bad", last_name: "Slug", permissions: ["not-a-real-slug"],
    }),
  });
  assert.equal(bad.status, 422);
  assert.equal((await j(bad)).message, "Unknown permission: not-a-real-slug");
  assert.equal(
    await prisma.user.count({ where: { username: `${P4}perm-bad` } }),
    0,
    "no orphan user after unknown-slug 422"
  );

  // valid store: role treatment_planner (has patient-cases-*) + 2 direct users-* grants
  const planner = await prisma.role.findUniqueOrThrow({ where: { name: "treatment_planner" } });
  const r = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}perm-ok`, email: `${P4}perm-ok@example.com`, password: "Valid-Pass-9",
      first_name: "Perm", last_name: "Grantee",
      roles: [planner.id],
      permissions: ["users-list", "users-store"],
    }),
  });
  assert.equal(r.status, 200);
  const created = (await j(r)).data;
  assert.ok(
    created.permissions.includes("patient-cases-list"),
    "role-inherited slug present (B1 union)"
  );
  assert.ok(created.permissions.includes("users-list") && created.permissions.includes("users-store"),
    "direct grants present");
});

test("P4c: update replace semantics + omit = untouched + unknown = 422 no-op", async () => {
  const target = await prisma.user.findUniqueOrThrow({ where: { username: `${P4}perm-ok` } });

  // replace: drop users-store, add approvals-list → old gone, kept/new present
  const rep = await call(adminToken, `/api/users/update/${target.id}`, {
    method: "POST",
    body: JSON.stringify({ permissions: ["users-list", "pending-approvals-list"] }),
  });
  assert.equal(rep.status, 200);
  const after = (await j(rep)).data;
  assert.ok(after.permissions.includes("pending-approvals-list"));
  assert.ok(after.permissions.includes("users-list"));
  assert.ok(!after.permissions.includes("users-store"), "replaced grant gone");
  assert.ok(after.permissions.includes("patient-cases-list"), "role-union still present");

  // omit permissions key → direct grants untouched
  const noop = await call(adminToken, `/api/users/update/${target.id}`, {
    method: "POST",
    body: JSON.stringify({ first_name: "Perm2" }),
  });
  assert.equal(noop.status, 200);
  const rows = await prisma.userPermission.count({ where: { userId: target.id } });
  assert.equal(rows, 2, "omit key = leave direct grants");

  // unknown slug → 422 and prior grants intact (resolve-before-write)
  const bad = await call(adminToken, `/api/users/update/${target.id}`, {
    method: "POST",
    body: JSON.stringify({ permissions: ["bogus-slug"] }),
  });
  assert.equal(bad.status, 422);
  assert.equal((await j(bad)).message, "Unknown permission: bogus-slug");
  assert.equal(
    await prisma.userPermission.count({ where: { userId: target.id } }),
    2,
    "failed update left grants untouched"
  );
});

// userFilters ORs username / first / last / email (recon §4.3) — pin that the
// username column is hit independently of email, which the test above can't
// distinguish (its needle sits in BOTH columns).
test("users: search hits username column independently of email/name", async () => {
  const r = await call(adminToken, "/api/users/store", {
    method: "POST",
    body: JSON.stringify({
      username: `${P4}nameonly`,
      email: `${P4}unrelated@example.com`,
      password: "Valid-Pass-9",
      first_name: "Plain",
      last_name: "Body",
    }),
  });
  assert.equal(r.status, 200);

  // needle lives ONLY in username (email/first/last don't contain it)
  const byUser = await j(await call(adminToken, `/api/users?search=${P4}nameonly`));
  assert.deepEqual(
    byUser.data.data.map((u: any) => u.username),
    [`${P4}nameonly`],
    "username column not searched"
  );

  // needle lives ONLY in email → the two columns are searched independently
  const byMail = await j(await call(adminToken, `/api/users?search=${P4}unrelated`));
  assert.deepEqual(
    byMail.data.data.map((u: any) => u.username),
    [`${P4}nameonly`],
    "email column not searched"
  );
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
