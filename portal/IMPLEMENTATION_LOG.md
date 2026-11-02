# ClearAlignersHub — Implementation Log

## Session: 2026-09-28+ (ongoing)

---

## What Was Done

### Auth System (existing)
- httpOnly cookies: accessToken (15min), refreshToken (7days)
- Auto-refresh every 10min via AuthContext.tsx
- Global 401 handler in api/index.ts: refresh → retry → redirect to /login
- ProtectedRoute.tsx guards all /dashboard/* routes
- Login creds: admin/admin123, dr.smith/doctor123, patient/patient123

### Theme (olive/white)
- CSS tokens in index.css (--olive-primary, --gold-accent, etc.)
- Components/animations CSS files
- Replaced dark/futuristic theme with olive/white from clearalignershub.com

### Dashboard Fixes
- AdminDashboard.tsx: status badge hover, toggle switch, stats colors
- DashboardLayout.tsx: width fix (max-w-7xl → w-full)
- LoginPage.tsx + RegisterPage.tsx: reverted max-w-md → w-full

### Static Site (frontend)
- Moved from clearalignershub-main to clearalignershub/frontend
- Vite on port 8080
- Removed #root max-width/margin/padding from App.css
- Removed skip-link from Navbar.tsx + index.css
- Components use max-w-7xl mx-auto (causes side gaps — not yet fixed)

### Folder Reorganization
- /mnt/data/Projects/clearalignershub/portal/ — dashboard + backend
- /mnt/data/Projects/clearalignershub/frontend/ — static marketing site
- Removed nested clearalignershub/ inside portal

### Images Analyzed (3 of 6)
- client login url.jpeg: User Role (client), Client Login URI fields
- permissions list.jpeg: 80+ permissions in 4-column checkbox grid
- role assigning.jpeg: Create User form with Monthly Target, Password, Mobile, Role dropdown, permissions checkboxes

### Rate-Limited Images (not analyzed)
- Cases page (priority, urgent, modifications, need more info, ortho button)
- All cases page
- User management page

---

## Approved Plan — RBAC + Cases Management

## Step 1 — Prisma Schema ✅
- Added Role, Permission, RolePermission, UserRole models
- Extended User: monthlyTarget, mobileNumber
- Extended Case: priority (Enum), status (Enum)
- Migrated DB with `prisma db push --accept-data-loss`

## Step 2 — Seed ✅
- 10 roles + 77 permissions seeded via seed.cjs

## Step 3 — Backend Routes ✅
- `src/routes/users.ts` — GET /api/users, POST /api/users, GET /:id, PATCH /:id, DELETE /:id
- `src/routes/roles.ts` — GET /api/roles, GET /:name, POST /:name/permissions, DELETE /:name/permissions/:code, GET /permissions/all
- `src/routes/cases.ts` — PATCH /:id/priority, PATCH /:id/status added
- `src/middleware/rbac.ts` — permissionMiddleware, anyPermission (not yet wired into routes)
- `src/index.ts` — mounted /api/users, /api/roles

## Step 4 — Frontend ✅ (completed to 100%)
- `UsersPage.tsx` — user list + New User modal with permissions checkboxes (3-col grid)
- `RolesPage.tsx` — role list + permission grid (4-col) + Create User button
- `AllCasesPage.tsx` — all cases table with filters + priority sort
- `AdminDashboard.tsx` — priority column + filter, urgent-first sort, Mods/Need Info badges, "Updated by Ortho" button
- `DashboardLayout.tsx` — Cases, All Cases, Users, Roles nav links

---

## Active Servers
- Dashboard: http://localhost:5174
- Frontend: http://localhost:8080
- Backend: http://localhost:3000
- PostgreSQL: /home/arcore/pgsocket:5432
---

# === REBUILD (docs are source of truth — D7) ===

## Phase 1 — Prisma schema + RBAC seed — 2026-10-12 — DONE

**What:** Replaced old demo backend data layer with DATA-MODEL.md §5 schema + §3 RBAC seed.

- `portal/backend/prisma/schema.prisma` — 18 models: User/Role/Permission/UserRole/RolePermission/Team/UserTeam/SubClient (identity); PatientCase + Image/Xray/Pdf/CasePlan/Simulation/CaseStatusUser/CaseStatusComment/PendingApproval (cases); Notification. Indexes per §5 (PatientCase status/priority/createdBy/subClientId, CaseStatusUser (pCaseId,createdAt), Notification (userId,isRead), User(username)). `caseId @unique` for /check_case_id. STL columns nullable (upload-after-create flow).
- `portal/backend/prisma/seed.ts` — idempotent: 80 verbatim permission slugs (incl. `teams-assings-to-users`, `usama`, `case-plan-update` quirks), 7 roles, §3 role→permission bindings. Self-asserts counts (80/7 and per-role: 80/13/12/20/12/9/9). Users/teams/cases seed deferred to Phase 7.
- Old demo deleted (D7): portal/prisma/, portal/backend/{seed.cjs,prisma.schema.tmp}, portal/backend/src/* (routes/utils tied to old Case/Conversation schema). Minimal `src/index.ts` with GET /api/health (DB ping) so the tree compiles.
- Dev DB: local pg was down AND `/mnt/data` is fuseblk (chmod no-op → initdb refuses). User-space PG 18.6 cluster at `/home/arcore/.local/share/cah-pgdata` (ext4), socket `/run/user/1000`, log `dev/pg.log`, DB/user `clearalignershub`, trust auth on 127.0.0.1:5432. Start: `pg_ctl -D ~/.local/share/cah-pgdata -l dev/pg.log -o "-p 5432 -h 127.0.0.1 -k /run/user/1000" start`
- Env: `portal/backend/.env` (+ `.env.example`): DATABASE_URL, PORT=4000, JWT_SECRET, STORAGE_DIR.

**Tested:** `prisma validate` ✓ · `prisma db push` → 18 tables ✓ · `db:seed` run twice (idempotent) ✓ · counts via psql: Permission=80, Role=7, RolePermission=155 ✓ · `tsc --noEmit` ✓ · `GET /api/health` returns db:true.

**Git:** init + commit + push → github.com/mohdhasnain902/clearalignershub (private).

**Next:** Phase 2 — auth/session (httpOnly cookies, login, refresh, /me) per ARCHITECTURE §11.

**Deferred:** graphify export (no LLM key on box → cache-hit-only rule; run when key available).

## Phase 2 — Auth + session — 2026-10-12 — DONE

**What:** Bearer-token auth per recon §4.1 / FRONTEND-PROMPT §1 / ARCHITECTURE §11 Phase 2.

- `src/lib/auth.ts` — JWT HS256 access token (7d TTL, `sub`=userId string, `typ=access`), `requireAuth` middleware (verify → load user + roles + 80 permission slugs; inactive/deleted → 401). No refresh flow — original had none; SPA 401 → redirect (D9 is client-side).
- `src/lib/envelope.ts` — `{message,data,status}` parity (recon §5.1) + asyncHandler → 500 envelope.
- `src/lib/rateLimit.ts` — **D8**: ≥5 login failures per identifier+IP / 15min → 429; success clears.
- `src/lib/userJson.ts` — snake_case §5.3 user mapper + per-request COUNTs (DATA-MODEL §6): user-scoped my/assign/planner/qa/post/created/sub_client; user-involved status counts (in_process=not 18/19, pending=7, filea=11, info=4, mod=8, completed=18); GLOBAL cases_count + cases_1..19_count (tile math); notifications_* = unread; device_token always null (parity key, no column).
- `src/routes/auth.ts`:
  - `POST /api/login` — email **or** username identifier; envelope 401 "Invalid credentials" (no enumeration, same for unknown/inactive/bad-pw); 422 validation; lastLogin stamped.
  - `GET /api/user/get_user_from_token` — full user + roles[] + permissions[] + counts.
  - `POST /api/password/update` — `{current_password,password,password_confirmation}` (Laravel convention); wrong current → 422; **D4 alias** `POST /api/user/password-update` (same handler).
  - `POST /api/user/profile-pic-update` — multipart `profile_pic`, JPEG/PNG/WebP ≤2MB → STORAGE_DIR/profile-pics (D5 local disk).
- `src/index.ts` — `createApp()` export (tests bind :0); listen-if-main; 404/error handlers in envelope shape.

**Tested:** `tests/auth.test.ts` (node:test + fetch, zero new deps) — 19/19: login (email/username/unknown/wrong/missing/inactive), bootstrap (no token/garbage token/success incl. 80 slugs + counts), password (wrong current/mismatch/success+relogin/alias), profile-pic (no file/non-image/png upload persisted), D8 rate-limit (5 fails → 429 with correct pw; reset clears). `tsc --noEmit` ✓. Regression doc: docs/regression-jwt-sub-type.md (sub number vs string — caught by tests).

**Next:** Phase 3 — status machine module (enum, guards, transition service, CaseStatusUser writer + comment events, Q4/Q6).

## Phase 3 — Status machine module — 2026-10-12 — DONE

**What:** `src/lib/statusMachine.ts` — enum, guards, transition service (ARCHITECTURE §11.3).

- **STATUS** consts + canonical labels (DATA-MODEL §1.1). 17 dead (no writer, no transition); 1/2 never targets (2 set via assignment = Phase 4 Q5).
- **TRANSITIONS** matrix (blueprint §7.3, Form A + Form B merged): 16 options; option labels VERBATIM sic (` Need Step Files` leading space, `Need Stl Files Modification ` trailing, ` Need Continer Files Modification`, `Approve Treatement plan`). **D1**: super_admin replaces `CAaligner@cco` on 9-from-15, 15, 19. **D3**: new 15→16 setter (super_admin only, not in original UI).
- `canTransition` / `availableTransitions` — pure, DB-free; 9 has OR-branch (from 7 + perm ∨ from 15 + perm + super_admin).
- **Q6 routing** (inference-as-spec): CaseStatusUser.user_id = case role pointer for TARGET status — 3→qaId, 4/5/6/8→plannerId, 7/9/10/11/12/15/18/19→clientId, 13/14→postProcessingId. **16→clientId** (not in Q6 list; inferred from sibling file-ready states 11/12 — deviation noted here). Null pointer → 422 with verbatim planner string (`Case is not assigned yet to any planner`) / mirrored strings for qa/client/post.
- `applyStatusChange` — one transaction: update case.status + **CaseStatusUser row for EVERY change (Q4)** + CaseStatusComments: V() event text (11 verbatim, blueprint §7.4; sic `Direct Prinitin Files Ready...`) then optional user comments (blank filtered). Rejects BEFORE any write (no half-apply).
- HTTP endpoint NOT here — `/patient_cases/update_patient_case_status` lands Phase 4 (cases resource) calling this service; notification hook `o(id)` for 15/18/19 = Phase 5.

**Tested:** `tests/statusMachine.test.ts` — 16 tests: pure guards (every matrix row, D1/D3, Form B, sic labels, no targets 1/2/17, V() = exactly 11 + absent for 3/4/6/7/15) + DB lifecycle 1→3→7→9→11→13→11→18 (Q6 user_ids per step, V() comments, user comments after V(), 7 history rows) + D1/D3 rejects + unassigned-planner 422 (status unchanged) + 404/invalid-transition. `tsc --noEmit` ✓. Suite total 35/35 (19 auth + 16 status).

**Next:** Phase 4 — resource APIs (cases 10 endpoints incl. update_patient_case_status wiring, dashboard counts, case detail) per ARCHITECTURE §11.4.

## Phase 4 — Steps 1–2: resource-CRUD infra + generic verbs (roles/permissions/teams/sub-clients/users) — 2026-10-12 — DONE

**What (Step 1 — shared infra):**
- `prisma/schema.prisma` — Permission gains `createdAt`/`updatedAt` (§5.4 parity; `@default(now())` backfills the 80 seeded rows); PatientCase↔User gains the `ClientCases` relation (`client` back-relation) → enables `clinic_name` filter + client IDOR scope (filters.ts comment).
- `src/lib/statusMachine.ts` — guard-block errors (permission, from-status, D1/D3 username gates) changed **422 → 403** with the standard envelope (ARCHITECTURE §6 / QA §6 contract — blocks are forbidden, not validation errors). Tests updated to match.
- `src/lib/crud.ts` — `activeMatch` (guid | numeric id lookup, deleted excluded), `iso` date mapper, `assertUnique` (Laravel-style "The {field} has already been taken.").
- `src/lib/paginate.ts` — §5.2 paginator (`current_page, data, first_page_url, from, last_page, last_page_url, links, next_page_url, path, per_page, prev_page_url, to, total`).
- `src/lib/filters.ts` — blueprint §4.3 param names verbatim (`is_prority_cases` sic, `case_completed` = status alias, `clinic_name` → owning client's `clinicName`).
- `src/middleware/rbac.ts` — `requirePermission(slug)`; 403 envelope with verbatim Laravel default text `This action is unauthorized.`

**What (Step 2 — resource routers, mounted in `src/index.ts`):**
- `roles` — list (paginator **+ top-level `role` key** = auth user's first role name, §5.4 quirk), store/update/delete, detail by guid|id, soft-delete → 404 + excluded from list.
- `permissions` — list/detail; rows expose `created_at`/`updated_at` (non-null after backfill).
- `teams` — CRUD (Team row key set has **no `deleted_at`**, §5.4; `created_by` stamped from auth) + singular extras `/team/assign-teams`, `/team/remove-teams`, `/team/get-teams-detail` (gated `teams-assings-to-users` sic).
- `sub-clients` — CRUD; `client_id` required (422).
- `users` — list (reduced §5.3 row incl. `role_name` + grouped unread counts, whitelisted sort `first_name|last_name|email|id|profile`, search name/email), store (unique username/email 422, password ≥8, snake_case→Prisma mapped field-by-field — never spread), update (roles/teams replace only when key sent), detail, soft delete with **self-delete 422** (`You cannot delete your own account.`). Store/update/detail all return the same `fullUserJson` shape: §5.3 object + counts + `role_name` + `roles[]` + `permissions[]` + `teams[]` (parity with session payload / list row; response capture was a recon gap — shape chosen for uniform SPA rendering, documented here).

**Tested:** `tests/crud.test.ts` 15 tests — 401 envelope, 403 gates (case_submission: roles ✗, users-store/detail ✗, team-assign ✗, users-list ✓ per seed binding), paginator key set + `role` quirk, role guid/id detail, soft-delete exclusion, permission timestamps, team assign→detail→remove flow + 404/422 edges, sub-client `client_id` required, user validations (dupe username/email/short pw), detail/search/sort/update→`role_name null`, page-beyond-last → `[]` no 500, self-delete guard, delete→404. Full suite **50/50** (`npm test`, zero leftover fixtures verified). `tsc --noEmit` ✓. Regression doc: `docs/regression-crud-suite-fixtures-hang.md` (300s suite hang + FK cleanup + response-shape misses caught by these tests).

**Next:** Phase 4 Step 3+ — remaining resource APIs (patient cases incl. `update_patient_case_status` wiring, dashboard, notifications) per ARCHITECTURE §11.4.

## Phase 4 — Step 8: knowledge graph update (graphify) — 2026-10-12 — DONE

**What:** rebuilt/extended `graphify-out/` graph for all Phase 1–4 work (Prisma schema, auth, status machine, resource-CRUD routers, tests, docs).

**Process note:** initial incremental `graphify extract` (gemini) silently stubbed 3 unchanged docs (ARCHITECTURE/FRONTEND-PROMPT/QA-PARITY-CHECKLIST 11/11/12 → 1 node each) and never ingested the 3 regression docs. Repaired surgically from the `2026-10-10` backup (34 nodes / 37 links / 3 hyperedges restored) + subagent extraction of the regression docs (37 nodes / 44 links / 7 hyperedges). Full RCA + rules: `docs/regression-graphify-doc-shrink.md`.

**Final state:** 2014 nodes / 2777 links / 15 hyperedges / 303 LLM-labeled communities; `GRAPH_REPORT.md` regenerated; `graph.html` exported + Obsidian theme applied (`graphify-theme-apply` → OK).

**Next:** Phase 4 Step 3+ — remaining resource APIs (patient cases incl. `update_patient_case_status` wiring, dashboard, notifications).

*(Trail correction 2026-10-13: Step 3 — patient cases — is DONE, untracked in git at the time of writing: `src/routes/cases.ts` (10 hand-rolled endpoints + `/files/:guid`), `tests/cases.test.ts` 24/24; full suite 74/74. Step-3 regressions documented in `docs/regression-cases-suite-fixures.md`. This entry = Step 4.)*

## Phase 4 — Step 4: dashboard, case plans, pending approvals, notifications — 2026-10-13 — docs-first

**What (docs written BEFORE code, per instruction):**
- `docs/FRONTEND-PROMPT.md` — §8A "View" rewritten: the original iframe `src=/uploads/pdf/…` trick is dead (route is bearer-auth'd, no `?token=`); client must fetch-blob → objectURL. §8B approval-detail chart link likewise fetch-blob. §12 File handling now names all three protected file routes (`/files/:guid`, `/uploads/pdf/:name`, `/uploads/images/:name`) and hard-bans `?token=` + bare `<img src>`. §11 Notifications: added `GET /notifications/:id`, self-scoped read-all, and the write contract (no slug exists → staff-only, deviation below).
- `portal/API.md` — full specs for the 4 new routers (paths, multipart field names, permissions, paginator rows) + the related-users matrix for the two new file routes.

**Decisions (locked 2026-10-13, pre-code):**
1. **D-4B-1 notification writes = role-gated, not permission-gated.** No `notifications-*` slug exists in the 80-perm catalog (recon §7) and must never be invented. `POST /notifications/store` → `requireRole("super_admin","case_submission")`; everything else 403. Reads stay self-scoped + unpermissioned.
2. **D-4B-2 file serving = header-only auth, related-users scope.** `/uploads/pdf/:name` + `/uploads/images/:name` resolve under `STORAGE_DIR/<caseGuid>/` only (server-generated filenames — clients can never choose a path, no traversal); bearer token via `Authorization` header only. Scope = case creator, client, planner, QA, post-processing, super_admin (reuses `caseScope`).
3. **D-4B-3 dual-mount.** `/pending_approvals` (recon §4.10, underscore — authoritative bundle regex) and `/pending-approvals` (FRONTEND-PROMPT §8B, hyphen) mount to the same router; path strings in handlers are underscore.
4. **D-4B-4 dashboard = session user json + counters.** `GET /admin/dashboard` returns the same `fullUserJson` as `/user/get_user_from_token` (recon §5.10: "full user object plus per-status counters"); no extra permission (tiles role-filtered client-side, blueprint §7.6).
5. **D-4B-5 case-plans multipart contract from FRONTEND §8A** (recon captured no bodies): store-with-files = `POST /case_plans/upload` with `p_case_id` + `case_plans` JSON + `ipr_chart_files[i]` (+ optional `ipr_chart_zip`); single update = `POST /case_plans/upload/:id` with `ipr_chart`/`simulation_link_url`/`text_notes`; `GET /case_plans/:caseId` = per-case list; `DELETE /case_plans/:id` = one plan. Legacy dual perms honored (ANY-of: `case-plans-update` ∨ `case-plan-update`, `case-plans-store` ∨ `case-plan-update`).
6. **D-4B-6 `cases_0_count` seed fix.** `userJson.ts` counter loop starts at n=0 (was 1) — recon §5.10 implies counters `cases_0…cases_16`; dashboard math is `cases_N/cases_count` and a captured payload included `cases_0_count`. 17-dead-value claim (§1.1) covers 1/2/17 as *statuses*, not the 0 counter.

**Deviations from the original (2, both safe-default tightenings):**
- **D-4B-1** (above): original's `notifications/store` gate unknown (zero-write recon) — staff-only is a narrowing, never a widening.
- **D-4B-2** (above): original served `/uploads/...` as **open** URLs (hardcoded `https://api.casesportal.com`, no auth); rebuild auth-gates them + related-users scope. Frontend compensates with fetch-blob (FRONTEND §8A/§8B/§12 rewritten in the same commit).

**Code (this step):** `src/routes/dashboard.ts`, `src/routes/casePlans.ts` (+ `/uploads/pdf/:name`), `src/routes/pendingApprovals.ts` (+ `/uploads/images/:name`, dual-mount), `src/routes/notifications.ts`; `src/routes/cases.ts` exports `caseScope`/`saveToCaseDir`; `src/index.ts` mounts before the 404; `src/lib/userJson.ts` n=0 (D-4B-6).

**Tested:** *(filled in after implementation)*

**Next:** remaining Phase 4 surface (chat recon pending) then Phase 5 notifications-on-status-hooks.

## Phase 6 — Dashboard rebuild per FRONTEND-PROMPT — Step S1 (API + auth + route table) — 2026-10-13 — DONE

*(Phase 6 = frontend rebuild; Phase 5 stays reserved for notifications-on-status-hooks.)*

**What:** `portal/dashboard` reworked onto the real backend contract (FRONTEND-PROMPT §1–§4):
- **`src/api/index.ts` rewritten** — envelope client: `request()` unwraps `{message,data,status}` → `data`, throws `ApiError(message,status)` on failure; bearer from `localStorage.token`; **401 → clear + redirect `/login`** except `auth:false` (login) where the envelope message must surface; POST-only writes; FormData sent without Content-Type. Exports `tokenStore`, `authApi` (`POST /login {email,password}→data.token` with identifier-in-`email` field, `GET /user/get_user_from_token`, `POST /password/update`), `SessionUser` (flat snake_case + `roles[]` + `permissions[]` + count bag) + `userCount()/statusCount()`; legacy screen groups (`casesApi/filesApi/adminApi/usersApi/rolesApi`) keep their signatures, endpoints reworked per screen in S5/S6.
- **`AuthContext` rewritten** — `{user, permissions, roles, token, loading, has(slug), login, logout, refreshUser}`; bootstrap via `authApi.me()`; `has()` honors seed wildcard `*`; `logout()` clears token + navigates. `context/index.ts` drops the stale `User` export.
- **`ProtectedRoute`** — auth gate + optional `permission` prop → explicit **403 panel** naming the missing slug (never blank, never silent redirect); loading state.
- **`App.tsx` = §2 route table verbatim** — `gated(slug,path,el)` helper nests `ProtectedRoute permission=…` layout routes; URLs use `:guid`, `:casestatus?`; `/case-detail/plan/:guid` gated on `case-plans-detail` (D10, not the prototype comma-bug); un-built screens mount new `Placeholder` (same path + gate) until their step; `*` → `/dashboard`; dropped unmapped `/admin` prototype route.
- **`Toast.tsx` (new)** — minimal portal (framer-motion, no dep) for §1/§4 "error toast from envelope message".
- **`LoginPage`** — identifier (username/email) field, `ApiError` → inline + toast, demo-credentials block removed (off-contract). **Deleted** `RegisterPage` + `ClientLoginPage` (not in §2) + barrel exports.
- **Field-fix compile shims (screens reworked in S4–S6):** `DashboardLayout` `user.name/role` → `full_name`/`roles[0]`, admin nav → `has('users-list')`, logout single-navigates; `UserDashboard` → `full_name`; `CaseDetailPage` `isAdmin` → `has('patient-cases-update')` (§2 gate); unused `motion` imports dropped; `adminApi.inviteUser` typed `{tempPassword?}`.
- **`vite.config.ts`** — proxy `/api` → `http://localhost:4000` (was `:3000`).

**Tested:** `npm run build` (`tsc -b` strict + noUnusedLocals + vite) **green**. Live E2E through the proxy: RBAC seed (80 perms, 7 roles) ✓; test super_admin user created (id 389); `POST :5174/api/login` → `data.token` (164B) ✓; `GET /api/user/get_user_from_token` → envelope 200, `full_name`, `roles:["super_admin"]`, all 80 slugs, `guid` ✓; wrong password → `{"message":"Invalid credentials",status:401}` surfaced (no redirect) ✓; garbage bearer → 401 ✓.

**Next:** Step S2/S3 — shell rework (nav from real permissions + routes, user menu), then S4 dashboard tiles on `statusCount()`.

## Phase 6 — Dashboard rebuild per FRONTEND-PROMPT — Step S2/S3 (app shell §3) — 2026-10-13 — DONE

**Changed:**
- **`portal/dashboard/src/pages/DashboardLayout.tsx`** — rewritten as the §3 sidebar shell: brand + collapse toggle (icon rail `4.5rem`, persisted `cah_nav_collapsed`), top block = notification bell (§11 counts: `super_admin` → `notifications_admin_count`, `case_submission` → `notifications_case_submission_count`, else no chip) + account line `{full_name} ({roles[0]})`, groups **User management / Case management / Actions** in §3 order with §2 gate slugs (`users-list`, `roles-list`, `permissions-list`, `teams-list`, `patient-cases-list`, `sub-client-list`, `reset-password`, `patient-cases-store`); a group head renders only when ≥1 item is visible (client/sub_client never see empty admin groups); mobile = off-canvas drawer (`<lg`) with scrim, auto-closes on navigation, hamburger + badge in top bar. Inline 24px stroke icons — no new deps.
- **`portal/dashboard/src/pages/RolesPage.tsx:98`** — stale `/dashboard/users` → `/users` (route-table parity from S1).
- **`portal/dashboard/scripts/e2e-shell.mjs`** — new standalone E2E (playwright-core from global install, no dashboard deps): 38 assertions over 2 scenarios. Artifacts `portal/dashboard/e2e-artifacts/*.png`.

**Test data (dev DB):** `client@clearalignershub.test` user (id 390, role `client` = 9 case-only slugs) for the §3 hide-rules scenario; both test users' password → `E2eShellPass123!`; 1 unread admin notification seeded for super (badge = 1).

**Tested:** `npm run build` **green**. E2E 38/38 PASS — super_admin desktop: all 3 group heads + 9 nav items + account line + Actions visible, badge chip exactly "1", sidebar persists across navigation, collapse hides labels & persists & restores; client mobile (390×844): drawer off-canvas → opens via hamburger → Users/Roles/Permissions/Teams/Sub clients/Reset Password **absent**, Dashboard/My cases/Completed Cases/History/Create New Case present, account line `Test Client (client)`, **no badge chip** (count 0), drawer auto-closes on nav. Screenshots verified visually (§3 layout matches).

**Notes:** `.label` renders uppercase (`text-transform`) — section heads compare case-insensitively in tests. `AllCasesPage` old `/dashboard/cases/:id` link left as-is (mock screen owned by the cases rework step).

**Next:** Step S4 — dashboard tile board (§5, `statusCount()`), then cases list §6 / notifications §11.

## Phase 6 — Dashboard rebuild per FRONTEND-PROMPT — Step S4 (dashboard tile board §5 / blueprint §7.6) — 2026-10-13 — DONE

**Changed:**
- **`portal/dashboard/src/pages/UserDashboard.tsx`** — prototype "My Cases" list replaced by the §5 tile board: 17 `Link` tiles in blueprint §7.6 table order (byte-verified labels incl. ` All cases `, `QC Rejected  ` double-trailing-space), pure divs, no headings/table. Per tile: count from feed (`cases_N_count` / `cases_count`), share `(count/total*100).toFixed(2)+'%'` (0-guard → `0.00%`, no NaN), icon `go` if share ≥ 50 else `Oo`, route `/cases/N` (All → `/cases/`), `data-testid="tile-{N|all}"`, label `white-space:pre` + **no text-transform** (DOM label stays byte-exact for tests/parity). Role visibility per §7.6 column (list intersection over `user.roles[]`; tile 1 unguarded); **D1**: `Approved Plan` (15) + `Canceled Case` (19) = `super_admin` only (CAaligner@cco check dropped); rows marked "(post group)" share `POST_GROUP = [super_admin, case_submission, post_processing, client, sub_client]`. Statuses 5/17/18 have no tiles (only 16 status rows exist in 1–19).
- **`portal/dashboard/src/api/index.ts`** — added `dashboardApi.get()` → `GET /admin/dashboard` (§5 feed; counts-only fallback chain: feed → bootstrap session payload, roles always from session).
- **`portal/dashboard/scripts/e2e-dashboard.mjs`** — new E2E (same harness as e2e-shell): A) super_admin 17 tiles, byte-exact labels, hrefs, share math vs All-cases total, `go`/`Oo` rule, tile click → `/cases/1`; B) client 12 visible (unguarded + client + post-group) / 5 absent (`all, 3, 6, 15, 19`), labels verbatim.

**Test data:** dev PG seeded 4 `PatientCase` rows (`e2e-share-001..004`, createdBy 389, statuses 3×1 + 1×2) to exercise total>0 share math — before seeding every count was 0 and the `total=0` guard was the only branch covered.

**Tested:** `npm run build` **green** (tsc -b + vite). `e2e-dashboard.mjs` **ALL PASS** (run twice: total=0 → all `0.00%`/`Oo`; total=4 → tile1 `75.00%`+`go`, tile2 `25.00%`+`Oo`, All `100.00%`+`go`). `e2e-shell.mjs` regression **38/38 ALL PASS**. Screenshots `e2e-artifacts/dashboard-{super,client}.png` verified visually (17-tile grid + sidebar intact).

**Next:** Step S5 — cases list `/cases/:casestatus?` (§6 toolbar, quick filters, 11-column table with Remaining Time), then case detail §7.

## Phase 6 — Dashboard rebuild per FRONTEND-PROMPT — Step S5 (cases list §6 / blueprint §7.2) — 2026-10-15 — DONE

**Changed:**
- **`portal/dashboard/src/pages/AllCasesPage.tsx`** — full §6 rewrite (393 lines): route `/cases/:casestatus?`, toolbar (3 search inputs with byte-exact placeholders incl. sic `Search  by patien name`, clinic search, date-from/to, case-type select, **Map F-A status select** via `mapFAOptions(roles, username)`, Filter button + Create New Case link), 5 byte-exact quick-filter buttons (All/Urgent/Cases Modifications/Need More Info/Updated By Ortho) that preset `is_prority_cases` / `is_modification_cases` / `case_completed` and clear the toolbar, 11-column table in bundle order (`Case Id` · `Case Status` **Map B** `oB[e.status] || "Unknown"` · `Remaining Time` live 1s countdown `Xh Ym Zs` with red/yellow/green class · `Case Category` (`type : subtype`) · `Patient Name` · `Patient Email` · `Gender` · `Case Created` tz `Asia/Karachi ddd, MMM DD YYYY : HH:mm:ss` · `Clinic` (`created_user.username` or literal `"null"`) · `Planner` (`first last` or literal `"null"`) · `Action` → `/case-detail/:guid` + `/update-case/:guid`), Laravel paginator footer (rows-per-page 5/10/20, `first–last of total`, prev/next), empty state `No cases yet`, `data-testid` hooks throughout (search/patient/clinic/select-status/quick-*/filter-btn/cases-per-page/rows).
- **`portal/dashboard/src/lib/caseDisplay.ts`** (new) — `formatCountdown(ms)` (`Xh Ym Zs`, clamped ≥0), `timeColorClass(ms)` per §6: `<=288e5` (8h) → `red-time`, `<=576e5` (16h) → `yellow-time`, else `green-time`; target = `moment(start_date_time).tz("Asia/Karachi").add(parseInt(expected_time), "hours")`. **Bug fixed during E2E** — constants were `288_000_000`/`576_000_000` (80h/160h, 10× off); see `docs/regression-countdown-threshold-magnitude.md`.
- **`portal/dashboard/src/status/index.ts`** (new) — `F_A_SUPER_ADMIN` status select (Select + 1–15 + 19 + 18 = **18 options**, sic `Select ` trailing space, Map A spellings `Approved Plan` / `Canceled Case`, canonical `Case updated by ortho`); `mapFAOptions(roles, username)` drops 15 + 19 for non-super_admin (**16 options**; `CAaligner@cco` bypass kept per §11.4 D1).
- **`portal/dashboard/src/api/index.ts`** — `casesApi.list()` → `GET /cases` (all §6 params incl. `paginate=yes`, `search`, `patient_name`, `clinic_name`, `case_type`, `case_completed`, `is_prority_cases`, `is_modification_cases`, `date_from`/`date_to`, route `:casestatus` → `status`).
- **`portal/backend/prisma/seed-cases-s5.ts`** (new) — 12 dev rows `S5-001..012` covering: statuses 1/2/3/4/5/18/19 + Map-B-unknown 99, live countdowns (1h/10h/6h/21h/3h/9h/14h), expired + missing/NaN `expected_time` (clamp cases), urgent + modification flags, owned vs planner-assigned vs unassigned, 2-day-old `S5-011` for date_from, clinic + patient + type variety.
- **`portal/dashboard/scripts/e2e-cases.mjs`** (new, 416 lines) — S5 E2E, 2 scenarios: **A super_admin** (placeholders/quick labels byte-exact, 11 headers exact order, footer `1-5 of 12` default, rows-per-page 5/10/20, per_page=20, prev/next enable + `6-10 of 12` / `11-12 of 12` ranges, all 12 rows × (Map B, countdown shape, color band, Clinic, Planner, Created format, View/Edit hrefs), category strings, F-A 18 options + `Select ` + 15/19 present + 16/17 omitted, quick-filter wire params + totals (12/3/2/1/1) + filter-clears-presets, toolbar Filter wire params (patient_name, type 5-5 → S5-002 only, status 3 → S5-002, date_from excludes S5-011), **known-gap pin** (`search` on wire but backend ignores it → unfiltered), empty state, `/cases/15` route-segment → `status=15` → S5-005 only); **B client** (scoped `1-3 of 3`, own rows only, S5-002 + S5-006 absent, F-A 16 options with 15/19 hidden and 18 kept, planner `Test Client` / literal `null`).

