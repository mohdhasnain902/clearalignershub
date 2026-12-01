# ClearAlignersHub — Architecture

**Status:** build spec · **Supersedes:** nothing (companion to `CASESPORTAL-BLUEPRINT.md`, which remains the functional spec) · **Last updated:** 2026-11-02
**Sources of truth:** blueprint (screens/status machine/API behavior) → this doc (how we build it) → `DATA-MODEL.md` (schema) → `FRONTEND-PROMPT.md` (UI build brief) → `QA-PARITY-CHECKLIST.md` (verification).

---

## 1. Goal & scope (v1)

Full functional parity with casesportal.com for the ClearAlignersHub deployment:

- 7 roles × 80 permission slugs, server-enforced
- 19-state case status machine (one canonical enum + per-surface label maps)
- 55 API endpoint templates (Laravel-style envelope + POST-only writes)
- All non-white-label screens: dashboard, cases, case detail, history, approvals, and full admin CRUD (users/roles/permissions/teams/sub-clients/notifications)

**Explicitly out of scope v1:** the ~28 white-label brand login routes (single `/login` only — decided), and any casesportal-only data migration (old demo data is deleted, fresh demo seed ships at the end).

---

## 2. Repository layout

```
clearalignershub/
├── frontend/                  # static marketing site (unchanged, untouched)
├── docs/
│   ├── CASESPORTAL-BLUEPRINT.md   # functional spec (canonical)
│   ├── ARCHITECTURE.md            # this file
│   ├── DATA-MODEL.md
│   ├── FRONTEND-PROMPT.md
│   └── QA-PARITY-CHECKLIST.md
└── portal/
    ├── backend/               # Express + TypeScript + Prisma
    │   ├── prisma/schema.prisma
    │   ├── prisma/seed.ts
    │   ├── src/
    │   │   ├── index.ts           # app bootstrap
    │   │   ├── middleware/        # auth, rbac, errorHandler
    │   │   ├── routes/            # one file per resource group
    │   │   └── utils/
    │   └── storage/               # local file uploads (gitignored)
    └── dashboard/             # React 18 + Vite + TS + Tailwind SPA
        └── src/
            ├── api/           # HTTP client + endpoint functions
            ├── context/       # AuthContext (token, user, permissions)
            ├── pages/         # one file per route screen
            └── status/        # canonical enum + 5 label maps + guards
```

`portal/landing/` (old marketing copy) and `portal/src/` (duplicate layout if present) are dead weight — ignore; `frontend/` is the marketing site.

---

## 3. Stack (locked — keep what's already in the repo)

| Layer | Choice | Notes |
|---|---|---|
| API | Express 4 + TypeScript | already `portal/backend` |
| ORM | Prisma 5 + PostgreSQL | |
| Validation | zod | already a dependency |
| Auth | JWT (`jsonwebtoken`) + bcryptjs | bearer, not cookies — see §4 |
| Uploads | multer → local disk | decided: local-disk storage, no S3 v1 |
| SPA | React 18 + Vite + TS + Tailwind | already `portal/dashboard` |
| Deploy | Docker Compose (Postgres + API + dashboard) | on the user's VPS |

Old demo schema (`Case`, `CaseFile`, `Conversation`, `Message`, 3-role `User`) and old seeds are **replaced wholesale** by `DATA-MODEL.md` — no migration of old demo rows (decided: delete demo data).

---

## 4. Auth & session (parity with blueprint §5)

1. `POST /login` → `{ token }` → stored in `localStorage.token`, sent as `Authorization: Bearer <t>` (matches original; the current cookie-based auth in `backend/src` is replaced).
2. `GET /user/get_user_from_token` bootstraps: user object + `roles[]` + `permissions[]` (80 slugs) + `cases_N_count` counters + `role_name`.
3. Password change: implement **one** endpoint — `POST /password/update`; keep `/user/password-update` as an alias route for parity (blueprint: "pick one" — we serve both paths to the same handler, cost is ~3 lines). **On success we clear `localStorage.token` and force a re-login** (deviation D9). *Original behavior observed in the bundle:* the SPA navigates to `/login` after a successful password POST but does **not** clear the stored token — the old JWT remains valid for its remaining TTL. We treat that as a session-hygiene bug and close it; document as D9.
4. Token TTL: 7d refresh-less for v1 (original behavior unknown; simplest that works). Wrong/missing token → 401 with envelope.
5. **Login rate-limit (deviation D8, new hardening):** ≥5 rapid failed `POST /login` attempts from the same source within a short window (e.g. 5 failures / 5 min) → `429` with the standard envelope `{ message, data, status }`. The original had no visible rate-limit; we add one because credential-stuffing on a clinical portal is unacceptable. Frontend surfaces the 429 `message` on the login form like any other error toast.

