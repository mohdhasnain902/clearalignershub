// Phase 4 Step 4 — dashboard, case plans, pending approvals, notifications
// parity tests (recon §5.7–5.10 + FRONTEND-PROMPT §8A/§8B). Fixtures prefix `q4b`.
// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { createApp } from "../src/index.js";
import { legacyRole, wipeLegacyRoles } from "./helpers/legacyRoles.js";

const Q4B = "q4b"; // fixture prefix
const ROLES = "p4r"; // T1: fixture roles holding the OLD default grants

const ADMIN = { username: "q4badmin", email: "q4badmin@example.com", password: "Q4bAdmin-Pass-9" };
const SUBMIT = { username: "q4bsubmit", email: "q4bsubmit@example.com", password: "Q4bSubmit-Pass-9" };
const PLANNER = { username: "q4bplanner", email: "q4bplanner@example.com", password: "Q4bPlanner-Pass" };
const CLIENT = { username: "q4bclient", email: "q4bclient@example.com", password: "Q4bClient-Pass-9" };
const NO_PERM = { username: "q4bnoperm", email: "q4bnoperm@example.com", password: "Q4bNoPerm-Pass-9" };

let server: import("node:http").Server;
let base: string;
let adminToken = "";
let submitToken = "";
let plannerToken = "";
let clientToken = "";
let noPermToken = "";
let adminId = 0;
let submitId = 0;
let caseGuid = "";
let caseId = 0;
let planId = 0;

