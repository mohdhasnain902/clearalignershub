// Teams CRUD + team membership extras — parity recon §4.6 / §5.4 (Team shape).
// Team row keys are EXACTLY §5.4 (id, guid, name, logo, created_by, status,
// created_at, updated_at) — no deleted_at in the capture, so it is not exposed
// even though the column exists (soft-delete still filters the list).
//
// Extras (FRONTEND-PROMPT §10, "Users extra"):
//   POST /team/assign-teams   body { user_id, team_ids[] }   perm teams-assings-to-users
//   POST /team/remove-teams   body { user_id, team_ids[] }   perm teams-assings-to-users
//   GET  /team/get-teams-detail/:id → team + assigned users  perm teams-detail
// These live under the SINGULAR /team prefix in the original — separate router
// mounted alongside /teams (same handlers file to keep the group together).
// Payload field names were never captured (recon gap) — snake_case matches the
// rest of the API; documented in FRONTEND-PROMPT on the Phase 4 doc pass.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { crudRouter, iso, activeMatch } from "../lib/crud.js";
import { ok, fail, asyncHandler } from "../lib/envelope.js";
import { requireAuth } from "../lib/auth.js";
import { requirePermission } from "../middleware/rbac.js";

// Team → API JSON (§5.4) — exact key set.
export const teamJson = (t: any) => ({
  id: t.id,
  guid: t.guid,
  name: t.name,
  logo: t.logo,
  created_by: t.createdBy,
  status: t.status,
  created_at: iso(t.createdAt),
  updated_at: iso(t.updatedAt),
});

const body = z.object({
  name: z.string().trim().min(1, "The name field is required."),
  logo: z.string().trim().min(1).nullable().optional(),
  status: z.number().int().min(0).max(1).optional(),
});

export const teamsRouter = crudRouter({
  base: "/teams",
  perms: "teams",
  delegate: prisma.team as never,
  map: teamJson,
  storeSchema: body,
  updateSchema: body.partial(),
  toPrisma: (b) => ({
    ...(b.name !== undefined ? { name: b.name } : {}),
    ...(b.logo !== undefined ? { logo: b.logo } : {}),
    ...(b.status !== undefined ? { status: b.status } : {}),
  }),
  uniqueField: undefined, // Team.name is NOT unique in the original (duplicates allowed)
  createdBy: true,
  // §10 sortable headers — recon ▲ on the name column (CASESPORTAL-APP #10);
  // extended to status/created/updated for full-scope parity (2026-10-19).
  sortFields: {
    id: "id",
    name: "name",
    status: "status",
    created_at: "createdAt",
    updated_at: "updatedAt",
  },
});

// --- /team/* extras (singular prefix) ----------------------------------------
const membershipBody = z.object({
  user_id: z.number().int().positive("The user_id field is required."),
  team_ids: z.array(z.number().int().positive()).min(1, "The team_ids field is required."),
});

export const teamExtrasRouter = Router();

// Assign teams to a user (replaces nothing — additive link set).
// POST /team/assign-teams
teamExtrasRouter.post(
  "/team/assign-teams",
  requireAuth,
  requirePermission("teams-assings-to-users"), // verbatim original typo
  asyncHandler(async (req, res) => {
    const parsed = membershipBody.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    const { user_id, team_ids } = parsed.data;
    const user = await prisma.user.findFirst({ where: { id: user_id, deletedAt: null } });
    if (!user) return fail(res, 404, "Not found");
    // F-27: validate team references up front — an unknown id used to surface
    // as a 500 (P2003) from createMany; a soft-deleted team must not be linked.
    const found = await prisma.team.findMany({
      where: { id: { in: team_ids }, deletedAt: null },
      select: { id: true },
    });
    if (found.length !== new Set(team_ids).size) {
      return fail(res, 422, "The selected team_ids is invalid.");
    }
    // Idempotent: skip links that already exist (double-submit safe).
    const existing = await prisma.userTeam.findMany({ where: { userId: user_id } });
    const have = new Set(existing.map((e) => e.teamId));
    const create = team_ids.filter((t) => !have.has(t));
    if (create.length) {
      await prisma.userTeam.createMany({
        data: create.map((teamId) => ({ userId: user_id, teamId })),
      });
    }
    return ok(res, { user_id, assigned: create.length }, "Assigned");
  })
);

// Remove teams from a user (non-existent links are a no-op).
// POST /team/remove-teams
teamExtrasRouter.post(
  "/team/remove-teams",
  requireAuth,
  requirePermission("teams-assings-to-users"),
  asyncHandler(async (req, res) => {
    const parsed = membershipBody.safeParse(req.body);
    if (!parsed.success) return fail(res, 422, parsed.error.issues[0]?.message ?? "Invalid input");
    const { user_id, team_ids } = parsed.data;
    // Report what actually went away — the old `team_ids.length` claimed rows
    // were removed even when none of the links existed.
    const { count } = await prisma.userTeam.deleteMany({ where: { userId: user_id, teamId: { in: team_ids } } });
    return ok(res, { user_id, removed: count }, "Removed");
  })
);

// Team detail incl. assigned users (recon capture was team-only; users[] follows
// the FRONTEND §10 "assign teams" flow so the edit screen can pre-select them).
// GET /team/get-teams-detail/:id  (id or guid)
teamExtrasRouter.get(
  "/team/get-teams-detail/:id",
  requireAuth,
  requirePermission("teams-detail"),
  asyncHandler(async (req, res) => {
    const team = await prisma.team.findFirst({ where: activeMatch(req.params.id!) });
    if (!team) return fail(res, 404, "Not found");
    const links = await prisma.userTeam.findMany({
      where: { teamId: team.id },
      // G7: roles loaded so the users[] rows can carry role_name (same
      // convention as fullUserJson / userBrief).
      include: { user: { include: { roles: { include: { role: true } } } } },
    });
    const users = links.map((l) => ({
      id: l.user.id,
      guid: l.user.guid,
      username: l.user.username,
      first_name: l.user.firstName,
      last_name: l.user.lastName,
      email: l.user.email,
      profile_pic: l.user.profilePic,
      status: l.user.status,
      role_name: l.user.roles[0]?.role.name ?? null,
    }));
    return ok(res, { ...teamJson(team), users }, "OK");
  })
);
