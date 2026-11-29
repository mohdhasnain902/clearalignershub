// Privilege-escalation guards (F-04). Pure helpers so the users router and the
// roles router enforce the same rules.
//
// Rules:
//   - only a super_admin may assign the super_admin role
//   - only a super_admin may modify/delete a super_admin account
//   - the last active super_admin cannot be demoted, deactivated or deleted
//   - a role editor may not grant a permission they do not hold
import { prisma } from "./prisma.js";
import type { AuthContext } from "./auth.js";

export const SUPER_ADMIN = "super_admin";

export const isSuperAdmin = (actor: AuthContext) => actor.roleNames.includes(SUPER_ADMIN);

/** Returns an error message (and HTTP status) or null if the actor may assign these role ids. */
export async function checkRoleAssignment(
  actor: AuthContext,
  roleIds: number[]
): Promise<{ status: number; message: string } | null> {
  const unique = [...new Set(roleIds)];
  const roles = await prisma.role.findMany({ where: { id: { in: unique }, deletedAt: null } });
  if (roles.length !== unique.length) return { status: 422, message: "One or more roles do not exist." };
  if (!isSuperAdmin(actor) && roles.some((r) => r.name === SUPER_ADMIN)) {
    return { status: 403, message: "Only a super_admin can assign the super_admin role." };
  }
  return null;
}

export async function isSuperAdminUser(userId: number): Promise<boolean> {
  const n = await prisma.userRole.count({
    where: { userId, role: { name: SUPER_ADMIN, deletedAt: null } },
  });
  return n > 0;
}

/** Count of OTHER active super admins (excluding this user). */
export async function otherActiveSuperAdmins(excludeUserId: number): Promise<number> {
  return prisma.user.count({
    where: {
      id: { not: excludeUserId },
      deletedAt: null,
      is_active: 1,
      status: 1,
      roles: { some: { role: { name: SUPER_ADMIN, deletedAt: null } } },
    },
  });
}

export async function currentRoleIds(userId: number): Promise<number[]> {
  const rows = await prisma.userRole.findMany({ where: { userId }, select: { roleId: true } });
  return rows.map((r) => r.roleId);
}

export function sameIdSet(a: number[], b: number[]): boolean {
  const x = new Set(a);
  const y = new Set(b);
  if (x.size !== y.size) return false;
  for (const id of x) if (!y.has(id)) return false;
  return true;
}
