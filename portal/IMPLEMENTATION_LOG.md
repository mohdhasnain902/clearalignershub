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
