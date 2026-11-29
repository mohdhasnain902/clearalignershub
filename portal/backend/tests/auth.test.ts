// Phase 2 auth tests — node:test + fetch against an ephemeral-port server.
// Run: npm test  (node --import tsx --test tests/*.test.ts)
import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { resetLoginRateLimiter } from "../src/lib/rateLimit.js";
import { createApp } from "../src/index.js";

// ---- setup -----------------------------------------------------------------
const USER = {
  username: "p2testuser",
  email: "p2test@example.com",
  password: "Correct-Horse-1",
};
const RL_USER = {
  username: "p2ratelimit",
  email: "p2rl@example.com",
  password: "Whatever-99",
};
const INACTIVE_USER = {
  username: "p2inactive",
  email: "p2inactive@example.com",
  password: "Nope-Nope-1",
};

let server: import("node:http").Server;
let base: string;
let userId = 0;
let rlUserId = 0;
let inactiveUserId = 0;

async function createUser(u: { username: string; email: string; password: string }, active = 1) {
  const passwordHash = await bcrypt.hash(u.password, 10);
  return prisma.user.create({
    data: {
      username: u.username,
      email: u.email,
      passwordHash,
      firstName: "Phase",
      lastName: "Two",
      fullName: "Phase Two",
      is_active: active,
    },
  });
}