async function createUser(u: { username: string; email: string; password: string }) {
  return prisma.user.create({
    data: {
      username: u.username,
      email: u.email,
      passwordHash: await bcrypt.hash(u.password, 10),
      firstName: "Phase4b",
      lastName: "Fixture",
      fullName: `Phase4b ${u.username}`,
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
  const users = await prisma.user.findMany({ where: { username: { startsWith: Q4B } } });
  const ids = users.map((u) => u.id);
  const cases = await prisma.patientCase.findMany({
    where: {
      OR: [
        { name: { startsWith: Q4B } },
        { caseId: { startsWith: Q4B } },
        ...(ids.length ? [{ createdBy: { in: ids } }] : []),
      ],
    },
    select: { id: true, guid: true },
  });
  const caseIds = cases.map((c) => c.id);
  const guids = cases.map((c) => c.guid);
  const userIdsForNotifs = [...ids];
  if (caseIds.length) {
    await prisma.caseStatusComment.deleteMany({
      where: { caseStatusUser: { pCaseId: { in: caseIds } } },
    });
    await prisma.caseStatusUser.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.image.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.xray.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.pdf.deleteMany({ where: { caseId: { in: caseIds } } });
    await prisma.casePlan.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.pendingApproval.deleteMany({ where: { caseId: { in: caseIds } } });
    await prisma.patientCase.deleteMany({ where: { id: { in: caseIds } } });
  }
  if (userIdsForNotifs.length) {
    await prisma.notification.deleteMany({ where: { userId: { in: userIdsForNotifs } } });
  }
  const storage = process.env.STORAGE_DIR ?? path.resolve("storage");
  for (const g of guids) fs.rmSync(path.join(storage, g), { recursive: true, force: true });
  if (ids.length) {
    await prisma.userRole.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  // T1: fixture roles last — user_roles reference them.
  await wipeLegacyRoles(ROLES);
}

test.before(async () => {
  await wipeFixtures();
  const [admin, submit, planner, client, noPerm] = await Promise.all([
    createUser(ADMIN),
    createUser(SUBMIT),
    createUser(PLANNER),
    createUser(CLIENT),
    createUser(NO_PERM),
  ]);
  adminId = admin.id;
  submitId = submit.id;
  const [superAdmin, caseSubmission, treatmentPlanner, clientRole] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { name: "super_admin" } }),
    legacyRole(ROLES, "case_submission"),
    legacyRole(ROLES, "treatment_planner"),
    legacyRole(ROLES, "client"),
  ]);
  await prisma.userRole.createMany({
    data: [
      { userId: admin.id, roleId: superAdmin.id },
      { userId: submit.id, roleId: caseSubmission.id },
      { userId: planner.id, roleId: treatmentPlanner.id },
      { userId: client.id, roleId: clientRole.id },
      // NO_PERM: no role → 403 on every gated route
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
  plannerToken = await login(PLANNER.email, PLANNER.password);
  clientToken = await login(CLIENT.email, CLIENT.password);
  noPermToken = await login(NO_PERM.email, NO_PERM.password);

  // Shared case used by plans/approvals/files tests (admin = case creator).
  const r = await call(adminToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({ name: "q4b Patient", case_id: "q4b-case-1" }),
  });
  const b = await j(r);
  assert.equal(r.status, 200, `case store failed: ${JSON.stringify(b)}`);
  caseGuid = b.data.guid;
  caseId = b.data.id;
});

test.after(async () => {
  await wipeFixtures();
  if (server) {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});

// ---- auth + RBAC gates ------------------------------------------------------
test("401: no token on /case_plans → envelope 401", async () => {
  const r = await call(null, "/api/case_plans");
  assert.equal(r.status, 401);
  const b = await j(r);
  assert.deepEqual(Object.keys(b).sort(), ["data", "message", "status"]);
  assert.equal(b.message, "Unauthenticated.");
});

test("403: role-less user on /case_plans → unauthorized", async () => {
  const r = await call(noPermToken, "/api/case_plans");
  assert.equal(r.status, 403);
  assert.equal((await j(r)).message, "This action is unauthorized.");
});

test("403: role-less user on /pending_approvals → unauthorized", async () => {
  const r = await call(noPermToken, "/api/pending_approvals");
  assert.equal(r.status, 403);
  assert.equal((await j(r)).message, "This action is unauthorized.");
});

test("403: treatment_planner lacks pending-approvals-list → 403 (gate proof)", async () => {
  const r = await call(plannerToken, "/api/pending_approvals");
  assert.equal(r.status, 403);
  assert.equal((await j(r)).message, "This action is unauthorized.");
});

test("planner CAN list /case_plans (case-plans-list bound to treatment_planner)", async () => {
  const r = await call(plannerToken, "/api/case_plans");
  assert.equal(r.status, 200);
  const page = (await j(r)).data;
  for (const k of ["current_page", "data", "first_page_url", "last_page", "path", "per_page", "total"]) {
    assert.ok(k in page, `paginator missing ${k}`);
  }
});

// ---- dashboard (D-4B-4: auth-only, full user json + counts) ----------------
test("dashboard: super_admin gets full user json + flat counts (no extra perm)", async () => {
  const r = await call(adminToken, "/api/admin/dashboard");
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.equal(b.data.id, adminId);
  assert.equal(b.data.username, ADMIN.username);
  // userJson spreads counts at TOP level (…{ ...base, …counts }).
  for (const k of ["created_user_cases_count", "my_cases_count", "notifications_count", "cases_count"]) {
    assert.ok(k in b.data, `flat counts missing ${k}`);
  }
});

test("dashboard: role-less user also 200 (tiles role-filtered client-side, §7.6)", async () => {
  const r = await call(noPermToken, "/api/admin/dashboard");
  assert.equal(r.status, 200);
});

// ---- case plans: store (JSON) + list + upload_detail ------------------------
test("case_plans store (JSON) → §5.7 snake_case row", async () => {
  const r = await call(adminToken, "/api/case_plans/store", {
    method: "POST",
    body: JSON.stringify({
      p_case_id: caseGuid,
      text_notes: "q4b notes",
      upper_aligner_count: 22,
      lower_aligner_count: 18,
      simulation_link_url: "https://sim.example/q4b",
    }),
  });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  for (const k of [
    "id",
    "guid",
    "p_case_id",
    "upper_aligner_count",
    "lower_aligner_count",
    "status",
    "text_notes",
    "simulation_link_url",
    "ipr_chart",
    "container_file",
    "zip_file",
    "created_by",
    "created_at",
    "updated_at",
  ]) {
    assert.ok(k in b.data, `plan row missing ${k}`);
  }
  assert.equal(b.data.p_case_id, caseId);
  assert.equal(b.data.upper_aligner_count, 22);
  assert.equal(b.data.text_notes, "q4b notes");
  planId = b.data.id;
});

test("case_plans store: invalid p_case_id → 422", async () => {
  const r = await call(adminToken, "/api/case_plans/store", {
    method: "POST",
    body: JSON.stringify({ p_case_id: "no-such-case-q4b" }),
  });
  assert.equal(r.status, 422);
  assert.equal((await j(r)).message, "The p_case_id field is invalid.");
});

test("case_plans list by case guid → array contains created plan", async () => {
  const r = await call(adminToken, `/api/case_plans/${caseGuid}`);
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.ok(Array.isArray(b.data));
  const row = b.data.find((x: any) => x.id === planId);
  assert.ok(row, "plan missing from case list");
  assert.equal(row.text_notes, "q4b notes");
});

test("case_plan_upload_detail/:id → same §5.7 row", async () => {
  const r = await call(adminToken, `/api/case_plan_upload_detail/${planId}`);
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.equal(b.data.id, planId);
  assert.equal(b.data.p_case_id, caseId);
});

// ---- case plans: multipart upload + file route (D-4B-2 bearer) --------------
test("case_plans upload (multipart + ipr_chart_files[0]) → plan with ipr_chart + file served", async () => {
  const pdfBytes = new TextEncoder().encode("%PDF-1.4 q4b-chart");
  const fd = multipart(
    {
      p_case_id: caseGuid,
      case_plans: JSON.stringify([
        { text_notes: "uploaded plan", upper_aligner_count: 30, lower_aligner_count: 28 },
      ]),
    },
    [{ field: "ipr_chart_files[0]", name: "q4b-chart.pdf", type: "application/pdf", body: pdfBytes }]
  );
  const r = await call(adminToken, "/api/case_plans/upload", { method: "POST", body: fd });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  assert.equal(b.data.length, 1);
  const plan = b.data[0];
  assert.ok(plan.ipr_chart, "ipr_chart not stored");
  assert.equal(plan.text_notes, "uploaded plan");
  assert.equal(plan.upper_aligner_count, 30);

  // serve via bearer-header-only file route (super_admin = case creator → in scope)
  const f = await call(adminToken, `/api/uploads/pdf/${plan.ipr_chart}`);
  assert.equal(f.status, 200);
  assert.equal(f.headers.get("content-type"), "application/pdf");
  const buf = new Uint8Array(await f.arrayBuffer());
  assert.equal(new TextDecoder().decode(buf), "%PDF-1.4 q4b-chart");
});

test("uploads/pdf: no token → 401; unrelated client → 404; out-of-stage staff → 404; super_admin → 200", async () => {
  const plan = await prisma.casePlan.findFirst({ where: { pCaseId: caseId, iprChart: { not: null } } });
  assert.ok(plan?.iprChart);
  const noTok = await call(null, `/api/uploads/pdf/${plan.iprChart}`);
  assert.equal(noTok.status, 401);
  // unrelated client (role client, not case's client_id) → scope miss = 404, no leak
  const outOfScope = await call(clientToken, `/api/uploads/pdf/${plan.iprChart}`);
  assert.equal(outOfScope.status, 404);
  assert.equal((await j(outOfScope)).message, "Not found");
  // F-05: a stage-scoped role only reaches cases in its stages (the plan's own
  // case is in production here), so the planner gets 404; super_admin sees all.
  const staff = await call(plannerToken, `/api/uploads/pdf/${plan.iprChart}`);
  assert.equal(staff.status, 404);
  const admin = await call(adminToken, `/api/uploads/pdf/${plan.iprChart}`);
  assert.equal(admin.status, 200);
});

test("case_plans upload: bad extension → 422 file-filter message", async () => {
  const fd = multipart(
    { p_case_id: caseGuid, case_plans: JSON.stringify([{}]) },
    [{ field: "ipr_chart_files[0]", name: "evil.exe", type: "application/octet-stream", body: new Uint8Array([1, 2]) }]
  );
  const r = await call(adminToken, "/api/case_plans/upload", { method: "POST", body: fd });
  assert.equal(r.status, 422);
  assert.match((await j(r)).message, /PDF, JPG, PNG, WebP and ZIP/);
});

// ---- pending approvals ------------------------------------------------------
test("pending_approvals store (multipart, status '1') → status stays STRING", async () => {
  const fd = multipart({ p_case_id: caseGuid, status: "1", comments: "q4b approve" });
  const r = await call(adminToken, "/api/pending_approvals/store", { method: "POST", body: fd });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  assert.equal(b.data.status, "1");
  assert.equal(b.data.case_id, caseId);
  assert.equal(b.data.comments, "q4b approve");
  assert.equal(b.data.user_id, adminId);
});

test("pending_approvals store: invalid status '2' → 422", async () => {
  const fd = multipart({ p_case_id: caseGuid, status: "2" });
  const r = await call(adminToken, "/api/pending_approvals/store", { method: "POST", body: fd });
  assert.equal(r.status, 422);
  assert.equal((await j(r)).message, "The status field is invalid.");
});

test("pending_approvals store: missing status → 422 required", async () => {
  const fd = multipart({ p_case_id: caseGuid });
  const r = await call(adminToken, "/api/pending_approvals/store", { method: "POST", body: fd });
  assert.equal(r.status, 422);
  assert.equal((await j(r)).message, "The status field is required.");
});

test("D-4B-3 dual-mount: underscore + hyphen both serve the paginator", async () => {
  for (const p of ["/api/pending_approvals", "/api/pending-approvals"]) {
    const r = await call(adminToken, p);
    assert.equal(r.status, 200, `${p} failed`);
    const page = (await j(r)).data;
    for (const k of ["current_page", "data", "first_page_url", "last_page", "path", "per_page", "total"]) {
      assert.ok(k in page, `${p} paginator missing ${k}`);
    }
  }
});

test("pending_approvals update: status '0' → Cancelled string persists", async () => {
  // This file's own row: the admin list is unscoped, so data.data[0] is whatever
  // suite created the newest approval and mutating it breaks that suite.
  const row = await prisma.pendingApproval.create({ data: { caseId, status: "1" } });
  const fd = multipart({ status: "0", comments: "q4b cancel" });
  const r = await call(adminToken, `/api/pending_approvals/update/${row.id}`, { method: "POST", body: fd });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  assert.equal(b.data.status, "0");
  assert.equal(b.data.comments, "q4b cancel");
});

test("pending_approvals delete → 200 then detail 404", async () => {
  const row = await prisma.pendingApproval.create({ data: { caseId, status: "0" } });
  const del = await call(adminToken, `/api/pending_approvals/${row.id}`, { method: "DELETE" });
  assert.equal(del.status, 200);
  const detail = await call(adminToken, `/api/pending_approvals/${row.id}`);
  assert.equal(detail.status, 404);
});

// ---- notifications ----------------------------------------------------------
test("403: treatment_planner cannot store notifications (role gate D-4B-1)", async () => {
  const r = await call(plannerToken, "/api/notifications/store", {
    method: "POST",
    body: JSON.stringify({ title: "x", user_id: adminId }),
  });
  assert.equal(r.status, 403);
  assert.equal((await j(r)).message, "This action is unauthorized.");
});

test("notifications store (super_admin) → §5.10 snake_case row", async () => {
  // F-06: sending is gated by `notifications-store`; only super_admin holds it
  // by default, so case_submission must be granted it in the Roles screen.
  const r = await call(adminToken, "/api/notifications/store", {
    method: "POST",
    body: JSON.stringify({ title: "q4b notif", body: "hello", url_action: "/cases/1", user_id: adminId }),
  });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  for (const k of [
    "id",
    "guid",
    "title",
    "body",
    "url_action",
    "user_id",
    "is_read",
    "is_read_admin",
    "is_read_case_submission",
    "created_by",
    "is_admin_id",
    "created_at",
    "updated_at",
  ]) {
    assert.ok(k in b.data, `notif row missing ${k}`);
  }
  assert.equal(b.data.user_id, adminId);
  assert.equal(b.data.is_read, 0);
  assert.equal(b.data.created_by, adminId);
});

test("notifications store: invalid recipient → 422 (no orphan rows)", async () => {
  const r = await call(adminToken, "/api/notifications/store", {
    method: "POST",
    body: JSON.stringify({ title: "x", user_id: 99999999 }),
  });
  assert.equal(r.status, 422);
  assert.equal((await j(r)).message, "The selected user id is invalid.");
});

test("notifications list is self-scoped; detail cross-user → 404 (no leak)", async () => {
  // admin sees only own rows
  const mine = await call(adminToken, "/api/notifications");
  const myPage = (await j(mine)).data;
  assert.ok(myPage.data.every((n: any) => n.user_id === adminId), "list leaked foreign rows");

  // create one for submit, then admin tries detail → 404
  const made = await call(adminToken, "/api/notifications/store", {
    method: "POST",
    body: JSON.stringify({ title: "for-submit", user_id: submitId }),
  });
  const submitNotifId = (await j(made)).data.id;
  const foreign = await call(adminToken, `/api/notifications/${submitNotifId}`);
  assert.equal(foreign.status, 404);
  // owner sees it
  const owner = await call(submitToken, `/api/notifications/${submitNotifId}`);
  assert.equal(owner.status, 200);
  assert.equal((await j(owner)).data.id, submitNotifId);
});

test("notifications_read_all: own unread cleared, foreign untouched", async () => {
  // seed one unread each for admin + submit via admin store
  await call(adminToken, "/api/notifications/store", {
    method: "POST",
    body: JSON.stringify({ title: "q4b-unread-admin", user_id: adminId }),
  });
  await call(adminToken, "/api/notifications/store", {
    method: "POST",
    body: JSON.stringify({ title: "q4b-unread-submit", user_id: submitId }),
  });
  // earlier tests may have left extra unread rows for submit — use a delta.
  const submitBefore = await prisma.notification.count({ where: { userId: submitId, isRead: 0 } });

  const r = await call(adminToken, "/api/notifications_read_all", { method: "POST" });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  assert.ok(b.data.updated >= 1, "expected at least 1 marked read");

  const adminUnread = await prisma.notification.count({ where: { userId: adminId, isRead: 0 } });
  assert.equal(adminUnread, 0);
  const submitAfter = await prisma.notification.count({ where: { userId: submitId, isRead: 0 } });
  assert.equal(submitAfter, submitBefore, "read_all must not touch other users' rows");
});
