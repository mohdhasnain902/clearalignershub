// Phase 4 Step 3 — patient-cases parity tests (list/store/detail/update/delete,
// Q5 assign, Q4/Q6 status, histories, check_case_id, planner dropdowns, files).
// Fixtures prefix `cs`. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { createApp } from "../src/index.js";
import { STATUS } from "../src/lib/statusMachine.js";
import { legacyRole, wipeLegacyRoles } from "./helpers/legacyRoles.js";

const CS = "cs"; // fixture prefix

const ADMIN = { username: "csadmin", email: "csadmin@example.com", password: "CsAdmin-Pass-9" };
const SUBMIT = { username: "cssubmit", email: "cssubmit@example.com", password: "CsSubmit-Pass-9" };
const PLANNER = { username: "csplanner", email: "csplanner@example.com", password: "CsPlanner-Pass-9" };
const QA = { username: "csqa", email: "csqa@example.com", password: "CsQa-Pass-99" };
const CLIENT_A = { username: "csclienta", email: "csclienta@example.com", password: "CsClientA-Pass" };
const CLIENT_B = { username: "csclientb", email: "csclientb@example.com", password: "CsClientB-Pass" };
const NO_PERM = { username: "csnoperm", email: "csnoperm@example.com", password: "CsNoPerm-Pass-9" };

let server: import("node:http").Server;
let base: string;
let adminToken = "";
let submitToken = "";
let plannerId = 0;
let qaId = 0;
let clientIdA = 0;
let noPermToken = "";
// Roles holding the OLD default grants (T1): this file must not depend on what
// the seed binds to the built-in roles. `super_admin` always holds everything.
const ROLES = "csr";
let caseSubmissionRole: { id: number; name: string };
let treatmentPlannerRole: { id: number; name: string };
let qualityCheckRole: { id: number; name: string };

