// Sub-clients CRUD — parity recon §4.7 (route group), verbs per §4.1.
// Sub-client row shape was NOT captured in recon (gap) — modeled on the Team
// group + the schema columns: id, guid, name, client_id (owning client user),
// status, created_by, created_at, updated_at. Flagged in FRONTEND-PROMPT doc pass.
// List stays global: permission gates (sub-client-list) keep clients out (DATA-MODEL §3).
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { crudRouter, iso } from "../lib/crud.js";

const subClientJson = (s: any) => ({
  id: s.id,
  guid: s.guid,
  name: s.name,
  client_id: s.clientId,
  status: s.status,
  created_by: s.createdBy,
  created_at: iso(s.createdAt),
  updated_at: iso(s.updatedAt),
});

const body = z.object({
  name: z.string().trim().min(1, "The name field is required."),
  client_id: z.number().int().positive("The client_id field is required."),
  status: z.number().int().min(0).max(1).optional(),
});

// F-27: client_id is a real FK (SubClient.owner). Without this check an unknown
// id surfaced as a 500 (P2003) instead of the Laravel-style 422.
async function validateClientId(clientId: number): Promise<string | null> {
  const owner = await prisma.user.findFirst({
    where: { id: clientId, deletedAt: null },
    select: { id: true },
  });
  return owner ? null : "The selected client_id is invalid.";
}

export const subClientsRouter = crudRouter({
  base: "/sub-clients",
  perms: "sub-client", // slug group is `sub-client-*` (singular, verbatim)
  delegate: prisma.subClient as never,
  map: subClientJson,
  storeSchema: body,
  updateSchema: body.partial(),
  toPrisma: (b) => ({
    ...(b.name !== undefined ? { name: b.name } : {}),
    ...(b.client_id !== undefined ? { clientId: b.client_id } : {}),
    ...(b.status !== undefined ? { status: b.status } : {}),
  }),
  createdBy: true,
  beforeStore: (b) => validateClientId(b.client_id),
  beforeUpdate: (_row, b) =>
    b.client_id === undefined ? Promise.resolve(null) : validateClientId(b.client_id),
  // §10 sortable headers — whitelist mirrors the displayed columns (2026-10-19).
  sortFields: {
    id: "id",
    name: "name",
    client_id: "clientId",
    status: "status",
    created_at: "createdAt",
    updated_at: "updatedAt",
  },
});
