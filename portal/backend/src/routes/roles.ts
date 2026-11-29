// Roles CRUD — parity recon §4.4 / §5.4 (Role shape), generic verbs per §4.1.
// `GET /roles` additionally carries the top-level `role: string` quirk (§5.4).
//
// Role ↔ permission assignment (2026-10-20 extension, NOT casesportal parity —
// recon never captured Spatie attach/detach routes). Super-admin role-edit UI
// needs them: GET lists the role's attached permissions, PUT replaces the full
// set (transactional pivot swap). Gated by the same roles-detail / roles-update
// perms the CRUD router uses (super_admin-only in the seed).
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { crudRouter, iso } from "../lib/crud.js";
import { requireAuth } from "../lib/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { ok, fail, asyncHandler } from "../lib/envelope.js";

// Role → API JSON (§5.4): id, guid, name, guard_name, created_at, updated_at, deleted_at
export const roleJson = (r: any) => ({
  id: r.id,
  guid: r.guid,
  name: r.name,
  guard_name: r.guardName,
  case_scope: r.caseScope,
  created_at: iso(r.createdAt),
  updated_at: iso(r.updatedAt),
  deleted_at: iso(r.deletedAt),
});

const body = z.object({
  name: z.string().trim().min(1, "The name field is required."),
  // guard_name always "web" in the original (single guard) — accepted, defaulted.
  guard_name: z.string().trim().min(1).optional(),
  // F-05/F-06: how much of the case table this role may see.
  case_scope: z.enum(["all", "own", "stage"]).optional(),
});

export const rolesRouter = crudRouter({
  base: "/roles",
  perms: "roles",
  delegate: prisma.role as never,
  map: roleJson,
  storeSchema: body,
  updateSchema: body.partial(),
  // F-21: the schema default and the seed both use "api"; defaulting to
  // "web" here made UI-created roles inconsistent with seeded ones.
  toPrisma: (b) => ({
    name: b.name,
    guardName: b.guard_name ?? "api",
    ...(b.case_scope ? { caseScope: b.case_scope } : {}),
  }),
  uniqueField: { field: "name", message: "The name has already been taken." },
  // §10 sortable headers — whitelisted snake_case query key → Prisma column
  // (full-scope extension 2026-10-19; crud.ts default was id-only).
  sortFields: {
    id: "id",
    name: "name",
    guard_name: "guardName",
    created_at: "createdAt",
    updated_at: "updatedAt",
  },
  // Recon quirk: /roles list response carries an extra top-level `role` string
  // (Laravel passed the actor's primary role to the view). Missing slugs → "".
  topLevel: (req) => ({ role: req.auth?.roleNames[0] ?? "" }),
  // F-03/F-04: deleting a role leaves every member holding its permission set
  // (UserRole rows survive the soft delete), and super_admin must stay intact.
  beforeDelete: async (role) => {
    if (role.name === "super_admin") return "The super_admin role cannot be deleted.";
    const n = await prisma.userRole.count({
      where: { roleId: role.id, user: { deletedAt: null } },
    });
    return n > 0 ? `This role is assigned to ${n} user(s). Reassign them first.` : null;
  },
  beforeUpdate: async (role, body) =>
    role.name === "super_admin" && body.name && body.name !== "super_admin"
      ? "The super_admin role cannot be renamed."
      : null,
});

// ---------------------------------------------------------------------------
// Role ↔ permission assignment (extension, 2026-10-20 — see file header).
// Mounted at /api (see index.ts) so paths read /api/roles/:id/permissions and
// never collide with the crudRouter's single-segment /:id routes.
// ---------------------------------------------------------------------------
export const rolesExtrasRouter = Router();

const permIdsSchema = z.object({
  permission_ids: z.array(z.number().int().positive()),
});

function attachedJson(rp: { permission: { id: number; name: string; guardName: string } }) {
  return { id: rp.permission.id, name: rp.permission.name, guard_name: rp.permission.guardName };
}

// GET /roles/:id/permissions — the role's attached permission rows.
rolesExtrasRouter.get(
  "/roles/:id/permissions",
  requireAuth,
  requirePermission("roles-detail"),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const role = await prisma.role.findFirst({ where: { id, deletedAt: null } });
    if (!role) return fail(res, 404, "Not found");
    const rows = await prisma.rolePermission.findMany({
      where: { roleId: role.id },
      include: { permission: true },
      orderBy: { permission: { name: "asc" } },
    });
    return ok(res, rows.map(attachedJson));
  })
);

// PUT /roles/:id/permissions — replace the full attached set (transactional
// delete + reinsert). Empty array clears. 422 on unknown permission ids.
rolesExtrasRouter.put(
  "/roles/:id/permissions",
  requireAuth,
  requirePermission("roles-update"),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const parsed = permIdsSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, "The permission_ids field is required and must be an array of positive integers.");
    }
    const role = await prisma.role.findFirst({ where: { id, deletedAt: null } });
    if (!role) return fail(res, 404, "Not found");
    // F-04: super_admin always holds every permission (seed binds "*");
    // re-editing it can only lock the platform out of its own admin screens.
    if (role.name === "super_admin") {
      return fail(res, 422, "The super_admin role always holds every permission and cannot be edited.");
    }
    const ids = [...new Set(parsed.data.permission_ids)];
    if (ids.length > 0) {
      const count = await prisma.permission.count({ where: { id: { in: ids }, deletedAt: null } });
      if (count !== ids.length) return fail(res, 422, "One or more permission ids do not exist.");
    }
    // F-04: a role editor cannot grant beyond their own permissions
    // (super_admin exempt — it holds everything by definition).
    if (!req.auth!.roleNames.includes("super_admin") && ids.length > 0) {
      const wanted = await prisma.permission.findMany({ where: { id: { in: ids } }, select: { name: true } });
      const own = new Set(req.auth!.permSlugs);
      const over = wanted.map((p) => p.name).filter((n) => !own.has(n));
      if (over.length) return fail(res, 403, `You cannot grant permissions you do not hold: ${over.join(", ")}`);
    }
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
      ...(ids.length > 0
        ? [prisma.rolePermission.createMany({ data: ids.map((permissionId) => ({ roleId: role.id, permissionId })) })]
        : []),
    ]);
    const rows = await prisma.rolePermission.findMany({
      where: { roleId: role.id },
      include: { permission: true },
      orderBy: { permission: { name: "asc" } },
    });
    return ok(res, rows.map(attachedJson), "Role permissions updated");
  })
);
