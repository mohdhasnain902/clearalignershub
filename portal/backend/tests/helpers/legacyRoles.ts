// Test fixtures: roles that hold the OLD default grants, created per test file.
// Tests must never depend on what the seed grants to the built-in roles.
import { prisma } from "../../src/lib/prisma.js";

export const LEGACY_GRANTS = {
  case_submission: [
    "patient-cases-list", "patient-cases-detail", "patient-cases-store", "patient-cases-update",
    "patient-cases-delete", "patient-cases-case-assign-to", "users-list", "ready-for-qa",
    "need-more-case-info", "update-case-info", "sub-client-list", "sub-client-detail", "teams-list",
  ],
  quality_check: [
    "patient-cases-list", "patient-cases-detail", "patient-cases-store", "patient-cases-update",
    "patient-cases-delete", "patient-cases-case-assign-to", "ready-for-qa", "reject-planner-case",
    "approve-planner-case", "need-more-case-info", "update-case-info", "need-case-modification",
  ],
  treatment_planner: [
    "patient-cases-list", "patient-cases-detail", "patient-cases-store", "patient-cases-update",
    "patient-cases-delete", "patient-cases-case-assign-to", "approve-planner-case",
    "reject-planner-case", "need-case-modification", "case-plans-list", "case-plans-store",
    "case-plans-update", "case-plans-detail", "case-plans-delete", "simulations-detail",
    "simulations-store", "simulations-delete", "simulations-update", "simulations-list",
    "check-stl-files",
  ],
  post_processing: [
    "patient-cases-list", "patient-cases-detail", "patient-cases-update", "upload-stl-file",
    "upload-container-file", "case-step-files-modification", "case-container-files-modification",
    "case-plans-list", "case-plans-store", "case-plans-update", "case-plans-detail",
    "case-plans-delete",
  ],
  client: [
    "patient-cases-list", "patient-cases-detail", "patient-cases-store", "patient-cases-update",
    "patient-cases-delete", "patient-cases-case-assign-to", "approve-case-by-ortho",
    "reject-case-by-ortho", "case-complete",
  ],
  sub_client: [
    "patient-cases-list", "patient-cases-detail", "patient-cases-store", "patient-cases-update",
    "patient-cases-delete", "patient-cases-case-assign-to", "approve-case-by-ortho",
    "reject-case-by-ortho", "case-complete",
  ],
} as const;

export type LegacyRole = keyof typeof LEGACY_GRANTS;

const OWN_SCOPE: ReadonlySet<string> = new Set(["client", "sub_client"]);

/** Role named `${prefix}_${base}` holding exactly the legacy grants of `base`. Idempotent. */
export async function legacyRole(prefix: string, base: LegacyRole) {
  const name = `${prefix}_${base}`;
  const caseScope = OWN_SCOPE.has(base) ? "own" : "stage";
  const role = await prisma.role.upsert({
    where: { name },
    update: { caseScope, deletedAt: null },
    create: { name, guardName: "api", caseScope },
  });
  const slugs = LEGACY_GRANTS[base];
  const perms = await prisma.permission.findMany({ where: { name: { in: [...slugs] } } });
  if (perms.length !== slugs.length) {
    throw new Error(`legacyRole(${base}): unknown permission slug(s) in LEGACY_GRANTS`);
  }
  await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
  await prisma.rolePermission.createMany({
    data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
  });
  return role;
}

/** Call AFTER the test users were deleted (user_roles reference the role). */
export async function wipeLegacyRoles(prefix: string) {
  const roles = await prisma.role.findMany({ where: { name: { startsWith: `${prefix}_` } } });
  const ids = roles.map((r) => r.id);
  if (!ids.length) return;
  await prisma.userRole.deleteMany({ where: { roleId: { in: ids } } });
  await prisma.rolePermission.deleteMany({ where: { roleId: { in: ids } } });
  await prisma.role.deleteMany({ where: { id: { in: ids } } });
}
