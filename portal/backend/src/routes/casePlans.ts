// Case plans — recon §5.7 rows, FRONTEND-PROMPT §8A contract (D-4B-5).
//   GET    /api/case_plans                    list all (paginator)      case-plans-list
//   GET    /api/case_plans/:caseId            plans for one case (array) case-plans-list
//   POST   /api/case_plans/upload             create with files (multipart) case-plans-store | case-plan-update
//   POST   /api/case_plans/upload/:id         update one plan (multipart)   case-plans-update | case-plan-update
//   POST   /api/case_plans/store              JSON create (no files)        case-plans-store
//   GET    /api/case_plan_upload_detail/:id   single plan detail            case-plans-detail
//   DELETE /api/case_plans/:id                delete row (files kept)       case-plans-delete
//   GET    /api/uploads/pdf/:name             serve stored chart/zip (bearer, related-users scope, D-4B-2)
//
// Legacy dual perms (recon §7): `case-plan-update` (singular) co-exists with
// the `case-plans-*` family; store/update accept EITHER (requirePermission is
// ANY-of). Files land in STORAGE_DIR/<caseGuid>/<uuid><ext> via cases.ts
// saveToCaseDir — server-generated names only, clients never pick a path.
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
import { saveToCaseDir, streamFile, tmpUploadStorage, STORAGE_DIR } from "./cases.js";
import { canAccessCase, caseScopeWhere } from "../lib/caseAccess.js";
import { reapUploadsOnResponseEnd } from "../lib/uploadReaper.js";

export const casePlansRouter = Router(); //        /api/case_plans
export const casePlanMiscRouter = Router(); //      /api  (/case_plan_upload_detail, /uploads/pdf)

// ---------------------------------------------------------------------------
// Multipart (memory) — chart PDFs/images + optional zip. 200 MB cap keeps
// parity with the cases upload ceiling (ARCH §8).
// ---------------------------------------------------------------------------
const MAX_UPLOAD = 200 * 1024 * 1024;
const PLAN_EXT = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp", ".zip"]);

const planUpload = multer({
  storage: tmpUploadStorage,
  limits: { fileSize: MAX_UPLOAD, files: 15, fields: 60 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (PLAN_EXT.has(ext)) return cb(null, true);
    cb(new Error("Only PDF, JPG, PNG, WebP and ZIP files are allowed"));
  },
});

// Multer errors → envelope (LIMIT_FILE_SIZE → 413, filter → 422) — cases.ts pattern.
function handlePlanUpload(req: any, res: any, next: any) {
  // N-03: reap temp files on the reject-after-multer path too (e.g. 422 below).
  reapUploadsOnResponseEnd(req, res);
  planUpload.any()(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return fail(res, 413, "File must be 200 MB or smaller");
    }
    return fail(res, 422, (err as Error).message || "Upload failed");
  });
}

// ipr_chart_files[0], ipr_chart_files[1], … → ordered array.
const chartFiles = (files: Express.Multer.File[] | undefined) =>
  (files ?? [])
    .filter((f) => f.fieldname.startsWith("ipr_chart_files"))
    .sort((a, b) => {
      const n = (s: string) => Number(/\[(\d+)\]/.exec(s)?.[1] ?? 0);
      return n(a.fieldname) - n(b.fieldname);
    });

const zipFile = (files: Express.Multer.File[] | undefined) =>
  (files ?? []).find((f) => f.fieldname === "ipr_chart_zip");

const singleChart = (files: Express.Multer.File[] | undefined) =>
  (files ?? []).find((f) => f.fieldname === "ipr_chart");

const text = (v: unknown) => (typeof v === "string" ? v : "");

// ---------------------------------------------------------------------------
// §5.7 row → snake_case.
// ---------------------------------------------------------------------------
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

