# CasesPortal Blueprint — Canonical Rebuild Specification

**Purpose:** single authoritative rebuild spec for the CasesPortal orthodontic case-management app (casesportal.com), covering screens, API, roles, permissions, and the **19-state case status machine**.

**Provenance:**
- Live recon: `docs/recon/CASESPORTAL-APP.md` (captured 2026-09-30, strictly read-only)
- Bundle static analysis: `main.da2683a6.js` (3,710,010 bytes) — session 2 (2026-10-02)
- **This document supersedes** recon §6 (incomplete: 18 values under a "19 values" heading) and **replaces gotcha G3** (§11.3 below shows tiles and enum are the *same* machine).

**Compliance:** all recon was read-only — authenticated GETs + DOM snapshots + bundle parsing only. No POST/PUT/DELETE, no form submissions, no logout.

---

## 1. Overview

| Layer | Finding |
|---|---|
| Frontend | React SPA (CRA build), single bundle `main.da2683a6.js` |
| Routing | Client-side router, **63 route paths** (§3) |
| Backend | Laravel-style REST API (Laravel paginator envelope, `guard_name`, `guid` UUIDs, soft deletes) |
| Auth | Bearer token in `localStorage.token` |
| Writes | **`POST` only — no `PUT`/`PATCH` anywhere**; updates go to `/…/update/${id}` |
| Domain | Orthodontic / clear-aligner case management (patients, STL scans, treatment plans, QA workflow) |
| RBAC | 7 roles × 80 permission slugs; server-side enforcement, SPA gates UI by slug array |

---

## 2. Actors — 7 roles (canonical)

Confirmed from bundle guards (0 hits for `admin_editor` — a prior note claiming it was **wrong**):

| # | Role slug | Duty (derived from tile guards + transition perms) |
|---|---|---|
| 1 | `super_admin` | Everything — all dashboard tiles, all transitions, admin CRUD |
| 2 | `case_submission` | Case intake — create/list/update cases; sees nearly all tiles |
| 3 | `quality_check` | QA stage — `ready-for-qa`, `reject-planner-case`, `need-case-modification` |
| 4 | `treatment_planner` | Planning stage — `approve-planner-case`, `reject-planner-case` |
| 5 | `post_processing` | File stage — `upload-stl-file`, `upload-container-file`, `*-files-modification` |
| 6 | `client` | Clinic/ortho — submits updates, sees workflow tiles |
| 7 | `sub_client` | Sub-clinic — **mirrors `client`** in every tile guard observed |

**Special user:** username `CAaligner@cco` is hardcoded as an additional gate (status 15/19 transitions and tiles) — effectively a superuser account alongside `super_admin`.

**Notification counters:** `notifications_admin_count` (super_admin), `notifications_case_submission_count` (case_submission). No `notifications` permission exists — notification access is role/user-scoped.

---

## 3. Route map (63 paths)

**Auth / white-label entries (~28 brand logins → same `/login` API):**
`/login`, `/biodentlogin`, `/britealigners-login`, `/cleverlogin`, `/clearart-login`, `/darrenlogin`, `/dencadlogin`, `/drabhisheklogin`, `/invisiblebraces-login`, `/letzesmilealigners-login`, `/luneoaligner-login`, `/mysmartalignlogin`, `/sensetdental-login`, `/smilegenix-login`, `/smiletrue-login`, `/smilezylogin`, `/str8aligners-login`, `/wesmilelogin`, `/akiraaligners`, `/brightark`, `/drclearaligners`, `/dreamaligners`, `/klar`, `/lifeorthodontics`, `/neo3d`, `/orthoveer`, `/secretaligner`

**Core admin:** `/dashboard`, `/users`, `/create-user`, `/edit-user/:id`, `/user-detail/:id`, `/roles`, `/add-role`, `/update-role/:id`, `/role-detail/:id`, `/permissions`, `/add-permission`, `/update-permission/:id`, `/permission-detail/:id`, `/teams`, `/create-team`, `/update-team/:id`, `/team-detail/:id`, `/sub-clients`, `/create-sub-client`, `/update-sub-client/:id`, `/sub-client-detail/:id`, `/notifications`, `/reset-password`

**Case screens:** `/cases/:casestatus?`, `/create-case`, `/update-case/:id`, `/case-detail/:id`, `/case-detail/plan/:id`, `/history`, `/history-detail/:id`, `/completed-cases`

**Approvals:** `/approvals`, `/create-approval`, `/update-approval/:id`, `/approval-detail/:id`