async function createUser(u: { username: string; email: string; password: string }) {
  return prisma.user.create({
    data: {
      username: u.username,
      email: u.email,
      passwordHash: await bcrypt.hash(u.password, 10),
      firstName: "Cases",
      lastName: "Fixture",
      fullName: `Cases ${u.username}`,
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

function multipart(fields: Record<string, string>, files: { field: string; name: string; type: string; body: Uint8Array }[] = []) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  for (const f of files) {
    fd.append(f.field, new Blob([f.body], { type: f.type }), f.name);
  }
  return fd;
}

async function wipeFixtures() {
  const users = await prisma.user.findMany({ where: { username: { startsWith: CS } } });
  const ids = users.map((u) => u.id);
  const cases = await prisma.patientCase.findMany({
    where: { OR: [{ name: { startsWith: CS } }, { caseId: { startsWith: CS } }, ...(ids.length ? [{ createdBy: { in: ids } }] : [])] },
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
    await prisma.pendingApproval.deleteMany({ where: { caseId: { in: caseIds } } });
    await prisma.patientCase.deleteMany({ where: { id: { in: caseIds } } });
  }
  const storage = process.env.STORAGE_DIR ?? path.resolve("storage");
  for (const g of guids) {
    fs.rmSync(path.join(storage, g), { recursive: true, force: true });
  }
  if (ids.length) {
    // Status changes now write notifications (F-28) → drop them before users.
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
    await prisma.userRole.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  // T1: drop the fixture roles last — user_roles reference them.
  await wipeLegacyRoles(ROLES);
}

test.before(async () => {
  await wipeFixtures();
  const [admin, submit, planner, qa, clientA, clientB, noPerm] = await Promise.all([
    createUser(ADMIN),
    createUser(SUBMIT),
    createUser(PLANNER),
    createUser(QA),
    createUser(CLIENT_A),
    createUser(CLIENT_B),
    createUser(NO_PERM),
  ]);
  plannerId = planner.id;
  qaId = qa.id;
  clientIdA = clientA.id;
  const superAdmin = await prisma.role.findUniqueOrThrow({ where: { name: "super_admin" } });
  const [caseSubmission, treatmentPlanner, qualityCheck, clientRole] = await Promise.all([
    legacyRole(ROLES, "case_submission"),
    legacyRole(ROLES, "treatment_planner"),
    legacyRole(ROLES, "quality_check"),
    legacyRole(ROLES, "client"),
  ]);
  caseSubmissionRole = caseSubmission;
  treatmentPlannerRole = treatmentPlanner;
  qualityCheckRole = qualityCheck;
  await prisma.userRole.createMany({
    data: [
      { userId: admin.id, roleId: superAdmin.id },
      { userId: submit.id, roleId: caseSubmission.id },
      { userId: planner.id, roleId: treatmentPlanner.id },
      { userId: qa.id, roleId: qualityCheck.id },
      { userId: clientA.id, roleId: clientRole.id },
      { userId: clientB.id, roleId: clientRole.id },
      // NO_PERM: create user with no role → 403 on every gated route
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
  noPermToken = await login(NO_PERM.email, NO_PERM.password);
});

test.after(async () => {
  await wipeFixtures();
  if (server) {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});

// ---- helpers ---------------------------------------------------------------
async function createCase(token: string, body: Record<string, string> = {}, opts: { qaId?: number } = {}) {
  const r = await call(token, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({ name: "cs Patient", ...body }),
  });
  const b = await j(r);
  assert.equal(r.status, 200, `store failed: ${JSON.stringify(b)}`);
  // Q6: status 3 routes CaseStatusUser.user_id → qaId; pointer must be set
  // before any 1→3 transition (schema has no qa_id on the create form).
  if (opts.qaId != null) {
    await prisma.patientCase.update({ where: { id: b.data.id }, data: { qaId: opts.qaId } });
  }
  return b.data as Record<string, any>;
}

// ---- auth + gates -----------------------------------------------------------
test("401: no token on /patient_cases → envelope 401", async () => {
  const r = await call(null, "/api/patient_cases");
  assert.equal(r.status, 401);
  const b = await j(r);
  assert.deepEqual(Object.keys(b).sort(), ["data", "message", "status"]);
  assert.equal(b.message, "Unauthenticated.");
});

test("403: role-less user on list → standard unauthorized message", async () => {
  const r = await call(noPermToken, "/api/patient_cases");
  assert.equal(r.status, 403);
  const b = await j(r);
  assert.equal(b.message, "This action is unauthorized.");
});

// ---- list -------------------------------------------------------------------
test("list: paginator shape + §5.5 row keys", async () => {
  const c = await createCase(submitToken, { case_id: "cs-list-1", case_priority: "High" });
  const r = await call(adminToken, "/api/patient_cases");
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.deepEqual(Object.keys(b).sort(), ["data", "message", "status"]);
  const page = b.data;
  for (const k of [
    "current_page",
    "data",
    "first_page_url",
    "from",
    "last_page",
    "last_page_url",
    "links",
    "next_page_url",
    "path",
    "per_page",
    "prev_page_url",
    "to",
    "total",
  ]) {
    assert.ok(k in page, `paginator missing ${k}`);
  }
  const row = page.data.find((x: any) => x.guid === c.guid);
  assert.ok(row, "created case missing from list");
  for (const k of [
    "id",
    "guid",
    "client_id",
    "planner_id",
    "case_id",
    "status",
    "case_category",
    "case_category_type",
    "case_priority",
    "expected_time",
    "start_date_time",
    "name",
    "email",
    "age",
    "gender",
    "chief_complaint",
    "case_type",
    "assign_to",
    "created_at",
    "created_by",
    "created_user",
    "planner",
  ]) {
    assert.ok(k in row, `list row missing ${k}`);
  }
  assert.equal(row.status, STATUS.NEW_CASE);
  assert.equal(row.case_priority, "High");
});

// ---- §10 list parity: `search` + clinic AND semantics (T1 / B3) ------------
// caseFilters builds OR-groups then AND-s them together: `search` (patient
// name OR case id) and `clinic_name` each widen on their own columns, but both
// must hold. A flat OR would let a search match leak past the clinic scope.
test("list: `search` matches patient name AND case id (insensitive); miss → 0", async () => {
  await createCase(submitToken, { case_id: "cs-srch-a", name: "cs Needle Alpha" });
  await createCase(submitToken, { case_id: "cs-srch-b", name: "cs Needle Beta" });

  // name hit — only the two needle cases exist (everything else is "cs Patient")
  const byName = await j(await call(adminToken, "/api/patient_cases?search=cs%20Needle"));
  assert.equal(byName.status, 200);
  assert.equal(byName.data.total, 2, "name search must narrow the list");
  const ids = byName.data.data.map((x: any) => x.case_id).sort();
  assert.deepEqual(ids, ["cs-srch-a", "cs-srch-b"]);

  // case-id hit — the second OR leg of the search clause
  const byId = await j(await call(adminToken, "/api/patient_cases?search=cs-srch-b"));
  assert.equal(byId.data.total, 1);
  assert.equal(byId.data.data[0].case_id, "cs-srch-b");

  const miss = await j(await call(adminToken, "/api/patient_cases?search=zzz-no-case-zzz"));
  assert.equal(miss.status, 200);
  assert.equal(miss.data.total, 0);
  assert.deepEqual(miss.data.data, []);
});

test("list: `search` ANDs with `clinic_name` (flat OR would leak the twin)", async () => {
  const clientB = await prisma.user.findUniqueOrThrow({ where: { username: CLIENT_B.username } });
  // Distinct clinics on the two owning clients; reset afterwards so later
  // tests in this file see the untouched fixtures.
  await prisma.user.update({ where: { id: clientIdA }, data: { clinicName: "Clinic Alpha" } });
  await prisma.user.update({ where: { id: clientB.id }, data: { clinicName: "Clinic Beta" } });
  try {
    // same patient name on both, different owning clinic
    await createCase(submitToken, {
      case_id: "cs-cl-a",
      name: "cs Twin X",
      client_id: String(clientIdA),
    });
    await createCase(submitToken, {
      case_id: "cs-cl-b",
      name: "cs Twin X",
      client_id: String(clientB.id),
    });

    // search alone → both twins
    const alone = await j(await call(adminToken, "/api/patient_cases?search=cs%20Twin"));
    assert.equal(alone.data.total, 2, "search alone must match both twins");

    // + clinic_name → only the Alpha-owned twin. Under a flat OR the Beta twin
    // would still match via `search` and leak past the clinic scope.
    const scoped = await j(
      await call(adminToken, "/api/patient_cases?search=cs%20Twin&clinic_name=Clinic%20Alpha")
    );
    assert.equal(scoped.data.total, 1, "clinic_name must AND with search, not OR");
    assert.equal(scoped.data.data[0].case_id, "cs-cl-a");

    // clinic alone → still just the Alpha twin (clinic leg works on its own)
    const clinicOnly = await j(
      await call(adminToken, "/api/patient_cases?clinic_name=Clinic%20Beta")
    );
    assert.equal(clinicOnly.data.total, 1, "clinic_name alone must filter");
    assert.equal(clinicOnly.data.data[0].case_id, "cs-cl-b");
  } finally {
    await prisma.user.update({ where: { id: clientIdA }, data: { clinicName: null } });
    await prisma.user.update({ where: { id: clientB.id }, data: { clinicName: null } });
  }
});

// ---- §10 list parity: `sort_by`/`order` (T1) --------------------------------
// caseOrderBy whitelists scalar columns (CASE_SORT in cases.ts) across all
// three case lists (main / completed / histories). Unknown key must never 500
// — Laravel parity: bad sort is ignored. Fallback differs per list: main list
// → §10 bucket default (2026-10-20); completed/histories → createdAt desc.
test("list: sort_by=case_id asc/desc honored; unknown key → 200 fallback", async () => {
  await createCase(submitToken, { case_id: "cs-sort-b" });
  await createCase(submitToken, { case_id: "cs-sort-a" });
  await createCase(submitToken, { case_id: "cs-sort-c" });

  const asc = await j(
    await call(adminToken, "/api/patient_cases?search=cs-sort&sort_by=case_id&order=asc&per_page=100")
  );
  assert.equal(asc.status, 200);
  const ascIds = asc.data.data.map((x: any) => x.case_id);
  assert.deepEqual(ascIds, ["cs-sort-a", "cs-sort-b", "cs-sort-c"], "case_id asc");

  const desc = await j(
    await call(adminToken, "/api/patient_cases?search=cs-sort&sort_by=case_id&order=desc&per_page=100")
  );
  assert.deepEqual(
    desc.data.data.map((x: any) => x.case_id),
    ["cs-sort-c", "cs-sort-b", "cs-sort-a"],
    "case_id desc"
  );

  // `guard_name` is NOT in CASE_SORT → main list falls back to the bucket
  // default (still createdAt desc here: all three cases are status 1/b0),
  // no 500
  const bad = await j(
    await call(adminToken, "/api/patient_cases?search=cs-sort&sort_by=guard_name&order=desc")
  );
  assert.equal(bad.status, 200, "unknown sort key must not 500");
  assert.equal(bad.data.total, 3, "filter still applies under fallback sort");

  // shared caseOrderBy also serves completed_cases + cases_histories
  const comp = await call(adminToken, "/api/patient_case/completed_cases?sort_by=case_id&order=desc");
  assert.equal(comp.status, 200, "completed_cases honors sort_by");
  const hist = await call(adminToken, "/api/cases_histories?sort_by=name&order=asc");
  assert.equal(hist.status, 200, "cases_histories honors sort_by");
});

// ---- §10 bucket default order (2026-10-20) ---------------------------------
// No whitelisted sort_by on the MAIN list → FRONTEND-PROMPT §10 buckets:
// b0 status NEW_CASE(1) → b1 casePriority "urgent" → b2 "modification" →
// b3 status {7,9,10,15} → b4 rest; createdAt desc inside each bucket.
// Status/priority are stamped straight via prisma (transitions would need the
// full Q4/Q6 flow) and createdAt is pinned per row so same-ms creation can't
// flip the within-bucket order (deterministic, no flake).
test("list: default order = §10 bucket order; explicit sort beats it", async () => {
  // fixture prefix `cs-bucket` (search matches case_id — see sort test above)
  const cid = ["cs-bucket-0", "cs-bucket-1", "cs-bucket-2", "cs-bucket-3", "cs-bucket-4", "cs-bucket-5"];
  const rowId: Record<string, number> = {};
  for (const id of cid) rowId[id] = (await createCase(submitToken, { case_id: id })).id;

  // [case_id, status, casePriority] — creation order 0..5 = createdAt asc
  const plan: Array<[string, number, string | null]> = [
    ["cs-bucket-0", 1, null], // b0 NEW_CASE
    ["cs-bucket-1", 3, "urgent"], // b1 (status must leave 1 or b0 wins)
    ["cs-bucket-2", 4, "modification"], // b2
    ["cs-bucket-3", 9, null], // b3 PENDING_STEP_FILES
    ["cs-bucket-4", 15, null], // b3 APPROVE_PLAN (newer → sorts before cs-bucket-3)
    ["cs-bucket-5", 3, null], // b4 rest
  ];
  const base = Date.now() - 600_000; // fixed, distinct minutes per row
  for (let i = 0; i < plan.length; i++) {
    const [id, status, priority] = plan[i];
    await prisma.patientCase.update({
      where: { id: rowId[id] },
      data: { status, casePriority: priority, createdAt: new Date(base + i * 60_000) },
    });
  }
  const expected = [
    "cs-bucket-0", // b0
    "cs-bucket-1", // b1
    "cs-bucket-2", // b2
    "cs-bucket-4", // b3, createdAt desc (4 stamped after 3)
    "cs-bucket-3", // b3
    "cs-bucket-5", // b4
  ];

  // 1. no sort param → bucket order
  const def = await j(await call(adminToken, "/api/patient_cases?search=cs-bucket&per_page=100"));
  assert.equal(def.status, 200);
  assert.deepEqual(
    def.data.data.map((x: any) => x.case_id),
    expected,
    "bucket default order"
  );

  // 2. pagination slices the ORDERED id list (page 2 = buckets tail, not newest)
  const p1 = await j(await call(adminToken, "/api/patient_cases?search=cs-bucket&per_page=3&current_page=1"));
  assert.deepEqual(
    p1.data.data.map((x: any) => x.case_id),
    expected.slice(0, 3),
    "page 1 = first 3 of bucket order"
  );
  const p2 = await j(await call(adminToken, "/api/patient_cases?search=cs-bucket&per_page=3&current_page=2"));
  assert.deepEqual(
    p2.data.data.map((x: any) => x.case_id),
    expected.slice(3),
    "page 2 = rest of bucket order"
  );

  // 3. explicit whitelisted sort BEATS the bucket default
  const asc = await j(
    await call(adminToken, "/api/patient_cases?search=cs-bucket&sort_by=case_id&order=asc&per_page=100")
  );
  assert.equal(asc.status, 200);
  assert.deepEqual(
    asc.data.data.map((x: any) => x.case_id),
    cid,
    "explicit sort_by=case_id beats buckets"
  );

  // 4. unknown sort key → bucket default (never 500, never createdAt desc)
  const bad = await j(
    await call(adminToken, "/api/patient_cases?search=cs-bucket&sort_by=guard_name&per_page=100")
  );
  assert.equal(bad.status, 200, "unknown sort key must not 500");
  assert.deepEqual(
    bad.data.data.map((x: any) => x.case_id),
    expected,
    "unknown sort falls back to bucket default"
  );
});

// ---- store ------------------------------------------------------------------
test("store: super_admin without case_id → 422 required", async () => {
  const r = await call(adminToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({ name: "cs Admin NoId" }),
  });
  assert.equal(r.status, 422);
  const b = await j(r);
  assert.equal(b.message, "The case id field is required.");
});

test("store: name required → 422", async () => {
  const r = await call(submitToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({ email: "x@y.z" }),
  });
  assert.equal(r.status, 422);
  const b = await j(r);
  assert.match(b.message, /name/i);
});

test("store: duplicate case_id → 422 Laravel-style", async () => {
  await createCase(submitToken, { case_id: "cs-dupe" });
  const r = await call(submitToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({ name: "cs Dupe", case_id: "cs-dupe" }),
  });
  assert.equal(r.status, 422);
  const b = await j(r);
  assert.equal(b.message, "The case id has already been taken.");
});

test("store: client actor self-owns (client_id stamped)", async () => {
  // client role has patient-cases-store
  const clientToken = await login(CLIENT_A.email, CLIENT_A.password);
  const c = await createCase(clientToken, { name: "cs Owned", case_id: "cs-owned" });
  assert.equal(c.client_id, clientIdA);
  assert.equal(c.status, STATUS.NEW_CASE);
  assert.ok(c.guid);
});

// ---- detail -----------------------------------------------------------------
test("detail: 62-key projection + status labels + aliases", async () => {
  const c = await createCase(submitToken, { case_id: "cs-detail" });
  const r = await call(adminToken, `/api/patient_cases/${c.guid}`);
  assert.equal(r.status, 200);
  const b = await j(r);
  const d = b.data;
  const keys = Object.keys(d);
  assert.ok(keys.length >= 62, `expected ≥62 keys, got ${keys.length}`);
  for (const k of [
    "id",
    "guid",
    "created_by",
    "client_id",
    "sub_client_id",
    "verified_by_client",
    "new_status_label",
    "status",
    "status_label",
    "case_id",
    "stl_upper_file",
    "stl_lower_file",
    "stl_byte_scan_file",
    "stl_byte_scan_file2",
    "planner_id",
    "qa_id",
    "post_processing_id",
    "users",
    "images",
    "xrays",
    "pdfs",
    "created_user",
    "case_plans",
    "case_status_users",
    "planner",
    "qa",
    "post_processing",
  ]) {
    assert.ok(k in d, `detail missing ${k}`);
  }
  assert.equal(d.status_label, "New Case");
  assert.equal(d.new_status_label, d.status_label);
  assert.equal(d.users, null); // D17/capture: null
});

test("detail: by numeric id works; unknown → 404", async () => {
  const c = await createCase(submitToken, { case_id: "cs-byid" });
  const okR = await call(adminToken, `/api/patient_cases/${c.id}`);
  assert.equal(okR.status, 200);
  const miss = await call(adminToken, "/api/patient_cases/999999999");
  assert.equal(miss.status, 404);
});

test("detail: IDOR — client A cannot read client B case; internal can", async () => {
  const tokenB = await login(CLIENT_B.email, CLIENT_B.password);
  const owned = await createCase(tokenB, { name: "cs B case", case_id: "cs-b-case" });
  const rA = await call((await login(CLIENT_A.email, CLIENT_A.password)), `/api/patient_cases/${owned.guid}`);
  assert.equal(rA.status, 404);
  const rAdmin = await call(adminToken, `/api/patient_cases/${owned.guid}`);
  assert.equal(rAdmin.status, 200);
});

// ---- update -----------------------------------------------------------------
test("update: POST-only multipart, guid preserved, case_id uniqueness on change", async () => {
  const c = await createCase(submitToken, { case_id: "cs-upd-1", name: "cs Before" });
  await createCase(submitToken, { case_id: "cs-upd-2" });

  // PUT is not a write verb in this API (POST-only contract)
  const put = await call(submitToken, `/api/patient_cases/${c.guid}`, {
    method: "PUT",
    body: multipart({ name: "cs Put" }),
  });
  assert.equal(put.status, 404);

  const dupe = await call(submitToken, `/api/patient_cases/update/${c.guid}`, {
    method: "POST",
    body: multipart({ name: "cs After", case_id: "cs-upd-2" }),
  });
  assert.equal(dupe.status, 422);
  assert.equal((await j(dupe)).message, "The case id has already been taken.");

  const r = await call(submitToken, `/api/patient_cases/update/${c.guid}`, {
    method: "POST",
    body: multipart({ name: "cs After", case_id: "cs-upd-1b", case_priority: "Urgent" }),
  });
  assert.equal(r.status, 200);
  const d = (await j(r)).data;
  assert.equal(d.guid, c.guid, "guid must be preserved on update");
  assert.equal(d.case_id, "cs-upd-1b");
  assert.equal(d.name, "cs After");
  assert.equal(d.case_priority, "Urgent");
});

// ---- delete -----------------------------------------------------------------
test("delete: soft-delete → detail 404 + excluded from list; unknown → 404", async () => {
  const c = await createCase(submitToken, { case_id: "cs-del-1" });
  const del = await call(adminToken, `/api/patient_cases/${c.guid}`, { method: "DELETE" });
  assert.equal(del.status, 200);
  assert.equal((await j(del)).message, "Case deleted");

  const detail = await call(adminToken, `/api/patient_cases/${c.guid}`);
  assert.equal(detail.status, 404);

  const list = await j(await call(adminToken, "/api/patient_cases"));
  assert.ok(!list.data.data.some((x: any) => x.guid === c.guid));

  const miss = await call(adminToken, "/api/patient_cases/does-not-exist", { method: "DELETE" });
  assert.equal(miss.status, 404);
});

// ---- unique check spans soft-deleted rows ----------------------------------
// Regression: assertUnique + check_case_id both filtered deletedAt:null while
// the DB caseId @unique does not → a deleted-held id read exists:false and the
// store passed the check then 500'd on P2002 (active dupe = 422, deleted
// dupe = 500). See docs/regression-unique-check-soft-deleted-rows.md.
test("case_id held by a soft-deleted row → probe exists:true + store/update 422 (not 500)", async () => {
  const c = await createCase(submitToken, { case_id: "cs-del-uniq" });
  const del = await call(adminToken, `/api/patient_cases/${c.guid}`, { method: "DELETE" });
  assert.equal(del.status, 200);

  const probe = await j(await call(submitToken, "/api/check_case_id/cs-del-uniq"));
  assert.equal(probe.data.exists, true, "probe must span deleted rows (form can't offer an id store rejects)");

  const store = await call(submitToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart({ name: "cs Del Uniq", case_id: "cs-del-uniq" }),
  });
  assert.equal(store.status, 422, "was 500 — assertUnique filtered deletedAt then P2002");
  assert.equal((await j(store)).message, "The case id has already been taken.");

  const other = await createCase(submitToken, { case_id: "cs-del-uniq-other" });
  const upd = await call(submitToken, `/api/patient_cases/update/${other.guid}`, {
    method: "POST",
    body: multipart({ name: "cs Other", case_id: "cs-del-uniq" }),
  });
  assert.equal(upd.status, 422);
  assert.equal((await j(upd)).message, "The case id has already been taken.");
});

// ---- Q5 case_assign_to ------------------------------------------------------
test("assign_to: invalid planner / missing target / success sets status 2 + history", async () => {
  const c = await createCase(submitToken, { case_id: "cs-asg-1" });

  const missing = await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({}),
  });
  assert.equal(missing.status, 422);
  assert.equal((await j(missing)).message, "The p case id field is required.");

  const badUser = await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, assign_to: 999999 }),
  });
  assert.equal(badUser.status, 422);
  assert.equal((await j(badUser)).message, "The selected assign to is invalid.");

  // assign to a user without the planner capability set (a client)
  const notPlanner = await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, assign_to: clientIdA }),
  });
  assert.equal(notPlanner.status, 422);

  const r = await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, assign_to: plannerId }),
  });
  const body = await j(r);
  assert.equal(r.status, 200, JSON.stringify(body));
  const d = body.data;
  assert.equal(d.status, STATUS.IN_PLANNING);
  assert.equal(d.planner_id, plannerId);
  assert.ok(d._assign.statusUserId);
  assert.ok(d._assign.commentId);

  const hist = d.case_status_users.find((h: any) => h.id === d._assign.statusUserId);
  assert.ok(hist);
  assert.equal(hist.case_status, STATUS.IN_PLANNING);
  assert.equal(hist.user_id, plannerId);
  const comment = hist.cases_status_users_comments.find((x: any) => x.id === d._assign.commentId);
  assert.ok(comment);
  assert.match(comment.body, /^Case is assigned to /);

  const missCase = await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: "cs-nope", assign_to: plannerId }),
  });
  assert.equal(missCase.status, 404);
});

