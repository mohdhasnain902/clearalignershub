// N-07 — the high-risk paths that had no test before:
//   F-05 cross-tenant access on delete / assign / status / files / plans / approvals
//   F-09 a case routed to the actor is visible even outside their stage view
//   F-11 QA assignment followed by a real "Ready For QA"
//   F-13 dashboard counters are scoped to what the actor may list
//   F-10 terminal statuses are terminal + a concurrent transition has one winner
//   F-16 closed cases cannot be edited or reassigned
//   /transitions returns exactly the matrix the server enforces for the actor
//   N-02 prototype keys in `assign_role` are a 422, not a 500
//   remove-teams reports what it actually removed
//   Q8 an approving approval row also moves the case (and only once)
//   F-17/F-26 closed-case plans are frozen; an approval cannot change case
// Fixtures are prefixed `rbacp` and removed in after().
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { createApp } from "../src/index.js";
import { STATUS, availableTransitions } from "../src/lib/statusMachine.js";
import { legacyRole, wipeLegacyRoles } from "./helpers/legacyRoles.js";

// Distinct from rolePermissions.test.ts (which owns the "rp" prefix).
const RP = "rbacp";
const PASSWORD = "RbParity-Pass-9";

// N-03: uploads land in os.tmpdir()/cah-uploads, which every test file shares.
// Give this file its own temp root (os.tmpdir() is read per request, so this
// only affects our own uploads) — otherwise a concurrent suite's in-flight
// upload makes the reaping count unreadable.
process.env.TMPDIR = fs.mkdtempSync(path.join(os.tmpdir(), `${RP}-tmp-`));
const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR ?? "storage");

// The custom "own"-scope role stands in for a client-like tenant role that also
// holds plan/approval read permissions, so the scope check is what blocks — not
// a missing permission gate.
const OWN_ROLE = `${RP}_own`;
const OWN_PERMS = [
  "patient-cases-list",
  "patient-cases-store",
  "patient-cases-detail",
  "patient-cases-update",
  "patient-cases-delete",
  "patient-cases-case-assign-to",
  "case-plans-list",
  "pending-approvals-detail",
];

const USERS: Record<string, { username: string; email: string; role: string }> = {
  admin: { username: `${RP}admin`, email: `${RP}admin@example.com`, role: "super_admin" },
  ownA: { username: `${RP}owna`, email: `${RP}owna@example.com`, role: OWN_ROLE },
  ownB: { username: `${RP}ownb`, email: `${RP}ownb@example.com`, role: OWN_ROLE },
  // T1: fixture roles with the OLD default grants, not the seeded bindings.
  planner: { username: `${RP}planner`, email: `${RP}planner@example.com`, role: `${RP}_treatment_planner` },
  qa: { username: `${RP}qa`, email: `${RP}qa@example.com`, role: `${RP}_quality_check` },
  client: { username: `${RP}client`, email: `${RP}client@example.com`, role: `${RP}_client` },
};

let server: import("node:http").Server;
let base = "";
const tokens: Record<string, string> = {};
const ids: Record<string, number> = {};

