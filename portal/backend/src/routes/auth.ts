// Auth routes — parity endpoints (recon CASESPORTAL-APP §4.1, ARCHITECTURE §11 Phase 2):
//   POST /api/login                     → { data: { token } }   (SPA stores localStorage.token)
//   GET  /api/user/get_user_from_token  → full user + roles[] + permissions[] (80 slugs)
//   POST /api/password/update           → change password (D4: primary)
//   POST /api/user/password-update      → alias of the above (D4)
//   POST /api/user/profile-pic-update   → multipart field `profile_pic`
import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { ok, fail, asyncHandler } from "../lib/envelope.js";
import { signAccessToken, requireAuth, type AuthContext } from "../lib/auth.js";
import {
  isLoginBlocked,
  recordLoginFailure,
  clearLoginFailures,
} from "../lib/rateLimit.js";
import { computeUserCounts, userJson } from "../lib/userJson.js";
import { caseScopeWhere } from "../lib/caseAccess.js";
import { statusesVisibleTo } from "../lib/statusMachine.js";
import { requirePermission } from "../middleware/rbac.js";

export const authRouter = Router();

// ---------------------------------------------------------------------------
// POST /api/login — identifier is email OR username (FRONTEND-PROMPT: "username/email").
// Envelope errors only; same 401 message for unknown user / bad password /
// inactive / deleted → no account enumeration.
// ---------------------------------------------------------------------------
const loginSchema = z.object({
  email: z.string().min(1, "Email is required"),
  password: z.string().min(1, "Password is required"),
});

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    }
    const { email, password } = parsed.data;
    const ip = req.ip ?? "unknown";

    // D8 — rate-limit repeated failures per identifier+IP.
    if (isLoginBlocked(email, ip)) {
      return fail(res, 429, "Too many login attempts. Please try again later.");
    }

    const identifier = email.trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: identifier, mode: "insensitive" } },
          { username: { equals: identifier, mode: "insensitive" } },
        ],
      },
    });

    const invalid = () => {
      recordLoginFailure(email, ip);
      return fail(res, 401, "Invalid credentials");
    };

    if (!user) return invalid();
    // F-08: both columns must say active — the user form writes `status`.
    if (user.deletedAt !== null || user.is_active !== 1 || user.status !== 1) return invalid();

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return invalid();

    // Success — reset the failure window; stamp last_login (non-fatal if it fails).
    clearLoginFailures(email, ip);
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    }).catch(() => undefined);

    const token = signAccessToken(user.id, user.tokenVersion);
    // Login returns the token only; SPA bootstraps via get_user_from_token (recon §4.1).
    return ok(res, { token }, "Login successful");
  })
);

// ---------------------------------------------------------------------------
// GET /api/user/get_user_from_token — session bootstrap: full user (§5.3) +
// role_name + roles[] + permissions[] (permission slugs, e.g. super_admin → 80).
// role_name = primary (first) role — same convention as fullUserJson (users.ts).
// ---------------------------------------------------------------------------
async function bootstrapPayload(auth: AuthContext) {
  // F-13: counts are scoped to what this user can actually list.
  const counts = await computeUserCounts(auth.userId, caseScopeWhere(auth));
  // F-19: the SPA decides tiles/buttons from permissions + scope, never role names.
  const wide = auth.caseScopes.some((s) => s === "all" || s === "own");
  return {
    ...userJson(auth.user as never, counts),
    role_name: auth.roleNames[0] ?? null,
    roles: auth.roleNames,
    permissions: auth.permSlugs,
    case_scopes: auth.caseScopes,
    visible_statuses: wide ? null : statusesVisibleTo(auth.permSlugs),
  };
}

authRouter.get(
  "/user/get_user_from_token",
  requireAuth,
  asyncHandler(async (req, res) => {
    return ok(res, await bootstrapPayload(req.auth!), "OK");
  })
);

// ---------------------------------------------------------------------------
// POST /api/password/update (+ alias /api/user/password-update, D4).
// Body (Laravel convention): { current_password, password, password_confirmation }.
// Password change invalidates nothing server-side (no sessions table); D9 makes
// the SPA clear localStorage.token after a successful change.
// ---------------------------------------------------------------------------
const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    password_confirmation: z.string().min(1, "Password confirmation is required"),
  })
  .refine((d) => d.password === d.password_confirmation, {
    message: "Password confirmation does not match",
    path: ["password_confirmation"],
  });

async function passwordUpdateHandler(req: import("express").Request, res: import("express").Response) {
  const parsed = passwordSchema.safeParse(req.body);
  if (!parsed.success) {
    return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
  }
  const { current_password, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
  if (!user) return fail(res, 401, "Unauthenticated.");

  const match = await bcrypt.compare(current_password, user.passwordHash);
  if (!match) return fail(res, 422, "Current password is incorrect");

  const passwordHash = await bcrypt.hash(password, 10);
  // F-20: revocation is implicit in the session — bump the version so every
  // previously issued token (including this request's) stops working.
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, tokenVersion: { increment: 1 } },
  });
  return ok(res, null, "Password updated");
}

// D4: one primary endpoint + second alias route (original shipped two identical paths).
// F-29/Q7: the SPA already gates these routes on `reset-password`; the API
// must agree instead of letting every logged-in user through.
authRouter.post("/password/update", requireAuth, requirePermission("reset-password"), asyncHandler(passwordUpdateHandler));
authRouter.post("/user/password-update", requireAuth, requirePermission("reset-password"), asyncHandler(passwordUpdateHandler));

// ---------------------------------------------------------------------------
// POST /api/user/profile-pic-update — multipart field `profile_pic`,
// images only, ≤2 MB. Stored on local disk under STORAGE_DIR/profile-pics (D5).
// ---------------------------------------------------------------------------
const STORAGE_DIR = process.env.STORAGE_DIR ?? path.resolve("storage");
const PROFILE_DIR = path.join(STORAGE_DIR, "profile-pics");
fs.mkdirSync(PROFILE_DIR, { recursive: true });

const ALLOWED_IMAGE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE[file.mimetype]) return cb(null, true);
    cb(new Error("Only JPEG/PNG/WebP images are allowed"));
  },
});

authRouter.post(
  "/user/profile-pic-update",
  requireAuth,
  (req, res, next) => {
    upload.single("profile_pic")(req, res, (err) => {
      if (!err) return next();
      // Multer errors → envelope (LIMIT_FILE_SIZE → 413, filter → 422)
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return fail(res, 413, "Profile picture must be 2 MB or smaller");
      }
      return fail(res, 422, err.message || "Upload failed");
    });
  },
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) return fail(res, 422, "No profile picture uploaded");

    const ext = ALLOWED_IMAGE[file.mimetype]!;
    const filename = `${randomUUID()}${ext}`;
    fs.writeFileSync(path.join(PROFILE_DIR, filename), file.buffer);

    const updated = await prisma.user.update({
      where: { id: req.auth!.userId },
      data: { profilePic: filename },
    });
    const counts = await computeUserCounts(updated.id);
    return ok(res, { ...userJson(updated, counts), roles: req.auth!.roleNames, permissions: req.auth!.permSlugs }, "Profile picture updated");
  })
);
