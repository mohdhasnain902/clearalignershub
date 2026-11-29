// Phase 3 status machine tests — pure guards (no DB) + transactional service
// (dev PG). Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/lib/prisma.js";
import {
  STATUS,
  TRANSITIONS,
  canTransition,
  availableTransitions,
  applyStatusChange,
  StatusMachineError,
  V_EVENT_TEXT,
  STATUS_LABELS,
  type Actor,
} from "../src/lib/statusMachine.js";

// ---- actors (plain objects — guards are pure, no DB roles needed) ---------
const QA: Actor = {
  userId: 101,
  username: "qa_user",
  roles: ["quality_check"],
  permissions: ["ready-for-qa", "reject-planner-case", "approve-planner-case", "need-more-case-info", "update-case-info", "need-case-modification"],
};
const ADMIN: Actor = {
  userId: 102,
  username: "admin",
  roles: ["super_admin"],
  permissions: ["approve-case-by-ortho", "case-complete", "ready-for-qa", "need-more-case-info", "upload-stl-file", "upload-container-file", "case-approve-plan", "case-direct-print-ready", "case-cancel"], // super_admin has every permission
};
const ORTHO: Actor = {
  userId: 103,
  username: "ortho",
  roles: ["client"],
  permissions: ["approve-case-by-ortho", "case-complete", "case-step-files-modification", "case-container-files-modification"],
};
const POST: Actor = {
  userId: 104,
  username: "post",
  roles: ["post_processing"],
  permissions: ["upload-stl-file", "upload-container-file"],
};
const NO_PERMS: Actor = { userId: 105, username: "nobody", roles: ["client"], permissions: [] };

// ---- pure guard tests ------------------------------------------------------
test("guards: 3 Ready For QA — only from the queue {1,2,5,6,8} with perm", () => {
  assert.equal(canTransition(QA, 1, 3), true);
  assert.equal(canTransition(QA, 2, 3), true);
  assert.equal(canTransition(QA, 8, 3), true);
  // F-10: in-production / terminal cases cannot be dragged back to QA.
  assert.equal(canTransition(QA, 7, 3), false);
  assert.equal(canTransition(QA, 11, 3), false);
  assert.equal(canTransition(QA, 3, 3), false);
  assert.equal(canTransition(QA, 4, 3), false);
  assert.equal(canTransition(QA, 18, 3), false);
  assert.equal(canTransition(NO_PERMS, 1, 3), false);
});

test("guards: 7 Approve Treatement plan — only from 3 + approve-planner-case", () => {
  assert.equal(canTransition(QA, 3, 7), true);
  assert.equal(canTransition(QA, 4, 7), false);
  assert.equal(canTransition(ORTHO, 3, 7), false); // no perm
});

test("guards: 15 Approve Plan — D1 super_admin only, from 7", () => {
  assert.equal(canTransition(ADMIN, 7, 15), true);
  assert.equal(canTransition(ORTHO, 7, 15), false); // has perm but not super_admin (D1)
  assert.equal(canTransition(ADMIN, 3, 15), false); // wrong from
});

test("guards: 9 Need Step Files — from 7 (perm) OR from 15 (perm + D1 super_admin)", () => {
  assert.equal(canTransition(ORTHO, 7, 9), true);
  assert.equal(canTransition(ADMIN, 15, 9), true); // D1 alt branch
  assert.equal(canTransition(ORTHO, 15, 9), false); // not super_admin
  assert.equal(canTransition(ORTHO, 3, 9), false);
});

test("guards: 19 Cancel Case — D1 super_admin only, from 7", () => {
  assert.equal(canTransition(ADMIN, 7, 19), true);
  assert.equal(canTransition(ORTHO, 7, 19), false);
});

test("guards: Form B — 11 from {9,13} + upload-stl-file; 12 from {10,14} + upload-container-file", () => {
  assert.equal(canTransition(POST, 9, 11), true);
  assert.equal(canTransition(POST, 13, 11), true);
  assert.equal(canTransition(POST, 10, 11), false);
  assert.equal(canTransition(POST, 10, 12), true);
  assert.equal(canTransition(POST, 14, 12), true);
  assert.equal(canTransition(POST, 9, 12), false);
  assert.equal(canTransition(ORTHO, 9, 11), false); // no upload-stl-file
});

