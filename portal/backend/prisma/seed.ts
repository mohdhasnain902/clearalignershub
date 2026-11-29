// ClearAlignersHub — RBAC seed (Phase 1, docs/DATA-MODEL.md §2/§3/§4/§7)
// Idempotent: upserts 80 permissions + 7 roles + role→permission bindings.
//
// F-07: this seed runs on EVERY container boot. It must therefore never
// overwrite what a super_admin configured in the Roles screen. Bindings are
// only written for a brand-new role — or when SEED_RESET_RBAC=1 is set
// explicitly (dev reset). super_admin additionally receives any permissions
// added by a later release.
// Users/teams/cases seeding happens in Phase 7 (demo seed) — not here.
// Slug quirks preserved verbatim from original: teams-assings-to-users, usama,
// case-plan-update (singular, separate from case-plans-*).

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// --- 80 permission slugs (DATA-MODEL §3, verbatim incl. original typos) -----
const PERMISSIONS = [
  // CRUD 5-each × 9 groups (45)
  "users-list",
  "users-store",
  "users-detail",
  "users-update",
  "users-delete",
  "roles-list",
  "roles-store",
  "roles-detail",
  "roles-update",
  "roles-delete",
  "permissions-list",
  "permissions-store",
  "permissions-detail",
  "permissions-update",
  "permissions-delete",
  "pending-approvals-list",
  "pending-approvals-store",
  "pending-approvals-detail",
  "pending-approvals-update",
  "pending-approvals-delete",
  "modification-receiveds-list",
  "modification-receiveds-store",
  "modification-receiveds-detail",
  "modification-receiveds-update",
  "modification-receiveds-delete",
  "need-more-info-list",
  "need-more-info-store",
  "need-more-info-detail",
  "need-more-info-update",
  "need-more-info-delete",
  "step-file-ready-list",
  "step-file-ready-store",
  "step-file-ready-detail",
  "step-file-ready-update",
  "step-file-ready-delete",
  "case-plans-list",
  "case-plans-store",
  "case-plans-update",
  "case-plans-detail",
  "case-plans-delete",
  "simulations-detail",
  "simulations-store",
  "simulations-delete",
  "simulations-update",
  "simulations-list",
  // patient-cases (6)
  "patient-cases-list",
  "patient-cases-store",
  "patient-cases-detail",
  "patient-cases-update",
  "patient-cases-delete",
  "patient-cases-case-assign-to",
  // teams (6) — teams-assings-to-users is a verbatim original typo
  "teams-list",
  "teams-store",
  "teams-detail",
  "teams-update",
  "teams-delete",
  "teams-assings-to-users",
  // sub-client (5)
  "sub-client-list",
  "sub-client-store",
  "sub-client-detail",
  "sub-client-update",
  "sub-client-delete",
  // workflow (9)
  "approve-planner-case",
  "need-more-case-info",
  "reject-planner-case",
  "need-case-modification",
  "reject-case-by-ortho",
  "approve-case-by-ortho",
  "case-step-files-modification",
  "case-complete",
  "ready-for-qa",
  // file/misc (8)
  "reset-password",
  "upload-stl-file",
  "check-stl-files",
  "update-case-info",
  "upload-container-file",
  "case-container-files-modification",
  "case-plan-update",
  "case-plan-upload",
  // stray (1) — exists, gates nothing (deviation D6)
  "usama",
  // F-06: explicit gates replacing the super_admin role-name checks
  // (15 / 16 / 19) plus the notification composer.
  "case-approve-plan",
  "case-direct-print-ready",
  "case-cancel",
  "notifications-store",
] as const;

type PermSlug = (typeof PERMISSIONS)[number];

// --- Role → permission bindings (DATA-MODEL §3 table) -----------------------
const ROLE_BINDINGS: Record<string, PermSlug[] | "*"> = {
  super_admin: "*",
  case_submission: [
    "patient-cases-list",
    "patient-cases-detail",
    "patient-cases-store",
    "patient-cases-update",
    "patient-cases-delete",
    "patient-cases-case-assign-to",
    "users-list",
    "ready-for-qa",
    "need-more-case-info",
    "update-case-info",
    "sub-client-list",
    "sub-client-detail",
    "teams-list",
  ],
  quality_check: [
    "patient-cases-list",
    "patient-cases-detail",
    "patient-cases-store",
    "patient-cases-update",
    "patient-cases-delete",
    "patient-cases-case-assign-to",
    "ready-for-qa",
    "reject-planner-case",
    "approve-planner-case",
    "need-more-case-info",
    "update-case-info",
    "need-case-modification",
  ],
  treatment_planner: [
    "patient-cases-list",
    "patient-cases-detail",
    "patient-cases-store",
    "patient-cases-update",
    "patient-cases-delete",
    "patient-cases-case-assign-to",
    "approve-planner-case",
    "reject-planner-case",
    "need-case-modification",
    "case-plans-list",
    "case-plans-store",
    "case-plans-update",
    "case-plans-detail",
    "case-plans-delete",
    "simulations-detail",
    "simulations-store",
    "simulations-delete",
    "simulations-update",
    "simulations-list",
    "check-stl-files",
  ],
  post_processing: [
    "patient-cases-list",
    "patient-cases-detail",
    "patient-cases-update",
    "upload-stl-file",
    "upload-container-file",
    "case-step-files-modification",
    "case-container-files-modification",
    "case-plans-list",
    "case-plans-store",
    "case-plans-update",
    "case-plans-detail",
    "case-plans-delete",
  ],
  client: [
    "patient-cases-list",
    "patient-cases-detail",
    "patient-cases-store",
    "patient-cases-update",
    "patient-cases-delete",
    "patient-cases-case-assign-to",
    "approve-case-by-ortho",
    "reject-case-by-ortho",
    "case-complete",
  ],
  sub_client: [
    "patient-cases-list",
    "patient-cases-detail",
    "patient-cases-store",
    "patient-cases-update",
    "patient-cases-delete",
    "patient-cases-case-assign-to",
    "approve-case-by-ortho",
    "reject-case-by-ortho",
    "case-complete",
  ],
};

