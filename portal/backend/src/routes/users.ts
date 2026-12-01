// Users CRUD — parity recon §4.3 / §5.3 (list row + full detail) — hand-rolled
// (NOT the generic factory): the list row is a reduced projection with derived
// keys (role_name, permissions[], roles[], teams, notification counts), the
// detail is the full §5.3 object + counts, and writes manage two M2M link sets.
//
// Endpoints (§4.3):
//   GET    /users?current_page=N&paginate=yes[&search=]  → reduced rows (paginator)
//   POST   /users/store          → create + role/team links
//   GET    /users/:id            → full userJson + counts + roles[] + permissions[]
//   POST   /users/update/:id     → update (roles/teams replace when the key is sent)
//   DELETE /users/:id            → soft delete (self-delete blocked — hardening)
//
// Sort contract (SPA sortable headers: First/Last Name, Email, User id, Profile —
// §4.3): `sort_by` ∈ {first_name,last_name,email,id} + `order` ∈ {asc,desc}
// (aliases `sort`/`direction` accepted). Search: `search` (alias `q`) matches
// name/email — exact param names were never captured (recon gap, documented).
// Write payloads were never captured either — snake_case, documented in
// FRONTEND-PROMPT on the Phase 4 doc pass.
import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { ok, fail, asyncHandler } from "../lib/envelope.js";
import { requireAuth } from "../lib/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import { paginate, parsePage } from "../lib/paginate.js";
import { activeMatch, iso, assertUnique } from "../lib/crud.js";
import { userJson, computeUserCounts } from "../lib/userJson.js";
import { userFilters } from "../lib/filters.js";
import { roleJson } from "./roles.js";
import { effectivePermissions } from "../lib/effectivePermissions.js";
import {
  checkRoleAssignment,
  currentRoleIds,
  isSuperAdmin,
  isSuperAdminUser,
  otherActiveSuperAdmins,
  sameIdSet,
} from "../lib/rbacGuards.js";

export const usersRouter = Router();
const gate = (action: string) => [requireAuth, requirePermission(`users-${action}`)];

// Mini role/team JSON embedded in user rows (§5.3 roles[] / teams keys).
const roleBrief = (r: any) => ({ id: r.id, guid: r.guid, name: r.name, guard_name: r.guardName });
const teamBrief = (t: any) => ({ id: t.id, guid: t.guid, name: t.name, logo: t.logo, status: t.status });

// Prisma include powering the reduced row: role permissions + team links.
// Direct UserPermission rows are intentionally NOT loaded — they grant nothing.
const rowInclude = {
  roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
  teams: { include: { team: true } },
} as const;

// Effective permissions are exactly the (live) role permissions — the shared
// helper requireAuth uses, so display and enforcement cannot drift (F-02).
function permSlugsOf(u: { roles: any[] }): string[] {
  return effectivePermissions(u.roles).permSlugs;
}

// Reduced §5.3 list row — exact key set from the capture.
function listRow(u: any, unread: number) {
  return {
    id: u.id,
    guid: u.guid,
    username: u.username,
    first_name: u.firstName,
    last_name: u.lastName,
    email: u.email,
    mobile_number: u.mobileNumber,
    phone: u.phone,
    profile_pic: u.profilePic,
    status: u.status,
    team_id: u.teamId,
    created_at: iso(u.createdAt),
    role_name: u.roles[0]?.role.name ?? null,
    // Unread counts for THIS user (grouped in one query — no N+1):
    notifications_admin_count: unread,
    notifications_case_submission_count: unread,
    permissions: permSlugsOf(u),
    teams: u.teams.map((l: any) => teamBrief(l.team)),
    roles: u.roles.map((ur: any) => roleBrief(ur.role)),
  };
}

