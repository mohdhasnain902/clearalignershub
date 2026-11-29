// GET /api/admin/dashboard — full session user json + per-status counters
// (D-4B-4: recon §5.10 "full user object plus per-status counters"; same
// payload as /user/get_user_from_token minus roles/permissions). No extra
// permission — tiles are role-filtered client-side (blueprint §7.6).
import { Router } from "express";
import { ok, asyncHandler } from "../lib/envelope.js";
import { requireAuth } from "../lib/auth.js";
import { computeUserCounts, userJson } from "../lib/userJson.js";
import { caseScopeWhere } from "../lib/caseAccess.js";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/admin/dashboard",
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const counts = await computeUserCounts(auth.userId, caseScopeWhere(auth));
    return ok(res, userJson(auth.user as never, counts));
  })
);