// S6 dashboard sends user_id (not assign_to) — accept both aliases (cases.ts:674).
test("assign_to: accepts frontend user_id alias as assign_to", async () => {
  const c = await createCase(submitToken, { case_id: "cs-asg-uid" });
  const r = await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, user_id: plannerId }),
  });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  assert.equal(b.data.status, STATUS.IN_PLANNING);
  assert.equal(b.data.planner_id, plannerId);
});

// ---- Q4/Q6 update_patient_case_status ---------------------------------------
test("status: 422 invalid / dead 17; 404 unknown; 403 without transition perm", async () => {
  const c = await createCase(submitToken, { case_id: "cs-st-1" }, { qaId });

  const inv = await call(adminToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 17 }),
  });
  assert.equal(inv.status, 422);
  assert.equal((await j(inv)).message, "The selected case status is invalid.");

  const miss = await call(adminToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: "cs-nope", case_status: 3 }),
  });
  assert.equal(miss.status, 404);

  // case_submission HAS ready-for-qa — transition 1→3 succeeds
  const okR = await call(submitToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 3, comments: "cs ready" }),
  });
  const okBody = await j(okR);
  assert.equal(okR.status, 200, JSON.stringify(okBody));
  const d = okBody.data;
  assert.equal(d.status, STATUS.READY_FOR_QA);
  assert.ok(d._status_change.statusUserId);
  assert.ok(Array.isArray(d._status_change.commentIds));

  // from 3, case_submission cannot approve-planner-case (needs quality_check)
  const forbidden = await call(submitToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 7 }),
  });
  assert.equal(forbidden.status, 403);
});

