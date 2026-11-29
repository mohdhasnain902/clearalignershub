// ============================================================================
// Status machine — Phase 3 (ARCHITECTURE §11).
// Contract: CASESPORTAL-BLUEPRINT §7.3 (guards), §7.4 (V() events), DATA-MODEL
// §1 (enum) + Q4/Q6 (server-written history + user routing).
// Deviations: D1 (super_admin replaces CAaligner@cco gates), D3 (15→16 setter).
// Pure guard functions are DB-free and unit-testable; applyStatusChange does
// the transactional write (case.status + CaseStatusUser + CaseStatusComment).
// ============================================================================

import type { PrismaClient, PatientCase } from "@prisma/client";

// ---------------------------------------------------------------------------
// Canonical enum (DATA-MODEL §1.1). 17 exists as a filter value but has no
// writer (dead value kept for parity). Stored as Int on entities, not PG enum.
// ---------------------------------------------------------------------------
export const STATUS = {
  NEW_CASE: 1,
  IN_PLANNING: 2,
  READY_FOR_QA: 3,
  NEED_MORE_INFO: 4,
  CASE_UPDATED_BY_ORTHO: 5,
  REJECTED_BY_QA: 6,
  PENDING_ORTHO_CHECK: 7,
  NEED_MODIFICATIONS: 8,
  PENDING_STEP_FILES: 9,
  PENDING_CONTAINER_FILES: 10,
  STL_FILES_READY: 11,
  CONTAINER_FILES_READY: 12,
  NEED_STL_MODIFICATIONS: 13,
  NEED_CONTAINER_MODIFICATIONS: 14,
  APPROVE_PLAN: 15,
  DIRECT_PRINTING_READY: 16,
  // 17 dead — no writer, no transition
  CASE_COMPLETED: 18,
  CASE_CANCELLED: 19,
} as const;

// Canonical labels (server-side messages; UI label maps live in the frontend).
export const STATUS_LABELS: Record<number, string> = {
  1: "New Case",
  2: "In Planning",
  3: "Ready for QA",
  4: "Need More Info",
  5: "Case updated by ortho",
  6: "Rejected By QA",
  7: "Pending Ortho Check",
  8: "Need Modifications",
  9: "Pending Step Files",
  10: "Pending Container files",
  11: "Stl files ready",
  12: "Container files ready",
  13: "Need Stl File Modifications",
  14: "Need Container File Modifications",
  15: "Pending direct printing files",
  16: "Direct printing files ready",
  18: "Case completed",
  19: "Canceled Case",
};

// ---------------------------------------------------------------------------
// Transition guard matrix (blueprint §7.3). Labels are VERBATIM sic (leading/
// trailing spaces are contract — see blueprint §341). from: allowed current
// statuses; notFrom: excluded current statuses; perm: required permission.
// F-06: the old D1/D3 role-name gates (super_admin) are now real permissions
// (case-approve-plan / case-direct-print-ready / case-cancel) so super_admin
// can delegate them.
// ---------------------------------------------------------------------------
export interface TransitionDef {
  to: number;
  label: string; // verbatim option label (sic)
  from?: number[]; // exact-match list
  notFrom?: number[]; // exclusion list
  perm?: string; // required permission slug
  // Alternative guard branch (OR): used by 9 (from 15 + approve-plan).
  alt?: { from: number[]; perm?: string };
}