async function login(email: string, password: string) {
  const r = await fetch(`${base}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return { status: r.status, body: await r.json() };
}

function authed(token: string, path: string, init: RequestInit = {}) {
  return fetch(`${base}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
}

test.before(async () => {
  resetLoginRateLimiter();
  const [u, rl, inact] = await Promise.all([
    createUser(USER, 1),
    createUser(RL_USER, 1),
    createUser(INACTIVE_USER, 0),
  ]);
  userId = u.id;
  rlUserId = rl.id;
  inactiveUserId = inact.id;

  // Bind super_admin (seeded in Phase 1) → 80 permission slugs on bootstrap
  const role = await prisma.role.findUnique({ where: { name: "super_admin" } });
  assert.ok(role, "super_admin role must exist (Phase 1 seed)");
  await prisma.userRole.create({ data: { userId, roleId: role.id } });

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address() as { port: number };
  base = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  await new Promise((r) => server.close(r));
  await prisma.userRole.deleteMany({
    where: { userId: { in: [userId, rlUserId, inactiveUserId] } },
  });
  await prisma.user.deleteMany({
    where: { id: { in: [userId, rlUserId, inactiveUserId] } },
  });
  await prisma.$disconnect();
});

// ---- health ---------------------------------------------------------------
test("health returns db:true", async () => {
  const r = await fetch(`${base}/api/health`);
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(b.db, true);
});

// ---- login ----------------------------------------------------------------
test("login success by email returns envelope + token", async () => {
  const { status, body } = await login(USER.email, USER.password);
  assert.equal(status, 200);
  assert.equal(body.status, 200);
  assert.equal(typeof body.data.token, "string");
  assert.equal(body.message, "Login successful");
});

test("login accepts username as identifier", async () => {
  const { status, body } = await login(USER.username, USER.password);
  assert.equal(status, 200);
  assert.equal(typeof body.data.token, "string");
});

test("login unknown email → 401 same message (no enumeration)", async () => {
  const { status, body } = await login("nobody-here@example.com", "irrelevant");
  assert.equal(status, 401);
  assert.equal(body.message, "Invalid credentials");
});

test("login wrong password → 401 same message", async () => {
  const { status, body } = await login(USER.email, "Wrong password 1");
  assert.equal(status, 401);
  assert.equal(body.message, "Invalid credentials");
});

test("login missing fields → 422", async () => {
  const r = await fetch(`${base}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: USER.email }),
  });
  assert.equal(r.status, 422);
});

test("inactive user login → 401", async () => {
  const { status } = await login(INACTIVE_USER.email, INACTIVE_USER.password);
  assert.equal(status, 401);
});

// ---- bootstrap ------------------------------------------------------------
test("get_user_from_token without token → 401", async () => {
  const r = await fetch(`${base}/api/user/get_user_from_token`);
  assert.equal(r.status, 401);
  const b = await r.json();
  assert.equal(b.data, null);
});

test("get_user_from_token garbage token → 401", async () => {
  const r = await authed("not.a.jwt", "/api/user/get_user_from_token");
  assert.equal(r.status, 401);
});

test("bootstrap returns user + roles + 84 permissions + counts", async () => {
  const { body } = await login(USER.email, USER.password);
  const r = await authed(body.data.token, "/api/user/get_user_from_token");
  assert.equal(r.status, 200);
  const b = await r.json();
  const u = b.data;
  assert.equal(u.username, USER.username);
  assert.equal(u.email, USER.email);
  assert.equal(u.is_active, 1);
  assert.ok(Array.isArray(u.roles) && u.roles.includes("super_admin"));
  assert.equal(u.role_name, "super_admin"); // Story 1 (G5): primary role on bootstrap
  assert.equal(u.permissions.length, 84); // 80 + F-06 workflow gates
  // count fields present (§5.3). User-scoped counts → 0 (fresh fixture user);
  // cases_count / cases_N_count are GLOBAL (userJson.ts — dashboard tile math),
  // so assert parity against the live DB instead of a hard 0: the dev DB
  // carries the S5 seed fixtures (seed-cases-s5.ts, S5-001..012) since 2026-10-15.
  const totalCases = await prisma.patientCase.count({ where: { deletedAt: null } });
  const totalStatus1 = await prisma.patientCase.count({ where: { status: 1 } });
  assert.equal(u.created_user_cases_count, 0);
  assert.equal(u.cases_count, totalCases);
  assert.equal(u.notifications_count, 0);
  assert.equal(u.cases_1_count, totalStatus1);
  assert.equal(u.device_token, null);
  assert.equal(typeof u.created_at, "string");
});

// ---- password update ------------------------------------------------------
test("password update wrong current → 422", async () => {
  const { body } = await login(USER.email, USER.password);
  const r = await authed(body.data.token, "/api/password/update", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      current_password: "not-my-password",
      password: "New-Pass-12345",
      password_confirmation: "New-Pass-12345",
    }),
  });
  assert.equal(r.status, 422);
  const b = await r.json();
  assert.equal(b.message, "Current password is incorrect");
});

test("password update confirmation mismatch → 422", async () => {
  const { body } = await login(USER.email, USER.password);
  const r = await authed(body.data.token, "/api/password/update", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      current_password: USER.password,
      password: "New-Pass-12345",
      password_confirmation: "Different-12345",
    }),
  });
  assert.equal(r.status, 422);
});

test("password update success → old password rejected, new works", async () => {
  const { body } = await login(USER.email, USER.password);
  const r = await authed(body.data.token, "/api/password/update", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      current_password: USER.password,
      password: "Rotated-Pass-77",
      password_confirmation: "Rotated-Pass-77",
    }),
  });
  assert.equal(r.status, 200);
  const old = await login(USER.email, USER.password);
  assert.equal(old.status, 401);
  const neu = await login(USER.email, "Rotated-Pass-77");
  assert.equal(neu.status, 200);
});

test("alias /user/password-update works (D4)", async () => {
  const { body } = await login(USER.email, "Rotated-Pass-77");
  const r = await authed(body.data.token, "/api/user/password-update", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      current_password: "Rotated-Pass-77",
      password: "Rotated-Pass-88",
      password_confirmation: "Rotated-Pass-88",
    }),
  });
  assert.equal(r.status, 200);
  const again = await login(USER.email, "Rotated-Pass-88");
  assert.equal(again.status, 200);
});

// ---- profile pic ----------------------------------------------------------
test("profile-pic no file → 422", async () => {
  const { body } = await login(USER.email, "Rotated-Pass-88");
  const r = await authed(body.data.token, "/api/user/profile-pic-update", { method: "POST" });
  assert.equal(r.status, 422);
});

test("profile-pic non-image → 422", async () => {
  const { body } = await login(USER.email, "Rotated-Pass-88");
  const fd = new FormData();
  fd.append("profile_pic", new Blob(["not an image"], { type: "text/plain" }), "evil.txt");
  const r = await authed(body.data.token, "/api/user/profile-pic-update", {
    method: "POST",
    body: fd,
  });
  assert.equal(r.status, 422);
});

test("profile-pic upload png → 200, profile_pic set", async () => {
  const { body } = await login(USER.email, "Rotated-Pass-88");
  // 1×1 transparent PNG
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
  );
  const fd = new FormData();
  fd.append("profile_pic", new Blob([png], { type: "image/png" }), "pic.png");
  const r = await authed(body.data.token, "/api/user/profile-pic-update", {
    method: "POST",
    body: fd,
  });
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.ok(b.data.profile_pic?.endsWith(".png"));
  // persisted
  const row = await prisma.user.findUnique({ where: { id: userId } });
  assert.equal(row?.profilePic, b.data.profile_pic);
});

// ---- rate limit (D8) ------------------------------------------------------
test("D8: 5 failures then 6th attempt → 429 even with correct password", async () => {
  resetLoginRateLimiter();
  for (let i = 0; i < 5; i++) {
    const { status } = await login(RL_USER.email, "definitely-wrong");
    assert.equal(status, 401, `attempt ${i + 1} should be 401`);
  }
  const blocked = await login(RL_USER.email, RL_USER.password); // correct password
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /Too many login attempts/);
});

test("rate limiter reset clears the block", async () => {
  resetLoginRateLimiter();
  const { status } = await login(RL_USER.email, RL_USER.password);
  assert.equal(status, 200);
});

// ---- F-20: token revocation ----------------------------------------------
test("F-20: password change revokes every previously issued token", async () => {
  const first = await login(USER.email, "Rotated-Pass-88");
  const second = await login(USER.email, "Rotated-Pass-88");
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);

  const change = await authed(first.body.data.token, "/api/password/update", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      current_password: "Rotated-Pass-88",
      password: "Revoked-Pass-99",
      password_confirmation: "Revoked-Pass-99",
    }),
  });
  assert.equal(change.status, 200);

  // Both the token that made the change and the other live session are dead.
  for (const token of [first.body.data.token, second.body.data.token]) {
    const r = await authed(token, "/api/user/get_user_from_token");
    assert.equal(r.status, 401, "pre-change token must be rejected");
  }

  const neu = await login(USER.email, "Revoked-Pass-99");
  assert.equal(neu.status, 200);
  const fresh = await authed(neu.body.data.token, "/api/user/get_user_from_token");
  assert.equal(fresh.status, 200);

  // Restore the password the later cases expect; re-running stays idempotent.
  const restore = await authed(neu.body.data.token, "/api/password/update", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      current_password: "Revoked-Pass-99",
      password: "Rotated-Pass-88",
      password_confirmation: "Rotated-Pass-88",
    }),
  });
  assert.equal(restore.status, 200);
});