test("status: Q4 history writers + V() comment + user comment for ready-for-qa", async () => {
  const c = await createCase(submitToken, { case_id: "cs-st-2" }, { qaId });
  const r = await call(submitToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 3, comments: "cs note" }),
  });
  assert.equal(r.status, 200);
  const d = (await j(r)).data;
  const row = d.case_status_users.find((h: any) => h.id === d._status_change.statusUserId);
  assert.ok(row, "CaseStatusUser row missing from detail");
  assert.equal(row.case_status, 3);
  // Q6: status 3 routes to qaId
  assert.equal(row.user_id, qaId);
  const bodies = row.cases_status_users_comments.map((x: any) => x.body);
  assert.ok(bodies.some((b: string) => b === "cs note"), `user comment missing: ${JSON.stringify(bodies)}`);
});

// Story 2+3 (G2/G3/G5) — the three bundle contract gaps: created_by on history
// rows, comment `comments` alias, role_name on every embedded user_detail.
test("status G2/G3/G5: created_by = actor, comment `comments` alias, user_detail.role_name", async () => {
  const submitUser = await prisma.user.findUniqueOrThrow({ where: { email: SUBMIT.email } });
  const c = await createCase(submitToken, { case_id: "cs-gaps" }, { qaId });
  await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, assign_to: plannerId }),
  });

  // Story 2: detail embeds role_name (creator self-own → the submit fixture role;
  // planner → the planner fixture role). Names come from the fixture, not the seed.
  const detail = (await j(await call(adminToken, `/api/patient_cases/${c.guid}`))).data;
  assert.equal(detail.created_user?.role_name, caseSubmissionRole.name);
  assert.equal(detail.planner?.role_name, treatmentPlannerRole.name);

  // Story 3: transition 2→3 as submit (has ready-for-qa) — Q6 routes qaId
  const r = await call(submitToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 3, comments: "cs gap note" }),
  });
  const rb = await j(r);
  assert.equal(r.status, 200, JSON.stringify(rb));
  const d = rb.data;
  const row = d.case_status_users.find((h: any) => h.id === d._status_change.statusUserId);
  assert.ok(row);
  assert.equal(row.user_id, qaId); // Q6 route unchanged
  assert.equal(row.created_by, submitUser.id); // Story 3 (G3): actor, not route
  const note = row.cases_status_users_comments.find((x: any) => x.body === "cs gap note");
  assert.ok(note, JSON.stringify(row.cases_status_users_comments));
  assert.equal(note.comments, "cs gap note"); // Story 3 (G2): bundle reads `comments`
  assert.equal(row.user_detail?.role_name, qualityCheckRole.name); // Story 2: routed user's role
});

