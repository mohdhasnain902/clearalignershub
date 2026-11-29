// Bearer-token auth (parity: SPA stores JWT in localStorage.token, sends
// Authorization: Bearer <t> — recon §2 / FRONTEND-PROMPT §1). No refresh flow:
// the original had none; 401 → SPA clears token and redirects (D9 handles the
// password-change edge client-side). Token TTL 7d, HS256, { sub: userId }.
import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";
import { prisma } from "./prisma.js";
import { fail } from "./envelope.js";
import { effectivePermissions } from "./effectivePermissions.js";

// Coerce to string before the guard so TS narrowing inside the functions below is sound.
const SECRET: string = process.env.JWT_SECRET ?? "";
if (!SECRET) {
  // Fail fast — a missing secret must never silently sign weak tokens.
  throw new Error("JWT_SECRET env var is required");
}

const TOKEN_TTL = "7d";

export function signAccessToken(userId: number, tokenVersion = 0): string {
  // JWT spec: `sub` must be a string — sign stringified, parse back on verify.
  // `ver` (F-20) is compared against User.tokenVersion on every request.
  return jwt.sign(
    { sub: String(userId), typ: "access", ver: tokenVersion },
    SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

export interface TokenClaims {
  userId: number;
  tokenVersion: number;
}

export function verifyAccessToken(token: string): TokenClaims | null {
  try {
    const payload = jwt.verify(token, SECRET) as jwt.JwtPayload;
    if (payload.typ !== "access" || typeof payload.sub !== "string") return null;
    // Tokens minted before F-20 have no `ver`; treat them as version 0.
    const ver = typeof payload.ver === "number" ? payload.ver : 0;
    return { userId: Number(payload.sub), tokenVersion: ver };
  } catch {
    return null;
  }
}

// Authenticated request context attached by requireAuth.
export interface AuthContext {
  userId: number;
  user: {
    id: number;
    guid: string;
    username: string;
    email: string;
    fullName: string;
    is_active: number;
    profilePic: string | null;
    [k: string]: unknown;
  };
  roleNames: string[];
  permSlugs: string[];
  /** Union of the actor's Role.caseScope values: all | own | stage. */
  caseScopes: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function extractBearer(req: Request): string | null {
  const header = req.header("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(header);
  return m ? m[1].trim() : null;
}

// Middleware: verify token → load user (must be active, not soft-deleted) with
// roles + permission slugs. 401 envelope on any failure.
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractBearer(req);
    if (!token) return fail(res, 401, "Unauthenticated.");
    const claims = verifyAccessToken(token);
    if (!claims) return fail(res, 401, "Unauthenticated.");

    const user = await prisma.user.findUnique({
      where: { id: claims.userId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });

    // F-08: the user form writes `status`; login and every request check
    // `is_active`. Both must agree — either column saying 0 means inactive.
    if (!user || user.deletedAt !== null || user.is_active !== 1 || user.status !== 1) {
      return fail(res, 401, "Unauthenticated.");
    }
    // F-20: password reset / deactivation / delete bumps tokenVersion, which
    // invalidates every token issued before that change.
    if (claims.tokenVersion !== user.tokenVersion) {
      return fail(res, 401, "Unauthenticated.");
    }

    // Role-only, soft-delete aware (F-02 / F-03), scope-aware (F-05/F-06).
    const { roleNames, permSlugs, caseScopes } = effectivePermissions(user.roles);

    req.auth = { userId: user.id, user, roleNames, permSlugs, caseScopes };
    next();
  } catch (err) {
    next(err);
  }
}