function call(token: string | null, pathName: string, init: RequestInit = {}) {
  return fetch(`${base}${pathName}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.body && !(init.body instanceof FormData) ? { "content-type": "application/json" } : {}),
    },
  });
}

const j = (r: Response) => r.json();

function multipart(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

async function login(email: string): Promise<string> {
  const r = await fetch(`${base}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const b = await r.json();
  assert.equal(r.status, 200, `login failed for ${email}: ${JSON.stringify(b)}`);
  return b.data.token;
}

async function wipeFixtures() {
  const users = await prisma.user.findMany({ where: { username: { startsWith: RP } } });
  const userIds = users.map((u) => u.id);
  const cases = await prisma.patientCase.findMany({
    where: {
      OR: [
        { name: { startsWith: `${RP} ` } },
        { caseId: { startsWith: RP } },
        ...(userIds.length ? [{ createdBy: { in: userIds } }] : []),
      ],
    },
    select: { id: true, guid: true },
  });
  const caseIds = cases.map((c) => c.id);
  if (caseIds.length) {
    await prisma.caseStatusComment.deleteMany({ where: { caseStatusUser: { pCaseId: { in: caseIds } } } });
    await prisma.caseStatusUser.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.image.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.xray.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.pdf.deleteMany({ where: { caseId: { in: caseIds } } });
    await prisma.casePlan.deleteMany({ where: { pCaseId: { in: caseIds } } });
    await prisma.pendingApproval.deleteMany({ where: { caseId: { in: caseIds } } });
    await prisma.patientCase.deleteMany({ where: { id: { in: caseIds } } });
  }
  for (const c of cases) fs.rmSync(path.join(STORAGE_DIR, c.guid), { recursive: true, force: true });

  const teams = await prisma.team.findMany({ where: { name: { startsWith: RP } } });
  const teamIds = teams.map((t) => t.id);
  if (teamIds.length) await prisma.userTeam.deleteMany({ where: { teamId: { in: teamIds } } });
  await prisma.team.deleteMany({ where: { id: { in: teamIds } } });

  if (userIds.length) {
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.userTeam.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  const roles = await prisma.role.findMany({ where: { name: { startsWith: RP } } });
  for (const r of roles) {
    await prisma.rolePermission.deleteMany({ where: { roleId: r.id } });
    await prisma.role.delete({ where: { id: r.id } });
  }
  await wipeLegacyRoles(RP); // no-op when the loop above already cleared them
}

test.before(async () => {
  await wipeFixtures();

  // Custom own-scope role (created before the users that hold it).
  const ownRole = await prisma.role.create({
    data: { name: OWN_ROLE, guardName: "api", caseScope: "own" },
  });
  const perms = await prisma.permission.findMany({ where: { name: { in: OWN_PERMS }, deletedAt: null } });
  assert.equal(perms.length, OWN_PERMS.length, "fixture permissions must exist");
  await prisma.rolePermission.createMany({
    data: perms.map((p) => ({ roleId: ownRole.id, permissionId: p.id })),
  });

  await legacyRole(RP, "treatment_planner");
  await legacyRole(RP, "quality_check");
  await legacyRole(RP, "client");

  for (const [key, spec] of Object.entries(USERS)) {
    const user = await prisma.user.create({
      data: {
        username: spec.username,
        email: spec.email,
        passwordHash: await bcrypt.hash(PASSWORD, 10),
        firstName: "Rbac",
        lastName: key,
        fullName: `Rbac ${key}`,
        is_active: 1,
      },
    });
    ids[key] = user.id;
    const role = await prisma.role.findUniqueOrThrow({ where: { name: spec.role } });
    await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
  }

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, resolve);
  });
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  for (const [key, spec] of Object.entries(USERS)) tokens[key] = await login(spec.email);
});

test.after(async () => {
  await wipeFixtures();
  if (server) {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});

// Create a case through the API (so scope + client resolution run for real).
// super_admin must supply case_id (D21), so one is always sent.
let caseSeq = 0;
async function createCase(token: string, fields: Record<string, string> = {}) {
  const r = await call(token, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({ name: `${RP} case`, case_id: `${RP}-${++caseSeq}`, ...fields }),
  });
  const b = await j(r);
  assert.equal(r.status, 200, `case store failed: ${JSON.stringify(b)}`);
  return b.data as Record<string, any>;
}

