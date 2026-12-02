// Pending approvals — recon §5.8 rows + FRONTEND-PROMPT §8B contract.
//   GET    /api/pending_approvals              list (paginator)      pending-approvals-list
//   POST   /api/pending_approvals/store        create (multipart)    pending-approvals-store
//   GET    /api/pending_approvals/:id          detail                pending-approvals-detail
//   POST   /api/pending_approvals/update/:id   update (multipart)    pending-approvals-update
//   DELETE /api/pending_approvals/:id          delete                pending-approvals-delete
//   GET    /api/uploads/images/:name           serve stored chart (bearer, related-users scope, D-4B-2)
//
// D-4B-3 dual-mount: index.ts mounts this router at BOTH
// /api/pending_approvals (recon §4.10, underscore — authoritative) and
// /api/pending-approvals (FRONTEND-PROMPT, hyphen). Path strings below are
// underscore; mounted path drives req.path in the paginator.
import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ok, fail, asyncHandler } from "../lib/envelope.js";
import { requireAuth, type AuthContext } from "../lib/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { paginate, parsePage } from "../lib/paginate.js";
import { activeMatch } from "../lib/crud.js";
import { streamFile, tmpUploadStorage, STORAGE_DIR, saveToCaseDir as saveApprovalFile } from "./cases.js";
import { canAccessCase, caseScopeWhere } from "../lib/caseAccess.js";
import { reapUploadsOnResponseEnd } from "../lib/uploadReaper.js";
import {
  applyStatusChange,
  canTransition,
  StatusMachineError,
  STATUS,
  STATUS_LABELS,
  type Actor,
} from "../lib/statusMachine.js";

export const pendingApprovalsRouter = Router(); //   /api/pending_approvals + /api/pending-approvals
export const pendingApprovalsMiscRouter = Router(); // /api  (/uploads/images)

// ---------------------------------------------------------------------------
// Multipart (memory) — `ipr_chart` optional file; 200 MB cap (cases parity).
// ---------------------------------------------------------------------------
const MAX_UPLOAD = 200 * 1024 * 1024;
const APR_EXT = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);

const approvalUpload = multer({
  storage: tmpUploadStorage,
  limits: { fileSize: MAX_UPLOAD, files: 5, fields: 60 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (APR_EXT.has(ext)) return cb(null, true);
    cb(new Error("Only PDF, JPG, PNG and WebP files are allowed"));
  },
});

function handleApprovalUpload(req: any, res: any, next: any) {
  // N-03: reap temp files on the reject-after-multer path too (e.g. 422 below).
  reapUploadsOnResponseEnd(req, res);
  approvalUpload.any()(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return fail(res, 413, "File must be 200 MB or smaller");
    }
    return fail(res, 422, (err as Error).message || "Upload failed");
  });
}

// §5.8 row → snake_case (status stays the original "1"/"0" STRING).
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

function approvalRow(a: {
  id: number;
  guid: string;
  caseId: number;
  userId: number | null;
  status: string | null;
  simulationLinkUrl: string | null;
  iprChart: string | null;
  comments: string | null;
  createdBy: number | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: a.id,
    guid: a.guid,
    case_id: a.caseId,
    user_id: a.userId,
    status: a.status,
    simulation_link_url: a.simulationLinkUrl,
    ipr_chart: a.iprChart,
    comments: a.comments,
    created_by: a.createdBy,
    created_at: iso(a.createdAt),
    updated_at: iso(a.updatedAt),
  };
}

// PendingApproval has NO deletedAt column (schema.prisma) — activeMatch
// injects one and Prisma rejects it. Match by id/guid only.
function idOrGuid(param: string) {
  const q = String(param ?? "").trim();
  if (!q) return null;
  return /^\d+$/.test(q) ? { id: Number(q) } : { guid: q };
}

async function findApproval(param: string) {
  const m = idOrGuid(param);
  if (!m) return null;
  return prisma.pendingApproval.findFirst({ where: m });
}

// p_case_id accepts case guid OR numeric case id. Actor-scoped (F-26).
async function requireCase(param: string, actor: AuthContext) {
  const q = String(param ?? "").trim();
  if (!q) return null;
  const kase = await prisma.patientCase.findFirst({ where: activeMatch(q) });
  return kase && (await canAccessCase(actor, kase.id)) ? kase : null;
}

// status is the original STRING ("1" Approve / "0" Cancel) — must be present
// and one of the two, else 422 (recon §8: status ✅ required).
const statusSchema = z
  .string({ required_error: "The status field is required." })
  .refine((v) => v === "1" || v === "0", { message: "The status field is invalid." });

function iprChartFrom(files: Express.Multer.File[] | undefined) {
  const f = (files ?? []).find((x) => x.fieldname === "ipr_chart");
  return f;
}

