// Permissions CRUD — parity recon §4.5 / §5.4 (Permission shape), verbs §4.1.
// No list-extra quirk on this group. Store typically used by seed/admin tooling;
// the SPA's permission screens are read+delete heavy (page-size 5/10/20, §10).
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { crudRouter, iso } from "../lib/crud.js";

// Permission → API JSON (§5.4): id, guid, name, guard_name, created_at, updated_at, deleted_at
const permissionJson = (p: any) => ({
  id: p.id,
  guid: p.guid,
  name: p.name,
  guard_name: p.guardName,
  created_at: iso(p.createdAt),
  updated_at: iso(p.updatedAt),
  deleted_at: iso(p.deletedAt),
});

const body = z.object({
  name: z.string().trim().min(1, "The name field is required."),
  guard_name: z.string().trim().min(1).optional(),
});

export const permissionsRouter = crudRouter({
  base: "/permissions",
  perms: "permissions",
  delegate: prisma.permission as never,
  map: permissionJson,
  storeSchema: body,
  updateSchema: body.partial(),
  toPrisma: (b) => ({ name: b.name, guardName: b.guard_name ?? "api" }),
  uniqueField: { field: "name", message: "The name has already been taken." },
  // Q5: permission slugs are enforced by application code (requirePermission
  // calls / seed matrix). Creating or deleting them at runtime can only
  // produce meaningless rows or dangling grants, so writes are refused.
  readOnly: "Permissions are defined by the application code and cannot be created, edited or deleted.",
  // §10 sortable headers — same whitelist shape as roles (2026-10-19).
  sortFields: {
    id: "id",
    name: "name",
    guard_name: "guardName",
    created_at: "createdAt",
    updated_at: "updatedAt",
  },
});