// ---- F-05: cross-tenant access ----------------------------------------------
test("F-05: own-scope actor can reach only their own case, on every route", async () => {
  const kase = await createCase(tokens.ownA!, { chief_complaint: "tenant isolation" });
  const caseGuid: string = kase.guid;
  assert.equal(kase.client_id, ids.ownA, "own-scope create must own the case");

  // A real file + row so /files has something to serve for the owner.
  const dir = path.join(STORAGE_DIR, caseGuid);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "x.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const image = await prisma.image.create({ data: { pCaseId: kase.id, fileName: "x.png" } });
  const plan = await prisma.casePlan.create({ data: { pCaseId: kase.id } });
  const approval = await prisma.pendingApproval.create({ data: { caseId: kase.id, status: "1" } });

  // owner: everything works
  assert.equal((await call(tokens.ownA!, `/api/patient_cases/${caseGuid}`)).status, 200);
  assert.equal((await call(tokens.ownA!, `/api/files/${image.guid}`)).status, 200);
  assert.equal((await call(tokens.ownA!, `/api/case_plans/${caseGuid}`)).status, 200);
  assert.equal((await call(tokens.ownA!, `/api/pending_approvals/${approval.id}`)).status, 200);

  // other tenant: 404 on every route (gates pass — scope is what blocks)
  const attempts: [string, string, RequestInit?][] = [
    ["detail", `/api/patient_cases/${caseGuid}`],
    ["update", `/api/patient_cases/update/${caseGuid}`, { method: "POST", body: JSON.stringify({ name: `${RP} hijack` }) }],
    ["delete", `/api/patient_cases/${caseGuid}`, { method: "DELETE" }],
    ["assign", "/api/patient_cases/case_assign_to", {
      method: "POST",
      body: JSON.stringify({ p_case_id: caseGuid, user_id: ids.planner, assign_role: "planner" }),
    }],
    ["status", "/api/patient_cases/update_patient_case_status", {
      method: "POST",
      body: JSON.stringify({ p_case_id: caseGuid, case_status: STATUS.READY_FOR_QA }),
    }],
    ["file", `/api/files/${image.guid}`],
    ["plans", `/api/case_plans/${caseGuid}`],
    ["approval", `/api/pending_approvals/${approval.id}`],
  ];
  for (const [label, url, init] of attempts) {
    const r = await call(tokens.ownB!, url, init);
    assert.equal(r.status, 404, `${label} must be 404 for another tenant, got ${r.status}`);
  }

  // list + dashboard counts are scoped too
  const list = await j(await call(tokens.ownB!, "/api/patient_cases?per_page=100"));
  assert.ok(
    !list.data.data.some((c: any) => c.guid === caseGuid),
    "another tenant's case must not appear in the list"
  );

  // the case itself is untouched
  const row = await prisma.patientCase.findUniqueOrThrow({ where: { id: kase.id } });
  assert.equal(row.deletedAt, null, "delete attempt must not soft-delete");
  assert.equal(row.status, STATUS.NEW_CASE, "status attempt must not move the case");
});

// ---- F-09: assigned cases are always visible --------------------------------
test("F-09: a case routed to the actor is visible outside their stage view", async () => {
  const kase = await createCase(tokens.admin!);
  // 11 = "Stl files ready": treatment_planner's permission-derived stages are
  // {1,2,3,4,5,7,8} + archive, so 11 is NOT in their stage view.
  await prisma.patientCase.update({
    where: { id: kase.id },
    data: { status: STATUS.STL_FILES_READY, plannerId: ids.planner },
  });

  const detail = await call(tokens.planner!, `/api/patient_cases/${kase.guid}`);
  assert.equal(detail.status, 200, "assigned case must be readable (F-09)");
  const list = await j(await call(tokens.planner!, "/api/patient_cases?per_page=100"));
  assert.ok(
    list.data.data.some((c: any) => c.guid === kase.guid),
    "assigned case must be listed (F-09)"
  );
});