// Q8: an approval row IS the ortho's decision on a case sitting in "Pending
// Ortho Check", so approving it (status "1") also moves the case forward —
// through the status machine, so the guard, the Q4 history row, the V()
// comment and the notification all happen exactly as a UI transition would.
// " Need Step Files" is the 7→9 branch of that matrix (perm
// approve-case-by-ortho). Everything else is left alone on purpose: a denial
// (status "0") records the decision without silently re-opening the case, and
// a case that is not at 7, or an actor without the permission, keeps its
// status — the guard is never second-guessed or bypassed here.
//
// T3: the row and that move are written together or not at all. An EXPECTED
// block (denial, wrong status, missing perm, no Q6 client pointer) is a planned
// no-op — the row is the whole outcome, as documented above. An unexpected
// failure (409: the status changed under us) means the row's premise is stale,
// so the row is undone before the error reaches the caller.
const APPROVED_CASE_STATUS = STATUS.PENDING_STEP_FILES;

/** AuthContext → the status machine's actor (role names + resolved perm slugs). */
function asActor(auth: AuthContext): Actor {
  return {
    userId: auth.userId,
    username: auth.user.username,
    roles: auth.roleNames,
    permissions: auth.permSlugs,
  };
}

/**
 * Would writing this row even attempt a case move? Answers from the pure guard
 * matrix — nothing is written — so the callers can tell a planned no-op from a
 * failed move before they commit a row that depends on it.
 */
function approvalBlockedReason(
  kase: { status: number },
  actor: Actor,
  approvalStatus: string
): string | null {
  if (approvalStatus !== "1") return "a denial records the decision without moving the case";
  if (!canTransition(actor, kase.status, APPROVED_CASE_STATUS)) {
    return `the case is at ${STATUS_LABELS[kase.status] ?? kase.status}, so approving it moves nothing`;
  }
  return null;
}

/**
 * Perform the move an approving row implies. Expected blocks (403 from-status or
 * missing perm, 404 case gone, 422 unassigned Q6 pointer) return null — the
 * decision is still recorded. A 409 is re-thrown: the caller already wrote a row
 * whose premise is gone and must undo it.
 */
async function moveCaseForApproval(
  actor: Actor,
  caseId: number,
  comments?: string | null
): Promise<number | null> {
  try {
    const applied = await applyStatusChange(prisma, {
      caseId,
      to: APPROVED_CASE_STATUS,
      actor,
      userComments: comments ? [comments] : [],
    });
    return applied.caseStatus;
  } catch (err) {
    if (err instanceof StatusMachineError && err.httpStatus !== 409) return null;
    throw err;
  }
}

// ---------------------------------------------------------------------------
// GET /api/pending_approvals — list (paginator).
// ---------------------------------------------------------------------------
pendingApprovalsRouter.get(
  "/",
  requireAuth,
  requirePermission("pending-approvals-list"),
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePage(req);
    const where = { pCase: { is: { deletedAt: null, AND: [caseScopeWhere(req.auth!)] } } };
    const total = await prisma.pendingApproval.count({ where });
    const rows = await prisma.pendingApproval.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    return ok(res, paginate(rows.map(approvalRow), total, page, perPage, req.path));
  })
);

// ---------------------------------------------------------------------------
// POST /api/pending_approvals/store — create (multipart).
// ---------------------------------------------------------------------------
const storeSchema = z.object({
  p_case_id: z.string().trim().min(1, "The p_case_id field is required."),
  simulation_link_url: z.string().optional().default(""),
  status: statusSchema,
  comments: z.string().optional().default(""),
});

pendingApprovalsRouter.post(
  "/store",
  requireAuth,
  requirePermission("pending-approvals-store"),
  handleApprovalUpload,
  asyncHandler(async (req, res) => {
    const parsed = storeSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    }
    const auth = req.auth as AuthContext;
    const kase = await requireCase(parsed.data.p_case_id, auth);
    if (!kase) return fail(res, 422, "The p_case_id field is invalid.");

    const f = iprChartFrom(req.files as Express.Multer.File[] | undefined);
    const actor = asActor(auth);
    const created = await prisma.pendingApproval.create({
      data: {
        caseId: kase.id,
        userId: auth.userId,
        status: parsed.data.status,
        simulationLinkUrl: parsed.data.simulation_link_url || null,
        comments: parsed.data.comments || null,
        iprChart: f ? saveApprovalFile(kase.guid, f) : null,
        createdBy: auth.userId,
      },
    });
    // Q8: approving straight away also advances the case — atomically, so an
    // "approved" row never outlives an unmoved case.
    if (!approvalBlockedReason(kase, actor, parsed.data.status)) {
      try {
        await moveCaseForApproval(actor, kase.id, parsed.data.comments);
      } catch (err) {
        await prisma.pendingApproval.delete({ where: { id: created.id } });
        throw err;
      }
    }
    return ok(res, approvalRow(created), "Created");
  })
);