> Route segment `/cases/N` **is the status id** — dashboard tiles link straight into filtered case lists (§7.6).

---

## 4. API contract

### 4.1 Endpoint inventory (55 templates)
See recon §4.1–4.11 for the full method+path tables. Summary groups: auth/user (7), dashboard (1), users (4), roles (4), permissions (4), teams (7), sub-clients (4), patient cases (10), case plans (6), pending approvals (4), notifications (4). Envelope: `{message, data, status}`; lists are Laravel paginators.

### 4.2 Status-change payloads — `POST /patient_cases/update_patient_case_status` (multipart)

**Form A — main "Change Status" selector (case detail):**

| FormData key | Rule |
|---|---|
| `p_case_id` | always (case guid) |
| `case_status` | selected target status id |
| `user_id` | **routed per target status** (see table) |
| `comments` | optional, only when non-empty |

`user_id` routing (variables are component-scoped; exact identity unconfirmed → open Q6):

| Target | 3 | 4,5,6,8 | 7,9,10,11,12,15,18,19 | 13,14 |
|---|---|---|---|---|
| Source var | `x` | `C` | `q` | `S` |
| Side effect | — | — | 15/18/19 also fire `o(id)` | 13/14 also fire `o(id)` |

**Form B — post-processing upload panel (same endpoint):**

| FormData key | Rule |
|---|---|
| `p_case_id` | always |
| `user_id` | always `q` |
| `case_status` | `11` or `12` |
| `comments` | optional |
| `stl_file_by_post_processing` | file (upload) |
| `stl_file_by_post_processing_we_transfer_link` | alternative to file |

### 4.3 GET filter parameters

| Endpoint | Params |
|---|---|
| `/patient_cases` | `status`, `patient_name`, `clinic_name`, `date_from`, `date_to`, `case_type`, `case_completed`, `is_prority_cases` *(sic)*, `is_modification_cases`, `current_page` (+`paginate=yes`) |
| `/cases_histories` | `search`, `case_completed`, `patient_name`, `status`, `clinic_name`, `date_from`, `date_to`, `current_page` |
| `/users` | `search`, `current_page` |
| `/notifications` | `current_page` |

### 4.4 Other write notes
- `POST /patient_cases/case_assign_to` — planner assignment (likely sets status 2 → open Q5)
- `GET /patient_cases/verified_by_client/:guid` — client verification (read-shaped but mutates)
- No `PUT`/`PATCH` anywhere.

---

## 5. Auth & session

| Step | Endpoint | Notes |
|---|---|---|
| Sign in | `POST /login` | token → `localStorage.token` |
| Bootstrap | `GET /user/get_user_from_token` | user + roles + **80 permission slugs** |
| Password | `POST /password/update` **and** `POST /user/password-update` | duplicate endpoints — pick one |
| Profile pic | `POST /user/profile-pic-update` | |

Session payload shape: recon §2 (includes `role_name`, `cases_N_count` counters, `permissions[]`, `roles[]`).

---

## 6. Permissions (80 slugs)

Full catalog: recon §7. Structure: 9 CRUD groups × 5 (45) + patient-cases (6) + teams (6) + sub-client (5) + **workflow (9)** + file/misc (8) + stray `usama` (1) = 80.

**Workflow slugs → what they gate (verified in transition guards):**

| Slug | Gates |
|---|---|
| `ready-for-qa` | status → 3 |
| `need-more-case-info` | status → 4 |
| `update-case-info` | status → 5 |
| `reject-planner-case` | status → 6 |
| `approve-planner-case` | status → 7 |
| `need-case-modification` | status → 8 |
| `approve-case-by-ortho` | status → 9, 10, 15, 19 |
| `case-step-files-modification` | status → 13 |
| `case-container-files-modification` | status → 14 |

**File/misc slugs in workflow:** `upload-stl-file` (→11), `upload-container-file` (→12), `case-complete` (→18).

---

## 7. Status machine (canonical) ★ core section

### 7.1 Canonical enum — 19 states