export const TRANSITIONS: TransitionDef[] = [
  // F-10/Q9: build a real queue list instead of "everything except", so a
  // cancelled or in-production case can never be dragged back to QA.
  { to: 3, label: "Ready For QA", from: [1, 2, 5, 6, 8], perm: "ready-for-qa" },
  { to: 4, label: "Need More Info", from: [1, 2, 3, 5, 6, 8], perm: "need-more-case-info" },
  { to: 5, label: "Update case", from: [4], perm: "update-case-info" },
  { to: 6, label: "Reject Planner Case", from: [3], perm: "reject-planner-case" },
  { to: 7, label: "Approve Treatement plan", from: [3], perm: "approve-planner-case" },
  { to: 8, label: "Need Modifications", from: [7], perm: "need-case-modification" },
  {
    to: 9,
    label: " Need Step Files", // leading space is sic
    from: [7],
    perm: "approve-case-by-ortho",
    // D1 (replaces username = CAaligner@cco on the from-15 branch).
    alt: { from: [15], perm: "case-approve-plan" },
  },
  { to: 10, label: "Need Container Files", from: [7], perm: "approve-case-by-ortho" },
  { to: 11, label: "Ready Stl Files", from: [9, 13], perm: "upload-stl-file" }, // Form B
  { to: 12, label: "Ready Container Files", from: [10, 14], perm: "upload-container-file" }, // Form B
  { to: 13, label: "Need Stl Files Modification ", from: [11], perm: "case-step-files-modification" }, // trailing space sic
  { to: 14, label: " Need Continer Files Modification", from: [12], perm: "case-container-files-modification" }, // leading space sic
  { to: 15, label: "Approve Plan", from: [7], perm: "case-approve-plan" }, // D1
  { to: 16, label: "Direct printing files ready", from: [15], perm: "case-direct-print-ready" }, // D3
  { to: 18, label: "Complete Case", from: [11, 12, 16], perm: "case-complete" },
  { to: 19, label: "Cancel Case", from: [7], perm: "case-cancel" }, // D1
];

// No transition targets 1 (intake), 2 (set via assignment Q5 — Phase 4),
// 17 (dead). Status 2→X re-entry uses the same matrix once a case is in 2.

// ---------------------------------------------------------------------------
// Actor — what requireAuth already resolves (user + roles + permission slugs).
// ---------------------------------------------------------------------------
export interface Actor {
  userId: number;
  username: string;
  roles: string[]; // role names (slugs)
  permissions: string[]; // permission names (slugs)
}

export function isSuperAdmin(actor: Actor): boolean {
  return actor.roles.includes("super_admin");
}

// ---------------------------------------------------------------------------
// Stage visibility (extension beyond casesportal parity, 2026-10-20).
// Derived ONLY from held permissions (F-06) — role names are labels super_admin
// can create freely and must never decide access. The caller combines this
// with Role.caseScope (lib/caseAccess.ts); cases assigned to the actor are
// always visible there (F-09).
// ---------------------------------------------------------------------------
export const STATUS_PERM_SCOPE: Record<string, number[]> = {
  "ready-for-qa": [1, 2, 5, 6],
  "need-more-case-info": [1, 2, 5],
  "update-case-info": [4],
  "reject-planner-case": [2, 3],
  "approve-planner-case": [2, 3],
  "need-case-modification": [3, 7, 8],
  "approve-case-by-ortho": [7, 15],
  "case-approve-plan": [7, 15],
  "case-direct-print-ready": [15],
  "case-cancel": [7],
  "upload-stl-file": [9, 13],
  "upload-container-file": [10, 14],
  "case-step-files-modification": [11],
  "case-container-files-modification": [12],
  "case-complete": [11, 12, 16],
};

/**
 * Statuses an internal ("stage") role may see, derived only from held
 * permissions. Archive (18/19) is added for any pipeline participant. An empty
 * result means the actor sees nothing stage-wise (least privilege).
 */
export function statusesVisibleTo(permSlugs: string[]): number[] {
  const seen = new Set<number>();
  for (const slug of permSlugs) {
    for (const s of STATUS_PERM_SCOPE[slug] ?? []) seen.add(s);
  }
  if (seen.size > 0) {
    seen.add(STATUS.CASE_COMPLETED); // archive visible to any pipeline participant
    seen.add(STATUS.CASE_CANCELLED);
  }
  return [...seen].sort((a, b) => a - b);
}

function branchPasses(
  actor: Actor,
  current: number,
  b: { from?: number[]; perm?: string }
): boolean {
  if (b.from && !b.from.includes(current)) return false;
  if (b.perm && !actor.permissions.includes(b.perm)) return false;
  return true;
}