test("guards: 13/14 modification rework — from 11/12 with specific perms", () => {
  assert.equal(canTransition(ORTHO, 11, 13), true);
  assert.equal(canTransition(ORTHO, 12, 14), true);
  assert.equal(canTransition(ORTHO, 11, 14), false);
});

test("guards: 18 Complete Case — from {11,12,16} + case-complete", () => {
  assert.equal(canTransition(ORTHO, 11, 18), true);
  assert.equal(canTransition(ORTHO, 12, 18), true);
  assert.equal(canTransition(ADMIN, 16, 18), true);
  assert.equal(canTransition(ORTHO, 9, 18), false);
});

test("guards: D3 15→16 super_admin setter", () => {
  assert.equal(canTransition(ADMIN, 15, 16), true);
  assert.equal(canTransition(ORTHO, 15, 16), false);
  assert.equal(canTransition(ADMIN, 7, 16), false);
});

test("guards: no transition targets 1/2/17 (intake / Q5 / dead)", () => {
  for (const to of [1, 2, 17]) {
    for (const actor of [ADMIN, QA, ORTHO, POST]) {
      assert.equal(canTransition(actor, 3, to), false, `no transition to ${to}`);
    }
  }
});

test("availableTransitions returns verbatim sic labels", () => {
  const opts = availableTransitions(ORTHO, 7);
  const map = Object.fromEntries(opts.map((o) => [o.to, o.label]));
  assert.equal(map[9], " Need Step Files"); // leading space
  assert.equal(map[10], "Need Container Files");
  assert.equal(map[15], undefined); // not super_admin
  const admin15 = Object.fromEntries(availableTransitions(ADMIN, 7).map((o) => [o.to, o.label]));
  assert.equal(admin15[15], "Approve Plan");
  const postOpts = Object.fromEntries(availableTransitions(POST, 9).map((o) => [o.to, o.label]));
  assert.equal(postOpts[11], "Ready Stl Files");
  // trailing/leading space labels on rework transitions
  const ortho11 = Object.fromEntries(availableTransitions(ORTHO, 11).map((o) => [o.to, o.label]));
  assert.equal(ortho11[13], "Need Stl Files Modification "); // trailing space sic
  assert.equal(ortho11[18], "Complete Case");
});

test("TRANSITIONS matrix covers every V() status as a target; V() texts are 11", () => {
  assert.equal(Object.keys(V_EVENT_TEXT).length, 11);
  const targets = new Set(TRANSITIONS.map((t) => t.to));
  for (const s of Object.keys(V_EVENT_TEXT)) {
    assert.ok(targets.has(Number(s)), `status ${s} must be a transition target`);
  }
  // Q4: statuses 3,4,6,7,15 have NO V() text
  for (const s of [3, 4, 6, 7, 15]) assert.equal(V_EVENT_TEXT[s], undefined);
  // canonical labels present for all writable statuses
  for (const s of targets) assert.ok(STATUS_LABELS[s], `label for ${s}`);
});

// ---- DB integration --------------------------------------------------------
let clientId = 0;
let qaUserId = 0;
let plannerId = 0;
let postId = 0;
let caseId = 0;

test.before(async () => {
  // Clear leftovers from any prior failed run (before-hook failures can leave users).
  await prisma.notification.deleteMany({ where: { user: { email: { endsWith: "@sm-test.local" } } } });
  await prisma.user.deleteMany({ where: { email: { endsWith: "@sm-test.local" } } });
  // Minimal users — roles not needed here (Actor is passed explicitly).
  const mk = (n: string) =>
    prisma.user.create({
      data: { username: n, email: `${n}@sm-test.local`, passwordHash: "x", firstName: "SM", lastName: "Test", fullName: n, is_active: 1 },
    });
  const [c, q, p, po] = await Promise.all([mk("sm_client"), mk("sm_qa"), mk("sm_planner"), mk("sm_post")]);
  clientId = c.id;
  qaUserId = q.id;
  plannerId = p.id;
  postId = po.id;

  const kase = await prisma.patientCase.create({
    data: {
      createdBy: clientId,
      clientId,
      plannerId,
      qaId: qaUserId,
      postProcessingId: postId,
      name: "SM Test Patient",
      status: 1,
    },
  });
  caseId = kase.id;
});