**AuthContext contract (frontend):** `token`, `user`, `permissions: Set<string>`, `has(slug)`, `logout()`. Route guard: `ProtectedRoute` requires token; admin routes additionally require the relevant `*-list` slug.

---

## 5. API conventions (parity with blueprint §4)

Non-negotiable, because the frontend prompt and QA checklist assume them:

- **Envelope:** every response `{ message: string, data: …, status: number }`.
- **Lists:** Laravel paginator shape (`current_page, data, first_page_url, from, last_page, last_page_url, links, next_page_url, path, per_page, prev_page_url, to, total`). Implement once in `utils/paginate.ts`, reuse everywhere.
- **Writes are POST-only.** Create → `POST /<resource>/store`, update → `POST /<resource>/update/:guid|id`, delete → `DELETE /<resource>/:id`, detail+delete share path `GET /<resource>/:id`.
- **IDs:** entities carry both numeric `id` and `guid` (UUID v4). Public/URL identifiers are `guid`; internal FKs may use `id`. (Prisma: `id Int @id @default(autoincrement())` + `guid String @unique @default(uuid())`.)
- **Soft deletes** (`deleted_at`) on core entities — parity with recon.
- **Status change:** single endpoint `POST /patient_cases/update_patient_case_status` (multipart, Form A + Form B — blueprint §4.2), plus `POST /patient_cases/case_assign_to`.
  - `GET /patient_cases/verified_by_client/:guid` — **dead endpoint (0 frontend callers in the shipped bundle).** The original API surface lists it, but no screen in the SPA ever invokes it. Decision: implement it as an **inert stub** (route exists, returns the envelope, reads `verified_by_client` if present, but nothing in our dashboard calls it either) rather than omitting the path — keeps the 55-template inventory intact and avoids a future "why is this route missing" chase. Marked dead in the QA API inventory smoke pass (expect no frontend traffic to it).
- **Filters:** exact query params from blueprint §4.3, including sic `is_prority_cases`.

---

## 6. Status machine (blueprint §7 — the core)

**Single source of truth lives in the backend** (`src/status/machine.ts`):

```ts
STATUS: 1..19                     // canonical enum (labels = blueprint 7.1)
TRANSITIONS: [{ from, to, permission, requireUsername?, sideEffect? }]
```

- The API **validates every status change** against the guard matrix (blueprint §7.3) server-side: check current status, required permission from the actor's slug array, and username gates. Reject with 403 envelope otherwise. The frontend guard matrix is a **UX mirror**, never the only check.
- `user_id` routing on status change implements **Q6 inference as spec**: target 3 → QA user; 4,5,6,8 → planner; 7,9,10,11,12,15,18,19 → client; 13,14 → post-processing (blueprint §11.4 Q6). Resolve the target user by role pointer on the case (`qa_id`/`planner_id`/`client_id`/`post_processing_id`) and write `CaseStatusUser.user_id`.
- `case_assign_to` sets **status 2** with history comment `Case is assigned to <planner>` (**Q5 inference as spec**).
- **Every** `update_patient_case_status` POST writes a `CaseStatusUser` row server-side (Q4); the client `V()` texts (blueprint §7.4, 11 verbatim strings) become `cases_status_users_comments` rows appended for those 11 statuses.
- **Status 16:** no client-side writer (out-of-band, Q1). Decision: implement a server-side admin path — `super_admin` may submit Form A transition **15 → 16** (the observed out-of-band entry), otherwise 16 behaves exactly as live (exits 3/4/18). Status **17**: kept in enum and `/history` filter for parity, but **no writer, no transition** (dead value, per Q1).

**Frontend never derives state** — it reads `case.status` (id) and renders via the 5 label maps; surface labels are never persisted (blueprint rebuild rule §7.1).

---

## 7. Authorization model

- Middleware: `authenticate` (JWT) → `requirePermission(slug)` / `requireRole(slug)` (existing `middleware/rbac.ts`, extended).
- Two check classes (blueprint §2):
  - **permission-gated** — transitions, CRUD actions, list screens (`users-list`, `patient-cases-list`, …).
  - **role-gated** — dashboard tile visibility (7.6 table) and notifications (`notifications_admin_count` for super_admin, `notifications_case_submission_count` for case_submission). No `notifications` permission exists — don't invent one.