test("status: 1→3 without qa pointer → 422, status unchanged", async () => {
  const c = await createCase(submitToken, { case_id: "cs-st-noqa" }); // qaId null
  const r = await call(submitToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 3 }),
  });
  assert.equal(r.status, 422);
  assert.equal((await j(r)).message, "Case is not assigned yet to any QA");
  const fresh = await j(await call(adminToken, `/api/patient_cases/${c.guid}`));
  assert.equal(fresh.data.status, STATUS.NEW_CASE);
});

test("status: lifecycle assign → ortho approve → step files → complete (Q6 pointers)", async () => {
  const clientToken = await login(CLIENT_A.email, CLIENT_A.password);
  const c = await createCase(clientToken, { name: "cs Lifecycle", case_id: "cs-life" }, { qaId });
  // client self-owns → client_id = clientIdA (the ortho/client role pointer for 7/9/…)
  // assign sets status 2; treatment_planner has no ready-for-qa (seed ROLE_BINDINGS).
  // Q6: 2→3 is case_submission / quality_check.
  await call(adminToken, "/api/patient_cases/case_assign_to", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, assign_to: plannerId }),
  });
  const r3 = await call(submitToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 3 }),
  });
  const b3 = await j(r3);
  assert.equal(r3.status, 200, JSON.stringify(b3));
  // QA → approve plan path 3→7
  const qaTok = await login(QA.email, QA.password);
  const r7 = await call(qaTok, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 7 }),
  });
  const b7 = await j(r7);
  assert.equal(r7.status, 200, JSON.stringify(b7));
  const d7 = b7.data;
  assert.equal(d7.status, 7);
  const row7 = d7.case_status_users.find((h: any) => h.id === d7._status_change.statusUserId);
  assert.equal(row7.user_id, clientIdA, "Q6: status 7 → clientId");

  // client (ortho) 7→9 step files — from 7 + perm approve-case-by-ortho
  const r9 = await call(clientToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 9 }),
  });
  const b9 = await j(r9);
  assert.equal(r9.status, 200, JSON.stringify(b9));

  // post_processing role: upload-stl-file 9→11 — needs postProcessingId for Q6 11
  const postUser = await prisma.user.create({
    data: {
      username: "cspost",
      email: "cspost@example.com",
      passwordHash: await bcrypt.hash("CsPost-Pass-99", 10),
      firstName: "Cs",
      lastName: "Post",
      fullName: "Cs Post",
      is_active: 1,
    },
  });
  const postRole = await legacyRole(ROLES, "post_processing");
  await prisma.userRole.create({ data: { userId: postUser.id, roleId: postRole.id } });
  await prisma.patientCase.update({ where: { id: c.id as number }, data: { postProcessingId: postUser.id } });
  const postTok = await login("cspost@example.com", "CsPost-Pass-99");
  const r11 = await call(postTok, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 11 }),
  });
  const b11 = await j(r11);
  assert.equal(r11.status, 200, JSON.stringify(b11));
  const d11 = b11.data;
  const row11 = d11.case_status_users.find((h: any) => h.id === d11._status_change.statusUserId);
  assert.equal(row11.user_id, clientIdA, "Q6: status 11 → clientId");

  // client case-complete 11→18
  const r18 = await call(clientToken, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 18 }),
  });
  const b18 = await j(r18);
  assert.equal(r18.status, 200, JSON.stringify(b18));
  const d18 = b18.data;
  assert.equal(d18.status, 18);
  const row18 = d18.case_status_users.find((h: any) => h.id === d18._status_change.statusUserId);
  assert.equal(row18.user_id, clientIdA, "Q6: status 18 → clientId");
});

