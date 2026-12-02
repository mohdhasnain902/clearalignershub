# ClearAlignersHub — Review Fixes & Defaults (Dec 2026)

This document records the fixes applied from the "ClearAlignersHub — Re-check of commit `a26be5b`" review, the subsequent user directives, and the resulting default permission policy.

## 1. Review items applied

| ID | Summary | Status |
|---|---|---|
| N-01 | Secret-free Docker env: `.env.docker.example` (incl. `SEED_DEMO=false`), `.gitignore` ignores `.env.*` except `*.example`, `start.sh` + both PS scripts, `DEPLOYMENT.md`. | Done (commit `2a411b9`) |
| N-02 | Use `Object.hasOwn` in `cases.ts` (`:873`, `:1106`). | Done |
| N-03 | Upload reaper via `res.on("finish")` (no `setInterval`, test-safe) — now `lib/uploadReaper.ts`, registered by all three upload middlewares (`patient_cases`, `case_plans`, `pending_approvals`), not just `handleCaseUpload`. | Done (commit `7d7ad50`) |
| T1 | Backend tests no longer depend on seeded role grants: each file builds its own `${prefix}_${base}` roles from `tests/helpers/legacyRoles.ts` and wipes them; `super_admin` stays the real seeded role. A gated `seedDefaults.test.ts` (`CHECK_SEED_DEFAULTS=1`) asserts the seed contract itself. | Done (commit `7391427`) |
| N-04 | Compose named volume `uploads:` with `driver: local`; removed `mkdir` from `start.sh`. | Done |
| N-05 | `RolesFormPage` gets `case_scope` field + `guard_name` placeholder `api`; `RolesListPage` shows "Case visibility". | Done |
| N-06 | `roles` required on user store (`min(1)`); explicit empty `roles: []` rejected on update; omitting key leaves roles untouched. `UsersFormPage` toast. | Done |
| N-08 | Own-scope sub-client validation allows `actor.userId` and parent `actor.user.clientId`. | Done |
| F-17/F-26 | Plans/approvals scoping tests added. | Done |
| Q8 | Approving a pending approval moves the linked case 7 → 9 via `applyStatusChange` (guard, history, V() comment, notification). Denial / non-7 case / missing permission leaves case untouched; update route advances only on transition into `"1"` to avoid duplicate history rows. The row and the move are atomic: expected blocks are classified before the write, and a 409 from the optimistic lock undoes the row (store deletes it, update restores it) instead of leaving an approved row on an unmoved case. | Done (commit `b0120b5`, hardened in `e2044ee`) |
| N-07 | `tests/rbacParity.test.ts` — 12 tests. | Done |

## 2. Default permission policy (user directive)

> "reduce all the defaults for every role to just see their cases and the details nothing else, except the super admin which will have all the permissions. and every permission should work exactly as its supposed to do."

Applied in `portal/backend/prisma/seed.ts`:

- `super_admin` → `"*"` (all 84 permissions). Unchanged.
- Every other seeded role (`case_submission`, `quality_check`, `treatment_planner`, `post_processing`, `client`, `sub_client`) → `["patient-cases-list", "patient-cases-detail"]` only.
- `EXPECTED_ROLE_PERM_COUNTS` updated to `2` per non-admin role.

**Effect:** a fresh install / reseed (`SEED_RESET_RBAC=1`) gives every non-super_admin role view-only access. The super admin then grants additional permissions through the Roles screen. `beforeDelete` guards, over-grant protection, and `case_scope` visibility remain enforced.

**Note:** the test suite no longer depends on what the seed grants (`T1`): every file creates fixture roles holding the grants it exercises, so the suite passes identically on the capable dev database and on a freshly seeded one. The dev database was left with the previous grants only for convenience. To apply view-only to an existing DB, run `SEED_RESET_RBAC=1 npx tsx prisma/seed.ts` (this resets built-in role grants).

**What to grant next:** see `docs/RBAC-PERMISSION-PRESETS.md` — the capability bundles each role needs (assign dropdowns, case creation, workflow transitions) and the permissions that are dead.

## 3. Super admin management capabilities

Super admin can, from the dashboard (`/users`, `/roles`; `/permissions` is a read-only list):

- **Users:** create, edit, delete, assign roles (`users-store` / `users-update` / `users-delete`).
- **Roles:** create custom roles (name, `guard_name` = `api`, `case_scope` = all/own/stage), edit, delete (`roles-store` / `roles-update` / `roles-delete`).
- **Permissions:** read only. The permission list is seeded from application code, so `permissions-store` / `permissions-update` / `permissions-delete` respond **405** with "Permissions are defined by the application code and cannot be created, edited or deleted."
- **Role ↔ permission assignment:** `PUT /api/roles/:id/permissions` (gated by `roles-update`); empty array clears; cannot grant permissions the actor does not hold (super admin exempt).

Safety rails: `super_admin` role cannot be renamed/deleted/edited; a role in use cannot be deleted; `case_scope` controls case-table visibility.

## 4. Items explicitly NOT done (user decision)

- **F-01** (history purge + secret rotation + force-push): declined — "not now. dont remove anything." Secrets remain in old commit `63e6c25`; `.gitignore` now excludes them from future pushes. Rotate keys when ready.
- **F-22** (questionable seed grants): resolved by the view-only default reduction above.
- **F-30** (repo hygiene / root JPEG / legacy `portal/src`): out of scope.

## 5. Verification

- Backend `npx tsc --noEmit` — clean.
- Dashboard `npx tsc --noEmit` — clean.
- `npm test` (backend) — 157 tests: 156 pass, 1 skipped on the dev database (the skip is `seedDefaults.test.ts`, gated behind `CHECK_SEED_DEFAULTS=1`); 157 pass on a freshly migrated + seeded scratch database with `CHECK_SEED_DEFAULTS=1`, ten consecutive runs.
- `bash -n start.sh` — OK; `docker compose config` — exit 0.
- Commits pushed to `origin/main`: `2a411b9`, `b0120b5`, `835174a`, `6b4b2ca`, `ed04592`.