// GET /users — paginated reduced rows + search/sort.
usersRouter.get(
  "/",
  ...gate("list"),
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePage(req);
    const search = String(req.query.search ?? req.query.q ?? "").trim();
    // Shared filter (adds username — recon §4.3) instead of an inline copy
    // that only matched first/last/email.
    const where = userFilters({ search });
    // Whitelisted sortable columns only — no raw input reaches Prisma.
    const SORT: Record<string, string> = {
      first_name: "firstName",
      last_name: "lastName",
      email: "email",
      id: "id",
      profile: "profilePic",
    };
    const key = String(req.query.sort_by ?? req.query.sort ?? "");
    const dir = String(req.query.order ?? req.query.direction ?? "asc").toLowerCase();
    const orderBy = SORT[key] ? { [SORT[key]]: dir === "desc" ? ("desc" as const) : ("asc" as const) } : { id: "asc" as const };

    const [rows, total] = await Promise.all([
      prisma.user.findMany({ where, include: rowInclude, orderBy, skip, take }),
      prisma.user.count({ where }),
    ]);

    // One grouped query for both notification-count keys (recon gotcha #8).
    const ids = rows.map((u) => u.id);
    const unread = new Map<number, number>();
    if (ids.length) {
      const grouped = await prisma.notification.groupBy({
        by: ["userId"],
        where: { userId: { in: ids }, isRead: 0 },
        _count: { _all: true },
      });
      for (const g of grouped) unread.set(g.userId, g._count._all);
    }

    const paginator = paginate(
      rows.map((u) => listRow(u, unread.get(u.id) ?? 0)),
      total,
      page,
      perPage,
      req.path
    );
    return res.status(200).json({ message: "OK", data: paginator, status: 200 });
  })
);

// Write payload — store requires identity + password; everything else optional.
const baseFields = {
  username: z.string().trim().min(1, "The username field is required."),
  email: z.string().trim().email("The email must be a valid email address."),
  first_name: z.string().trim().min(1, "The first name field is required."),
  last_name: z.string().trim().min(1, "The last name field is required."),
  mobile_number: z.string().trim().nullable().optional(),
  phone: z.string().trim().nullable().optional(),
  country_name: z.string().trim().nullable().optional(),
  clinic_name: z.string().trim().nullable().optional(),
  type: z.string().trim().nullable().optional(),
  status: z.number().int().min(0).max(1).optional(),
  is_active: z.number().int().min(0).max(1).optional(),
  client_id: z.number().int().nullable().optional(),
  sub_client_id: z.number().int().nullable().optional(),
  is_account_owner: z.number().int().min(0).max(1).optional(),
  monthly_target_cases: z.number().int().min(0).optional(),
  extra_cases: z.number().int().min(0).optional(),
  is_8_hours_enabled: z.number().int().min(0).max(1).optional(),
  // M2M link sets (role ids / team ids) — replace-on-update when present.
  // `permissions` (per-user direct grants) is gone on purpose: a user has
  // exactly their roles' permissions (F-02). Unknown keys are stripped by zod,
  // so an old client sending the key is ignored rather than failing.
  roles: z.array(z.number().int().positive()).optional(),
  teams: z.array(z.number().int().positive()).optional(),
};
// N-06: a user with no role can log in and do nothing. Roles are required on
// create, and an empty list is rejected on update (omitting the key still
// leaves the current roles untouched).
const rolesRequired = z
  .array(z.number().int().positive())
  .min(1, "The roles field is required.");
const storeSchema = z.object({
  ...baseFields,
  roles: rolesRequired,
  password: z.string().min(8, "The password must be at least 8 characters."),
});
const updateSchema = z
  .object({ ...baseFields, roles: rolesRequired.optional() })
  .partial()
  .extend({
    password: z.string().min(8, "The password must be at least 8 characters.").optional(),
  });

// Apply the M2M link sets. Role/team arrays: create passes full target sets;
// update passes each only when its key was sent (undefined = leave).
async function syncLinks(userId: number, roleIds?: number[], teamIds?: number[]) {
  if (roleIds) {
    await prisma.userRole.deleteMany({ where: { userId } });
    if (roleIds.length)
      await prisma.userRole.createMany({ data: roleIds.map((roleId) => ({ userId, roleId })) });
  }
  if (teamIds) {
    await prisma.userTeam.deleteMany({ where: { userId } });
    if (teamIds.length)
      await prisma.userTeam.createMany({ data: teamIds.map((teamId) => ({ userId, teamId })) });
  }
}

// Full §5.3 user object + role/team context — shared response shape for
// store/update (detail builds the same shape after its guid/id lookup).
async function fullUserJson(id: number) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id }, include: rowInclude });
  const counts = await computeUserCounts(id);
  return {
    ...userJson(user, counts),
    role_name: user.roles[0]?.role.name ?? null,
    roles: user.roles.map((ur) => roleJson(ur.role)),
    permissions: permSlugsOf(user),
    teams: user.teams.map((l) => teamBrief(l.team)),
  };
}