// Form B (FRONTEND-PROMPT §7): multipart field + WeTransfer link persisted on
// successful status change; Form A leaves both null.
test("Form B: 9→11 with stl_file_by_post_processing + WeTransfer link persists both", async () => {
  const clientToken = await login(CLIENT_A.email, CLIENT_A.password);
  // Client self-owns so Q6 11 routes to clientIdA (same shape as lifecycle test).
  const c = await createCase(clientToken, { case_id: "cs-formb" }, { qaId });
  const postUser = await prisma.user.create({
    data: {
      username: "csformb",
      email: "csformb@example.com",
      passwordHash: await bcrypt.hash("CsFormB-Pass9", 10),
      firstName: "Cs",
      lastName: "FormB",
      fullName: "Cs FormB",
      is_active: 1,
    },
  });
  const postRole = await legacyRole(ROLES, "post_processing");
  await prisma.userRole.create({ data: { userId: postUser.id, roleId: postRole.id } });
  await prisma.patientCase.update({
    where: { id: c.id as number },
    data: { status: 9, postProcessingId: postUser.id },
  });
  const postTok = await login("csformb@example.com", "CsFormB-Pass9");

  const stlBytes = new Uint8Array([0x73, 0x74, 0x6c, 0x46, 0x42]);
  const fd = multipart(
    {
      p_case_id: c.guid,
      case_status: "11",
      stl_file_by_post_processing_we_transfer_link: "https://we.tl/t-formb",
    },
    [{ field: "stl_file_by_post_processing", name: "post.stl", type: "application/octet-stream", body: stlBytes }],
  );
  const r = await call(postTok, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: fd,
  });
  const b = await j(r);
  assert.equal(r.status, 200, JSON.stringify(b));
  const d = b.data;
  assert.equal(d.status, 11);
  assert.ok(d.stl_file_by_post_processing, "Form B file not persisted");
  assert.match(d.stl_file_by_post_processing!, /\.stl$/);
  assert.equal(d.stl_file_by_post_processing_we_transfer_link, "https://we.tl/t-formb");

  // File is served via scalar-field path (whitelisted SCALAR_FILE_FIELDS).
  const fileR = await call(adminToken, `/api/files/${d.guid}?field=stl_file_by_post_processing`);
  assert.equal(fileR.status, 200);
  assert.deepEqual(new Uint8Array(await fileR.arrayBuffer()), stlBytes);

  // Form A (JSON, no extras) must not clobber the Form B fields.
  const formA = await call(postTok, "/api/patient_cases/update_patient_case_status", {
    method: "POST",
    body: JSON.stringify({ p_case_id: c.guid, case_status: 13 }),
  });
  const fa = await j(formA);
  assert.equal(formA.status, 200, JSON.stringify(fa));
  assert.equal(fa.data.stl_file_by_post_processing, d.stl_file_by_post_processing);
  assert.equal(fa.data.stl_file_by_post_processing_we_transfer_link, "https://we.tl/t-formb");
});