function planRow(p: {
  id: number;
  guid: string;
  pCaseId: number;
  upperAlignerCount: number | null;
  lowerAlignerCount: number | null;
  status: number;
  textNotes: string | null;
  simulationLinkUrl: string | null;
  iprChart: string | null;
  containerFile: string | null;
  zipFile: string | null;
  createdBy: number | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: p.id,
    guid: p.guid,
    p_case_id: p.pCaseId,
    upper_aligner_count: p.upperAlignerCount,
    lower_aligner_count: p.lowerAlignerCount,
    status: p.status,
    text_notes: p.textNotes,
    simulation_link_url: p.simulationLinkUrl,
    ipr_chart: p.iprChart,
    container_file: p.containerFile,
    zip_file: p.zipFile,
    created_by: p.createdBy,
    created_at: iso(p.createdAt),
    updated_at: iso(p.updatedAt),
  };
}

// CasePlan has NO deletedAt column (schema.prisma) — activeMatch injects one
// and Prisma rejects it (PrismaClientValidationError). Match by id/guid only.
function idOrGuid(param: string) {
  const q = String(param ?? "").trim();
  if (!q) return null;
  return /^\d+$/.test(q) ? { id: Number(q) } : { guid: q };
}

async function findPlan(param: string) {
  const m = idOrGuid(param);
  if (!m) return null;
  return prisma.casePlan.findFirst({ where: m });
}

// p_case_id accepts case guid OR numeric case id (parity with cases router).
// Actor-scoped (F-17): plans were readable/writable across clients.
async function requireCase(param: string, actor: AuthContext) {
  const q = String(param ?? "").trim();
  if (!q) return null;
  const kase = await prisma.patientCase.findFirst({ where: activeMatch(q) });
  return kase && (await canAccessCase(actor, kase.id)) ? kase : null;
}

/** Plans are frozen once the case is completed or cancelled. */
const isClosed = (status: number) => status === 18 || status === 19;

// ---------------------------------------------------------------------------
// GET /api/case_plans — list all (paginator).
// ---------------------------------------------------------------------------
casePlansRouter.get(
  "/",
  requireAuth,
  requirePermission("case-plans-list"),
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePage(req);
    const where = { pCase: { is: { deletedAt: null, AND: [caseScopeWhere(req.auth!)] } } };
    const total = await prisma.casePlan.count({ where });
    const rows = await prisma.casePlan.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    });
    return ok(res, paginate(rows.map(planRow), total, page, perPage, req.path));
  })
);

// ---------------------------------------------------------------------------
// POST /api/case_plans/upload — create plan(s), multipart.
// Reconstructs rows from `case_plans` JSON (non-file fields, index-aligned)
// × `ipr_chart_files[i]`; optional `ipr_chart_zip` attaches to the first row.
// ---------------------------------------------------------------------------
const countInt = z.coerce.number().int().min(0).optional().nullable();

const uploadRowSchema = z.object({
  simulation_link_url: z.string().optional().default(""),
  text_notes: z.string().optional().default(""),
  upper_aligner_count: countInt,
  lower_aligner_count: countInt,
});