// ---- F-11: QA assignment unlocks Ready For QA --------------------------------
test("F-11: assigning a QA then moving to Ready For QA succeeds", async () => {
  const kase = await createCase(tokens.admin!);

  // A user without the QA capability set cannot be assigned as QA.
  const bad = await call(tokens.admin!, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: kase.guid, user_id: ids.client, assign_role: "qa" }),
  });
  assert.equal(bad.status, 422, "target without the capability set must be rejected");

  const assigned = await call(tokens.admin!, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: kase.guid, user_id: ids.qa, assign_role: "qa" }),
  });
  assert.equal(assigned.status, 200, `qa assign failed: ${JSON.stringify(await j(assigned))}`);
  assert.equal((await prisma.patientCase.findUniqueOrThrow({ where: { id: kase.id } })).qaId, ids.qa);

  const moved = await call(tokens.qa!, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: kase.guid, case_status: STATUS.READY_FOR_QA }),
  });
  const body = await j(moved);
  assert.equal(moved.status, 200, `ready-for-qa failed: ${JSON.stringify(body)}`);
  assert.equal(body.data.status, STATUS.READY_FOR_QA);
  assert.equal(body.data._status_change.routedUserId, ids.qa, "Q6 routes status 3 to the QA user");
});

// ---- F-13: dashboard counters are scoped ------------------------------------
test("F-13: dashboard counters equal what the actor may list", async () => {
  for (const who of ["planner", "ownA", "ownB"]) {
    const dash = await j(await call(tokens[who]!, "/api/admin/dashboard"));
    const list = await j(await call(tokens[who]!, "/api/patient_cases?per_page=1"));
    assert.equal(
      dash.data.cases_count,
      list.data.total,
      `${who}: cases_count must match the scoped list total`
    );
  }
});

// ---- F-10: terminal + concurrency ------------------------------------------
test("F-10: terminal statuses are terminal and a concurrent transition has one winner", async () => {
  const done = await createCase(tokens.admin!);
  await prisma.patientCase.update({ where: { id: done.id }, data: { status: STATUS.CASE_COMPLETED } });
  const reopen = await call(tokens.admin!, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: done.guid, case_status: STATUS.READY_FOR_QA }),
  });
  assert.equal(reopen.status, 403, "nothing may leave status 18");
  assert.equal((await prisma.patientCase.findUniqueOrThrow({ where: { id: done.id } })).status, STATUS.CASE_COMPLETED);

  // 7 → 9 (client asks for step files) fired five times at once.
  const racing = await createCase(tokens.client!);
  await prisma.patientCase.update({ where: { id: racing.id }, data: { status: STATUS.PENDING_ORTHO_CHECK } });
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      call(tokens.client!, "/api/patient_cases/update_patient_case_status", {
        method: "POST",
        body: JSON.stringify({ p_case_id: racing.guid, case_status: STATUS.PENDING_STEP_FILES }),
      })
    )
  );
  const statuses = results.map((r) => r.status);
  assert.equal(statuses.filter((s) => s === 200).length, 1, `exactly one winner, got ${statuses}`);
  assert.ok(
    statuses.every((s) => s === 200 || s === 403 || s === 409),
    `losers must be guard/lock failures, got ${statuses}`
  );
  const history = await prisma.caseStatusUser.count({
    where: { pCaseId: racing.id, caseStatus: STATUS.PENDING_STEP_FILES },
  });
  assert.equal(history, 1, "only one history row may be written");
  assert.equal((await prisma.patientCase.findUniqueOrThrow({ where: { id: racing.id } })).status, STATUS.PENDING_STEP_FILES);
});

// ---- F-16: closed cases are frozen ------------------------------------------
test("F-16: a completed case cannot be edited or reassigned", async () => {
  const kase = await createCase(tokens.admin!);
  await prisma.patientCase.update({ where: { id: kase.id }, data: { status: STATUS.CASE_COMPLETED } });

  const edit = await call(tokens.admin!, `/api/patient_cases/update/${kase.guid}`, {
    method: "POST",
    body: JSON.stringify({ name: `${RP} edited` }),
  });
  assert.equal(edit.status, 422);
  assert.equal((await j(edit)).message, "Completed or cancelled cases cannot be edited.");

  const assign = await call(tokens.admin!, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: kase.guid, user_id: ids.planner, assign_role: "planner" }),
  });
  assert.equal(assign.status, 422);
  assert.equal((await j(assign)).message, "Completed or cancelled cases cannot be reassigned.");
});