**Tested:** dev API :4000 + vite :5174, 12 S5 rows seeded. `node scripts/e2e-cases.mjs` → **ALL CHECKS PASSED** (160+ assertions; run after fixing 3 test-side bugs: F-A counts 18/16, per_page reset to 20 before quick-filter loop, post-empty-state row count 12). Regression docs: `docs/regression-countdown-threshold-magnitude.md` (source bug found+fixed by this E2E).

**Notes:** pinned deviations, not fixed (backend ignores `search` param — §11 known gap; `S5-010` missing/NaN `expected_time` → countdown renders `0h 0m 0s`, red — frontend clamp is the contract). `e2e-shell` / `e2e-dashboard` untouched by S5.

**Next:** Step S6 — case detail `/case-detail/:guid` §7 (countdown strip, status area branch rule Form A/B, patient/plan/images/x-ray/stl sections, case history), per FRONTEND-PROMPT §7.

## Phase 7 — Backend contract bundle G2/G3/G5 (role_name embeds, created_by history writer, comments alias) — 2026-10-16 — DONE

**What:** closed the three pinned backend/frontend contract gaps (Story 1–5 of the contract-bundle plan; additive only — no existing response key changed or removed).

- **G5 `role_name` on user briefs** — primary-role convention = first role, same as `fullUserJson` (users.ts). Surfaces: bootstrap session payload adds `role_name` (`src/routes/auth.ts`); case detail/list/history embeds (`src/routes/cases.ts` — `userBrief()` gains `role_name`, detail `created_user`/`client`/`planner`/`qa`/`post_processing` + list rows + history `user` now load roles via `userWithRoles` include, defensive null when roles absent); teams list user rows (`src/routes/teams.ts`). SPA can render `"{fullName} ({role_name})"` / timeline Role without a second lookup.
- **G3 `created_by` on history rows** — `prisma/schema.prisma`: `CaseStatusUser.createdBy` (Int?, FK user, nullable for pre-column rows); `src/lib/statusMachine.ts` Q4 writer stamps `createdBy = actor.userId` alongside `userId =` Q6 route target (actor ≠ routed user is the normal case — G3's whole point).
- **G2 `comments` alias** — `src/routes/cases.ts` status-comment objects return `comments` alongside `body` (original SPA read `comments`; parity alias, `body` kept).

**Tests (Story 4):** `tests/auth.test.ts` bootstrap asserts `role_name === "super_admin"`; `tests/statusMachine.test.ts` G3: D1 15-from-7 records `created_by` = actor while `user_id` stays Q6 target; `tests/cases.test.ts` G2/G3/G5: status POST → history row has `created_by`, comment carries `body`+`comments`, detail `created_user.role_name === "case_submission"` + `planner.role_name === "treatment_planner"`.

**Two test bugs hit + fixed (see regression doc):** `tests/auth.test.ts` hard `cases_count === 0` broke once the S5 seed (S5-001..012) existed — `cases_count`/`cases_N_count` are GLOBAL by design (`userJson.ts`), so the assertion now compares against live DB counts; `tests/cases.test.ts` read the response body twice (`j(r)` in assert message + again) → fixed to a single read.

**Tested:** `tsc --noEmit` clean; full backend suite **101/101 pass** (was 98 + 3 new). Real-data pipeline check (Story 5): booted API on :4001 against the seeded dev DB — login ✓, bootstrap `role_name=super_admin` ✓, list row `created_user.role_name` ✓, case detail `created_user.role_name` ✓ + no 500s. `e2e-cases.mjs` not re-run (needs both live servers; changes are additive serializer keys only — its assertions read specific fields). Story 7 (graphify) **cancelled per user — never graphify this project**.

**Docs:** this entry; `docs/regression-auth-global-count-vs-s5-seed.md`; `QA-PARITY-CHECKLIST.md` §2 `role_name` box ticked; `FRONTEND-PROMPT.md` §7 history + §5.3 contract notes updated.

## Phase 6 — Dashboard rebuild per FRONTEND-PROMPT — Step S6 (case detail §7 / blueprint §7.3–7.4) — 2026-10-16 — DONE

**What:** full `/case-detail/:guid` screen per FRONTEND-PROMPT §7, plus the supporting sentence/status libs. Sic strings are byte-verbatim; documented parity bugs are replicated, never "fixed"; comments are sanitized (no `dangerouslySetInnerHTML`).

**Changed (frontend):**
- **`portal/dashboard/src/lib/caseSentences.ts` (new, 226 lines)** — verbatim top-line + history sentence builders from the §7 tables. `topLineSentence(status, kase)` covers statuses 1–15 (16–19 → `""`); `historySentence(row, branch, kase)` covers chain A/B; `historyBranch(roleName)` → A for `client`/`sub_client`, else B; `historySep(branch, status)` returns the exact suffix-table strings (`" : "` / `" :  "` — A5/7/8/9 one-space vs B two-space, A9 disagrees B9 as pinned); `historyTitle(status)` = Map T titles; `roleDisplayName` maps role slugs to display names. **A15 extra guard:** `created_by === 288` else `""` (legacy user-id pin from the bundle).
- **`portal/dashboard/src/status/index.ts` (232 lines, extended)** — `MAP_B` badge (1–15+18+19, 16/17 → blank), `TRANSITIONS` matrix (Form A/B options, D1 super_admin gates on 15/19, Form B 11/12 require upload-stl/container + 13/14 rework perms, 18 from {11,12,16}), `availableTransitions(roles, username, status)`, `formBOptions`. Labels include sic `Approve Treatement plan` / `Need Continer Files Modification`.
- **`portal/dashboard/src/pages/CaseDetailPage.tsx` (995 lines)** — section order §7 verbatim: countdown strip (1s, no color thresholds — colors are list-only), top-line sentence, `View PDF` / `View images` / `All plans` / `Create Plan` buttons; **assign widget** (perm `patient-cases-case-assign-to`, "Assign now", p_case_status 1→"2" auto-bump, unassigned msg `Case is not assigned yet to any planner`); Patient info / Chief complaint / Treatment Plan / Patient Images / X-Ray / Stl Files Storage Reference (10-option select, disabled); 4 STL tiles with **tile-4 download gate reuses `stl_byte_scan_file`** (parity bug, pinned §7); Case history (`Case history {role_name}` trailing-space header) with Branch A chrome-gate on {2,6,3}; Form A vs Form B branch (`FORM_B_STATUSES` ∩ `FORM_B_ROLES` = post_processing/super_admin on 9–15); Form B multipart (`stl_file_by_post_processing` + WeTransfer link); lightbox; comments sanitized plain-text.
- **`portal/dashboard/src/api/index.ts`** — `patientCases.getDetail/assignTo/updateStatus` (JSON Form A, multipart Form B with file + `stl_file_by_post_processing_we_transfer_link`).
- **`portal/dashboard/src/App.tsx`** — `/case-detail/:guid` mounts `CaseDetailPage` (was Placeholder); plan route still `case-plans-detail` (D10).

**Changed (this completion pass):**
- **Bug fixed:** "Create Plan" was gated `has('case-plans-create')` — **slug does not exist** in the 80-perm seed (only `case-plans-list|store|update|detail|delete` + legacy `case-plan-update|upload`). Button never rendered for non-wildcard holders. Aligned to destination route gate `case-plans-detail` (D10). Regression: `docs/regression-case-detail-create-plan-perm.md`.

**Tested:** `npx tsc -b` (dashboard) **EXIT:0**. Backend suite via `npm test` (`node --import tsx --test`) **103/103 pass** — includes the S6-adjacent cases/statusMachine coverage already present from Phase 4/7 (lifecycle 1→3→7→9→11→13→11→18, D1 15-from-7, Q6 routing, Form B multipart file+link persist, Form A non-clobber of Form B fields, `created_by` actor, verbatim availableTransitions labels, files serve via `/api/files`, no static path leak). No new S6-specific backend endpoints were added (detail/assign/status already shipped in Phase 4 Step 3).

**Pinned deviations / quirks (not fixed):**
1. Tile-4 STL download gate checks `stl_byte_scan_file` (not `file2`) — original parity bug.
2. `lastt_name` typo in the legacy sentence table (A13/14/15 + B15) — left as-is in sentence builders where it is a wire key; display labels use correct spelling where the original did.
3. Status 1 history row: no date, no comments.
4. Top-line 15 = "Marked case as completed" vs history 15 chain A "Approve Plan" / chain B "Plan Approved" — intentional two-chain disagreement.
5. Branch A 15 additionally requires `created_by === 288` else sentence `""` (bundle pin).
6. Comments rendered as plain text (original used `dangerouslySetInnerHTML` — we sanitize; deviation noted, not a parity break for the string content itself).
7. `case-plans-create` never existed — button uses `case-plans-detail` (see regression doc).

**Next:** Phase 6 S7 (`/history` tab hybrid + `/history-detail` two-chain chips) or the next user-directed slice. Graphify for this project is cancelled per user (never run).

## Phase 6 — Dashboard rebuild per FRONTEND-PROMPT — Step S7 (history screens §8/§8A) — 2026-10-16 — DONE

**What:** full `/history` tab hybrid (list) + `/history-detail/:guid` (two-chain chips) per FRONTEND-PROMPT §8/§8A. Sic strings byte-verbatim; branch-A/B divergence replicated.

**Changed (frontend):**
- **`portal/dashboard/src/lib/caseSentences.ts` (extended)** — added `historySep(branch, status)` returning the exact suffix-table strings from §8A (A5/7/8/9 one-space `" : "` vs B two-space `" :  "`; A9 disagrees B9 as pinned); `historyTitle(status)` = Map T titles (used for chip labels); `roleDisplayName` maps role slugs to display names for the actor chip.
- **`portal/dashboard/src/status/index.ts`** — `MAP_T` (1–19 title map, 16–19 → `""`) + `MAP_T_OPTIONS` (Select + 15 statuses, used for the F-A-style status filter on /history).
- **`portal/dashboard/src/api/index.ts`** — `historyApi.list(params)` (GET /history, §8 list row contract) + `casePlansApi` expanded: `list(caseGuid)` (GET /case_plans/case/:guid), `store(payload)` (POST /case_plans/store JSON), `uploadUpdate(planId, files)` (POST multipart), `delete(id)` (POST _method=DELETE). `CasePlanBrief`/`HistoryListRow` types match backend serializers exactly.
- **`portal/dashboard/src/pages/HistoryListPage.tsx` (new, ~320 lines)** — `/history` route. Sic placeholders: "Search  by patien name" (two-space), "Select " (trailing space), "Search" button. Status filter via `MAP_T_OPTIONS` (F-A-style Select). Client-side filter: patient name / clinic / status / date range. Paginator (5/10/20 per-page, prev/next, range labels). Row click → `/history-detail/:guid`. Empty state "No history yet". Branch A chrome-gate: statuses {2,6,3} hidden from client/sub_client viewers.
- **`portal/dashboard/src/pages/HistoryDetailPage.tsx` (new, ~420 lines)** — `/history-detail/:guid` route. Two-chain chips: top-line sentence (statuses 1–15) + history sentence (A or B branch per `historyBranch(roles[0])`). A15 extra guard `created_by === 288` else `""`. Case history list with `historySep` date separators. "Back to History" link. STL tiles reuse the S6 4-tile layout + `stl_byte_scan_file` download gate (parity bug pinned). Comments sanitized plain-text.
- **`portal/dashboard/src/pages/index.ts`** — exported `HistoryListPage`, `HistoryDetailPage`.
- **`portal/dashboard/src/App.tsx`** — `/history` (no gate) + `/history-detail/:guid` routes mounted (were Placeholders).

**Changed (completion pass — tsc fixes):**
- `request()` method type only accepts `'GET' | 'POST'` — `casePlansApi.delete` switched to POST + `_method: 'DELETE'` (Laravel convention, matches `patientCases.delete`).
- `HistoryDetailPage` used `user?.role_name` (not on `SessionUser`) — switched to `roles[0]` (matches CaseDetailPage pattern).
- Removed unused `setSuccess`, `sep`, `tokenStore`, `historySep` imports (TS6133).

**Tested:** `npx tsc --noEmit` (dashboard) **EXIT:0**. Backend suite `npm test` **103/103 pass**. `e2e-shell.mjs` **ALL PASS** (38 checks). `e2e-dashboard.mjs` **ALL PASS**. `e2e-cases.mjs` **ALL CHECKS PASSED** (160+) — after re-running `npx tsx prisma/seed-cases-s5.ts` (seed had gone stale relative to wall-clock; countdown colors were red because expected_time − start_date_time had expired). No S7-specific e2e script yet (list/detail screens covered by tsc + manual smoke).

**Pinned deviations / quirks (not fixed):**
1. Sic strings verbatim: "Search  by patien name" (double-space), "Stl BIte Scan File", "Smulation Link", "Select " (trailing space), `lastt_name` typo in sentence-table wire keys.
2. Tile-4 STL download gate checks `stl_byte_scan_file` (not `file2`) — original parity bug, reused from S6.
3. Status 1 history row: no date, no comments (bundle pin).
4. A15 sentence requires `created_by === 288` else `""` (bundle pin).
5. Comments rendered as plain text (original used `dangerouslySetInnerHTML` — we sanitize).
6. Backend ignores `search` param on /history list (same known gap as /cases; pinned).
7. `/history` route has no permission gate (matches bundle — any authenticated user can view their scoped history).

**Next:** Phase 6 S8 (notifications tab + settings) or next user-directed slice. Graphify cancelled per user.

## Phase 6 — Dashboard rebuild per FRONTEND-PROMPT — Step S8 (notifications + reset-password) — 2026-10-17 — DONE

**What:** full `/notifications` list (§11) + `/reset-password` form (§2 gate `reset-password`, D9 token clear on success). Replaces the last two Placeholder routes in the §2 table.

**Changed (frontend):**
- **`portal/dashboard/src/api/index.ts`** — `NotificationRow` type (snake_case, §5.8 recon row: id/guid/title/body/url_action/user_id/is_read/is_read_admin/is_read_case_submission/created_by/is_admin_id/created_at/updated_at); `notificationsApi.list(page, perPage)` (GET /notifications?paginate=yes&current_page=N&per_page=N — Laravel paginator, own-rows only, no permission slug exists per recon §7); `notificationsApi.detail(id)` (GET /notifications/:id — another user's = 404, no leak); `notificationsApi.markAllRead()` (POST /notifications_read_all — self-scoped, clears is_read + the two mirror flags via userJson).
- **`portal/dashboard/src/pages/NotificationsPage.tsx` (new, ~230 lines)** — `/notifications` route (auth-only, no gate — §11: no `notifications-*` slug exists, backend enforces requireAuth + own-row scope). Table: Title / Body / Status (Read|Unread) / Created. Row click → GET detail (flips unread server-side) → navigate to `url_action`. `resolveUrlAction`: path starting `/` used as-is; bare numeric id → `/case-detail/:id` (pinned inference — statusform writer stores raw case id, not a path; no original notifications bundle in recon). "Mark all as read" button → POST /notifications_read_all → `refreshUser()` (session badge `notifications_admin_count` comes from bootstrap payload — without this the sidebar chip stays stale until next login) → list refetch. Laravel paginator footer (5/10/20 per-page, prev/next, "Page X of Y (N total)"). Empty state "No notifications". Staff-only creates (D-4B-1: super_admin/case_submission POST /notifications/store) are **not** exposed — recon zero-write, list/read-only.
- **`portal/dashboard/src/pages/ResetPasswordPage.tsx` (new, ~120 lines)** — `/reset-password` route behind `gated('reset-password', …)`. Form: Current Password / New Password / Confirm New Password. Client-side guards mirror backend zod (min 8, confirmation match) for inline feedback. Submit → POST /password/update (D4 primary path) `{current_password, password, password_confirmation}`. **D9:** on success `tokenStore.clear()` → toast → `navigate('/login', {replace:true})` (SPA cannot keep a live session after password change without a sessions table). Wrong current → 422 "Current password is incorrect" toast, stays on page.
- **`portal/dashboard/src/pages/index.ts`** — exported `NotificationsPage`, `ResetPasswordPage`.
- **`portal/dashboard/src/App.tsx`** — `/notifications` (auth-only) + `gated('reset-password', '/reset-password', <ResetPasswordPage />)` mounted (were Placeholders). Imports updated.

**Changed (completion pass — e2e fix):**
- `NotificationsPage.markAllRead` now also calls `refreshUser()` from `useAuth` after POST success — without it the §11 sidebar badge (`notifications_admin_count`) stays stale until next full login (bootstrap payload is the only source).

**Tested:** `npx tsc --noEmit` (dashboard) **EXIT:0**. New `scripts/e2e-notifications.mjs` **ALL PASS (17 checks)** — Scenario A super_admin: list renders, seeded "E2E badge seed" row visible as Unread, Mark-all-read clears badge chip + flips row to Read, wrong-current → 422 toast stays on page, correct-current → success → /login, login with new password, restore original password; reseed badge via POST /notifications/store (JSON — backend has only `express.json()`, no multer, despite FormData tolerance claim in D-4B-1 note); Scenario B client mobile: /notifications reachable auth-only + empty state, /reset-password → 403 panel naming the missing slug. Re-ran `e2e-shell.mjs` **ALL PASS** (38 checks — badge count=1 still holds after reseed), `e2e-dashboard.mjs` **ALL PASS**, `e2e-cases.mjs` **ALL CHECKS PASSED** (160+). Backend suite `npm test` **103/103 pass** (no backend changes this step).

**Pinned deviations / quirks (not fixed):**
1. `url_action` row-click target: bare numeric id → `/case-detail/:id` (inference — statusform stores raw case id; no original notifications bundle in recon to confirm the exact SPA route shape).
2. Staff-only create UI (POST /notifications/store) not exposed — recon zero-write; endpoint remains staff-only by role (D-4B-1).
3. No notification delete endpoint exists (backend) — reseed in e2e marks all read first, then creates one fresh unread row (no DELETE to clean up old Read rows; they accumulate harmlessly).
4. Backend `express.json()` only — POST /notifications/store accepts JSON, not multipart, despite the D-4B-1 note claiming "multipart tolerated" (zod parses `req.body`; without multer FormData never populates it). E2e reseed uses JSON.
5. Reset-password success clears token client-side only (D9) — no server-side session invalidation (no sessions table); old JWT remains technically valid until expiry.
6. `/notifications` has no permission slug (recon §7 — never invent one); any authenticated user can view their own rows.

**Next:** Phase 6 S9 (completed-cases, permissions/teams/sub-clients CRUD placeholders) or next user-directed slice. Graphify cancelled per user.

## 2026-10-18 — Dashboard tsc cleanup + S5 seed FK fix

**TS errors fixed (dashboard):**
- `CasesFormPage.tsx` — `buildPayload` blank-null casts now go through `unknown` (`as unknown as Record<string, unknown>`); removed a stray extra `}` at former L151 that left the file unparseable; `buildUploads` singles loop uses `as const` key list so `files[k]` narrows to `File | null` (was `keyof FileFields` → `File | File[] | null` union vs `File[]` field).
- `api/index.ts` — `CaseUploadFiles` singles typed `File | File[]` (UI sends one `File`, write-api accepts both); `buildCaseFormData` normalizes non-array values (`Array.isArray(val) ? val : val ? [val] : []`) so a bare `File` still appends once — multipart contract unchanged (never JSON).
- `UsersFormPage.tsx` — dropped unused `type UserCrudRow` import (TS6133).
- Verified: `npx tsc --noEmit` EXIT:0; `npm run build` OK (vite 4.95s).

**S5 seed FK fix:** reseed died on FK 23001 — `PendingApproval.caseId → PatientCase.id` RESTRICT vs `PatientCase.deleteMany` (S10 approval rows point at S5 cases). Stale seed also flipped 4 `e2e-cases.mjs` countdown colors (yellow/green → red-time; buckets are seed-age-relative). Fix: `prisma/seed-cases-s5.ts` deletes matching `PendingApproval` rows first. Regression doc: `docs/regression-s5-seed-pendingapproval-fk.md`.

**Tested:** reseed `deleted 12 / inserted 12`; `e2e-cases.mjs` ALL CHECKS PASSED (was 4 FAIL); `e2e-approvals.mjs` ALL CHECKS PASSED. Backend suite not re-run (backend code untouched except seed script; no API change).

## 2026-10-18 — Demo seed extended to every portal feature

**`prisma/seed-demo.ts`** now gives every SPA screen browsable rows (was: cases + approvals + super notifications only):
- **Users** — 4 new accounts → 6 demo users total: `demo-qc` (role 3), `demo-post` (5), `demo-submit` (2), `demo-subuser` (7) alongside demo-client/planner. All share `E2eShellPass123!`. Verified no e2e script pins any user dropdown/count.
- **Teams** — 2 teams (`Demo Aligner Team` = submit+planner, `Demo QC Squad` = qc+post) via `UserTeam` upserts only (matches assign-teams endpoint; `user.teamId` scalar never written). Idempotent by name (`Team.name` is not unique).
- **Sub clients** — 3 owned by demo-client (**never 390** — `subClient` joins the client scope), attached to DEMO-002/003/004/005 (one owner per case).
- **Case plans** — 3 plans (status 1 = the default `POST /case_plans/store` writes) on DEMO-001/002/007 + 3 `Simulation` rows + 2 minimal valid PDFs written to `storage/<caseGuid>/demo-ipr-*.pdf` so the View button (`GET /api/uploads/pdf/:name`) streams 200.
- **Completed cases** — DEMO-019/020 (status 18, low/medium) → `/completed-cases` has 4 rows total. quick-filter pins (urgent 3 / modification 2 / status 4|5) untouched.
- **Notifications** — 8 demo notes, all READ (super badge pins hold); rows 7/8 belong to demo-client and demo-qc so `/notifications` has content when browsing as those users.

**FK-order fix (both seeds):** Simulation → CasePlan → PendingApproval → PatientCase wipe order; `seed-cases-s5.ts` reuses one `wipeTarget` for the three groups so the e2e restore also deletes demo plans/simulations (was: `PatientCase.deleteMany` would die with FK 23001 on the new `CasePlan` rows).

**Tested:** `seed-demo` → counts (users 8, teams 2, subs 3, plans 3, simulations 3, userteam 4, total cases 32) → `seed-cases-s5` restore (deleted 32 → 12 pristine, demo plans 0, teams/subs/users persist) → **all 5 e2e green**: e2e-cases, e2e-history (CasePlanEditor route), e2e-shell (badge), e2e-dashboard, e2e-approvals → re-ran `seed-demo` for browsing. API smoke as super: `/teams`, `/sub-clients`, `/users`, `/notifications`, `/case_plans/:guid`, `/uploads/pdf/demo-ipr-001.pdf` (%PDF-1.1 200) all OK.

## 2026-10-18 (later) — Demo seed padded to 15+ rows per entity

**Problem:** browsing as `demo-client` (role 6, case perms only) shows "Not found" on `/users`, `/roles`, `/permissions` — `gated()` route guard 403s, not a backend bug. Seeded lists were also thin (teams 2, sub-clients 3, plans 3, approvals 3).

**`prisma/seed-demo.ts` now yields 15+ browsable rows on every screen:**
- **Users 15** (13 demo + super + testclient): +7 staff accounts `demo-staff-1..7` spread across every role (2 planner, 2 QC, 1 post, 1 submit, 1 sub_client).
- **Roles 15** (7 RBAC + 8 padding): `Demo Receptionist/Billing/Auditor/Trainer/Regional Lead/Quality Manager/Sales Rep/Support Agent` — no permissions attached (padding only), upserted by unique `Role.name`.
- **Teams 15**: `TEAM_NAMES` array, idempotent by name, every demo user round-robin joins 2 teams via `UserTeam` (never `user.teamId`).
- **Sub clients 15**: `SUB_NAMES` Delta..Omicron, all owned by demo-client (**never 390**); alpha/beta/gamma still carry the DEMO-002/003/004/005 case attachments.
- **Case plans 15** on DEMO-001..015, varied aligner counts + notes + `Simulation` rows + 5 minimal PDFs (`demo-ipr-001/002/005/010/013.pdf`) so View streams 200.
- **Approvals 15**: cycles status `"1"/"0"/null` across DEMO-001..015.
- **Notifications 15**: spread across SUPER / demo-client / demo-qc / demo-post / demo-planner / demo-submit, all READ (super badge pins hold).

**e2e safety (unchanged contract):** never `casePriority` urgent/modification, never `status` 4|5|17, never `clientId`/`createdBy` 390, demo notifs created READ. Padding roles carry no perms; extra users/teams/subs are not wiped by `seed-cases-s5` (case-count pins don't look at them).

**Tested:** `seed-demo` → `users=15 roles=15 teams=15 sub_clients=15 case_plans=15 notifs=20 approvals=15, live total 32` (idempotent re-run = 0 deleted / same counts). `seed-cases-s5` restore → 12 pristine. **all 6 e2e green** (cases, history, shell, dashboard, approvals, notifications).
  - **Cross-suite note:** `e2e-notifications.mjs` run *after* `e2e-shell.mjs` in a batch can show 2 false FAILs (`E2E badge seed` visible / `Unread`) — the shell suite's reset-password flow leaves `client@…` password mid-reset. Run it solo (or last with a fresh login) and it's `ALL PASS`. Standalone re-run confirmed 17/17 checks.

## 2026-10-18 (later still) — CRUD lists 404 fixed (double `/api` prefix)

**Symptom:** every SPA admin CRUD list (Users, Roles, Permissions, Teams, Sub-clients) rendered "Not found" with 0 records while cases/dashboard/notifications worked.

**Root cause:** `dashboard/src/api/index.ts` — `request()` already prepends `API_BASE = '/api'` (L13, fetch L68), but two sites hardcoded the prefix again: `crudClient` factory paths (`` `/api/${base}/…` `` → all five lists requested `/api/api/...`) and `patientCasesWriteApi.store/update` (literal `/api/patient_cases/...`). `patientCasesCrudApi` list/detail paths were already prefix-free, which is why the S5 e2e cases suite stayed green throughout.

**Fix:** strip `/api` from every path handed to `request()` — `crudClient` base is now `` `/${base}` `` (api/index.ts:914-930), write-api paths are `/patient_cases/store` and `/patient_cases/update/:id` (L1082-1097). Rule: no `request()` path may start with `/api` (grep-verified 0 hits).

**Tested:** browser pass — all 5 CRUD lists + cases 32 + dashboard + notifications render rows, 0 console errors. Write-path resolution probed on :4000: `POST /patient_cases/store` empty → 422 envelope (route resolves, validation fires); `POST /patient_cases/update/no-such-guid` → 404 from `cases.ts:604` app handler (not Express no-route). All 6 e2e green after S5 reseed. Regression doc: `docs/regression-dashboard-crud-double-api-prefix.md`.

## 2026-10-18 (latest) — Pagination footer moved ABOVE the tables (6 list pages)

**Change (user request):** the paginator row (Rows per page / Prev / page-info / Next) now renders above the data table instead of below it — matching how the original portal lays out list pages. Touched exactly 6 list screens: `AllCasesPage` (footer block `cases-footer`), `CompletedCasesPage` (`cc-`), `HistoryListPage` (`hist-`), `NotificationsPage` (`notif-`), `ApprovalsListPage` (`apr-`), `CrudListPage` (`${basePath}-*`, feeds Users/Roles/Permissions/Teams/Sub-clients). JSX order only — no API/state/logic changes; `CrudListPage` keeps its inline comment `§1 paginator — ABOVE the data table.`

**Why suites didn't catch placement:** the existing 6 e2e suites locate footer/table solely by `data-testid` and never assert their ORDER, so a below-table regression stays green.

**New guard:** `dashboard/scripts/e2e-footer-order.mjs` — logs in as super_admin, visits all **10** list routes (6 named above + the 5 CrudListPage entity lists = cases, completed-cases, history, notifications, approvals, users, roles, permissions, teams, sub-clients), asserts both markers render AND `footer.compareDocumentPosition(table) & DOCUMENT_POSITION_FOLLOWING` (table follows footer). Run: `node scripts/e2e-footer-order.mjs` (needs :4000 + :5174).

**Tested:** footer-order 10/10 PASS (exit 0); all 6 pre-existing e2e suites green; `npx tsc -b` 0 errors; backend suite 103/103 (unchanged, no backend edits).

## 2026-10-18 (revised, latest) — Paginator BACK BELOW tables + full button-class restyle

**User decision (reverses the earlier "ABOVE" arrangement):** pagination footer renders **below** the data table again, and every action control uses the real `.btn` design-system classes. Completed the remaining list pages first (HistoryListPage footer re-inserted below table + View row link; NotificationsPage PAGE_SIZES/Mark-all/paginator move; AllCasesPage PAGE_SIZES + footer move + View/Edit links + header "Create New Case" upgraded from plain link to `btn btn-primary` with `data-testid="cases-create"`), then swept the rest of the dashboard for dead classes.

**Button restyle (17 + 8 occurrences):** `.button` and `.button-icon` have **no CSS rule anywhere** in the dashboard (verified across `src/**/*.css` and `index.html`), so every remaining usage rendered unstyled after the design-system migration. Mapped by intent: submit/Edit/Load-create → `btn btn-primary`; back/cancel/Add-more → `btn btn-secondary`; delete → `btn btn-danger`; icon row actions (plan edit) and Load chart → `btn btn-ghost` (`btn-sm` kept/added on row-size controls). Files: ApprovalDetailPage (5), ApprovalFormPage (2), CasesFormPage (2), CrudDetailPage (3), CrudFormPage (2), ResetPasswordPage (1), UsersFormPage (2), CasePlanEditor.tsx (8). All `data-testid`s preserved.

**PAGE_SIZES + guards:** `PAGE_SIZES` everywhere = `[5, 10, 20, 50, 100]`; `scripts/e2e-footer-order.mjs` assertion inverted (footer must FOLLOW table, `te.compareDocumentPosition(fe)`); `scripts/e2e-cases.mjs:181` options assertion updated to `5,10,20,50,100`.

**Known-cause failure during verification (not a code bug):** e2e-cases countdown-color checks failed (S5-002/004/009/012 got `red-time`) = stale-seed time drift (seed timestamps are relative to seed time; `docs/regression-s5-seed-clobbered-by-reseed.md` playbook). Fix: re-run `npx tsx prisma/seed-cases-s5.ts` from `portal/backend` (12 deleted/12 inserted) → suite green.

**Docs:** `docs/FRONTEND-PROMPT.md` §envelope line updated — footer BELOW the table, sizes 5/10/20/50/100, `.btn` classes mandated, `.button`/`.button-icon` banned.

**Tested:** `npx tsc --noEmit` 0 errors; `vite build` OK; e2e-footer-order 10/10; e2e-shell ALL PASS; e2e-cases ALL CHECKS PASSED (post re-seed); e2e-approvals ALL CHECKS PASSED (re-run after DB mutations). No backend edits.

## 2026-10-18 (latest) — S7 outer tab strip on /history (§8 hybrid completed)

The 2026-10-16 S7 entry delivered the list/detail screens; the §8 **outer tab strip** (Case History · All plans · Create Plan) was still missing. Completed now.

**Contract (FRONTEND-PROMPT §8):** `/history` is a tabbed hybrid, not a bare table. Outer strip = `Case History` (default) · `All plans` (perm `case-plans-update`) · `Create Plan` (perm `case-plans-update`). Both plan tabs embed the **same** `CasePlanEditor` the original ships twice (here + `/case-detail/plan/:id`).

**CasePlanEditor.tsx changes (backward-compatible):**
- `caseId` now **optional** — omitted → **global mode**: All plans list = `casePlansApi.all({page:1, perPage:100})` (GET `/case_plans?paginate=yes&current_page=1&per_page=100`, flattened paginator rows); Create Plan renders a **case select** (`patientCases.listLaravel({perPage:100})`, option label `{case_id} — {name}`) feeding `p_case_id` (SPA has no case in the route on /history).
- New props `initialTab?: 'plans'|'create'` (starting sub-tab) + `hideTabs?: boolean` (internal strip hidden — outer /history strip already provides the tabs).
- Gating: with `hideTabs`, content blocks skip the internal `case-plans-list`/`case-plans-store` checks and rely on the outer strip's `case-plans-update` gate + backend `requirePermission`; standalone (`/case-detail/plan/:guid`) behavior **unchanged**.
- `casePlansApi.all()` (api/index.ts): always sends `paginate=yes&current_page=N&per_page=N` (parity with listLaravel convention; `current_page`/`per_page` names verified against backend `lib/paginate.ts`).

**HistoryListPage.tsx changes:** outer strip (`hist-tabs` + `hist-tab-history|plans|create`) gated on `has('case-plans-update')`; history fetch effect gated on `tab === 'history'` (no stray `/cases_histories` call or full-page spinner over plan tabs); toolbar/table/paginator inside the history branch; plan tabs render `<CasePlanEditor hideTabs initialTab=… />` (each tab its own instance, remount on switch).

**Tab-class fix (same pass):** both strips now use the real design-system pattern `<button class="tab [tab-active]">` (`.tab` + `.tab-active` are styled in `styles/components.css`; the previous `<div class="tab"><button class="button">` nested an unstyled `.button` — the dead class the 2026-10-18 restyle pass banned).

**e2e-history.mjs extended (scenarios C+D, 41 checks total):** C = super_admin sees 3 tabs / Case History default-active (`tab-active`) / All plans → GET `/case_plans?paginate=yes&current_page=1&per_page=100` + hideTabs hides internal strip + table renders / Create Plan → GET `/patient_cases` + case select + Add More Plan / switch back → toolbar restored, editor unmounts. D = client (no `case-plans-update`) sees only Case History tab, toolbar intact.

**Tested:** `npx tsc --noEmit` 0; `vite build` OK; **e2e-history ALL CHECKS PASSED (41)**; e2e-shell ALL PASS; e2e-footer-order ALL CHECKS PASSED (10/10). No backend edits. QA-PARITY-CHECKLIST §6 + §9 plan-tab items ticked.

## 2026-10-19 — §10 list parity e2e: cases search gap-pin flipped + new users suite

**Gap-pin flip (supersedes the "known-gap pin" in the 2026-10-15 e2e-cases script entry):** backend `search` on `/patient_cases` is implemented (`lib/filters.ts` → `caseFilters`, lines 62-75: patient name / case id, case-insensitive, AND-combined with `clinic_name`), so `e2e-cases.mjs` no longer pins the old backend-ignores-search behavior. Phase comment (`:331`) + assertion block now ENFORCE parity: Filter puts `search=S5-002` on the wire AND the list narrows to exactly that row (S5-001 excluded server-side).

**New `scripts/e2e-users.mjs` (19 checks, scenario A super_admin)** — FP §10 CRUD-pattern contract on `/users`: search box + Filter → `GET /api/users?…&search=<q>` narrows server-side (`userFilters`: username/first/last/email contains); sortable headers (Id→`id`, Name→`first_name`, Email→`email`) cycle asc → desc → unsorted with `sort_by`/`order` on the wire (whitelisted `SORT` map in `routes/users.ts` — no raw input to Prisma); Clear restores baseline totals (read dynamically, never hardcoded).

**Countdown drift during verification (known cause, not a code bug):** color checks failed (S5-002/S5-009 expected `yellow-time`, got `red-time`) = stale-seed time drift — playbook `docs/regression-s5-seed-clobbered-by-reseed.md`. Fix: re-run `npx tsx prisma/seed-cases-s5.ts` from `portal/backend` (12 deleted / 12 inserted) → suite green.

**Tested:** `e2e-cases.mjs` 180/0 exit 0 (run twice, reproducible), `e2e-users.mjs` 19/0 exit 0 — both `ALL CHECKS PASSED`. No backend/app-src edits in this pass.

## 2026-10-19 — §10 sortable headers, full scope (backend whitelist + all list screens)

**Backend.** `sort_by`/`order` whitelists (unknown key → 200 + default order, never 500; raw input never reaches Prisma): `routes/cases.ts` `CASE_SORT` (11 scalar keys) + `caseOrderBy(req)` shared by `/patient_cases`, `/patient_case/completed_cases`, `/cases_histories`; `lib/crud.ts` generic list `sortFields` (default `{id}`) extended per group — roles/permissions `name`+`guard_name`+`created_at`, teams `name`+`status`+`created_at`, sub-clients `name`+`client_id`+`status`+`created_at`; `routes/users.ts` `SORT` (`first_name`/`last_name`/`email`/`id`) — users landed in the earlier e2e-users pass.

**Frontend.** Shared `components/SortHeader.tsx` + `nextSort()` (asc → desc → unsorted; marker `▲`/`▼` only while active) wired into: `AllCasesPage` (7 sortable of 11 cols — Remaining Time/Clinic/Planner/Action static, pinned §10 deviation), `CompletedCasesPage` + `HistoryListPage` (4 each, testids `cc-sort-*`/`hist-sort-*`), `CrudListPage` (Id + per-column `sortKey`; Roles/Permissions/Teams/SubClients/Users column defs updated), every fetch path passes current `sort` state (page/filter changes preserve it; sort click resets to page 1).

**Tested.** Backend `npm test` **109/109** — new `tests/cases.test.ts` sort test (case_id asc/desc byte-exact, `sort_by=guard_name` → 200 fallback with filters intact, completed+histories honor sort). Backend `tsc --noEmit` 0. Dashboard `npx tsc --noEmit` 0. E2E: `e2e-cases.mjs` +17 checks (wire qs, column order, markers, 3rd-click param strip, 4 sortable-header renders, Action/Clinic static) → **ALL CHECKS PASSED** after S5 re-seed (countdown drift `S5-009 yellow→red` = stale-seed, known playbook); `e2e-users.mjs` + `e2e-approvals.mjs` rerun → ALL CHECKS PASSED (no regression).

**Docs.** `docs/FRONTEND-PROMPT.md` §10 List bullet rewritten: full sort contract (cycle, wire params, per-endpoint whitelists, fallback semantics, static-column deviation, SortHeader pointer). No QA-PARITY item existed for sort headers.

## 2026-10-19 — external UI-review triage: 1 true fix (rpp label wrap ×6) + e2e-layout guard

**Triage of 16 review claims (verified against SIC FRONTEND-PROMPT.md + source + live portal @1280/1024/768), user-approved plan A+B:**
- **6 FALSE / no action:** page overflow + clipped Actions + missing `min-w-0` (shell = `DashboardLayout.tsx:327` `flex-1 min-w-0`; doc scrollWidth==clientWidth everywhere; cited `AppShell.tsx` doesn't exist); Tailwind-4 `@theme` (project is tailwindcss ^3.4.17/postcss — `@tailwindcss/vite ^4.3.3` is an unwired dead dep, nothing in `vite.config.ts`); no shared primitives (`CrudListPage` + `SortHeader` + `.table-responsive`, envelope via `lib/paginate.ts`); sends `pageSize` vs backend `per_page` (wire key = `per_page` everywhere; internal `perPage` never leaks); per-row countdown intervals (single page-level 1s tick `AllCasesPage:81-85`); delete not server-enforced (`gate()` = `requirePermission(P-delete)` on DELETE, `crud.ts:58`).
- **5 SIC-pinned / fix REJECTED:** literal `"null"` cells (FP §6 :96 + asserted `e2e-cases.mjs:462` — reviewer's own anti-null guard idea would fail the contract suite); Dashboard under "User management" (:52); duplicate "Create New Case" (§3 Actions + §6 button); "My cases" label (:53); `guard_name` serialize-only (backend parity field).
- **1 TRUE / fixed:** #12 rows-per-page label wrap. **4 held:** `window.confirm` ×4 (couples `e2e-approvals.mjs:138` dialog handler), no-409-on-assigned-delete parity, URL filter state, debounce (conflicts SIC Filter-button semantics → rejected).

**Fix #12 (markup-only, DOM order untouched):** rpp label `whitespace-nowrap` + footer row `flex-wrap` in 6 sites — `CrudListPage:271`, `CompletedCasesPage:193`, `HistoryListPage:321`, `ApprovalsListPage:170`, `NotificationsPage:170` (bootstrap `d-flex` rows) + `AllCasesPage:391` (Tailwind row; `<select>` nested inside the label). Root cause: paginator pager `min-content` (nowrap ul) beat the label's `min-content` in the flex shrink chain even with free space in the row → label absorbed the ~52px squeeze → text wrapped (72px = 3×24px line-heights @1280; cases 48px). `.flex-wrap` utility does NOT exist in `components.css` → Tailwind classes used (config content globs cover `src/**`).

**New `scripts/e2e-layout.mjs` (guard, 84 checks):** doc-overflow + `Actions`-header-in-view + rpp label single-line (≤24px bootstrap lh / ≤38px cases) + Tailwind-active (`.text-xs` computed 12px, `white-space: nowrap` effective) ×11 routes ×3 widths. Deliberately NO cell-content assertion (anti-"null" would contradict SIC). Threshold gotcha: first run failed 27× with bootstrap limit 20 — label line-height is 24px (h=24 = correct single line; old bug = 72 = 3 lines), limit corrected to 24.

**Tested:** dashboard `npx tsc --noEmit` 0; `npm run build` OK; `e2e-layout.mjs` **84/0 ALL CHECKS PASSED**; `e2e-footer-order`, `e2e-cases`, `e2e-history`, `e2e-notifications`, `e2e-approvals`, `e2e-users` all `ALL CHECKS PASSED` exit 0 (saved to `/tmp/e2e-*.out` in-session). No backend edits; no contract text touched.

## 2026-10-20 — knowledge-graph refresh (graphify, LLM-free, $0 LLM spend)

**Why:** graphify-out was stale (2026-10-15: 2309n/3386l/319comm) after the S5–S10, §7 case-detail, §10 sort/search, and UI-triage work landed. Refreshed with the dummy `GEMINI_API_KEY` so every step stayed cache/subagent-driven — zero tokens billed.

**Pipeline:** (1) AST pass over the full repo; (2) 11 changed/new docs re-extracted via 3 `_claude_extract/chunk-*.json` subagent outputs + 1 inline chunk (2494-node extract: 2112 AST + 382 semantic incl. 246 cached hits); (3) rehydration of unchanged files' nodes/links from the previous graph.json; (4) rebuild → **2613 nodes / 5082 links / 23 hyperedges / 134 communities** (+685 new, −381 stale, 1928 kept vs 10-15); (5) labels 113/134 ported via node-overlap from `2026-10-15/labels.json`, 21 hand-labeled (e2e suites, Phase 4 steps, history-toolbar regression, minified bundles) → 134/134 named, 0 placeholders; (6) Obsidian theme applied; (7) intermediate `.graphify_ast/`, `extract/`, `analysis/` cleaned (cache/, labels, report kept).

**Last step — QA-PARITY flat-cache rehydration:** `docs/QA-PARITY-CHECKLIST.md` had no cache entry post-refresh; `save_semantic_cache(root=<project root>)` written from its graph.json slice → `cache/semantic/23c69dd4….json` = 8 nodes / 7 edges / 0 hyperedges (verified; hyperedge key in graph.json is `nodes`, not `node_ids` — save correctly dropped the 23 cross-file hyperedges). cache_root contract (regression-graphify-cache-root) respected.

**Gates:** graph.json self-check 0 dangling / 0 placeholder labels; top-level link key is `links` (not `edges`); theme class present in graph.html. Lesson reuse: dated-backup-clobber (never write baselines into `graphify-out/<today>/`), doc-shrink, stub-cache-replay all avoided.

## 2026-10-21 — role ↔ permission matrix: e2e green (23/23), crud `/all` trap fixed

**Task:** complete role↔permission matrix panel + e2e proof a new role attaches 0 then N permissions (extension from 2026-10-20; `rolesExtrasRouter` GET/PUT `/roles/:id/permissions` already written, backend suite had 125/125).

**What the first e2e run exposed (full write-up: `docs/regression-crudclient-all-no-route.md`):**
1. **Stale backend process** — :4000 ran plain `tsx` booted before `roles.ts` was last edited → live 404 on `/roles/:id/permissions` despite source+tests being correct. Restarted via `npm run dev` (tsx watch) → routes live (probe: role 1 → 200 + 80 attached, fresh role → 200 `[]`).
2. **`crudClient.all()` is a phantom route** — `api/index.ts:907` documents `GET /{base}/all` but `lib/crud.ts` never shipped it → `permissionsApi.all()` 404s. `casePlansApi` dodged this with a custom paginator-backed client; permissions was the first real `.all()` caller.
3. **Crash left orphan role id 80** — create/`permIds` sat outside the script's `try` so cleanup was skipped.

**Fixes (scoped, no backend edits):**
- `RolePermissionsPanel.tsx`: catalog via `permissionsApi.list({ perPage: 100 })` → paginator `data.data`; header comment pins the `/all` trap + perPage note (80 perms in seed).
- `e2e-role-permissions.mjs`: same paginator endpoint in `permIds()`; role create moved inside `try` with `roleId` hoisted and `finally` guarded. Orphan role 80 deleted via API; run-81 cleanup DELETE 200.

**Tested.** `node scripts/e2e-role-permissions.mjs` **ALL CHECKS PASSED** (23: create 200, fresh role 0 attached, catalog 80, panel 80/80 checkboxes no spinner, Save-disabled baseline, Select-all/Clear visual-only, dirty toggle → PUT 200 body `[{id:6},{id:8}]` exact, toast, reload persisted, Clear+Save → server `[]`, `/role-detail/:guid` no spinner). Artifacts: `e2e-artifacts/role-permissions-loaded.png`, `role-permissions-saved-2.png`, `role-detail-render.png`. Dashboard `npx tsc --noEmit` 0, `npm run build` OK (447.94 kB bundle). Backend `npm test` **125/125** (untouched). Contract: GET/PUT gated `roles-detail`/`roles-update`; PUT = full replace incl. empty clear; stale ids dropped from selection pre-save (soft-deleted perms can't 422).

---

## 2026-10-21 — Dashboard tiles enlarged (UserDashboard) + users-form e2e dashboard section rewrite

**Feedback.** "Dashboard cards bigger, cover whole page instead of half." Routed `/dashboard` renders **UserDashboard** (tile board) — AdminDashboard is unrouted dead code (`.stats-grid`/`.stat-card` do not exist on the live page; the old e2e section was written against it and FATAL'd).

**Changes.**
- `UserDashboard.tsx` tile grid `grid-cols-2 sm:3 lg:4 xl:5 gap-4` → `grid-cols-2 lg:3 xl:4 2xl:5 gap-5` (1440 = 4 cols → 265px tiles); card `p-4 gap-2` → `p-6 gap-3 min-h-[9.5rem]`; count `text-2xl` → **`tile-count text-4xl`**, label `text-xs` → `text-sm`, share/icon `text-[10px]` → `text-xs`. Labels/hrefs/testids byte-exact (§5) — classes only.
- `scripts/e2e-users-form-ui.mjs` §3 rewritten: targets `main a[data-testid^="tile-"]` (17 tiles), asserts width ≥240 / height ≥140 / grid = mainW−pad / count ≥36px / href+testid present / no `.stats-grid`. Gotcha: prefix selector also matched inner `tile-label-*` spans (34 hits, h 20, no href) → anchor-only selector.
- `scripts/e2e-dashboard.mjs:100` `span.text-2xl` → `span.tile-count` (styling-class selector broke when count font grew; regression doc below).

**Tested.** tsc 0, vite build OK; `e2e-users-form-ui.mjs` **ALL CHECKS PASSED** (30), `e2e-dashboard.mjs` **ALL PASS**, `e2e-layout.mjs` **ALL CHECKS PASSED**. Screenshot `e2e-artifacts/dashboard-cards.png`. Regression: `docs/regression-e2e-dashboard-tile-count-selector.md`. Uncommitted (commit when asked).

---

## 2026-10-21 (2) — Dropdown panel transparency fixed (`--bg-tertiary` undefined)

**Report.** "the drop down are transparent … make it opaque so i can see it properly."

**Root cause.** `components.css` `.multi-select-panel` used `background: var(--bg-tertiary)` — **`--bg-tertiary` is declared nowhere in the project**. An undefined custom property fails silently at computed-value time → `background-color` falls back to `transparent`. No build error, no console warning; text-content e2e assertions can't see it. Pre-existing (not caused by the tile restyle).

**Scope.** Audited every `var(--…)` in a `background` across `src/styles/*.css`: `--bg-tertiary` is the only undefined token, used 8× (panel, multiselect trigger, `.input`, `.btn-secondary`, 3× `:hover` fills, skeleton shimmer). Only the panel was fixed (it was the report → scoped change). The other 7 remain transparent; 3 of them are *invisible hover feedback* — surfaced to user for a decision (one-line token definition fixes all 8, but visibly changes inputs/secondary buttons).

**Change.** `.multi-select-panel` background `var(--bg-tertiary)` → `var(--bg-white)` (matches the `.input` trigger above it; `--bg-secondary` hover fill stays distinguishable). Comment in CSS explains the trap.

**Guard.** `scripts/e2e-users-form-ui.mjs` now asserts computed `backgroundColor` alpha === 1 on the open panel (`PASS — panel fill is opaque (computed rgb(255, 255, 255))`) — otherwise this bug class is invisible to the suite.

**Tested.** tsc 0, vite build OK, `e2e-users-form-ui.mjs` **ALL CHECKS PASSED** (31), screenshot `e2e-artifacts/users-form-roles-open.png`. Doc: `docs/regression-dropdown-transparent-bg-tertiary-undefined.md`. Uncommitted (commit when asked).

---

## 2026-10-22 — UsersFormPage: roles single-select, Teams field removed, `--bg-tertiary` token defined

**Report.** "the dropdown with checkboxes should be single selection" (user) + prior answer to the surfaced decision: define `--bg-tertiary` once in design-tokens.css (fixes all 8 silent-transparent consumers).

**Data check first.** 0/15 dev users have >1 role (every user has exactly one role; `role_name` is singular everywhere — sidebar, guards, history). Backend `roles` field stays `number[]` (M2M `UserRole` + syncLinks replace semantics) — UI constraint only; payload = one-element array. Teams genuinely multi (12/15 users have 2+ teams) but **not** a user-form field: the original portal user form has no Teams option; teams are assigned via `/team/assign-teams` / `remove-teams` (kept, documented in FRONTEND-PROMPT §10).

**Changes.**
- NEW `src/components/SelectDropdown.tsx` — single-select dropdown (listbox role, click-outside + Escape close, option click selects + closes, testId + `${testId}-opt-${id}`). Kept `.multi-select*` CSS class names so components.css rules apply unchanged.
- DELETED `src/components/MultiSelectDropdown.tsx` (checkbox multi-select — wrong UX per user; no other consumers).
- `src/pages/UsersFormPage.tsx` — roles field → `SelectDropdown` (single id string in form state, sends `roles: [id]`); Teams field + `team_ids` + `teamsApi` import + `teams` payload key removed entirely (omit = leave team links untouched on update). Header comment documents the contract.
- `src/styles/design-tokens.css` — `--bg-tertiary: var(--bg-sage);` added (fixes the other 7 silent-transparent consumers from yesterday's audit: `.input`, `.btn-secondary`, 3× hover fills, skeleton shimmer).
- `src/styles/components.css` — `.multi-select-panel` back to `var(--bg-tertiary)` (computed rgb(240,244,241)); stale "token undefined" comment replaced.
- `scripts/e2e-users-form-ui.mjs` — rewritten roles section: no checkboxes in panel, select closes panel, Escape close, trigger shows NAME; Teams assertions inverted to ABSENCE (no field, no payload key); payload `roles.length === 1`.
- `docs/FRONTEND-PROMPT.md` §10 users-extra updated (single-select + no teams field — contract change).
- `docs/regression-dropdown-transparent-bg-tertiary-undefined.md` — final-state update (token applied, 33 checks, rgb(240,244,241)).

**Tested.** tsc 0, vite build OK, `e2e-users-form-ui.mjs` **ALL CHECKS PASSED (33)** — includes `panel fill is opaque (computed rgb(240, 244, 241))`, `roles carries exactly ONE id ([1])`, `no teams key in payload`. `e2e-users.mjs` untouched (API-level suite, no form coupling). Uncommitted (commit when asked).

---

## 2026-10-22 (2) — backend suite green: phase3-parity 8/8 fixes, full suite 135/135

**Report.** Backend `npm test` was failing — `portal/backend/tests/phase3-parity.test.ts` had 4 red tests (upload cap, path traversal, V() comments; + case_plans route audit).

**Root causes + fixes (tests only — no `src/` edits).**
1. **Wrong upload route.** Cap + traversal tests POSTed to `/api/patient_cases/:guid/files` — that route does not exist. The real endpoint for case-file uploads is `POST /api/patient_cases/update/:guid` (multer handles `stl_upper_file` etc.; `handleCaseUpload` answers 413 before any DB write). Both tests repointed; cap test also dropped ~15 lines of dead ReadableStream scaffolding (single `new Blob([200MB+1])` — undici spools large Blobs to a temp file, client heap stays small).
2. **`createCase` sent `status` but store hardcodes it.** The store route ignores the `status` field (always `NEW_CASE`=1, Sic parity) → history-filter fixtures never reached statuses 4/5. Fix: `createCase` calls `setCaseStatusDirect(id, status)` (raw `prisma.patientCase.update`) when `status !== 1` — direct DB write for fixture arrangement, transitions still tested through `applyStatusChange`.
3. **V() test: Q6 pointers missing.** Store-created fixtures have no `client_id`, so `resolveStatusUserId` threw 422 (unassigned pointer) on the first transition. Fix: seeded `treatment_planner` + `quality_check` users in `before()` (alongside the existing 4), added `setRolePointers(id)` (sets `plannerId`/`qaId`/`clientId`/`postProcessingId` directly) called on each V() fixture (c5/c8/c10/c19).
4. **V() assertions read the wrong column.** `CaseStatusComment` field is `body`, not `comment` → `row.comment` was `undefined`. 6 assertions switched to `.body`.
5. **case_plans route audit (no change).** Verified `casePlans.ts` paths against the test — test URLs already matched, passes as-is.

**Tested.** `node --import tsx --test tests/phase3-parity.test.ts` → **8/8 pass**; full `npm test` → **135 pass / 0 fail**; `npx tsc --noEmit` exit 0 (tests excluded from tsconfig; no lint config in backend). Uncommitted (commit when asked).

---

## 2026-10-22 (3) — STL fixtures verified end-to-end (upload/store/download/show), 45/45

**Report.** User: "use the pasted STL files in the cases so i can check whether the system can upload/download/show these files" — the 6 real OnyxCeph3 exports (20 MiB each) live in `docs/0006-AG_*.stl` + `docs/0007-JC_*.stl`. Built `portal/dashboard/scripts/e2e-stl-files.mjs` and ran it: **ALL PASSED (45 checks)**. No `src/` changes — the system already does this correctly; only the script needed one wire-key correction (below).

**Cases created (kept for manual UI checks).**
- `STL-AG-0006` (2 tiles, first run used store-with-files; reruns use update): http://localhost:5174/case-detail/2fe83ae2-3fc8-41f0-b766-4e81cd7a837c
- `STL-JC-0007` (4 tiles, update-with-files): http://localhost:5174/case-detail/1e9b5745-8ccc-4b1f-90d1-f7a022fa4f69

**What the script proves (both layers).**
- *Phase A (API)*: login → multipart POST `/store` (first run) + `/update/:guid` → 6/6 files stored as `<uuid>.stl`; detail JSON shows stored names; `storage/<guid>/<uuid>.stl` sha256+size == source; `GET /api/files/:guid?field=…` (Bearer) byte-identical; negatives: no-token → 401, non-whitelisted field → 404, `.exe` upload → 422 allow-list.
- *Phase B (UI)*: Playwright login → `/case-detail/:guid` → STL tiles render stored filenames → real browser download (fetch-blob + `a.download`) fires Playwright download event, sha256 == source for every tile; screenshots `e2e-artifacts/stl-STL-AG-0006.png` + `stl-STL-JC-0007.png` (visually confirmed: 4 tiles with names + buttons).

**Gotcha hit (test-side, not a product bug).** Detail-JSON key ≠ upload/download field for bite tiles: detail exposes `stl_byte_scan_file`/`stl_byte_scan_file2` (sic "byte", `cases.ts:440` "API key = byte, column = Bite") while the form field + download whitelist are `stl_bite_scan_file(2)` (sic "bite"). First run: 2 FAILs asserting detail with the form key + 2 false-PASS UI checks (`hasText: undefined` matches any `<p>`). Fixed in script: `FIELDS[]` now carries `detailKey` vs `field` separately, and the UI check fails unless `detailKey` yields a `string` ending `.stl`. Lesson for future e2e: never assert wire keys by symmetry — check `caseDetailJson` mapping (`cases.ts:440-441`) and guard `hasText` against non-string.

**Tested.** `node scripts/e2e-stl-files.mjs` → 45/45 ALL PASSED (rerun stable — idempotent: finds existing cases by `case_id` search, re-updates). Screenshots reviewed. Uncommitted (commit when asked).

---

## 2026-10-23 — STL fixtures moved onto permanent S5 demo cases; suite owns no cases; + date-range tz fix

**Report.** Supersedes the 2026-10-22 (3) setup: the throwaway `STL-AG-0006` / `STL-JC-0007` cases are gone. The 6 OnyxCeph3 STLs now live on the **permanent S5 demo cases** and the e2e suite creates nothing — it only targets seeded rows. Also fixed a real date-filter tz bug found while re-running the backend suite after the reseed.

**Reseed (`portal/backend/prisma/seed-cases-s5.ts`, idempotent).** Wiped 16 stale rows (old STL-*/TRAV* fixtures + previous S5 set), re-inserted the 12 S5 demo cases, attached STLs:
- **S5-001** (`06574306-0f23-42ba-99de-3e2fec94ae83`, Oliver Fischer): 2 tiles — `stl_upper_file` + `stl_lower_file` from `docs/0006-AG_*.stl`
- **S5-002** (`1c5047e7-b387-42da-b675-02a55a2f0530`, Emma Schmidt): 4 tiles — `stl_upper_file`/`stl_lower_file`/`stl_bite_scan_file(2)` from `docs/0007-JC_*.stl`

Stored as fresh `<uuid>.stl` under `storage/<guid>/`; only those 2 dirs contain `.stl` files; all 6 sha256 byte-identical to the docs/ sources. Wire quirk preserved: detail JSON exposes bite tiles as `stl_byte_scan_file(2)` (sic) while upload/download whitelist uses `stl_bite_scan_file(2)` (sic) — script carries `detailKey` vs `field` separately; `hasText` guarded against non-string (undefined matches any `<p>` = false PASS).

**`e2e-stl-files.mjs` rework (45/45 ALL PASSED ×2, idempotent).** No store/create path anymore — finds S5-001/S5-002 by `case_id` search, multipart-POSTs `/update/:guid` with empty scalar body, then: detail key → file on disk → disk sha256 == source → `/api/files/:guid?field=…` download sha256 → UI tiles show stored names → real browser download sha256 → negatives (401 no-token / 404 non-whitelist / 422 `.exe`). Screenshots `e2e-artifacts/stl-S5-001.png` + `stl-S5-002.png`. Manual checks: `/case-detail/06574306-…` (2 tiles) and `/case-detail/1c5047e7-…` (4 tiles); re-upload via `/update-case/<guid>`.

**`e2e-cases.mjs`.** ALL CHECKS PASSED — 12-row pin intact after the reseed.

**Backend date-range tz fix (product bug).** `date_from/date_to=today` filters dropped cases created after 18:59Z on UTC+5 hosts: bare-date `lte.setHours(23,59,59,999)` (local) on a UTC-parsed `Date` closed the window 5h early. Fix: `setUTCHours` in `src/lib/filters.ts` (Carbon bare-date parity). Full write-up: `docs/regression-date-range-local-sethours.md`.

**Tested.** Seed verified via psql (12 live rows, S5-001=2 / S5-002=4 STL fields set, 0 leftover STL-*/TRAV* rows) + storage sha256s; `e2e-stl-files.mjs` 45/45; `e2e-cases.mjs` ALL PASSED; backend `npm test` **135/135** (phase3-parity 8/8 — was 7/8 inside the 18:00–24:00 UTC window before the fix). `dist/` rebuilt. Uncommitted (commit when asked).

---

## 2026-10-23 (2) — Case-detail STL tiles: add in-browser 3D viewer (additive vs Sic)

**Report.** STL tiles showed only filename + download button — the mesh itself was invisible. Added a client-side 3D preview so a planner can inspect the scan before downloading. **Pinned deviation vs Sic original** (Sic has no viewer; names + download only) — additive UI, no Sic strings changed.

**What was added.**
- `portal/dashboard/src/components/StlViewer.tsx` (new): modal viewer. Authenticated fetch (`/api/files/:guid?field=…`, Bearer — FP §12, never `?token=` URLs) → ArrayBuffer → `STLLoader.parse` → mesh centered + auto-scaled to unit box (STL units unknown) → `MeshStandardMaterial` in the app olive accent on app-dark bg → key/fill/ambient lighting → `OrbitControls` (rotate / zoom / pan). Canvas fit via `ResizeObserver`. Full teardown on unmount (geometry, material, renderer, controls, RAF, observer). Escape closes, click-outside closes (matches image-lightbox affordance).
- `three` + `@types/three` added to dashboard deps. **Lazy-loaded via dynamic `import()` only on first "View 3D" click** — three.js never enters the page-load bundle (each demo STL is ~13–20 MiB; no reason to pay the cost until the user asks).
- `CaseDetailPage.tsx`: each `StlTile` gains a **"View 3D"** button next to the existing download button (same `visibleFile`/`gateOn` gate — tile-4 parity bug preserved). Opens `StlViewer` with the D16 dual-resolution path (scalar column via `?field=`).

**Verification.**
- `npx tsc --noEmit` → 0 errors.
- `node scripts/e2e-stl-files.mjs` → **45/45 ALL PASSED** (viewer button is additive; existing name/download/sha256 assertions unaffected).
- Playwright probe (S5-002, Stl Upper File): tiles render → click **View 3D** → modal opens → canvas mounts → mesh renders. Screenshot `e2e-artifacts/stl-viewer-S5-002.png` visually confirmed (upper dental arch, olive on dark, filename + controls hint shown).

**Manual check.** `/case-detail/1c5047e7-b387-42da-b675-02a55a2f0530` (S5-002, 4 tiles) or `/case-detail/06574306-0f23-42ba-99de-3e2fec94ae83` (S5-001, 2 tiles) → any **View 3D** button. Uncommitted (commit when asked).

---

## 2026-10-25 — Dashboard list-page RBAC gating (`has(slug)` control visibility)

**Report.** Every dashboard list page that mutates data now derives button/row-control visibility from the auth context's permission set (`has(slug)`), using slugs **exactly** as seeded in `prisma/seed.ts` / enforced by backend `requirePermission` — no invented slugs. Gating hides controls for users lacking the slug (page still renders, list still loads); it never 403s a list the role is allowed to see.

**What was gated.**
- `CrudListPage.tsx` — new optional `permPrefix` prop: `canView={prefix}-detail`, `canEdit={prefix}-update`, `canDelete={prefix}-delete`, `showCreate={prefix}-store` (omitted prefix = legacy ungated, byte-identical behavior for non-list pages). Row-click-to-detail only when `canView`.
- permPrefix passed by: `UsersListPage` (`users`), `RolesListPage` (`roles`), `PermissionsListPage` (`permissions`), `SubClientsListPage` (`sub-client`), `TeamsListPage` (`teams`).
- `AllCasesPage.tsx` — Create gate `patient-cases-store`; row View/Edit links gated `patient-cases-detail` / `patient-cases-update`.
- `CompletedCasesPage.tsx` — row View gated `patient-cases-detail`.
- `HistoryListPage.tsx` — row View + row-click gated `patient-cases-detail`; plan control gated `case-plans-update`.
- `ApprovalsListPage.tsx` — Create/View/Edit/Delete gated `pending-approvals-store/-detail/-update/-delete`; row-click gated `-detail`.
- `CaseDetailPage.tsx` — assign widget gated `patient-cases-case-assign-to`; plan-tab gate `case-plans-detail`.
- `DashboardLayout.tsx` (sidebar) — Create New Case gated `patient-cases-store`; reset-password item gated `reset-password`.
- Deliberately **ungated**: `/history` route + Notifications list (no seed slug exists — backend route is auth-only; matching parity).

**New negative e2e.** `e2e-cases.mjs` **scenario E** (post_processing role = the only seeded role with `patient-cases-list/detail/update` but **no** `-store`/`-delete`): sees rows, Create New Case hidden, row View+Edit shown, row Delete hidden, no error panel. Login `demo-post@demo.test` (shared suite password).

**Verified.** `npx tsc --noEmit` → 0; `vite build` → ok. E2E vs dev stack (frontend 5174 / backend 4000 / PG 5433): **e2e-cases 201/201** (incl. E 6/6), e2e-approvals 13/13, e2e-history ALL PASS, e2e-layout 84/84, e2e-users 19/19, e2e-footer-order 10/10, e2e-notifications 17/17, e2e-shell 39/39, e2e-role-permissions 23/23, e2e-users-form-ui 32/32, e2e-dashboard 184/184. Untouched surfaces skipped (e2e-api-parity — zero backend edits); `e2e-stl-files` **45/45 ALL PASSED** (run anyway — Phase B loads CaseDetailPage which this task edited; assign/plan-tab gates didn't disturb STL tiles/download). Note: notifications' first run failed 2 checks purely from stale fixture state (start-of-run first row ≠ seed); suite's own end-of-run reseed restored state, re-run green — same class as the known seed-drift playbook, no code change. Uncommitted (commit when asked).

## 2026-10-25 (2) — STL tile-4 download gate parity bug fixed (D11) + Phase C e2e

**Bug.** `CaseDetailPage.tsx` `StlTile` had a `gateOn` escape hatch: tile 4 (`Stl BIte Scan File 2`) was passed `gateOn={stlByteScanFile}` — tile **3's** field. A case with only `stl_bite_scan_file2` uploaded (bite1 absent) therefore showed tile 4's filename but **no download button**, because the gate read a null sibling field. Flagged as a parity bug on 2026-10-16 (FRONTEND-PROMPT §7); fix was approved and closed today.

**Fix.** Removed `gateOn`/`visibleFile` from `StlTile` entirely — each tile now gates its download on `file` (its own field). Tile with null file renders the `—` placeholder with no buttons (unchanged); tile with a file always shows View 3D + Download. Comments updated: both the header note and the inline tile comments now say "intentional deviation vs SIC (D11)" instead of documenting the bug as open. `FRONTEND-PROMPT.md` §7 STL paragraph flipped from "recommend fix" to "FIXED 2026-10-25 (D11) — do NOT reintroduce".

**Why Phase C, not seed:** neither seeded case distinguishes the two gates (S5-001 has neither bite file; S5-002 has both), and `e2e-cases.mjs` hard-pins 12 seed rows — so the suite creates an ephemeral `STL-GATE-${Date.now()}` (unique-per-run — see re-run incident below) via `POST /patient_cases/store` (requires `name` + `case_id`) with ONLY `stl_bite_scan_file2`, asserts:
- detail JSON: `stl_byte_scan_file2` set, `stl_byte_scan_file` null (keys differ from field names — known sic gotcha),
- UI tile 3: `—` placeholder, zero download buttons,
- UI tile 4: stored filename shown, download button present, real browser download sha256 == source file,
- screenshot `e2e-artifacts/stl-gate-parity.png`,
- `finally`-block soft-delete (`DELETE /patient_cases/:guid` → `deletedAt`, row leaves the 12-row list pin) + pre-run cleanup so a crashed run can't leave residue. `STL-` case_id prefix is also wiped by any `seed-cases-s5` re-run.

**Verified.** `npx tsc --noEmit` → 0. `node scripts/e2e-stl-files.mjs` → **55/55 ALL PASSED** (was 45; +10 Phase C checks). Seed untouched: live rows 12/12, 0 live `STL-GATE-*` residue. QA-PARITY-CHECKLIST: D11 register row added + §8 STL tile-gate item ticked. Files: `portal/dashboard/src/pages/CaseDetailPage.tsx`, `portal/dashboard/scripts/e2e-stl-files.mjs`, `docs/QA-PARITY-CHECKLIST.md`, `docs/FRONTEND-PROMPT.md`, this log. Uncommitted (commit when asked).

**Re-run incident (same day) — soft-deleted `caseId` collides with the unique index.** Second suite run failed at Phase C create with **500**: first run's `finally` had soft-deleted `STL-GATE-1`, the pre-run cleanup could not see it (list/`caseFilters` = `deletedAt: null`), and re-`store`ing that id passed `assertUnique` (which also filters `deletedAt: null`, crud.ts:191) only to throw Prisma **P2002** on `caseId @unique` (schema.prisma:179) → 500. Direct probe confirmed the split: active dupe (`S5-001`) → **422** "The case id has already been taken." vs soft-deleted dupe (`STL-GATE-1`) → **500**. **Test-side fix (in scope):** `caseId` is now `STL-GATE-${Date.now()}` (unique per run — a soft-deleted id can never collide) + a pre-run sweep soft-deletes any **live** `STL-GATE-*` residue from crashed runs (keeps the 12-row pin intact; seed's `wipeTarget` `STL-` prefix clears live+deleted residue + storage dirs on re-run). **Open backend issue (NOT fixed — out of scope, flagged only):** `POST /patient_cases/store` returns 500 instead of 422 when the duplicate `caseId` belongs to a **soft-deleted** row (and `GET /check_case_id/:caseId` filters `deletedAt: null` too, so the SPA form would offer an id the store then 500s on). Say the word and I'll make the store duplicate-check include deleted rows (or catch P2002).

## 2026-10-25 (3) — Backend: unique checks span soft-deleted rows (closes (2)'s open issue)

**Issue (flagged in (2)).** `POST /patient_cases/store` returned **500** (Prisma P2002) instead of 422 when the duplicate `caseId` belonged to a **soft-deleted** row; `GET /check_case_id/:caseId` filtered `deletedAt: null` too, so the form probe offered ids the store then 500'd on. Same split existed for `username`/`email` (users router) and every generic-CRUD unique field (roles/permissions/teams/sub-clients).

**Root cause.** DB `@unique` constraints (no partial index — `prisma db push` only, schema.prisma can't express partial indexes) span ALL rows incl. deleted, while the app checks ran `deletedAt: null` → check passed → `create` hit the constraint → P2002 → 500. Check-then-act row-set mismatch.

**Fix (app-side only, zero schema change).** Dropped `deletedAt: null` from all three check sites: `assertUnique` (crud.ts — also covers users router + CRUD update), CRUD `store` inline `uniqueField` copy (separate code path — the new test caught it as 500 on first run), and `check_case_id` (cases.ts:984 — deleted id now `exists: true`). Behavior: any duplicate → **422** "…has already been taken."; probe and store now agree. `cases.ts` store/update already routed through `assertUnique`.

**Tests (new, both failed-then-fixed — red confirmed).** `tests/cases.test.ts`: soft-deleted `caseId` → 422 + `check_case_id` deleted id → exists:true. `tests/crud.test.ts`: soft-deleted role name → 422; soft-deleted user email/username reuse → 422.

**Verified.** Backend `npm test` **137/137**. Live stack (backend 4000 / vite 5174 / PG 5433): `e2e-stl-files` **55/55** (re-run — the original repro), `e2e-users` **19/19**, `e2e-cases` **201/201** (first run 4 countdown-color FAILs = known stale-seed drift, green after `npx tsx prisma/seed-cases-s5.ts`; unrelated to this change). Docs: `docs/regression-unique-check-soft-deleted-rows.md` (incl. lesson: never add `deletedAt: null` to a uniqueness probe — visibility filters ≠ storage constraints) + `FRONTEND-PROMPT.md` §9 uniqueness-contract note. Uncommitted (commit when asked).

## 2026-10-26 — List pages: per-row View links removed; AllCasesPage gains gated Delete; Completed timestamp date-only

**What (user request).** 1) Drop the redundant per-row **View** link from the four list pages that had one (row click + Case Id already reach detail). 2) Add a **Delete** control to `AllCasesPage` (gated on `patient-cases-delete`). 3) Render the Completed-cases timestamp **date-only**.

**Changes.**
- `AllCasesPage.tsx` — removed the row `View` Link; `Edit` stays (now `mr-3`); added `canDelete = has('patient-cases-delete')` + `onDelete` (`ConfirmDialog` → `patientCases.remove(row.guid)` soft-delete → toast → refetch) rendering `<button data-testid="case-delete-{guid}">` (disabled + `…` while in-flight). Header comment rewritten.
- `CompletedCasesPage.tsx` — dropped the `View Case` column (colSpan 5→4); timestamp `fmtKarachi` → `fmtKarachiDate` (date-only). Header + `openCase` comments updated (stale "View link" refs cleared).
- `HistoryListPage.tsx` — dropped the `View History` column (colSpan 5→4). Header comment already current.
- `ApprovalsListPage.tsx` — dropped the per-row `View` link. Header comment already current.
- `e2e-cases.mjs` — scenario A now expects exactly one action link (`Edit` → `/update-case/{guid}`); scenario E asserts View absent. **Fixed a vacuous check:** E's Delete-hidden assertion used `a:has-text("Delete")` but the control is a `<button>` → it passed regardless. Now `button[data-testid^="case-delete-"]`.
- `e2e-approvals.mjs` — detail now reached by clicking `apr-row-{id}` (no View link).

**Verification.** `npx tsc --noEmit` → 0; `vite build` → ok. Backend DELETE `/patient_cases/:guid` (cases.ts:762, gated `patient-cases-delete`) matches `patientCases.remove` — wiring confirmed by read. **Not run:** `e2e-cases` / `e2e-approvals` (backend :4000 down; only PG 5433 listening). Those suites must be green before this is called done. Uncommitted (commit when asked).

**E2e verification (later same day — both suites green, task closed).** Backend came back up; both suites were run and passed: `e2e-approvals` **ALL CHECKS PASSED**, `e2e-cases` **ALL CHECKS PASSED** (run twice — second run proves the new scenario leaves no state behind).

**New: scenario D (positive Delete path)** — the existing coverage was negative only (scenario E: button hidden without the perm). E2e gap found while reviewing my own change: nothing proved the button actually works. Added self-contained scenario in `e2e-cases.mjs` (runs last, after A/B/E):
- Creates an ephemeral case via `POST /api/patient_cases/store` (`caseId = DEL-GATE-${Date.now()}` — timestamp-unique, never collides with the soft-deleted-unique index, same lesson as STL-GATE) with API helpers `apiLogin`/`apiGet`/`apiDelete`/`searchRows`.
- UI as super_admin: search narrows to the row → `Edit` + `button[data-testid="case-delete-{guid}"]` present (positive gate) → dialog message byte-parity `Delete case {id}?` → **confirm-no keeps the row** → confirm-yes → `DELETE → 200` + toast `Case deleted` + list narrows to `cases-empty` → API list no longer returns it (soft-deleted).
- **Residue protection (12-row pin):** `sweepDelResidue()` runs in Main *before* scenario A (a live leftover would break A's exact-count pins) + a `finally`-style cleanup after scenario D itself. Seed untouched — `DEL-GATE-` prefix deliberately not added to `wipeTarget`; the suite owns its junk (soft-deleted leftovers are invisible to lists and id-unique).

**Verified.** `e2e-cases` 2× ALL CHECKS PASSED (D block 10/10 PASS), `e2e-approvals` ALL CHECKS PASSED, live DB: **12** rows `deletedAt IS NULL`, **0** live `DEL-GATE-%` residue. Files: `portal/dashboard/scripts/e2e-cases.mjs` (helpers + scenario D + Main wiring), this log. Uncommitted (commit when asked).

**Follow-up: "My cases" table time dropped (same day, user request).** The earlier date-only change covered Completed cases only; user then asked for the same on `/cases` ("My cases" = AllCasesPage). `AllCasesPage` `Case Created` cell `fmtKarachi` → `fmtKarachiDate` (`ddd, MMM DD YYYY`, no `HH:mm:ss`; cell-only, detail page keeps full timestamp). e2e pin updated in lockstep: scenario A regex `: \d{2}:\d{2}:\d{2}$` suffix removed. **Gotcha hit:** first re-run failed 5× with bucket-order/planner mismatches = known stale-seed drift (MEMORY playbook) — NOT the date change; green after `npx tsx prisma/seed-cases-s5.ts` reseed (also clears leftover `DEL-GATE` soft rows via its wipe). Gates after reseed: `e2e-cases` ALL CHECKS PASSED, `e2e-approvals` ALL CHECKS PASSED, `e2e-layout` ALL CHECKS PASSED, `npx tsc --noEmit` 0. Uncommitted (commit when asked).
