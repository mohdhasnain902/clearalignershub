// Generic CRUD parity router (blueprint §4.1, ARCHITECTURE §5).
// One implementation of the 5 shared verbs — every resource group (roles,
// permissions, teams, sub-clients, users) follows the SAME contract:
//   GET    /<base>              → list   (paginator)      perm `<perms>-list`
//   POST   /<base>/store        → create                  perm `<perms>-store`
//   GET    /<base>/:id          → detail                  perm `<perms>-detail`
//   POST   /<base>/update/:id   → update (POST-only!)     perm `<perms>-update`
//   DELETE /<base>/:id          → soft delete             perm `<perms>-delete`
// `:id` accepts numeric id OR guid (ARCHITECTURE §5: public URLs use guid,
// but the SPA's /:id screens also send numeric ids — both resolve).
// Soft deletes: list/detail exclude deletedAt rows (QA §10).
import type { Router, Request } from "express";
import { Router as createRouter } from "express";
import type { ZodType } from "zod";
import { ok, fail, asyncHandler } from "./envelope.js";
import { requireAuth } from "./auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { paginate, parsePage } from "./paginate.js";

// Loose Prisma delegate (prisma.role / prisma.permission / …) — the factory
// only calls these five methods.
type Delegate = Record<string, (args: never) => Promise<unknown>>;

export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

// Match by numeric id OR guid, always excluding soft-deleted rows.
export function activeMatch(param: string) {
  const q = String(param);
  const byId = /^\d+$/.test(q) ? { id: Number(q) } : { guid: q };
  return { deletedAt: null, ...byId };
}

export interface CrudConfig {
  base: string; // mounted under /api — e.g. "/roles"
  perms: string; // slug prefix — "roles" → roles-list/store/detail/update/delete
  delegate: Delegate;
  map: (row: any) => unknown; // Prisma row → API JSON (snake_case)
  include?: unknown; // Prisma include for list+detail
  storeSchema: ZodType<any>;
  updateSchema: ZodType<any>;
  toPrisma: (body: any, mode: "create" | "update") => Record<string, unknown>;
  uniqueField?: { field: string; message: string }; // duplicate → 422 (Laravel validation text)
  // Extra top-level keys on the LIST response only (recon §5.4: /roles adds `role`).
  topLevel?: (req: Request) => Record<string, unknown>;
  createdBy?: boolean; // stamp createdBy from auth (teams, sub-clients)
  // List `search` hits these columns (case-insensitive contains). Default:
  // name — every generic group's label column. Override when a group has a
  // better free-text surface (none today; users is a hand-written router).
  searchFields?: string[];
  // List `sort_by` whitelist: query param → Prisma column. Default only `id`
  // (safe floor); groups with extra sortable columns extend it (§10 Users).
  sortFields?: Record<string, string>;
  // Return an error message to block the operation, or null to allow it.
  // beforeStore validates cross-table references (FK guard) before insert.
  beforeStore?: (body: any) => Promise<string | null>;
  beforeDelete?: (row: any) => Promise<string | null>;
  beforeUpdate?: (row: any, body: any) => Promise<string | null>;
  // When set, store/update/delete respond 405 with this message.
  readOnly?: string;
}

// 405 helper so a read-only group explains itself instead of silently ignoring writes.
const readOnlyFail = (cfg: CrudConfig, res: Parameters<typeof fail>[0]) =>
  cfg.readOnly ? fail(res, 405, cfg.readOnly) : null;