// ---- /transitions parity ----------------------------------------------------
test("/transitions returns exactly the matrix the server enforces for the actor", async () => {
  const kase = await createCase(tokens.admin!);
  await prisma.patientCase.update({ where: { id: kase.id }, data: { status: STATUS.PENDING_ORTHO_CHECK } });

  const optionsFor = async (who: string): Promise<number[]> => {
    const r = await call(tokens[who]!, `/api/patient_cases/${kase.guid}/transitions`);
    // own-scope actors cannot see a case they do not own — use admin only there.
    if (r.status !== 200) return [];
    const body = await j(r);
    return body.data.map((o: any) => o.to).sort((a, b) => a - b);
  };

  // 8 = need-case-modification, 9/10 = approve-case-by-ortho, 15 = approve plan,
  // 19 = cancel; 11/12/16 and 13/14 are not reachable from 7.
  assert.deepEqual(await optionsFor("admin"), [8, 9, 10, 15, 19], "super_admin at status 7");
  assert.deepEqual(await optionsFor("qa"), [8], "quality_check at status 7");

  // And the endpoint agrees with the pure function for the same actor.
  const admin = await prisma.user.findUniqueOrThrow({
    where: { id: ids.admin },
    include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
  });
  const permSlugs = admin.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.name));
  const expected = availableTransitions(
    { userId: admin.id, username: admin.username, roles: ["super_admin"], permissions: permSlugs },
    STATUS.PENDING_ORTHO_CHECK
  )
    .map((t) => t.to)
    .sort((a, b) => a - b);
  assert.deepEqual(await optionsFor("admin"), expected);
});

// ---- N-02: prototype keys ---------------------------------------------------
test("N-02: a prototype key in assign_role is a 422, not a 500", async () => {
  const kase = await createCase(tokens.admin!);
  for (const kind of ["constructor", "toString", "__proto__"]) {
    const r = await call(tokens.admin!, "/api/patient_cases/case_assign_to", {
      method: "POST",
      body: JSON.stringify({ p_case_id: kase.guid, user_id: ids.planner, assign_role: kind }),
    });
    assert.equal(r.status, 422, `assign_role=${kind} must be 422`);
  }
});

// ---- N-03: rejected uploads are reaped --------------------------------------
test("N-03: a rejected upload leaves no temp file behind", async () => {
  const tmp = path.join(os.tmpdir(), "cah-uploads");
  const count = () => (fs.existsSync(tmp) ? fs.readdirSync(tmp).length : 0);

  // Every upload route takes the same shape: multer stores the file, then the
  // handler rejects the request. All three must reap what multer wrote.
  const kase = await createCase(tokens.admin!);
  await prisma.patientCase.update({ where: { id: kase.id }, data: { status: STATUS.CASE_COMPLETED } });

  const rejections: [string, string, (fd: FormData) => void][] = [
    [
      "patient_cases/update_patient_case_status (terminal case)",
      "/api/patient_cases/update_patient_case_status",
      (fd) => {
        fd.append("p_case_id", kase.guid);
        fd.append("case_status", String(STATUS.READY_FOR_QA));
        fd.append("stl_file_by_post_processing", new Blob([new Uint8Array([1, 2, 3])]), "a.stl");
      },
    ],
    [
      "case_plans/upload (invalid p_case_id)",
      "/api/case_plans/upload",
      (fd) => {
        fd.append("p_case_id", "not-a-case");
        fd.append("ipr_chart_files[0]", new Blob([new Uint8Array([1, 2, 3])], { type: "application/pdf" }), "a.pdf");
      },
    ],
    [
      "pending_approvals/store (missing p_case_id)",
      "/api/pending_approvals/store",
      (fd) => {
        fd.append("status", "1");
        fd.append("ipr_chart", new Blob([new Uint8Array([1, 2, 3])], { type: "application/pdf" }), "b.pdf");
      },
    ],
  ];

  for (const [label, url, fill] of rejections) {
    const fd = multipart({});
    fill(fd);
    const r = await call(tokens.admin!, url, { method: "POST", body: fd });
    assert.ok(r.status >= 400 && r.status < 500, `${label}: expected a 4xx, got ${r.status}`);
    // reaping is async (res 'finish' + fs.rm callback)
    await new Promise((resolve) => setTimeout(resolve, 200));
    // Nothing else writes to this private temp root, so a leftover is ours.
    assert.equal(count(), 0, `${label}: temp uploads leaked (${count()} left in ${tmp})`);
  }
});