/** Pure guard check: is actor allowed to move `current` → `to`? */
export function canTransition(actor: Actor, current: number, to: number): boolean {
  // Terminal statuses are terminal (F-10): nothing leaves 18/19.
  if (current === STATUS.CASE_COMPLETED || current === STATUS.CASE_CANCELLED) return false;
  for (const t of TRANSITIONS) {
    if (t.to !== to) continue;
    // Primary branch: notFrom (exclusion) or from (exact list).
    let primary = true;
    if (t.notFrom) primary = !t.notFrom.includes(current);
    if (t.from) primary = t.from.includes(current);
    if (t.notFrom && t.from) primary = !t.notFrom.includes(current) && t.from.includes(current);
    if (t.perm && !actor.permissions.includes(t.perm)) primary = false;
    if (primary) return true;
    // Alt branch (OR) — e.g. 9 from 15.
    if (t.alt && branchPasses(actor, current, t.alt)) return true;
  }
  return false;
}

/** Options list for the "Change Status" select (Form A + B merged). */
export function availableTransitions(actor: Actor, current: number): { to: number; label: string }[] {
  return TRANSITIONS.filter((t) => canTransition(actor, current, t.to)).map((t) => ({
    to: t.to,
    label: t.label,
  }));
}

// ---------------------------------------------------------------------------
// Q6 user routing (ARCHITECTURE §107, inference-as-spec): on every status
// change the CaseStatusUser.user_id is the case's role pointer for the TARGET
// status. 3→QA; 4,5,6,8→planner; 7,9,10,11,12,15,18,19→client; 13,14→post-
// processing. 16 not documented in Q6 — routed to client like sibling file-
// ready states 11/12 (inference, noted in IMPLEMENTATION_LOG).
// ---------------------------------------------------------------------------
type RolePointer = "qa" | "planner" | "client" | "postProcessing";

const Q6_ROUTING: Record<number, RolePointer> = {
  3: "qa",
  4: "planner",
  5: "planner",
  6: "planner",
  7: "client",
  8: "planner",
  9: "client",
  10: "client",
  11: "client",
  12: "client",
  13: "postProcessing",
  14: "postProcessing",
  15: "client",
  16: "client",
  18: "client",
  19: "client",
};

// Human message when the Q6 pointer is null. Planner string is verbatim from
// blueprint §7.3 note; the other three mirror it.
const UNASSIGNED_MESSAGES: Record<RolePointer, string> = {
  planner: "Case is not assigned yet to any planner",
  qa: "Case is not assigned yet to any QA",
  client: "Case is not assigned yet to any client",
  postProcessing: "Case is not assigned yet to any post processing",
};

function resolveStatusUserId(kase: PatientCase, to: number): number {
  const pointer = Q6_ROUTING[to];
  if (!pointer) {
    // Should be unreachable: every writable target is in Q6_ROUTING.
    throw new StatusMachineError(422, `No user routing for status ${to}`);
  }
  const userId =
    pointer === "qa" ? kase.qaId : pointer === "planner" ? kase.plannerId : pointer === "client" ? kase.clientId : kase.postProcessingId;
  if (userId == null) throw new StatusMachineError(422, UNASSIGNED_MESSAGES[pointer]);
  return userId;
}

// ---------------------------------------------------------------------------
// V() comment events (blueprint §7.4) — 11 verbatim long texts written as
// CaseStatusComment rows when the status change lands. Statuses 3,4,6,7,15
// have NO V() text (Q4: history row only). Texts are load-bearing sic.
// ---------------------------------------------------------------------------
export const V_EVENT_TEXT: Record<number, string> = {
  5: "Case Updated by Ortho",
  8: "Need Case Modifications by Client",
  9: "Client Asked for Step files",
  10: "Client Asked for Container files",
  11: "STL Files Ready by Post processing department",
  12: "Container Files Ready by Post processing department",
  13: "Client Asked for Stl files modifications",
  14: "Client Asked for Container Files modifications",
  16: "Direct Prinitin Files Ready by Post processing department", // sic (missing g — recon Prinitin[g])
  18: "Case completed By Client",
  19: "Case cancelled By Client",
};

