// Permission / role gates (ARCHITECTURE §7, recon §7 catalog).
// Two check classes:
//   - permission-gated: transitions, CRUD actions, list screens (`users-list`, …)
//   - role-gated: dashboard tile visibility + notification counts (no `notifications`
//     permission slug exists — never invent one).
// 403 keeps the standard envelope; message mirrors Laravel's default text so
// SPA error toasts read like the original.
import type { Request, Response, NextFunction } from "express";
import { fail } from "../lib/envelope.js";

const UNAUTHORIZED = "This action is unauthorized.";

export function requirePermission(...slugs: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const perms = req.auth?.permSlugs;
    if (!perms) return fail(res, 401, "Unauthenticated.");
    // ANY-of semantics: handlers pass alternatives (e.g. case-plan-update OR case-plans-update).
    if (!slugs.some((s) => perms.includes(s))) return fail(res, 403, UNAUTHORIZED);
    next();
  };
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const names = req.auth?.roleNames;
    if (!names) return fail(res, 401, "Unauthenticated.");
    if (!roles.some((r) => names.includes(r))) return fail(res, 403, UNAUTHORIZED);
    next();
  };
}