// ---- Q8: approving an approval moves the case -------------------------------
test("Q8: an approval moves a Pending Ortho Check case to Need Step Files", async () => {
  const kase = await createCase(tokens.admin!);
  await prisma.patientCase.update({
    where: { id: kase.id },
    data: { status: STATUS.PENDING_ORTHO_CHECK, clientId: ids.client },
  });

  const created = await call(tokens.admin!, "/api/pending_approvals/store", {
    method: "POST",
    body: multipart({ p_case_id: kase.guid, status: "1", comments: "approved" }),
  });
  assert.equal(created.status, 200, `approval store failed: ${JSON.stringify(await j(created))}`);

  assert.equal(
    (await prisma.patientCase.findUniqueOrThrow({ where: { id: kase.id } })).status,
    STATUS.PENDING_STEP_FILES,
    "an approving row must move the case through the status machine"
  );
  const history = await prisma.caseStatusUser.findMany({
    where: { pCaseId: kase.id, caseStatus: STATUS.PENDING_STEP_FILES },
  });
  assert.equal(history.length, 1, "the move writes a normal Q4 history row");
  assert.equal(history[0]!.userId, ids.client, "Q6 routes status 9 to the client");
  assert.ok(
    (await prisma.notification.count({ where: { userId: ids.client } })) > 0,
    "the routed user is notified"
  );

  // A denial records the decision but must not move the case.
  const denied = await createCase(tokens.admin!);
  await prisma.patientCase.update({ where: { id: denied.id }, data: { status: STATUS.PENDING_ORTHO_CHECK } });
  const cancel = await call(tokens.admin!, "/api/pending_approvals/store", {
    method: "POST",
    body: multipart({ p_case_id: denied.guid, status: "0" }),
  });
  assert.equal(cancel.status, 200);
  assert.equal(
    (await prisma.patientCase.findUniqueOrThrow({ where: { id: denied.id } })).status,
    STATUS.PENDING_ORTHO_CHECK,
    "status 0 must leave the case alone"
  );

  // The update path does the same, once: 0 → 1 moves, re-saving does not.
  const pending = await createCase(tokens.admin!);
  await prisma.patientCase.update({
    where: { id: pending.id },
    data: { status: STATUS.PENDING_ORTHO_CHECK, clientId: ids.client },
  });
  const row = await prisma.pendingApproval.create({ data: { caseId: pending.id, status: "0" } });
  const approve = await call(tokens.admin!, `/api/pending_approvals/update/${row.id}`, {
    method: "POST",
    body: multipart({ status: "1" }),
  });
  assert.equal(approve.status, 200, `approval update failed: ${JSON.stringify(await j(approve))}`);
  assert.equal(
    (await prisma.patientCase.findUniqueOrThrow({ where: { id: pending.id } })).status,
    STATUS.PENDING_STEP_FILES,
    "the update that approves must move the case"
  );

  const resave = await call(tokens.admin!, `/api/pending_approvals/update/${row.id}`, {
    method: "POST",
    body: multipart({ status: "1", comments: "again" }),
  });
  assert.equal(resave.status, 200);
  assert.equal(
    await prisma.caseStatusUser.count({ where: { pCaseId: pending.id, caseStatus: STATUS.PENDING_STEP_FILES } }),
    1,
    "re-saving an approved row must not write a second history entry"
  );
});