casePlansRouter.post(
  "/upload",
  requireAuth,
  // F-17: holding only an *update* permission must not let you create plans.
  requirePermission("case-plans-store"),
  handlePlanUpload,
  asyncHandler(async (req, res) => {
    const auth = req.auth as AuthContext;
    const kase = await requireCase(text(req.body.p_case_id), auth);
    if (!kase) return fail(res, 422, "The p_case_id field is invalid.");
    if (isClosed(kase.status)) {
      return fail(res, 422, "Plans cannot be changed on completed or cancelled cases.");
    }

    // case_plans = JSON string of non-file rows (index-aligned to the files).
    let jsonRows: unknown[] = [];
    const raw = text(req.body.case_plans).trim();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        jsonRows = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return fail(res, 422, "The case_plans field must be valid JSON.");
      }
    }

    const files = chartFiles(req.files as Express.Multer.File[] | undefined);
    const zip = zipFile(req.files as Express.Multer.File[] | undefined);
    const n = Math.max(jsonRows.length, files.length);
    if (n === 0) {
      return fail(res, 422, "At least one plan row or IPR chart file is required.");
    }

    const created: Awaited<ReturnType<typeof prisma.casePlan.create>>[] = [];
    for (let i = 0; i < n; i++) {
      const parsedRow = uploadRowSchema.safeParse(jsonRows[i] ?? {});
      if (!parsedRow.success) {
        return fail(res, 422, parsedRow.error.issues[0]?.message ?? "Invalid plan row");
      }
      const f = files[i];
      const row = await prisma.casePlan.create({
        data: {
          pCaseId: kase.id,
          upperAlignerCount: parsedRow.data.upper_aligner_count ?? null,
          lowerAlignerCount: parsedRow.data.lower_aligner_count ?? null,
          textNotes: parsedRow.data.text_notes || null,
          simulationLinkUrl: parsedRow.data.simulation_link_url || null,
          iprChart: f ? saveToCaseDir(kase.guid, f) : null,
          // Shared zip dropzone → first row only (index 0).
          zipFile: i === 0 && zip ? saveToCaseDir(kase.guid, zip) : null,
          createdBy: auth.userId,
        },
      });
      created.push(row);
    }
    return ok(res, created.map(planRow), "Created");
  })
);

// ---------------------------------------------------------------------------
// POST /api/case_plans/upload/:id — update one plan (multipart).
// `ipr_chart` replaces the stored name (old file stays on disk — delete
// semantics are "files kept", same here for safe rollback).
// ---------------------------------------------------------------------------
casePlansRouter.post(
  "/upload/:id",
  requireAuth,
  requirePermission("case-plans-update", "case-plan-update"),
  handlePlanUpload,
  asyncHandler(async (req, res) => {
    const plan = await findPlan(req.params.id);
    if (!plan) return fail(res, 404, "Not found");

    const kase = await prisma.patientCase.findUnique({
      where: { id: plan.pCaseId },
      select: { guid: true, status: true, deletedAt: true },
    });
    if (!kase || kase.deletedAt) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, plan.pCaseId))) return fail(res, 404, "Not found");
    if (isClosed(kase.status)) {
      return fail(res, 422, "Plans cannot be changed on completed or cancelled cases.");
    }

    const f = singleChart(req.files as Express.Multer.File[] | undefined);
    const data: Record<string, unknown> = {};
    if (typeof req.body.simulation_link_url === "string") {
      data.simulationLinkUrl = req.body.simulation_link_url || null;
    }
    if (typeof req.body.text_notes === "string") {
      data.textNotes = req.body.text_notes || null;
    }
    // F-17: aligner counts used to be silently ignored on edit.
    for (const [key, col] of [
      ["upper_aligner_count", "upperAlignerCount"],
      ["lower_aligner_count", "lowerAlignerCount"],
    ] as const) {
      const raw = req.body[key];
      if (raw === undefined) continue;
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0) {
        return fail(res, 422, `The ${key.replace(/_/g, " ")} must be a non-negative integer.`);
      }
      data[col] = n;
    }
    if (f) data.iprChart = saveToCaseDir(kase.guid, f);

    const updated = await prisma.casePlan.update({ where: { id: plan.id }, data });
    return ok(res, planRow(updated), "Updated");
  })
);

// ---------------------------------------------------------------------------
// POST /api/case_plans/store — JSON create, no files (parity sibling of upload).
// ---------------------------------------------------------------------------
const storeSchema = z.object({
  p_case_id: z.string().trim().min(1, "The p_case_id field is required."),
  simulation_link_url: z.string().optional().default(""),
  text_notes: z.string().optional().default(""),
  upper_aligner_count: countInt,
  lower_aligner_count: countInt,
});