| id | Canonical label | Notes |
|---|---|---|
| 1 | New Case | intake |
| 2 | In Planning | set via assignment (Q5) |
| 3 | Ready for QA | tile "In Quality Check" |
| 4 | Need More Info | tile "On Hold" |
| 5 | Case updated by ortho | |
| 6 | Rejected By QA | tile "QC Rejected" |
| 7 | Pending Ortho Check | |
| 8 | Need Modifications | tile "Need Case modifications" |
| 9 | Pending Step Files | |
| 10 | Pending Container files | |
| 11 | Stl files ready | |
| 12 | Container files ready | |
| 13 | Need Stl File Modifications | |
| 14 | Need Container File Modifications | |
| 15 | Pending direct printing files | tile "Approved Plan" — vocabulary clash, see 7.2 |
| 16 | Direct printing files ready | no client-side setter; written **out-of-band** (Q1 RESOLVED → 11.4) |
| 17 | Need direct printing files Modifications | **dead value — 0 cases ever, no writer/option/transition** (Q1 RESOLVED → 11.4) |
| 18 | Case completed | |
| 19 | Canceled Case | added to recon §6 in session 3 (was missing from its original capture); present in bundle everywhere |

> Rebuild rule: **one canonical id→label table above**, then per-surface label maps (7.2) as display overrides. Never persist surface labels as state.

### 7.2 Per-surface label vocabularies (5 maps)

**Map T — table ternary** (3 instances, all end `"18"==…?"Case completed":""` — **status 19 → empty string**, bug, Q3 RESOLVED code-verified):
- history-table chain (`e.status`, @3517079): statuses **1–18 exactly as canonical**.
- two sub-header chips (`e.case_status`, @3542803 / @3556287): **1–15 + 18 only** — 16/17/19 → blank.
Value 5 label `Case updated by ortho` in all three. The only client-side 19 label is the update-status toast @2816472 (`"Case cancelled"` / `"Case cancelled By Client"`).

**Map F-A — `/cases` status filter (Select A, 17 options, has `onKeyDown` guard):**
`Select ` (trailing space) + 1–15 (15 = **`Approved Plan`**) + **19 `Canceled Case`** + 18 `Case completed` — **missing 16, 17**.

**Map F-B — `/history` status filter (Select B, 18 options):**
`Select ` + 1–18 (15 = **`Pending direct printing files`**) — **missing 19**.

> No filter in the UI can express all 19 states. Q2 RESOLVED: the 7-option live DOM was **capture truncation** — Select A is static JSX (@2887304), no runtime slicing; full evidence in 11.4.

**Map B — case-detail status badge (`oB` map):**
1–15 + 18 + 19; **missing 16, 17** → renders `undefined` (Q3). Case-caps quirk: 5 = `Case Updated by Ortho`, 15 = `Approve Plan`, 19 = `Case Canceled` (one word).

**Map TILE — dashboard tiles:** see 7.6 (17 tiles).

### 7.3 Transition guard matrix (case-detail "Change Status" select)

Option is rendered only when guard passes (`m.status` = current, `P` = permission array, `l` = role, `o.username`):

| → status | Option label (sic, verbatim) | Guard |
|---|---|---|
| 3 | `Ready For QA` | status ∉ {3,4,18} ∧ perm `ready-for-qa` |
| 4 | `Need More Info` | status ∉ {3,4,18} ∧ perm `need-more-case-info` |
| 5 | `Update case` | status = 4 ∧ perm `update-case-info` |
| 6 | `Reject Planner Case` | status = 3 ∧ perm `reject-planner-case` |
| 7 | `Approve Treatement plan` | status = 3 ∧ perm `approve-planner-case` |
| 8 | `Need Modifications` | status = 7 ∧ perm `need-case-modification` |
| 9 | ` Need Step Files` (leading space) | (status = 7 ∧ perm `approve-case-by-ortho`) ∨ (status = 15 ∧ perm `approve-case-by-ortho` ∧ username = `CAaligner@cco`) |
| 10 | `Need Container Files` | status = 7 ∧ perm `approve-case-by-ortho` |
| 13 | `Need Stl Files Modification ` (trailing space) | status = 11 ∧ perm `case-step-files-modification` |
| 14 | ` Need Continer Files Modification` (leading space, sic) | status = 12 ∧ perm `case-container-files-modification` |
| 15 | `Approve Plan` | status = 7 ∧ perm `approve-case-by-ortho` ∧ username = `CAaligner@cco` |
| 18 | `Complete Case` | status ∈ {11,12,16} ∧ perm `case-complete` |
| 19 | `Cancel Case` | status = 7 ∧ perm `approve-case-by-ortho` ∧ username = `CAaligner@cco` |

**Post-processing panel select** (separate form, §4.2 Form B):

| → status | Label | Guard |
|---|---|---|
| 11 | `Ready Stl Files` | perm `upload-stl-file` ∧ status ∈ {9,13} |
| 12 | `Ready Container Files` | perm `upload-container-file` ∧ status ∈ {10,14} |