// ---- Q8/T3: an approval row and its case move never diverge -------------------
test("Q8/T3: an approval row and its case move never diverge", async () => {
  const caseStatus = async (id: number) =>
    (await prisma.patientCase.findUniqueOrThrow({ where: { id } })).status;
  const approvalRows = (caseId: number) =>
    prisma.pendingApproval.count({ where: { caseId } });

  // 1. Expected block: the case is not in Pending Ortho Check. Nothing can move,
  //    so the row alone records the decision (documented Q8 behaviour).
  const elsewhere = await createCase(tokens.admin!);
  const before = await caseStatus(elsewhere.id);
  const r1 = await call(tokens.admin!, "/api/pending_approvals/store", {
    method: "POST",
    body: multipart({ p_case_id: elsewhere.guid, status: "1" }),
  });
  assert.equal(r1.status, 200, `off-stage approve: ${JSON.stringify(await j(r1))}`);
  assert.equal(await approvalRows(elsewhere.id), 1, "the decision is still recorded");
  assert.equal(await caseStatus(elsewhere.id), before, "a case that cannot move keeps its status");

  // 2. Expected block: at 7 but with no Q6 client pointer, the machine answers
  //    422 — still a planned no-op, so the row stands.
  const noClient = await createCase(tokens.admin!);
  await prisma.patientCase.update({
    where: { id: noClient.id },
    data: { status: STATUS.PENDING_ORTHO_CHECK, clientId: null },
  });
  const r2 = await call(tokens.admin!, "/api/pending_approvals/store", {
    method: "POST",
    body: multipart({ p_case_id: noClient.guid, status: "1" }),
  });
  assert.equal(r2.status, 200, `unassigned-client approve: ${JSON.stringify(await j(r2))}`);
  assert.equal(await approvalRows(noClient.id), 1);
  assert.equal(
    await caseStatus(noClient.id),
    STATUS.PENDING_ORTHO_CHECK,
    "an unassigned Q6 pointer must not move the case"
  );

  // 3. Update path, same expected block: the row flips to "1", the case stays.
  const editable = await createCase(tokens.admin!);
  const editableBefore = await caseStatus(editable.id);
  const openRow = await prisma.pendingApproval.create({ data: { caseId: editable.id, status: "0" } });
  const r3 = await call(tokens.admin!, `/api/pending_approvals/update/${openRow.id}`, {
    method: "POST",
    body: multipart({ status: "1" }),
  });
  assert.equal(r3.status, 200, `off-stage update approve: ${JSON.stringify(await j(r3))}`);
  assert.equal(
    (await prisma.pendingApproval.findUniqueOrThrow({ where: { id: openRow.id } })).status,
    "1"
  );
  assert.equal(await caseStatus(editable.id), editableBefore);

  // 4+5. Unexpected failure: move the case between the guard read and the write
  // (the optimistic-lock 409). The row that depended on the move must not
  // survive — on store it is removed, on update it is put back.
  const realFindUnique = prisma.patientCase.findUnique.bind(prisma.patientCase);
  const raceOn = (caseId: number) => {
    let armed = true;
    (prisma.patientCase as unknown as { findUnique: unknown }).findUnique = async (args: any) => {
      const row = await (realFindUnique as any)(args);
      // Only the status-machine read (no `select`) is the pre-write probe.
      if (armed && row && args?.where?.id === caseId && !args?.select) {
        armed = false;
        await prisma.patientCase.update({
          where: { id: caseId },
          data: { status: STATUS.PENDING_STEP_FILES },
        });
      }
      return row;
    };
  };

  const racy = await createCase(tokens.admin!);
  await prisma.patientCase.update({
    where: { id: racy.id },
    data: { status: STATUS.PENDING_ORTHO_CHECK, clientId: ids.client },
  });
  raceOn(racy.id);
  try {
    const r4 = await call(tokens.admin!, "/api/pending_approvals/store", {
      method: "POST",
      body: multipart({ p_case_id: racy.guid, status: "1" }),
    });
    assert.equal(r4.status, 409, `concurrent store approve: ${JSON.stringify(await j(r4))}`);
  } finally {
    (prisma.patientCase as unknown as { findUnique: unknown }).findUnique = realFindUnique;
  }
  assert.equal(await approvalRows(racy.id), 0, "no approved row may outlive an unmoved case");

  const racyUpdate = await createCase(tokens.admin!);
  await prisma.patientCase.update({
    where: { id: racyUpdate.id },
    data: { status: STATUS.PENDING_ORTHO_CHECK, clientId: ids.client },
  });
  const staleRow = await prisma.pendingApproval.create({
    data: { caseId: racyUpdate.id, status: "0" },
  });
  raceOn(racyUpdate.id);
  try {
    const r5 = await call(tokens.admin!, `/api/pending_approvals/update/${staleRow.id}`, {
      method: "POST",
      body: multipart({ status: "1" }),
    });
    assert.equal(r5.status, 409, `concurrent update approve: ${JSON.stringify(await j(r5))}`);
  } finally {
    (prisma.patientCase as unknown as { findUnique: unknown }).findUnique = realFindUnique;
  }
  assert.equal(
    (await prisma.pendingApproval.findUniqueOrThrow({ where: { id: staleRow.id } })).status,
    "0",
    "a failed move puts the row back where the caller found it"
  );
  assert.equal(
    await prisma.caseStatusUser.count({
      where: { pCaseId: racyUpdate.id, caseStatus: STATUS.PENDING_STEP_FILES },
    }),
    0,
    "the rolled-back approval wrote no history row"
  );
});