- **`CAaligner@cco` hardcoded superuser (blueprint §11.2 gotcha 2) — decided:** do **not** replicate the named account. Replace `username === "CAaligner@cco"` gates (transitions 9/15/19, tiles 15/19) with `super_admin` role checks only. Documented as intentional deviation D1 in QA checklist; behavior for the roles we ship is equivalent (a dedicated permission would be dead weight since no non-super_admin role should reach 15/19 in our org).

---

## 8. File storage

- Local disk: `portal/backend/storage/<caseGuid>/…` (multer, filename = UUID + sanitized ext), path persisted on the entity (`stl_upper_file`, `images.file_name`, …).
- Serve via authenticated `GET /files/:guid`-style route (never static-expose the directory) — token required so unlinked files aren't public.
- Docker: named volume `uploads` mounted at `/app/storage`.
- Upload limits: STL/ZIP/PDF/image allow-list; cap 200 MB (STL archives are large).

---

## 9. Deployment (Docker Compose, user's VPS)

```yaml
services:
  db:       postgres:16 + volume
  api:      portal/backend  (PORT 4000, DATABASE_URL, JWT_SECRET, STORAGE_DIR)
  web:      portal/dashboard (build → nginx, /api reverse-proxy to api)
```

- `.env` per service; `.env.example` committed; real `.env` git-ignored (already).
- Dashboard nginx proxies `/api/*` → `api:4000` so the SPA calls relative `/api` in prod; Vite dev proxy mirrors it in dev.
- TLS via existing VPS reverse proxy (Caddy/nginx) terminating outside Compose — out of scope here.

---

## 10. Environment matrix

| Var | Where | Dev | Prod |
|---|---|---|---|
| `DATABASE_URL` | api | `postgresql://…@localhost:5432/clearalignershub` | `postgresql://…@db:5432/clearalignershub` |
| `JWT_SECRET` | api | dev literal | random 64-byte |
| `PORT` | api | 4000 | 4000 |
| `STORAGE_DIR` | api | `./storage` | `/app/storage` |
| `VITE_API_BASE` | dashboard | `/api` (vite proxy) | `/api` (nginx) |

---

## 11. Implementation phases (each phase = plan → code → tests → document)

1. **Schema + seed** — `DATA-MODEL.md` Prisma schema, migrate, permissions/roles seed (80 + 7), delete old demo models/seed.
2. **Auth + session** — login, bootstrap, password, profile-pic; bearer middleware.
3. **Status machine module** — enum, guards, transition service, `CaseStatusUser` writer + comment events (Q4/Q6).
4. **Resource APIs** — the 55 endpoint templates (auth 7, dashboard 1, users 4, roles 4, permissions 4, teams 7, sub-clients 4, cases 10, plans 6, approvals 4, notifications 4) + paginator + filters.
5. **Dashboard SPA** — `FRONTEND-PROMPT.md`: layout/sidebar, tile board, cases list, case detail (Form A/B branch, timeline), history, admin CRUD, notifications.
6. **QA** — execute `QA-PARITY-CHECKLIST.md` (automated API tests + manual threat-model pass).
7. **Demo seed + deploy** — few realistic demo cases across statuses, Docker Compose up on VPS.
8. **Docs + graphify** — update blueprint cross-refs if implementation discoveries arise; graphify graph.

---

## 12. Deviations from casesportal (complete, intentional list)

