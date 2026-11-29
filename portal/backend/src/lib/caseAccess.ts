// Case visibility — single scoping rule used by every case-touching route
// (F-05). Replaces role-name checks (F-06) with the Role.caseScope column:
//
//   all   → every case            (super_admin)
//   own   → my cases              (client, sub_client)
//   stage → stages my permissions cover + anything assigned to me (staff)
//
// "Involved" always wins inside `stage`: a planner/QA/post-processor sees the
// case routed to them even when its current status is outside their stage
// permissions (F-09) — otherwise the case disappears from the person expected
// to act on it.
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";
import { statusesVisibleTo } from "./statusMachine.js";
import type { AuthContext } from "./auth.js";

/** A user is "involved" with a case in any capacity (also used by counts). */
export const involvementWhere = (uid: number): Prisma.PatientCaseWhereInput[] => [
  { createdBy: uid },
  { clientId: uid },
  { plannerId: uid },
  { qaId: uid },
  { postProcessingId: uid },
  { assignTo: uid },
  { subClient: { clientId: uid } },
];

/** Prisma `where` fragment: which PatientCase rows this actor may see. */
export function caseScopeWhere(actor: AuthContext): Prisma.PatientCaseWhereInput {
  if (actor.caseScopes.includes("all")) return {};

  const clauses: Prisma.PatientCaseWhereInput[] = [];
  if (actor.caseScopes.includes("own")) clauses.push(...involvementWhere(actor.userId));

  if (actor.caseScopes.includes("stage")) {
    const visible = statusesVisibleTo(actor.permSlugs);
    if (visible.length) clauses.push({ status: { in: visible } });
    clauses.push(...involvementWhere(actor.userId));
  }

  // No scope at all (or an unknown value) grants nothing.
  return clauses.length ? { OR: clauses } : { id: -1 };
}

/** True when the actor may see the given (non-deleted) case. */
export async function canAccessCase(actor: AuthContext, caseId: number): Promise<boolean> {
  const hit = await prisma.patientCase.findFirst({
    where: { id: caseId, deletedAt: null, AND: [caseScopeWhere(actor)] },
    select: { id: true },
  });
  return hit !== null;
}