// ---------------------------------------------------------------------------
// GET /api/pending_approvals/:id — detail.
// ---------------------------------------------------------------------------
pendingApprovalsRouter.get(
  "/:id",
  requireAuth,
  requirePermission("pending-approvals-detail"),
  asyncHandler(async (req, res) => {
    const row = await findApproval(req.params.id);
    if (!row) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, row.caseId))) return fail(res, 404, "Not found");
    return ok(res, approvalRow(row));
  })
);

// ---------------------------------------------------------------------------
// POST /api/pending_approvals/update/:id — update (multipart), same shape as store.
// ---------------------------------------------------------------------------
const updateSchema = z.object({
  p_case_id: z.string().trim().optional(),
  simulation_link_url: z.string().optional(),
  status: statusSchema.optional(),
  comments: z.string().optional(),
});

pendingApprovalsRouter.post(
  "/update/:id",
  requireAuth,
  requirePermission("pending-approvals-update"),
  handleApprovalUpload,
  asyncHandler(async (req, res) => {
    const row = await findApproval(req.params.id);
    if (!row) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, row.caseId))) return fail(res, 404, "Not found");

    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.simulation_link_url !== undefined) {
      data.simulationLinkUrl = parsed.data.simulation_link_url || null;
    }
    if (parsed.data.status !== undefined) data.status = parsed.data.status;
    if (parsed.data.comments !== undefined) data.comments = parsed.data.comments || null;
    // F-26: an approval can never be moved to another case (record is history).
    if (parsed.data.p_case_id !== undefined && parsed.data.p_case_id !== "") {
      const kase = await requireCase(parsed.data.p_case_id, req.auth!);
      if (!kase || kase.id !== row.caseId) {
        return fail(res, 422, "The p_case_id field is invalid.");
      }
    }

    const f = iprChartFrom(req.files as Express.Multer.File[] | undefined);
    if (f) {
      const kase = await prisma.patientCase.findUnique({
        where: { id: row.caseId },
        select: { guid: true },
      });
      if (!kase) return fail(res, 404, "Not found");
      data.iprChart = saveApprovalFile(kase.guid, f);
    }

    const updated = await prisma.pendingApproval.update({ where: { id: row.id }, data });
    // Q8: the update that turns this row into an approval moves the case too.
    // Only on the transition into "1" — re-saving an already-approved row must
    // not write a second history entry.
    if (row.status !== "1" && updated.status === "1") {
      const actor = asActor(req.auth as AuthContext);
      const kase = await prisma.patientCase.findUnique({
        where: { id: row.caseId },
        select: { status: true },
      });
      // T3: same contract as store — the row stands only when the move lands or
      // is a planned no-op; a 409 puts the row back and re-throws.
      if (kase && !approvalBlockedReason(kase, actor, updated.status)) {
        try {
          await moveCaseForApproval(actor, row.caseId, updated.comments);
        } catch (err) {
          await prisma.pendingApproval.update({
            where: { id: row.id },
            data: {
              status: row.status,
              simulationLinkUrl: row.simulationLinkUrl,
              comments: row.comments,
              iprChart: row.iprChart,
            },
          });
          throw err;
        }
      }
    }
    return ok(res, approvalRow(updated), "Updated");
  })
);

// ---------------------------------------------------------------------------
// DELETE /api/pending_approvals/:id — delete row (files stay on disk).
// ---------------------------------------------------------------------------
pendingApprovalsRouter.delete(
  "/:id",
  requireAuth,
  requirePermission("pending-approvals-delete"),
  asyncHandler(async (req, res) => {
    const row = await findApproval(req.params.id);
    if (!row) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, row.caseId))) return fail(res, 404, "Not found");
    await prisma.pendingApproval.delete({ where: { id: row.id } });
    return ok(res, null, "Deleted");
  })
);

// ---------------------------------------------------------------------------
// GET /api/uploads/images/:name — serve a stored approval IPR chart.
// Bearer header only; related-users scope (D-4B-2); scope miss → 404.
// ---------------------------------------------------------------------------
pendingApprovalsMiscRouter.get(
  "/uploads/images/:name",
  requireAuth,
  asyncHandler(async (req, res) => {
    const name = String(req.params.name);
    if (name !== path.basename(name)) return fail(res, 404, "Not found");

    const row = await prisma.pendingApproval.findFirst({
      where: { iprChart: name },
      include: {
        pCase: { select: { id: true, guid: true } },
      },
    });
    if (!row) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, row.pCase.id))) return fail(res, 404, "Not found");

    if (!streamFile(res, path.join(STORAGE_DIR, row.pCase.guid, name))) {
      return fail(res, 404, "File not found");
    }
  })
);