| ID | Deviation | Rationale |
|---|---|---|
| D1 | `CAaligner@cco` hardcoded gates → `super_admin` only | named superuser account is not part of our org; blueprint §11.2 asks us to decide |
| D2 | Single `/login`, 28 white-label routes dropped | decided |
| D3 | Status 16 given a real setter (`super_admin`, 15→16) | original wrote it out-of-band with no reachable writer; we surface it (Q1) |
| D4 | One password endpoint primary, second as alias | blueprint §11.1 #2 "pick one" |
| D5 | Local disk instead of S3 | decided |
| D6 | No `usama` permission behavior (slug kept for 80-count parity, no gating) | dead slug, recon §7 |
| D7 | Old demo schema/seed deleted | decided |
| D8 | Login rate-limit (≥5 rapid failures → 429) | new hardening; original had none — credential-stuffing risk on a clinical portal |
| D9 | Password change clears `localStorage.token` (original redirected to `/login` but left the JWT valid) | session-hygiene fix; bundle verified the token was not cleared |
| D10 | `/case-detail/plan/:id` properly gated on `case-plans-detail` | original route gate was a comma-operator bug — `(perm.includes("case-plan-update"), jsx(VR))` evaluates the check and discards it, so the page always rendered for any authed user; we gate correctly |
| D12 | `nB({caseId})` slot = our CasePlanEditor | bundle decode 2026-10-22: `nB` IS the case-plan editor (case_plans map + "plans" tab + ipr/text_notes/sim-link form); not a separate checklist widget — parity |
| D13 | Styled ConfirmDialog replaces 4 `window.confirm` sites | messages byte-identical to original strings; modal is testable (confirm-yes/confirm-no) — native dialog was an e2e blind spot |

Everything else — statuses, labels (sic), guards, filters, envelopes, permission slugs, tile table — is byte-faithful to the blueprint.

---

## 13. Deployment — Docker Compose (production ready)

All services are containerized and can be started with a single command. See `DOCKER-README.md` and `QUICKSTART.md` for full instructions.

### Files added:
| File | Purpose |
|------|---------|
| `docker-compose.yml` | Orchestrates PostgreSQL, Backend API, Dashboard, Landing Page, Nginx reverse proxy |
| `Dockerfile.backend` | Multi-stage build for Express/TypeScript + Prisma backend |
| `Dockerfile.dashboard` | Multi-stage build for React/Vite dashboard + Nginx |
| `Dockerfile.landing` | Build for React/Vite landing page + Nginx |
| `portal/backend/docker-entrypoint.sh` | Auto-runs Prisma migrations (`db push`) + seed (`db seed`) on startup |
| `nginx/nginx.conf` | Reverse proxy config |
| `portal/dashboard/nginx.conf` | Dashboard Nginx config with API proxy |
| `start.sh` | One-command startup script (Unix/Mac) |
| `start-windows.ps1` | Windows PowerShell startup script |
| `start-windows-auto.ps1` | Auto-download from GitHub + run Windows PowerShell startup script |
| `.env.docker.example` | Environment variables template (copy to `.env`) |

### Service ports:
| Service | Internal Port | Exposed Port |
|---------|---------------|--------------|
| PostgreSQL | 5432 | 5432 |
| Backend API | 4000 | 4000 |
| Dashboard | 80 | 80 |
| Landing Page | 80 | 81 |
| Nginx Reverse Proxy | 80 | 80 |

### Startup:
```bash
cp .env.docker.example .env   # replace every CHANGE_ME
./start.sh          # Unix/Mac
./start-windows.ps1 # Windows PowerShell
```

---

## 14. Frontend fixes applied

| Issue | Fix |
|-------|-----|
| Case Doctor — free text input | Changed to dropdown with pre-populated doctor names |
| Case Category — free text input | Changed to dropdown (Aligner, Retainer, Clear Aligner, Night Guard) |
| Case Priority — free text input | Changed to dropdown (Urgent, Modification, High, Medium, Low) |
| Start Date/Time — text input | Changed to `datetime-local` input |
| Expected Time — text input | Changed to number input (0.5–168 hours, step 0.5) |

## 15. Bug fixes applied

| ID | Issue | Fix |
|----|-------|-----|
| F1 | Status update required comments — `userComments.filter()` threw on `undefined` | Added `userComments ?? []` default value in `statusMachine.ts` |
| F2 | Case status transitions blocked between 3↔4 | Changed `notFrom` arrays: status 3 → `[3, 18]`, status 4 → `[4, 18]` |
| F3 | SPA 401 handler didn't clear token | Added token clear + redirect to `/login` on 401 response |

## 16. Playwright E2E tests (10/10 passing)

File: `portal/dashboard/tests/e2e-integration.test.ts`

Tests cover:
- Authentication (planner login, client login, invalid credentials)
- Dashboard (tile visibility, navigation, client dashboard)
- Cases (create with all fields, status transition, quick filters)
- Case assignment (planner assignment)

Test credentials:
- `demo-planner@demo.test` / `E2eShellPass123!` (treatment_planner)
- `demo-client@demo.test` / `E2eShellPass123!` (client)

---

## 17. Deviations from casesportal (complete, intentional list)