// ---- completed_cases --------------------------------------------------------
test("completed_cases: only status 18; singular path", async () => {
  const open = await createCase(submitToken, { case_id: "cs-comp-open" });
  const done = await createCase(submitToken, { case_id: "cs-comp-done" });
  // force status 18 via direct write (transition path already covered above)
  await prisma.patientCase.update({ where: { id: done.id as number }, data: { status: 18 } });

  const r = await call(adminToken, "/api/patient_case/completed_cases");
  assert.equal(r.status, 200);
  const b = await j(r);
  const guids = b.data.data.map((x: any) => x.guid);
  assert.ok(guids.includes(done.guid));
  assert.ok(!guids.includes(open.guid));
});

// ---- histories + check_case_id + dropdowns ---------------------------------
test("cases_histories: reduced row keys + paginator; auth required", async () => {
  await createCase(submitToken, { case_id: "cs-hist-1" });
  const unauth = await call(null, "/api/cases_histories");
  assert.equal(unauth.status, 401);
  const r = await call(adminToken, "/api/cases_histories");
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.ok(Array.isArray(b.data.data));
  const row = b.data.data.find((x: any) => String(x.case_id || "").startsWith("cs"));
  assert.ok(row);
  for (const k of ["id", "guid", "name", "case_id", "gender", "status", "case_priority", "start_date_time", "created_at"]) {
    assert.ok(k in row, `history row missing ${k}`);
  }
});