// POST /users/store
usersRouter.post(
  "/store",
  ...gate("store"),
  asyncHandler(async (req, res) => {
    const parsed = storeSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    const b = parsed.data;

    // Laravel-style unique validation on both identity fields.
    const dupeUser = await assertUnique(prisma.user, "username", b.username, "The username has already been taken.");
    if (dupeUser) return fail(res, 422, dupeUser);
    const dupeEmail = await assertUnique(prisma.user, "email", b.email, "The email has already been taken.");
    if (dupeEmail) return fail(res, 422, dupeEmail);

    const { roles, teams } = b;

    // F-04: nobody but a super_admin may mint a super_admin.
    if (roles && roles.length) {
      const roleErr = await checkRoleAssignment(req.auth!, roles);
      if (roleErr) return fail(res, roleErr.status, roleErr.message);
    }

    // Map snake_case body → Prisma columns explicitly (never spread raw body:
    // Prisma rejects unknown args like first_name).
    const user = await prisma.user.create({
      data: {
        username: b.username,
        email: b.email,
        firstName: b.first_name,
        lastName: b.last_name,
        fullName: `${b.first_name} ${b.last_name}`,
        passwordHash: await bcrypt.hash(b.password, 10),
        mobileNumber: b.mobile_number ?? null,
        phone: b.phone ?? null,
        countryName: b.country_name ?? null,
        clinicName: b.clinic_name ?? null,
        type: b.type ?? null,
        clientId: b.client_id ?? null,
        subClientId: b.sub_client_id ?? null,
        // F-08: the form sends `status`, auth checks `is_active`. Keep them in
        // lockstep so "Inactive" actually blocks login.
        ...(b.status !== undefined || b.is_active !== undefined
          ? {
              status: (b.is_active ?? b.status) as number,
              is_active: (b.is_active ?? b.status) as number,
            }
          : {}),
        ...(b.is_account_owner !== undefined ? { is_account_owner: b.is_account_owner } : {}),
        ...(b.monthly_target_cases !== undefined ? { monthlyTargetCases: b.monthly_target_cases } : {}),
        ...(b.extra_cases !== undefined ? { extraCases: b.extra_cases } : {}),
        ...(b.is_8_hours_enabled !== undefined ? { is8HoursEnabled: b.is_8_hours_enabled } : {}),
      },
    });
    await syncLinks(user.id, roles ?? [], teams ?? []);
    return ok(res, await fullUserJson(user.id), "Created");
  })
);

// GET /users/:id — full §5.3 object + counts + role/permission context.
usersRouter.get(
  "/:id",
  ...gate("detail"),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findFirst({ where: activeMatch(req.params.id!), include: rowInclude });
    if (!user) return fail(res, 404, "Not found");
    const counts = await computeUserCounts(user.id);
    return ok(
      res,
      {
        ...userJson(user, counts),
        role_name: user.roles[0]?.role.name ?? null,
        roles: user.roles.map((ur) => roleJson(ur.role)),
        permissions: permSlugsOf(user),
        teams: user.teams.map((l) => teamBrief(l.team)),
      },
      "OK"
    );
  })
);

