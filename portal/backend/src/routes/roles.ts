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
  created_at: iso(r.createdAt),
  updated_at: iso(r.updatedAt),
  deleted_at: iso(r.deletedAt),
});

const body = z.object({
  name: z.string().trim().min(1, "The name field is required."),
  // guard_name always "web" in the original (single guard) — accepted, defaulted.
  guard_name: z.string().trim().min(1).optional(),
});

export const rolesRouter = crudRouter({
  base: "/roles",
  perms: "roles",
  delegate: prisma.role as never,
  map: roleJson,
  storeSchema: body,
  updateSchema: body.partial(),
  toPrisma: (b) => ({ name: b.name, guardName: b.guard_name ?? "web" }),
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
    const ids = [...new Set(parsed.data.permission_ids)];
    if (ids.length > 0) {
      const count = await prisma.permission.count({ where: { id: { in: ids }, deletedAt: null } });
      if (count !== ids.length) return fail(res, 422, "One or more permission ids do not exist.");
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