test("check_case_id: exists true/false envelope", async () => {
  await createCase(submitToken, { case_id: "cs-probe-yes" });
  const yes = await j(await call(adminToken, "/api/check_case_id/cs-probe-yes"));
  assert.equal(yes.data.exists, true);
  assert.equal(yes.data.case_id, "cs-probe-yes");
  const no = await j(await call(adminToken, "/api/check_case_id/cs-probe-no"));
  assert.equal(no.data.exists, false);
});

test("planner dropdowns: /user/treatment-planners[+quality-check]", async () => {
  const planners = await j(await call(adminToken, "/api/user/treatment-planners"));
  assert.ok(Array.isArray(planners.data));
  assert.ok(planners.data.some((u: any) => u.id === plannerId));
  const qaList = await j(await call(adminToken, "/api/user/treatment-planners-quality-check"));
  assert.ok(qaList.data.some((u: any) => u.id === qaId));
  for (const u of [...planners.data, ...qaList.data]) {
    for (const k of ["id", "guid", "username", "first_name", "last_name", "full_name", "email", "profile_pic", "clinic_name", "status"]) {
      assert.ok(k in u, `user brief missing ${k}`);
    }
  }
  // auth required
  assert.equal((await call(null, "/api/user/treatment-planners")).status, 401);
});

// ---- files ------------------------------------------------------------------
test("files: multipart upload lands STL + image rows; serve via /files; no static path", async () => {
  const stlBytes = new Uint8Array([0x73, 0x74, 0x6c, 0x00, 0x01]); // fake STL
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const r = await call(submitToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart(
      { name: "cs Files", case_id: "cs-files-1" },
      [
        { field: "stl_upper_file", name: "upper.stl", type: "application/octet-stream", body: stlBytes },
        { field: "patient_images[]", name: "face.png", type: "image/png", body: pngBytes },
        { field: "xray_images[]", name: "pano.jpg", type: "image/jpeg", body: pngBytes },
      ]
    ),
  });
  const storeBody = await j(r);
  assert.equal(r.status, 200, JSON.stringify(storeBody));
  const d = storeBody.data;
  assert.ok(d.stl_upper_file, "stl_upper_file not set");
  assert.match(d.stl_upper_file!, /\.stl$/);
  assert.equal(d.images.length, 1);
  assert.equal(d.xrays.length, 1);

  // serve STL by scalar field
  const fileR = await call(adminToken, `/api/files/${d.guid}?field=stl_upper_file`);
  assert.equal(fileR.status, 200);
  const buf = new Uint8Array(await fileR.arrayBuffer());
  assert.deepEqual(buf, stlBytes);

  // serve image row by image guid
  const imgGuid = d.images[0].guid;
  const imgR = await call(adminToken, `/api/files/${imgGuid}`);
  assert.equal(imgR.status, 200);

  // unauthenticated → 401
  assert.equal((await call(null, `/api/files/${d.guid}?field=stl_upper_file`)).status, 401);

  // unknown → 404
  assert.equal((await call(adminToken, "/api/files/no-such-guid")).status, 404);

  // storage must not be static-exposed
  const staticTry = await call(adminToken, `/storage/cases/${d.guid}/${d.stl_upper_file}`);
  assert.ok(staticTry.status === 404 || staticTry.status === 403, `static serve leaked: ${staticTry.status}`);

  // disallowed extension rejected
  const bad = await call(submitToken, "/api/patient_cases/store", {
    method: "POST",
    body: multipart(
      { name: "cs BadExt", case_id: "cs-files-bad" },
      [{ field: "stl_upper_file", name: "evil.exe", type: "application/octet-stream", body: stlBytes }]
    ),
  });
  assert.equal(bad.status, 422);
});

test("verified_by_client: inert stub returns flag", async () => {
  const c = await createCase(submitToken, { case_id: "cs-vbc" });
  const r = await call(adminToken, `/api/patient_cases/verified_by_client/${c.guid}`);
  assert.equal(r.status, 200);
  const b = await j(r);
  assert.equal(b.data.verified_by_client, 0);
  assert.equal((await call(null, `/api/patient_cases/verified_by_client/${c.guid}`)).status, 401);
});

// ---- 404 envelope -----------------------------------------------------------
test("unknown /api path still 404 envelope", async () => {
  const r = await call(adminToken, "/api/patient_cases-nope");
  assert.equal(r.status, 404);
  const b = await j(r);
  assert.equal(b.message, "Not found");
});