export function crudRouter(cfg: CrudConfig): Router {
  const router = createRouter();
  const P = cfg.perms;
  const gate = (action: string) => [requireAuth, requirePermission(`${P}-${action}`)];
  const d = cfg.delegate as any;

  // GET /<base> — paginated list, deleted rows excluded.
  // `search` (case-insensitive contains over cfg.searchFields) and
  // `sort_by`/`order` (whitelisted via cfg.sortFields) — §10 list parity.
  router.get(
    "/",
    ...gate("list"),
    asyncHandler(async (req, res) => {
      const { page, perPage, skip, take } = parsePage(req);
      const where: Record<string, unknown> = { deletedAt: null };

      const search = String(req.query.search ?? req.query.q ?? "").trim();
      if (search) {
        const fields = cfg.searchFields ?? ["name"];
        const cond = fields.map((f) => ({ [f]: { contains: search, mode: "insensitive" } }));
        where.OR = cond;
      }

      // Sort: query key must be in the whitelist, direction coerced to asc/desc.
      const SORT = cfg.sortFields ?? { id: "id" };
      const key = String(req.query.sort_by ?? req.query.sort ?? "");
      const dir = String(req.query.order ?? req.query.direction ?? "asc").toLowerCase();
      const orderBy = SORT[key]
        ? { [SORT[key]]: dir === "desc" ? ("desc" as const) : ("asc" as const) }
        : { id: "asc" as const };

      const [rows, total] = await Promise.all([
        d.findMany({ where, include: cfg.include, orderBy, skip, take }),
        d.count({ where }),
      ]);
      const paginator = paginate(rows.map(cfg.map), total, page, perPage, req.path);
      return res.status(200).json({
        message: "OK",
        data: paginator,
        status: 200,
        ...(cfg.topLevel ? cfg.topLevel(req) : {}),
      });
    })
  );

  // POST /<base>/store
  router.post(
    "/store",
    ...gate("store"),
    asyncHandler(async (req, res) => {
      const blocked = readOnlyFail(cfg, res);
      if (blocked) return blocked;
      const parsed = cfg.storeSchema.safeParse(req.body);
      if (!parsed.success) {
        return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
      }
      const blockedStore = cfg.beforeStore ? await cfg.beforeStore(parsed.data) : null;
      if (blockedStore) return fail(res, 422, blockedStore);
      // Laravel-style unique validation (e.g. "The name has already been taken.")
      // Spans soft-deleted rows: the DB @unique does too (no partial index),
      // so filtering deletedAt here would 500 on P2002 for a deleted-held
      // value (see docs/regression-unique-check-soft-deleted-rows.md).
      if (cfg.uniqueField) {
        const value = parsed.data[cfg.uniqueField.field];
        if (value != null) {
          const dupe = await d.findFirst({
            where: { [cfg.uniqueField.field]: value },
          });
          if (dupe) return fail(res, 422, cfg.uniqueField.message);
        }
      }
      const data = cfg.toPrisma(parsed.data, "create");
      if (cfg.createdBy && req.auth) data.createdBy = req.auth.userId;
      const row = await d.create({ data, include: cfg.include });
      return ok(res, cfg.map(row), "Created");
    })
  );

  // GET /<base>/:id — detail (id or guid)
  router.get(
    "/:id",
    ...gate("detail"),
    asyncHandler(async (req, res) => {
      const row = await d.findFirst({ where: activeMatch(req.params.id!), include: cfg.include });
      if (!row) return fail(res, 404, "Not found");
      return ok(res, cfg.map(row), "OK");
    })
  );

  // POST /<base>/update/:id — POST-only writes (no PUT/PATCH anywhere — recon §1)
  router.post(
    "/update/:id",
    ...gate("update"),
    asyncHandler(async (req, res) => {
      const blocked = readOnlyFail(cfg, res);
      if (blocked) return blocked;
      const parsed = cfg.updateSchema.safeParse(req.body);
      if (!parsed.success) {
        return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
      }
      const existing = await d.findFirst({ where: activeMatch(req.params.id!) });
      if (!existing) return fail(res, 404, "Not found");
      const blockedUpd = cfg.beforeUpdate ? await cfg.beforeUpdate(existing, parsed.data) : null;
      if (blockedUpd) return fail(res, 422, blockedUpd);
      // Unique check on update too — exclude the row being updated.
      if (cfg.uniqueField) {
        const value = parsed.data[cfg.uniqueField.field];
        if (value != null) {
          const dupeMsg = await assertUnique(
            d,
            cfg.uniqueField.field,
            value,
            cfg.uniqueField.message,
            existing.id
          );
          if (dupeMsg) return fail(res, 422, dupeMsg);
        }
      }
      const data = cfg.toPrisma(parsed.data, "update");
      const row = await d.update({ where: { id: existing.id }, data, include: cfg.include });
      return ok(res, cfg.map(row), "Updated");
    })
  );

  // DELETE /<base>/:id — soft delete (recon §1: detail+delete share the path)
  router.delete(
    "/:id",
    ...gate("delete"),
    asyncHandler(async (req, res) => {
      const blocked = readOnlyFail(cfg, res);
      if (blocked) return blocked;
      const existing = await d.findFirst({ where: activeMatch(req.params.id!) });
      if (!existing) return fail(res, 404, "Not found");
      const blockedDel = cfg.beforeDelete ? await cfg.beforeDelete(existing) : null;
      if (blockedDel) return fail(res, 422, blockedDel);
      const row = await d.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
      return ok(res, cfg.map(row), "Deleted");
    })
  );

  return router;
}

// Shared unique-check used by the hand-rolled users router (username/email)
// and by cases.ts (case_id). Spans ALL rows incl. soft-deleted: the DB
// @unique constraint does too (no partial index), so filtering deletedAt here
// would let a deleted-held value pass the check and then 500 on P2002
// (active dupe → 422, deleted dupe → 500 — regression doc
// docs/regression-unique-check-soft-deleted-rows.md).
export async function assertUnique(
  delegate: any,
  field: string,
  value: string,
  message: string,
  excludeId?: number
): Promise<string | null> {
  const hit = await delegate.findFirst({
    where: { [field]: value, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
  });
  return hit ? message : null;
}
