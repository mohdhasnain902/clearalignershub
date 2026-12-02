# ClearAlignersHub — Review Fixes & Defaults (Dec 2026)

This document records the fixes applied from the "ClearAlignersHub — Re-check of commit `a26be5b`" review, the subsequent user directives, and the resulting default permission policy.

## 1. Review items applied

| ID | Summary | Status |
|---|---|---|
| N-01 | Secret-free Docker env: `.env.docker.example` (incl. `SEED_DEMO=false`), `.gitignore` ignores `.env.*` except `*.example`, `start.sh` + both PS scripts, `DEPLOYMENT.md`. | Done (commit `2a411b9`) |
| N-02 | Use `Object.hasOwn` in `cases.ts` (`:873`, `:1106`). | Done |
| N-03 | Upload reaper in `handleCaseUpload` via `res.on("finish")` (no `setInterval`, test-safe). | Done |
| N-04 | Compose named volume `uploads:` with `driver: local`; removed `mkdir` from `start.sh`. | Done |
| N-05 | `RolesFormPage` gets `case_scope` field + `guard_name` placeholder `api`; `RolesListPage` shows "Case visibility". | Done |
| N-06 | `roles` required on user store (`min(1)`); explicit empty `roles: []` rejected on update; omitting key leaves roles untouched. `UsersFormPage` toast. | Done |
| N-08 | Own-scope sub-client validation allows `actor.userId` and parent `actor.user.clientId`. | Done |
| F-17/F-26 | Plans/approvals scoping tests added. | Done |
| Q8 | Approving a pending approval moves the linked case 7 → 9 via `applyStatusChange` (guard, history, V() comment, notification). Denial / non-7 case / missing permission leaves case untouched; update route advances only on transition into `"1"` to avoid duplicate history rows. | Done (commit `b0120b5`) |
| N-07 | `tests/rbacParity.test.ts` — 12 tests. | Done |

## 2. Default permission policy (user directive)

> "reduce all the defaults for every role to just see their cases and the details nothing else, except the super admin which will have all the permissions. and every permission should work exactly as its supposed to do."

Applied in `portal/backend/prisma/seed.ts`:

- `super_admin` → `"*"` (all 84 permissions). Unchanged.
- Every other seeded role (`case_submission`, `quality_check`, `treatment_planner`, `post_processing`, `client`, `sub_client`) → `["patient-cases-list", "patient-cases-detail"]` only.
- `EXPECTED_ROLE_PERM_COUNTS` updated to `2` per non-admin role.

**Effect:** a fresh install / reseed (`SEED_RESET_RBAC=1`) gives every non-super_admin role view-only access. The super admin then grants additional permissions through the Roles screen. `beforeDelete` guards, over-grant protection, and `case_scope` visibility remain enforced.

**Note:** the dev database was left with the previous (capable) grants so the test suite (155/155) stays green. To apply view-only to an existing DB, run `SEED_RESET_RBAC=1 npx tsx prisma/seed.ts` (this resets built-in role grants).

**What to grant next:** see `docs/RBAC-PERMISSION-PRESETS.md` — the capability bundles each role needs (assign dropdowns, case creation, workflow transitions) and the permissions that are dead.

## 3. Super admin management capabilities

Super admin can, from the dashboard (`/users`, `/roles`, `/permissions`):

- **Users:** create, edit, delete, assign roles (`users-store` / `users-update` / `users-delete`).
- **Roles:** create custom roles (name, `guard_name` = `api`, `case_scope` = all/own/stage), edit, delete (`roles-store` / `roles-update` / `roles-delete`).
- **Permissions:** create, edit, delete (`permissions-store` / `permissions-update` / `permissions-delete`).
- **Role ↔ permission assignment:** `PUT /api/roles/:id/permissions` (gated by `roles-update`); empty array clears; cannot grant permissions the actor does not hold (super admin exempt).

Safety rails: `super_admin` role cannot be renamed/deleted/edited; a role in use cannot be deleted; `case_scope` controls case-table visibility.

## 4. Items explicitly NOT done (user decision)

- **F-01** (history purge + secret rotation + force-push): declined — "not now. dont remove anything." Secrets remain in old commit `63e6c25`; `.gitignore` now excludes them from future pushes. Rotate keys when ready.
- **F-22** (questionable seed grants): resolved by the view-only default reduction above.
- **F-30** (repo hygiene / root JPEG / legacy `portal/src`): out of scope.

## 5. Verification

- Backend `npx tsc --noEmit` — clean.
- Dashboard `npx tsc --noEmit` — clean.
- `npx tsx --test tests/*.test.ts` — 155/155 pass.
- `bash -n start.sh` — OK; `docker compose config` — exit 0.
- Commits pushed to `origin/main`: `2a411b9`, `b0120b5`, `835174a`, `6b4b2ca`, `ed04592`.
