// Notifications — recon §5.8 rows, §4.x endpoints.
//   GET  /api/notifications            self-scoped paginator (no perm slug — none exists, recon §7)
//   GET  /api/notifications/:id        detail, OWN rows only (cross-user = 404)
//   POST /api/notifications/store      create for user_id — role-gated (D-4B-1)
//   POST /api/notifications_read_all   mark all own rows read (self-scoped, no perm)
//
// D-4B-1 deviation: the original's write gate was never captured (zero-write
// recon). No `notifications-*` slug exists in the 80-perm catalog and must
// never be invented. Writes are role-gated to super_admin | case_submission —
// a NARROWING, never a widening, of the original.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ok, fail, asyncHandler } from "../lib/envelope.js";
import { requireAuth, type AuthContext } from "../lib/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { paginate, parsePage } from "../lib/paginate.js";

export const notificationsRouter = Router(); //   /api/notifications
export const notificationsMiscRouter = Router(); // /api  (/notifications_read_all)

// Prisma row → §5.8 snake_case.
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

function notifRow(n: {
  id: number;
  guid: string;
  title: string;
  body: string;
  urlAction: string;
  userId: number;
  isRead: number;
  isReadAdmin: number;
  isReadCaseSubmission: number;
  createdBy: number | null;
  isAdminId: number | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: n.id,
    guid: n.guid,
    title: n.title,
    body: n.body,
    url_action: n.urlAction,
    user_id: n.userId,
    is_read: n.isRead,
    is_read_admin: n.isReadAdmin,
    is_read_case_submission: n.isReadCaseSubmission,
    created_by: n.createdBy,
    is_admin_id: n.isAdminId,
    created_at: iso(n.createdAt),
    updated_at: iso(n.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// GET /api/notifications — own rows only. No permission slug (none exists).
// ---------------------------------------------------------------------------
notificationsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const { page, perPage, skip, take } = parsePage(req);
    const where = { userId: auth.userId };
    const total = await prisma.notification.count({ where });
    const rows = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    return ok(res, paginate(rows.map(notifRow), total, page, perPage, req.path));
  })
);

// GET /api/notifications/:id — own row only; another user's row = 404 (no leak).
notificationsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const q = String(req.params.id);
    const where = /^\d+$/.test(q) ? { id: Number(q) } : { guid: q };
    const row = await prisma.notification.findFirst({
      where: { userId: auth.userId, ...where },
    });
    if (!row) return fail(res, 404, "Not found");
    return ok(res, notifRow(row));
  })
);

// ---------------------------------------------------------------------------
// POST /api/notifications/store — create for `user_id` (role-gated D-4B-1).
// Recipient must be an active, non-deleted user (422 otherwise) so staff
// cannot orphan notifications onto dead rows.
// ---------------------------------------------------------------------------
const storeSchema = z.object({
  title: z
    .string({ required_error: "The title field is required." })
    .trim()
    .min(1, "The title field is required."),
  body: z.string().optional().default(""),
  url_action: z.string().optional().default(""),
  user_id: z.coerce.number({ invalid_type_error: "The user id must be an integer." }).int("The user id must be an integer."),
});

notificationsRouter.post(
  "/store",
  requireAuth,
  requirePermission("notifications-store"),
  asyncHandler(async (req, res) => {
    const parsed = storeSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    }
    const { title, body, url_action, user_id } = parsed.data;

    const recipient = await prisma.user.findFirst({
      where: { id: user_id, deletedAt: null, is_active: 1 },
    });
    if (!recipient) return fail(res, 422, "The selected user id is invalid.");

    const auth = req.auth as AuthContext;
    const created = await prisma.notification.create({
      data: {
        title,
        body,
        urlAction: url_action,
        userId: user_id,
        createdBy: auth.userId,
        isAdminId: auth.userId,
      },
    });
    return ok(res, notifRow(created), "Created");
  })
);

// ---------------------------------------------------------------------------
// POST /api/notifications_read_all — mark ALL own rows read. Clears the
// badge counters userJson computes (is_read_admin / is_read_case_submission
// mirror is_read for the SPA's role-picked badge, FRONTEND §11).
// ---------------------------------------------------------------------------
notificationsMiscRouter.post(
  "/notifications_read_all",
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const r = await prisma.notification.updateMany({
      where: { userId: auth.userId, isRead: 0 },
      data: { isRead: 1, isReadAdmin: 1, isReadCaseSubmission: 1 },
    });
    return ok(res, { updated: r.count }, "Updated");
  })
);