Notes: no option for 1, 2, 16, 17 (Q1/Q5). If role ∉ {client, sub_client} and planner unassigned → message `Case is not assigned yet to any planner`.

**Branch rule (live-verified, session 3):** case-detail renders Form A (`Update Case Status` select) when `status ∉ {9..15} ∨ role ∉ {post_processing, super_admin}`; otherwise it renders the read-only badge (`Case Status : <oB label>`) + upload panel + Form B select (empty when Form B guards fail). Verified: super_admin on a status-15 case → upload view with empty select; a status-16 case → Form A showing exactly `Ready For QA / Need More Info / Complete Case`.

### 7.4 History events — client-side `V(short, long, userId)` helper (11 events)

Fired in submit handlers alongside `updateCaseStatus`; `long` lands in the history comment stream (rendered `dangerouslySetInnerHTML`):

| Status | Short | Event text (verbatim) | User var |
|---|---|---|---|
| 5 | Case updated | Case Updated by Ortho | C |
| 8 | Need Modifications | Need Case Modifications by Client | C |
| 9 | Pending Step files | Client Asked for Step files | q |
| 10 | Pending Container files | Client Asked for Container files | q |
| 13 | Need Stl files modifications | Client Asked for Stl files modifications | S |
| 14 | Need Container Files modifications | Client Asked for Container Files modifications | S |
| 18 | Case completed | Case completed By Client | q |
| 19 | Case cancelled | Case cancelled By Client | q |
| 11 | STL FIles Ready (sic) | STL Files Ready by Post processing department | q |
| 12 | Container Files Ready | Container Files Ready by Post processing department | q |
| 16 | Direct Priniting Files Ready (sic) | Direct Prinitin[g] Files Ready by Post processing department | q |

**Not fired client-side for 3, 4, 6, 7, 15** → history rows written server-side (Q4 RESOLVED).

**Timeline render (session 3):** the case-detail "Case history" section renders each `case_status_users` row as `oB[case_status]` label + `user_detail` Name/Role + `created_at` + a **hardcoded per-status suffix** from the bundle ("Plan Approved", "Submitted case for ortho check", "Case is assigned to <planner>", …) + `.map()` of `cases_status_users_comments[]` (rich-text comment rows). A row exists for status 15 (id 209368) with no client `V()` call → **the server writes `case_status_users` on every `update_patient_case_status` POST**; `V()` only feeds the comment stream.

### 7.5 State flow (guards as edges)

```
             ┌──────────────────────────────────────────────────────────┐
             │                     (intake)                            │
  1 New Case ──assign (Q5)──▶ 2 In Planning                            │
     │                                                           
     ├──(perm ready-for-qa, status∉{3,4,18})──▶ 3 Ready for QA ──(approve-planner, status=3)──▶ 7 Pending Ortho Check
     └──(perm need-more-case-info)──▶ 4 Need More Info ──(update-case-info, status=4)──▶ 5 Case updated by ortho
                                                                  │
                    3 ──(reject-planner-case)──▶ 6 Rejected By QA │
                    3 ──◀──────────────────────────────────────────┘ (5→3 via ready-for-qa; 5→4 via need-more-case-info)
     from 7 (status=7 gate):
     ├─(need-case-modification)──▶ 8 Need Modifications ──(3/4 edges)──▶ back to 3 or 4
     ├─(approve-case-by-ortho)───▶ 9 Pending Step Files
     ├─(approve-case-by-ortho)───▶ 10 Pending Container files
     ├─(approve-case-by-ortho ∧ CAaligner@cco)──▶ 15 Approved Plan ──(15→9, same gate)──▶ 9
     └─(approve-case-by-ortho ∧ CAaligner@cco)──▶ 19 Canceled Case   [terminal]
     from 9  (perm upload-stl-file, status∈{9,13})──▶ 11 Stl files ready
     from 10 (perm upload-container-file, status∈{10,14})──▶ 12 Container files ready
     11 ──(case-step-files-modification)──▶ 13 ──(upload-stl-file)──▶ 11   [loop]
     12 ──(case-container-files-modification)──▶ 14 ──(upload-container-file)──▶ 12   [loop]
     11 | 12 | 16 ──(case-complete)──▶ 18 Case completed   [terminal]
      16 Direct printing files ready ── entry out-of-band (observed 15→16, cluster 2026-05-14→16)
                                  ──▶ 3 ready-for-qa · 4 need-more-case-info · 18 case-complete (live-verified)
      17 Need direct printing files Modifications ── dead value (0 cases, no writer) → never on any edge
```