// POST /users/update/:id — partial update; roles/teams replace only when sent.
usersRouter.post(
  "/update/:id",
  ...gate("update"),
  asyncHandler(async (req, res) => {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    const existing = await prisma.user.findFirst({ where: activeMatch(req.params.id!) });
    if (!existing) return fail(res, 404, "Not found");
    const b = parsed.data;
    const actor = req.auth!;

    // F-04: super_admin accounts are off-limits to non-super actors, and the
    // platform must never lose its last active super_admin.
    const targetIsSuper = await isSuperAdminUser(existing.id);
    if (targetIsSuper && !isSuperAdmin(actor)) {
      return fail(res, 403, "Only a super_admin can modify a super_admin account.");
    }
    if (b.roles) {
      const current = await currentRoleIds(existing.id);
      if (existing.id === actor.userId && !sameIdSet(current, b.roles)) {
        return fail(res, 422, "You cannot change your own roles.");
      }
      const roleErr = await checkRoleAssignment(actor, b.roles);
      if (roleErr) return fail(res, roleErr.status, roleErr.message);
    }
    if (targetIsSuper) {
      const superRole = await prisma.role.findUnique({ where: { name: "super_admin" } });
      const losesSuper = b.roles !== undefined && superRole !== null && !b.roles.includes(superRole.id);
      const deactivates = b.is_active === 0 || b.status === 0;
      if ((losesSuper || deactivates) && (await otherActiveSuperAdmins(existing.id)) === 0) {
        return fail(res, 422, "At least one active super_admin must remain.");
      }
    }

    if (b.username && b.username !== existing.username) {
      const m = await assertUnique(prisma.user, "username", b.username, "The username has already been taken.", existing.id);
      if (m) return fail(res, 422, m);
    }
    if (b.email && b.email !== existing.email) {
      const m = await assertUnique(prisma.user, "email", b.email, "The email has already been taken.", existing.id);
      if (m) return fail(res, 422, m);
    }

    const { password, roles, teams, ...fields } = b;
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(fields.username !== undefined ? { username: fields.username } : {}),
        ...(fields.email !== undefined ? { email: fields.email } : {}),
        ...(fields.first_name !== undefined ? { firstName: fields.first_name } : {}),
        ...(fields.last_name !== undefined ? { lastName: fields.last_name } : {}),
        ...(fields.first_name !== undefined || fields.last_name !== undefined
          ? {
              fullName:
                fields.first_name !== undefined || fields.last_name !== undefined
                  ? `${fields.first_name ?? existing.firstName} ${fields.last_name ?? existing.lastName}`
                  : undefined,
            }
          : {}),
        ...(fields.mobile_number !== undefined ? { mobileNumber: fields.mobile_number } : {}),
        ...(fields.phone !== undefined ? { phone: fields.phone } : {}),
        ...(fields.country_name !== undefined ? { countryName: fields.country_name } : {}),
        ...(fields.clinic_name !== undefined ? { clinicName: fields.clinic_name } : {}),
        ...(fields.type !== undefined ? { type: fields.type } : {}),
        // F-08: keep status/is_active in lockstep (see store).
        ...(fields.status !== undefined || fields.is_active !== undefined
          ? {
              status: (fields.is_active ?? fields.status) as number,
              is_active: (fields.is_active ?? fields.status) as number,
            }
          : {}),
        ...(fields.client_id !== undefined ? { clientId: fields.client_id } : {}),
        ...(fields.sub_client_id !== undefined ? { subClientId: fields.sub_client_id } : {}),
        ...(fields.is_account_owner !== undefined ? { is_account_owner: fields.is_account_owner } : {}),
        ...(fields.monthly_target_cases !== undefined ? { monthlyTargetCases: fields.monthly_target_cases } : {}),
        ...(fields.extra_cases !== undefined ? { extraCases: fields.extra_cases } : {}),
        ...(fields.is_8_hours_enabled !== undefined ? { is8HoursEnabled: fields.is_8_hours_enabled } : {}),
        ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
        // F-20: revoke the target's existing sessions on password change or
        // deactivation; the actor's own token survives only if untouched.
        ...(password || fields.status === 0 || fields.is_active === 0
          ? { tokenVersion: { increment: 1 } }
          : {}),
      },
    });
    // undefined link keys leave that set untouched.
    await syncLinks(existing.id, roles, teams);
    return ok(res, await fullUserJson(existing.id), "Updated");
  })
);

// DELETE /users/:id — soft delete; never allow deleting your own account.
usersRouter.delete(
  "/:id",
  ...gate("delete"),
  asyncHandler(async (req, res) => {
    const existing = await prisma.user.findFirst({ where: activeMatch(req.params.id!) });
    if (!existing) return fail(res, 404, "Not found");
    if (req.auth?.userId === existing.id) {
      return fail(res, 422, "You cannot delete your own account.");
    }
    if (await isSuperAdminUser(existing.id)) {
      if (!isSuperAdmin(req.auth!)) return fail(res, 403, "Only a super_admin can delete a super_admin.");
      if ((await otherActiveSuperAdmins(existing.id)) === 0) {
        return fail(res, 422, "At least one active super_admin must remain.");
      }
    }
    const row = await prisma.user.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), is_active: 0, tokenVersion: { increment: 1 } },
    });
    return ok(res, userJson(row), "Deleted");
  })
);
