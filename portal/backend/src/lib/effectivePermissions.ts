// Single source of truth for "what can this user do".
// Used by requireAuth (enforcement) AND users.ts (display) so the two can
// never disagree.
//
// Roles are the ONLY grant layer. Direct UserPermission rows are legacy
// (Spatie-style) and are deliberately IGNORED — the SPA shows the role's set
// read-only, so what an admin sees is exactly what the API enforces.
//
// Soft-deleted roles and permissions grant nothing (F-03): a deleted role's
// UserRole rows survive the soft delete, so filtering here is what actually
// revokes access.
type RoleRow = {
  name: string;
  caseScope: string;
  deletedAt: Date | null;
  permissions: { permission: { name: string; deletedAt: Date | null } }[];
};

export function effectivePermissions(userRoles: { role: RoleRow }[]) {
  const roleNames: string[] = [];
  const permSlugs = new Set<string>();
  const caseScopes = new Set<string>();
  for (const { role } of userRoles) {
    if (role.deletedAt) continue;
    roleNames.push(role.name);
    caseScopes.add(role.caseScope);
    for (const rp of role.permissions) {
      if (!rp.permission.deletedAt) permSlugs.add(rp.permission.name);
    }
  }
  return { roleNames, permSlugs: [...permSlugs].sort(), caseScopes: [...caseScopes].sort() };
}