### 7.6 Dashboard tiles — status ↔ route ↔ roles

Each tile: `to="/cases/N"`, count = `cases_N_count`, share = `count/cases_count*100` (2 decimals), icon `go` if share ≥ 50 % else `Oo`. Feed: `GET /admin/dashboard`.

| Tile label (verbatim) | Route | id | Counter | Visible to roles |
|---|---|---|---|---|
| ` All cases ` | `/cases/` | — | `cases_count` | super_admin, case_submission |
| `New Cases ` | `/cases/1` | 1 | `cases_1_count` | **unguarded (all roles)** |
| `In Planning ` | `/cases/2` | 2 | `cases_2_count` | super_admin, client, sub_client, case_submission |
| `In Quality Check ` | `/cases/3` | 3 | `cases_3_count` | super_admin, case_submission, quality_check, treatment_planner |
| `QC Rejected  ` | `/cases/6` | 6 | `cases_6_count` | super_admin, treatment_planner, quality_check |
| `On Hold ` | `/cases/4` | 4 | `cases_4_count` | super_admin, case_submission, treatment_planner, client, sub_client |
| `Pending Ortho Check` | `/cases/7` | 7 | `cases_7_count` | super_admin, case_submission, quality_check, client, sub_client |
| `Need Case modifications ` | `/cases/8` | 8 | `cases_8_count` | super_admin, case_submission, treatment_planner, quality_check, client, sub_client |
| `Step-Files Ready` | `/cases/11` | 11 | `cases_11_count` | super_admin, case_submission, post_processing, client, sub_client |
| `Pending Container files` | `/cases/10` | 10 | `cases_10_count` | (post group) |
| `Approved Plan` | `/cases/15` | 15 | `cases_15_count` | super_admin **or** username = `CAaligner@cco` |
| `Canceled Case` | `/cases/19` | 19 | `cases_19_count` | super_admin **or** username = `CAaligner@cco` |
| `Container Files Ready` | `/cases/12` | 12 | `cases_12_count` | (post group) |
| `Direct printing files ready` | `/cases/16` | 16 | `cases_16_count` | (post group) |
| `Pending Step files` | `/cases/9` | 9 | `cases_9_count` | (post group) |
| `Need Stl File Modification` | `/cases/13` | 13 | `cases_13_count` | (post group) |
| `Need Container File Modifications` | `/cases/14` | 14 | `cases_14_count` | (post group) |

post group = super_admin, case_submission, post_processing, client, sub_client.
**No tiles for 5, 17, 18.**

---

## 8. Case create / update form
Recon §8 (field table) is authoritative — no changes from session 2. Endpoints: `POST /patient_cases/store`, `POST /patient_cases/update/:guid`, `GET /check_case_id/:caseId`.

---

## 9. Screen inventory (from live DOM)
Recon §3.3 is authoritative: `/cases` (filter toolbar + `All cases / Urgent / Cases Modifications / Need More Info / Updated By Ortho` quick filters), `/history` (full-enum status select), `/users`, `/roles`, `/permissions`, `/teams`, `/sub-clients`, `/completed-cases`, `/case-detail` (section order + countdown + assign planner), dashboard = tile board (no headings/table — pure divs), sidebar nav (recon §3.1), account line `Sawera Mukhtar (super_admin)` + badge `74199`.

---

## 10. ERD
Recon §9 stands unchanged:

```
User ──< UserTeam >── Team
User ──< UserRole >── Role ──< RolePermission >── Permission (80)
User ──< Notification
User (client) ──< SubClient
SubClient ──< PatientCase
PatientCase ──< Image | Xray | Pdf | CasePlan | CaseStatusUser
PatientCase ──> planner_id / qa_id / post_processing_id → User
CasePlan ──< Simulation
PendingApproval ──> PatientCase
```

`CaseStatusUser` rows carry `case_status` + `cases_status_users_comments` (history timeline source; rows rendered with the Map-T ternary + comment HTML).

---

## 11. Gotchas & open questions

### 11.1 Retained from recon §10 (items 1–11)
1 no PUT/PATCH · 2 duplicate password endpoints · 3 two case-plan update paths (`/case_plans/update/:id` + `/case_plans/upload/:id`, permission `case-plan-update`) · 4 `/cases` vs `/history` filter enum mismatch → resolved in 7.2 · 5 sic strings load-bearing · 6 white-label logins · 7 `usama` dead permission · 8 dashboard counts server-side · 9 "two status vocabularies" (recon self-labels this **G3**) → **superseded by 11.3** · 10 teams header quirk · 11 badge `74199` unexplained.