casePlansRouter.post(
  "/store",
  requireAuth,
  requirePermission("case-plans-store"),
  asyncHandler(async (req, res) => {
    const parsed = storeSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    }
    const auth = req.auth as AuthContext;
    const kase = await requireCase(parsed.data.p_case_id, auth);
    if (!kase) return fail(res, 422, "The p_case_id field is invalid.");
    if (isClosed(kase.status)) {
      return fail(res, 422, "Plans cannot be changed on completed or cancelled cases.");
    }

    const row = await prisma.casePlan.create({
      data: {
        pCaseId: kase.id,
        upperAlignerCount: parsed.data.upper_aligner_count ?? null,
        lowerAlignerCount: parsed.data.lower_aligner_count ?? null,
        textNotes: parsed.data.text_notes || null,
        simulationLinkUrl: parsed.data.simulation_link_url || null,
        createdBy: auth.userId,
      },
    });
    return ok(res, planRow(row), "Created");
  })
);

// ---------------------------------------------------------------------------
// GET /api/case_plans/:caseId — plans for one case (plain array, not paginator).
// ---------------------------------------------------------------------------
casePlansRouter.get(
  "/:caseId",
  requireAuth,
  requirePermission("case-plans-list"),
  asyncHandler(async (req, res) => {
    const kase = await requireCase(req.params.caseId, req.auth!);
    if (!kase) return fail(res, 404, "Not found");
    const rows = await prisma.casePlan.findMany({
      where: { pCaseId: kase.id },
      orderBy: { createdAt: "desc" },
    });
    return ok(res, rows.map(planRow));
  })
);

// ---------------------------------------------------------------------------
// DELETE /api/case_plans/:id — remove the row; files stay on disk.
// ---------------------------------------------------------------------------
casePlansRouter.delete(
  "/:id",
  requireAuth,
  requirePermission("case-plans-delete"),
  asyncHandler(async (req, res) => {
    const plan = await findPlan(req.params.id);
    if (!plan) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, plan.pCaseId))) return fail(res, 404, "Not found");
    await prisma.casePlan.delete({ where: { id: plan.id } });
    return ok(res, null, "Deleted");
  })
);

// ---------------------------------------------------------------------------
// GET /api/case_plan_upload_detail/:id — single plan detail (top-level path).
// ---------------------------------------------------------------------------
casePlanMiscRouter.get(
  "/case_plan_upload_detail/:id",
  requireAuth,
  requirePermission("case-plans-detail"),
  asyncHandler(async (req, res) => {
    const plan = await findPlan(req.params.id);
    if (!plan) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, plan.pCaseId))) return fail(res, 404, "Not found");
    return ok(res, planRow(plan));
  })
);

// ---------------------------------------------------------------------------
// GET /api/uploads/pdf/:name — serve a stored IPR chart / zip.
// Bearer header only (FRONTEND §12: SPA fetch-blobs, never ?token=). Scope =
// super_admin, internal staff, or related to the owning case (D-4B-2); a
// scope miss returns 404 (no existence leak). Name must resolve via a plan
// row — clients cannot walk the filesystem.
// ---------------------------------------------------------------------------
casePlanMiscRouter.get(
  "/uploads/pdf/:name",
  requireAuth,
  asyncHandler(async (req, res) => {
    const name = String(req.params.name);
    if (name !== path.basename(name)) return fail(res, 404, "Not found");

    const plan = await prisma.casePlan.findFirst({
      where: { OR: [{ iprChart: name }, { zipFile: name }] },
      include: {
        pCase: { select: { id: true, guid: true } },
      },
    });
    if (!plan) return fail(res, 404, "Not found");
    if (!(await canAccessCase(req.auth!, plan.pCase.id))) return fail(res, 404, "Not found");

    if (!streamFile(res, path.join(STORAGE_DIR, plan.pCase.guid, name))) {
      return fail(res, 404, "File not found");
    }
  })
);
