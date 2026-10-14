// Roles CRUD — parity recon §4.4 / §5.4 (Role shape), generic verbs per §4.1.
// `GET /roles` additionally carries the top-level `role: string` quirk (§5.4).
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { crudRouter, iso } from "../lib/crud.js";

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
  // Recon quirk: /roles list response carries an extra top-level `role` string
  // (Laravel passed the actor's primary role to the view). Missing slugs → "".
  topLevel: (req) => ({ role: req.auth?.roleNames[0] ?? "" }),
});