// F-05/F-06: case visibility per role (Role.caseScope). Custom roles default
// to "stage"; super_admin sets it per role in the Roles screen.
const CASE_SCOPE: Record<string, string> = { super_admin: "all", client: "own", sub_client: "own" };

// --- Expected binding counts (asserted after seed — parity check) -----------
const EXPECTED_ROLE_PERM_COUNTS: Record<string, number> = {
  super_admin: PERMISSIONS.length, // all
  case_submission: 13,
  quality_check: 12,
  treatment_planner: 20,
  post_processing: 12,
  client: 9,
  sub_client: 9,
};

async function main(): Promise<void> {
  console.log(`Seeding permissions (${PERMISSIONS.length})…`);
  for (const name of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name },
      update: {},
      create: { name, guardName: "api" }, // live guard is "api" (recon 2026-10-21)
    });
  }

  const permCount = await prisma.permission.count();
  // Count custom permissions too — an admin may add rows directly in SQL.
  if (permCount < PERMISSIONS.length) {
    throw new Error(`Permission count mismatch: expected >= ${PERMISSIONS.length}, got ${permCount}`);
  }

  console.log("Seeding roles (7) + bindings…");
  const allPerms = await prisma.permission.findMany({ select: { id: true, name: true } });
  const permByName = new Map(allPerms.map((p) => [p.name, p.id]));

  for (const [roleName, slugs] of Object.entries(ROLE_BINDINGS)) {
    const existing = await prisma.role.findUnique({ where: { name: roleName } });
    const role =
      existing ??
      (await prisma.role.create({
        data: {
          name: roleName,
          guardName: "api", // live guard is "api" (recon 2026-10-21)
          caseScope: CASE_SCOPE[roleName] ?? "stage",
        },
      }));

    const ids =
      slugs === "*"
        ? allPerms.map((p) => p.id)
        : slugs.map((s) => {
            const id = permByName.get(s);
            if (id === undefined) throw new Error(`Unknown permission slug: ${s}`);
            return id;
          });

    // MIGRATION SAFETY: bind only for a new role, or when a reset is explicit.
    const reset = !existing || process.env.SEED_RESET_RBAC === "1";

    if (reset) {
      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
        prisma.rolePermission.createMany({
          data: ids.map((permissionId) => ({ roleId: role.id, permissionId })),
        }),
      ]);
      const bound = await prisma.rolePermission.count({ where: { roleId: role.id } });
      const expected = EXPECTED_ROLE_PERM_COUNTS[roleName];
      if (bound !== expected) {
        throw new Error(`Role ${roleName}: expected ${expected} perms, got ${bound}`);
      }
      console.log(`  ${roleName}: ${bound} permissions (bound)`);
    } else if (slugs === "*") {
      // super_admin always holds every permission, including new releases.
      await prisma.rolePermission.createMany({
        data: ids.map((permissionId) => ({ roleId: role.id, permissionId })),
        skipDuplicates: true,
      });
      console.log(`  ${roleName}: all permissions ensured`);
    } else {
      console.log(`  ${roleName}: left unchanged (admin-managed)`);
    }
  }

  // F-07: must be >= 7, not === 7. seed-demo adds 8 "Demo …" padding roles
  // (total 15); ===7 made EVERY reseed after demo fail with
  // "Role count mismatch: expected 7, got 15". Core-7 correctness is already
  // pinned above by EXPECTED_ROLE_PERM_COUNTS per-role binding checks.
  const roleCount = await prisma.role.count();
  if (roleCount < 7) {
    throw new Error(`Role count mismatch: expected >= 7, got ${roleCount}`);
  }

  console.log(`RBAC seed complete: ${PERMISSIONS.length} permissions, 7 roles, bindings verified.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