test.after(async () => {
  if (caseId) {
    // Cascade: comments → status users → case.
    const rows = await prisma.caseStatusUser.findMany({ where: { pCaseId: caseId }, select: { id: true } });
    const ids = rows.map((r) => r.id);
    if (ids.length) {
      await prisma.caseStatusComment.deleteMany({ where: { caseStatusUserId: { in: ids } } });
      await prisma.caseStatusUser.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.patientCase.delete({ where: { id: caseId } }).catch(() => {});
  }
  await prisma.notification.deleteMany({ where: { user: { email: { endsWith: "@sm-test.local" } } } });
  await prisma.user.deleteMany({ where: { email: { endsWith: "@sm-test.local" } } });
});

test("applyStatusChange: full lifecycle 1→3→7→9→11→13→11→18 with Q6 rows + V() comments", async () => {
  // 1 → 3 (QA): Q6 routes user_id = qaId; no V() text (Q4: row only)
  const r3 = await applyStatusChange(prisma, { caseId, to: 3, actor: QA });
  assert.equal(r3.caseStatus, 3);
  assert.equal(r3.routedUserId, qaUserId);
  assert.equal(r3.commentIds.length, 0); // no V() for 3
  let kase = await prisma.patientCase.findUnique({ where: { id: caseId } });
  assert.equal(kase!.status, 3);

  // 3 → 7 (Ortho approve): Q6 → client; no V()
  const r7 = await applyStatusChange(prisma, { caseId, to: 7, actor: QA });
  assert.equal(r7.routedUserId, clientId);
  assert.equal(r7.commentIds.length, 0);

  // 7 → 9 (client asks step files): V() "Client Asked for Step files"
  const r9 = await applyStatusChange(prisma, { caseId, to: 9, actor: ORTHO });
  assert.equal(r9.routedUserId, clientId);
  assert.equal(r9.commentIds.length, 1);
  const c9 = await prisma.caseStatusComment.findUnique({ where: { id: r9.commentIds[0] } });
  assert.equal(c9!.body, "Client Asked for Step files");

  // 9 → 11 (post-processing STL ready): V() + user comment appended after
  const r11 = await applyStatusChange(prisma, {
    caseId,
    to: 11,
    actor: POST,
    userComments: ["  ", "files at /tmp/stl"],
  });
  assert.equal(r11.routedUserId, clientId); // Q6: 11 → client
  assert.equal(r11.commentIds.length, 2); // blank filtered out
  const c11 = await prisma.caseStatusComment.findMany({
    where: { caseStatusUserId: r11.statusUserId },
    orderBy: { id: "asc" },
  });
  assert.equal(c11[0].body, "STL Files Ready by Post processing department");
  assert.equal(c11[1].body, "files at /tmp/stl");

  // 11 → 13 (rework): Q6 → post-processing; V() text
  const r13 = await applyStatusChange(prisma, { caseId, to: 13, actor: ORTHO });
  assert.equal(r13.routedUserId, postId);
  const c13 = await prisma.caseStatusComment.findUnique({ where: { id: r13.commentIds[0] } });
  assert.equal(c13!.body, "Client Asked for Stl files modifications");

  // 13 → 11 again
  await applyStatusChange(prisma, { caseId, to: 11, actor: POST });

  // 11 → 18 complete
  const r18 = await applyStatusChange(prisma, { caseId, to: 18, actor: ORTHO });
  assert.equal(r18.caseStatus, 18);
  kase = await prisma.patientCase.findUnique({ where: { id: caseId } });
  assert.equal(kase!.status, 18);

  // History rows exist for every step (Q4)
  const rows = await prisma.caseStatusUser.count({ where: { pCaseId: caseId } });
  assert.equal(rows, 7);
});

test("applyStatusChange: D1 — non-super_admin cannot 15 from 7; admin can", async () => {
  // Reset case to 7 via legal path from current 18: 18 → 3 (notFrom excludes 18!) — recreate instead.
  // 18 is excluded from →3, so start a fresh case for D1.
  const fresh = await prisma.patientCase.create({
    data: { createdBy: clientId, clientId, plannerId, qaId: qaUserId, postProcessingId: postId, name: "D1 Case", status: 7 },
  });
  await assert.rejects(
    applyStatusChange(prisma, { caseId: fresh.id, to: 15, actor: ORTHO }),
    (e: StatusMachineError) => e.httpStatus === 403
  );
  const r = await applyStatusChange(prisma, { caseId: fresh.id, to: 15, actor: ADMIN });
  assert.equal(r.caseStatus, 15);
  // V() absent for 15 (Q4 row only)
  assert.equal(r.commentIds.length, 0);
  // D3: 15→16 admin only
  await assert.rejects(applyStatusChange(prisma, { caseId: fresh.id, to: 16, actor: ORTHO }), (e: StatusMachineError) => e.httpStatus === 403);
  const r16 = await applyStatusChange(prisma, { caseId: fresh.id, to: 16, actor: ADMIN });
  assert.equal(r16.caseStatus, 16);
  const c16 = await prisma.caseStatusComment.findUnique({ where: { id: r16.commentIds[0] } });
  assert.equal(c16!.body, "Direct Prinitin Files Ready by Post processing department"); // sic
  // cleanup
  await prisma.caseStatusComment.deleteMany({ where: { caseStatusUser: { pCaseId: fresh.id } } });
  await prisma.caseStatusUser.deleteMany({ where: { pCaseId: fresh.id } });
  await prisma.patientCase.delete({ where: { id: fresh.id } });
});

test("applyStatusChange: created_by records the actor, user_id stays the Q6 route (G3)", async () => {
  // Fresh case at 7; 7→9 routes user_id → clientId while ORTHO (103) acts —
  // created_by must be the actor, never the routed role-owner.
  const fresh = await prisma.patientCase.create({
    data: { createdBy: clientId, clientId, plannerId, qaId: qaUserId, postProcessingId: postId, name: "G3 Case", status: 7 },
  });
  const r = await applyStatusChange(prisma, { caseId: fresh.id, to: 9, actor: ORTHO });
  const row = await prisma.caseStatusUser.findUniqueOrThrow({ where: { id: r.statusUserId } });
  assert.equal(row.userId, clientId); // Q6 route (unchanged)
  assert.equal(row.createdBy, ORTHO.userId); // Story 3 (G3): actor ≠ route
  await prisma.caseStatusComment.deleteMany({ where: { caseStatusUser: { pCaseId: fresh.id } } });
  await prisma.caseStatusUser.deleteMany({ where: { pCaseId: fresh.id } });
  await prisma.patientCase.delete({ where: { id: fresh.id } });
});

test("applyStatusChange: unassigned Q6 pointer → 422 with planner message", async () => {
  const orphan = await prisma.patientCase.create({
    data: { createdBy: clientId, clientId, name: "Orphan", status: 3 },
  });
  // 3→7 routes to client (assigned), 3→8 needs planner — but 8 only from 7.
  // 3→6 routes planner (Q6 4,5,6,8→planner) + perm reject-planner-case.
  await assert.rejects(
    applyStatusChange(prisma, { caseId: orphan.id, to: 6, actor: QA }),
    (e: StatusMachineError) => e.httpStatus === 422 && e.message === "Case is not assigned yet to any planner"
  );
  // status unchanged (reject before write)
  const k = await prisma.patientCase.findUnique({ where: { id: orphan.id } });
  assert.equal(k!.status, 3);
  await prisma.patientCase.delete({ where: { id: orphan.id } });
});

test("applyStatusChange: invalid transition / missing case", async () => {
  await assert.rejects(
    applyStatusChange(prisma, { caseId: 999999, to: 3, actor: QA }),
    (e: StatusMachineError) => e.httpStatus === 404
  );
  // 18→3 excluded by notFrom
  await assert.rejects(
    applyStatusChange(prisma, { caseId, to: 3, actor: QA }),
    (e: StatusMachineError) => e.httpStatus === 403
  );
});