### 11.2 New gotchas (session 2)
1. **Sic/verbatim labels are contract:** `Approve Treatement plan`, `Need Continer Files Modification`, ` Need Step Files`, `Need Stl Files Modification `, `STL FIles Ready`, `Direct Priniting Files Ready`, `Select ` (trailing space) — copy exactly if pixel-parity matters.
2. **`CAaligner@cco` hardcoded** in 3 transitions + 2 tiles — decide: replicate as named superuser, or replace with a permission.
3. **Label collisions for id 15** (`Approved Plan` vs `Pending direct printing files` vs `Approve Plan`) and 4 (`Need More Info` vs tile `On Hold`) — surfaces disagree by design; keep ids canonical.
4. **Table ternary quirk:** status 19 renders `""` in Map-T tables (no `Canceled Case` text).
5. **oB badge gap:** statuses 16/17 render `undefined` on case detail.

### 11.3 G3 RESOLVED (recon §10 item 9) — tiles and enum are the same machine
Tiles link to `/cases/N`; every "mismatch" label is an alias of one id:

| Recon G3 row | Resolution |
|---|---|
| On Hold | = status **4** (`Need More Info`) |
| Approved Plan | = status **15** (`Pending direct printing files`) |
| Canceled Case | = status **19** (was *missing entirely* from recon §6) |
| In Quality Check | = 3 · QC Rejected = 6 · Step-Files Ready = 11 · all others exact |

### 11.4 Question register — session 3 resolution (2026-10-06)
- **Q1 RESOLVED:** status **16** is set **out-of-band** (backend/admin — SPA has zero `"16"===`/JSON writer matches; entry path 15→16 observed as a cluster 2026-05-14→16). Its client-side exits are live: from 16 the Form A select shows exactly `Ready For QA (3) / Need More Info (4) / Complete Case (18)` — verified on a real 16-case. Status **17 is a dead value:** 0 current cases, 0 in 14 sampled histories, no writer, no option, no transition — only references are the `/history` filter and a client "under process" list.
- **Q2 RESOLVED (2026-10-09, bundle static analysis):** Select A (@2887304) is **static JSX** — children: `Select ` + 1–14 + role-gated **15 `Approved Plan`** + role-gated **19 `Canceled Case`** + 18. Gate: `role_name==="super_admin" || username==="CAaligner@cco"` else `""`. Super-admin → **18 children (17 status options)**; other roles lose 15/19. No runtime slicing → prior 7-option live capture = **snapshot truncation artifact**.
- **Q3 RESOLVED code-verified (2026-10-09):** `oB` extracted verbatim (keys 1–15 + 18 + 19; 16/17 missing → blank render observed live on the 16-case). All three Map-T chains (@3517079 `e.status` 1–18; @3542803/@3556287 `e.case_status` 1–15+18) end `"18"==…?"Case completed":""` — **19 falls through to `""` in every display chain**; only 19-label client-side is the update-status toast @2816472. *Live status-19 case inspection still pending (no 19-case seen / no creds this session).*
- **Q4 RESOLVED:** `case_status_users` rows are written **server-side** on the `update_patient_case_status` POST (row exists for status 15 without any client `V()`); `V()` (11 statuses) only appends `cases_status_users_comments` text.
- **Q5 STRONG INFERENCE (unverified — needs a write action):** `case_assign_to` sets status 2 — history shows an "In Planning" row created with comment "Case is assigned to <planner>".
- **Q6 INFERRED (from notification texts, not proven):** `x` = QA target (3), `C` = planner (4,5,6,8), `q` = client (7,9,10,11,12,15,18,19), `S` = post-processing (13,14).

---

## 12. Methodology & compliance
Recon §11 stands: route/endpoint extraction from bundle regexes; permissions from `GET /permissions`; schemas from authenticated GETs; DOM snapshots after 11 s; **zero write actions**. Session 2 added static analysis of transition guards, filter selects, tile guards, payload construction, and the `V()` helper — all from the bundle file, no network mutations. Session 3 (2026-10-06) added GET-only API probes with a live Bearer token (writer enumeration, 16/17 data-usage counts, `case_status_users` schema), live DOM branch verification (status-15 and status-16 cases), and verbatim extraction of the `oB` label map — still zero write actions.

*Generated 2026-10-02 · single-source-of-truth for the ClearAlignersHub rebuild. If recon and this blueprint disagree, this blueprint wins.*
