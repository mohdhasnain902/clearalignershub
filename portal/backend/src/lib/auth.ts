// Bearer-token auth (parity: SPA stores JWT in localStorage.token, sends
// Authorization: Bearer <t> — recon §2 / FRONTEND-PROMPT §1). No refresh flow:
// the original had none; 401 → SPA clears token and redirects (D9 handles the
// password-change edge client-side). Token TTL 7d, HS256, { sub: userId }.
import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";
import { prisma } from "./prisma.js";
import { fail } from "./envelope.js";

// Coerce to string before the guard so TS narrowing inside the functions below is sound.
const SECRET: string = process.env.JWT_SECRET ?? "";
if (!SECRET) {
  // Fail fast — a missing secret must never silently sign weak tokens.
  throw new Error("JWT_SECRET env var is required");
}

const TOKEN_TTL = "7d";

export function signAccessToken(userId: number): string {
  // JWT spec: `sub` must be a string — sign stringified, parse back on verify.
  return jwt.sign({ sub: String(userId), typ: "access" }, SECRET, { expiresIn: TOKEN_TTL });
}

export function verifyAccessToken(token: string): number | null {
  try {
    const payload = jwt.verify(token, SECRET) as jwt.JwtPayload;
    if (payload.typ !== "access" || typeof payload.sub !== "string") return null;
    return Number(payload.sub);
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
    const userId = verifyAccessToken(token);
    if (!userId) return fail(res, 401, "Unauthenticated.");

    const user = await prisma.user.findUnique({
      where: { id: userId },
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

    if (!user || user.deletedAt !== null || user.is_active !== 1) {
      return fail(res, 401, "Unauthenticated.");
    }

    const roleNames: string[] = [];
    const permSlugs: string[] = [];
    for (const ur of user.roles) {
      roleNames.push(ur.role.name);
      for (const rp of ur.role.permissions) permSlugs.push(rp.permission.name);
    }

    req.auth = { userId: user.id, user, roleNames, permSlugs };
    next();
  } catch (err) {
    next(err);
  }
}