// ---- F-17 / F-26: plans and approvals stay on their case ---------------------
test("F-17/F-26: closed-case plans are frozen and an approval cannot be re-pointed", async () => {
  const closed = await createCase(tokens.admin!);
  await prisma.patientCase.update({ where: { id: closed.id }, data: { status: STATUS.CASE_COMPLETED } });
  const planEdit = await call(tokens.admin!, "/api/case_plans/store", {
    method: "POST",
    body: JSON.stringify({ p_case_id: closed.guid, upper_aligner_count: 12 }),
  });
  assert.equal(planEdit.status, 422, "a completed case's plan must not be editable");
  assert.equal((await j(planEdit)).message, "Plans cannot be changed on completed or cancelled cases.");

  const a = await createCase(tokens.admin!);
  const b = await createCase(tokens.admin!);
  const row = await prisma.pendingApproval.create({ data: { caseId: a.id, status: "0" } });
  const moved = await call(tokens.admin!, `/api/pending_approvals/update/${row.id}`, {
    method: "POST",
    body: multipart({ p_case_id: b.guid }),
  });
  assert.equal(moved.status, 422, "an approval row is history and cannot change case");
  assert.equal((await prisma.pendingApproval.findUniqueOrThrow({ where: { id: row.id } })).caseId, a.id);
});

// ---- remove-teams reports the real count ------------------------------------
test("remove-teams returns the number of links actually removed", async () => {
  const team = await prisma.team.create({ data: { name: `${RP} team` } });
  const assign = await call(tokens.admin!, "/api/team/assign-teams", {
    method: "POST",
    body: JSON.stringify({ user_id: ids.planner, team_ids: [team.id] }),
  });
  assert.equal(assign.status, 200);

  const first = await j(
    await call(tokens.admin!, "/api/team/remove-teams", {
      method: "POST",
      body: JSON.stringify({ user_id: ids.planner, team_ids: [team.id] }),
    })
  );
  assert.equal(first.data.removed, 1);

  const again = await j(
    await call(tokens.admin!, "/api/team/remove-teams", {
      method: "POST",
      body: JSON.stringify({ user_id: ids.planner, team_ids: [team.id] }),
    })
  );
  assert.equal(again.data.removed, 0, "a no-op removal must report 0");
});