// ---------------------------------------------------------------------------
// Error type for the service — route layer maps status → envelope.
// ---------------------------------------------------------------------------
export class StatusMachineError extends Error {
  constructor(
    public httpStatus: number,
    message: string
  ) {
    super(message);
    this.name = "StatusMachineError";
  }
}

// ---------------------------------------------------------------------------
// applyStatusChange — transactional writer (Q4: EVERY status POST writes a
// CaseStatusUser row server-side; V() texts become comment rows).
// `userComments` = optional client-supplied `comments` field from Form A/B
// (appended as extra CaseStatusComment rows AFTER the V() event, matching
// original render order: V() first, then user comments).
// ---------------------------------------------------------------------------
export interface StatusChangeResult {
  caseId: number;
  caseStatus: number;
  statusUserId: number; // CaseStatusUser row id (for notification hooks later)
  routedUserId: number; // Q6 user_id written on the row
  commentIds: number[]; // CaseStatusComment rows written (V() + user)
}

export async function applyStatusChange(
  prisma: PrismaClient,
  opts: { caseId: number; to: number; actor: Actor; userComments?: string[] }
): Promise<StatusChangeResult> {
  // Default the optional comments list; the old `userComments = userComments ?? []`
  // self-reference was a TS error (used-before-init) and broke `npm run build`.
  const { caseId, to, actor, userComments = [] } = opts;

  const kase = await prisma.patientCase.findUnique({ where: { id: caseId } });
  if (!kase || kase.deletedAt) throw new StatusMachineError(404, "Case not found");

  if (!canTransition(actor, kase.status, to)) {
    // Contract: guard blocks are 403 envelopes (ARCHITECTURE §6 / QA §6) —
    // covers perm, from-status AND D1/D3 username gates in one place.
    throw new StatusMachineError(
      403,
      `Invalid status transition: ${STATUS_LABELS[kase.status] ?? kase.status} → ${STATUS_LABELS[to] ?? to}`
    );
  }

  // Q6 routing resolves before the write so a null pointer never half-applies.
  const routedUserId = resolveStatusUserId(kase, to);

  const vText = V_EVENT_TEXT[to];
  const commentBodies = [...(vText ? [vText] : []), ...userComments.filter((c) => c && c.trim() !== "")];

  // Single transaction: case.status + CaseStatusUser + comments (Q4).
  return prisma.$transaction(async (tx) => {
    // Optimistic lock (F-10): two concurrent clicks must not both pass the
    // guard read above. Update only if the status is still what we validated.
    const moved = await tx.patientCase.updateMany({
      where: { id: caseId, status: kase.status, deletedAt: null },
      data: { status: to },
    });
    if (moved.count !== 1) {
      throw new StatusMachineError(409, "The case status changed while you were working. Reload and try again.");
    }

    // userId on the history row = Q6 routed user (the case-role owner for the
    // target status), NOT the actor — this is what the original does.
    // createdBy = the actor who triggered the transition (G3; nullable for
    // rows that predate the column — none in dev, kept for parity safety).
    const row = await tx.caseStatusUser.create({
      data: {
        pCaseId: caseId,
        userId: routedUserId,
        caseStatus: to,
        createdBy: actor.userId,
      },
    });

    const commentIds: number[] = [];
    for (const body of commentBodies) {
      const c = await tx.caseStatusComment.create({ data: { caseStatusUserId: row.id, body } });
      commentIds.push(c.id);
    }

    // F-28: notify the person the case is routed to (bell/badge otherwise
    // stays empty in real use).
    await tx.notification.create({
      data: {
        title: `Case ${kase.caseId ?? kase.id}: ${STATUS_LABELS[to] ?? to}`,
        body: `Status changed to ${STATUS_LABELS[to] ?? to}`,
        urlAction: `/case-detail/${kase.guid}`,
        userId: routedUserId,
        createdBy: actor.userId,
      },
    });

    return { caseId, caseStatus: to, statusUserId: row.id, routedUserId, commentIds };
  });
}
