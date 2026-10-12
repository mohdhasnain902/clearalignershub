# CasesPortal — Application Documentation

**Site:** https://casesportal.com — page title `Dental Management`
**API base:** `https://api.casesportal.com/api`
**Captured:** 2026-09-30 · **Mode:** strictly read-only (navigation, DOM inspection, authenticated `GET` requests only — no form submissions, no mutations, no logout)

---

## 1. Overview

| Layer | Finding |
|---|---|
| Frontend | React SPA (Create React App build). Single bundle `main.da2683a6.js`, **3,710,010 bytes** |
| Routing | Client-side router; **63 route paths** registered (extracted from bundle `path:` literals) |
| Backend | Laravel-style REST API (Laravel paginator envelope, `guard_name` on roles/permissions, `guid` UUID columns, `created_at`/`updated_at`/`deleted_at` soft-delete columns) |
| Auth | Bearer token in `localStorage` under key `token`; sent as `Authorization: Bearer <token>` |
| Domain product | Orthodontic / clear-aligner case management (patients, STL scans, treatment plans, QA workflow) |

**Key structural facts**

- Updates are implemented as **`POST` to `/…/update/${id}`** — there is **no `PUT`/`PATCH` anywhere** in the bundle.
- Detail + delete share a path: **`GET /…/${id}`** and **`DELETE /…/${id}`**.
- All list endpoints are Laravel-paginated (`current_page`, `per_page`, `total`, …).
- Permission enforcement is server-side; the SPA receives an array of **80 permission slugs** on session bootstrap and gates UI by them.

---

## 2. Authentication & session

| Step | Endpoint | Method | Notes |
|---|---|---|---|
| Sign in | `/login` | POST | Returns token; SPA stores it in `localStorage.token` |
| Bootstrap | `/user/get_user_from_token` | GET | Full current user + roles + **80 permission slugs** |
| Change password | `/password/update` | POST | Two parallel endpoints exist |
| Change password (alt) | `/user/password-update` | POST | Same feature, second route |
| Profile picture | `/user/profile-pic-update` | POST | |
| Reset screen | route `/reset-password` | — | Frontend screen |

**Session payload shape** (`GET /user/get_user_from_token`)

```
{
  message: string,
  status: number,
  data: {
    id: number, guid: string, type: string, is_active: number, status: number,
    company_id: number, team_id: number, client_id: number, sub_client_id: number,
    is_account_owner: number, clinic_name: null, username: string,
    first_name: string, last_name: string, full_name: string, email: string,
    mobile_number: string, phone: null, country_name: string,
    extra_cases: number, monthly_target_cases: number, monthly_total_cases: number,
    is_8_hours_enabled: number, notification_type: null, profile_pic: string,
    client_login_uri: null, added_by: number, created_by: number, last_login: null,
    device_token: null, email_verified_at: null, deleted_at: null,
    created_at: string, updated_at: string,
    created_user_cases_count: number, assign_to_casses_count: number,
    planner_casses_count: number, qa_cases_count: number,
    post_processing_cases_count: number, my_cases_count: number,
    sub_client_cases_count: number, in_process_cases_count: number,
    pending_approval_cases_count: number, step_filea_ready_cases_count: number,
    need_more_info_cases_count: number, need_mofication_cases_count: number,
    completed_cases_count: number, notifications_count: number, cases_count: number,
    cases_0_count … cases_12_count: number   // per-status counters
    role_name: string,
    notifications_admin_count: number,
    notifications_case_submission_count: number,
    permissions: string[],                    // 80 slugs
    roles: [{ id, guid, name, guard_name, created_at, updated_at, deleted_at,
              pivot: {...}, permissions: [80 items] }]
  }
}
```

Observed role for the capture account: **`super_admin`**.

---

## 3. Screens (routes)

### 3.1 Sidebar navigation (verified in DOM)

Account line: `Sawera Mukhtar (super_admin)` + notification badge `74199`.

| Section | Label | Route |
|---|---|---|
| — | (notification badge) | `/notifications` |
| — | Dashboard | `/dashboard` |
| **User management** | Users | `/users` |
| | Roles | `/roles` |
| | Permissions | `/permissions` |
| | Teams | `/teams` |
| **Case management** | My cases | `/cases` |
| | Completed Cases | `/completed-cases` |
| | Sub clients | `/sub-clients` |
| | History | `/history` |
| — | Reset Password | `/reset-password` |
| — | Logout | (action) |
| — | Create New Case | `/create-case` |

Row-level links: `/case-detail/:guid` and `/update-case/:guid`.

### 3.2 Full route inventory (63 paths from bundle)

**Auth / white-label entry points** (brand-specific login routes — multi-tenant white-labelling):
`/login`, `/biodentlogin`, `/britealigners-login`, `/cleverlogin`, `/clearart-login`, `/darrenlogin`, `/dencadlogin`, `/drabhisheklogin`, `/invisiblebraces-login`, `/letzesmilealigners-login`, `/luneoaligner-login`, `/mysmartalignlogin`, `/sensetdental-login`, `/smilegenix-login`, `/smiletrue-login`, `/smilezylogin`, `/str8aligners-login`, `/wesmilelogin`, `/akiraaligners`, `/brightark`, `/drclearaligners`, `/dreamaligners`, `/klar`, `/lifeorthodontics`, `/neo3d`, `/orthoveer`, `/secretaligner`, `/wesmilelogin`

**Core admin screens:**
`/dashboard`, `/users`, `/create-user`, `/edit-user/:id`, `/user-detail/:id`,
`/roles`, `/add-role`, `/update-role/:id`, `/role-detail/:id`,
`/permissions`, `/add-permission`, `/update-permission/:id`, `/permission-detail/:id`,
`/teams`, `/create-team`, `/update-team/:id`, `/team-detail/:id`,
`/sub-clients`, `/create-sub-client`, `/update-sub-client/:id`, `/sub-client-detail/:id`,
`/notifications`, `/reset-password`

**Case screens:**
`/cases/:casestatus?`, `/create-case`, `/update-case/:id`, `/case-detail/:id`, `/case-detail/plan/:id`,
`/history`, `/history-detail/:id`, `/completed-cases`

**Approval screens:**
`/approvals`, `/create-approval`, `/update-approval/:id`, `/approval-detail/:id`

### 3.3 Screen details (captured from live DOM)

**`/cases` (My cases)**
- Search fields: `Search case by case id`, `Search  by patien name`, `Search clinic name`
- Selects: case type → `Select case type / (3-3) / (5-5) / Full arch correction`; case status → `Select / New Case / In Planning / Ready for QA / Need More Info / Case updated by ortho / Rejected By QA / Pending Ortho Check`
- Toolbar: `Filter`, `All cases`, `Urgent cases`, `Cases Modifications`, `Need More Info`, `Updated By Ortho`, `Create New Case`
- Route accepts a status segment: `/cases/:casestatus?`

**`/history`**
- Search: `Search case by case id`, `Search  by patien name`
- Status select carries the **full status enum** (see §6)
- Table row labels observed: `Case id`, `Patient name`, `Case status`

**`/users`**
- Columns (sortable ▲): `First Name`, `Last Name`, `Email`, `User id`, `Profile`, `Action`
- Search: `Search user by name or email` · Buttons: `Filter`, `Create New User`

**`/roles`** — columns `Role`, `Action` · Button `Create New Role`
**`/permissions`** — columns `Permission`, `Action` · Button `Create New Permission` · page-size select `5 / 10 / 20`
**`/teams`** — Button `Create New Team`; table rows = team names (5 live), header `Permission` ▲ / `Action` (see §5.11) · API row = `id, guid, name, logo, created_by, status, created_at, updated_at`
**`/sub-clients`** — Button `Create Sub client` (empty state observed — API returned `data: []`)
**`/completed-cases`** — empty state observed (API returned `data: []`)
**`/dashboard`** — a **status-tile board**, not stat cards. Each tile = status label + absolute count + share of all cases. No `<h*>` headings and no `<th>` — pure divs.

| Tile | Count | % |
|---|---|---|
| **All cases** | 31795 | — |
| New Cases | 26 | 0.08 % |
| In Planning | 74 | 0.23 % |
| In Quality Check | 0 | 0 % |
| QC Rejected | 10 | 0.03 % |
| On Hold | 1883 | 5.92 % |
| Pending Ortho Check | 10526 | 33.11 % |
| Need Case modifications | 19 | 0.06 % |
| Step-Files Ready | 15265 | 48.01 % |
| Pending Container files | 0 | 0 % |
| Approved Plan | 279 | 0.88 % |
| Canceled Case | 249 | 0.78 % |
| Container Files Ready | 330 | 1.04 % |
| Direct printing files ready | 2163 | 6.80 % |
| Pending Step files | 307 | 0.97 % |
| Need Stl File Modification | 0 | 0 % |
| Need Container File Modifications | 0 | 0 % |

Percentages verified as `count / 31795` (e.g. 10526/31795 = 33.11 %). These 16 tiles are fed by the per-status counters `cases_N_count` on `/admin/dashboard`.

> ⚠️ **The dashboard tile labels are a different vocabulary from the `/history` status enum (§6)** — see gotcha G3. **→ RESOLVED in `../CASESPORTAL-BLUEPRINT.md` §11.3: tiles and enum are the same 19-id machine; G3 superseded (2026-10-02).**

**`/case-detail/:id`** — sections observed in order:
`Assign Case to Planner` (select planner) · `Patient info` · `Chief complaint` · `Treatment Plan` · `Patient Images` · `X-Ray Files` · `Stl Files Storage Reference` · `Stl Upper File` · `Stl Lower File` · `Stl BIte Scan File` · `Stl BIte Scan File 2` · `Case history <role>`
Also: countdown `Time left 23 : 19 : 15`, `Case is created by AF@CCO`, buttons `View PDF`, `View images`, `All plans`, `Create Plan`.
STL storage reference options: `3Shape, Medit, Itero, CsConnect, Opera, Dexis, Dscore, Owandy, AlliedStar, Shining`.

---

## 4. API reference — 55 URL templates

Extracted from `main.da2683a6.js` (method + path pairs). `${x}` = template placeholder.

### 4.1 Auth / user
| Method | Path |
|---|---|
| POST | `/login` |
| GET | `/user/get_user_from_token` |
| POST | `/password/update` |
| POST | `/user/password-update` |
| POST | `/user/profile-pic-update` |
| GET | `/user/treatment-planners?caseUid=${e}` |
| GET | `/user/treatment-planners-quality-check` |

### 4.2 Dashboard
| Method | Path |
|---|---|
| GET | `/admin/dashboard` |

### 4.3 Users
| Method | Path |
|---|---|
| GET | `/users?current_page=${e}&paginate=yes&${r}` |
| POST | `/users/store` |
| GET / DELETE | `/users/${e}` |
| POST | `/users/update/${e}` |

### 4.4 Roles
| Method | Path |
|---|---|
| GET | `/roles` |
| POST | `/roles/store` |
| GET / DELETE | `/roles/${e}` |
| POST | `/roles/update/${e}` |

### 4.5 Permissions
| Method | Path |
|---|---|
| GET | `/permissions` |
| POST | `/permissions/store` |
| GET / DELETE | `/permissions/${e}` |
| POST | `/permissions/update/${e}` |

### 4.6 Teams
| Method | Path |
|---|---|
| GET | `/teams` |
| POST | `/teams/store` |
| GET / DELETE | `/teams/${e}` |
| POST | `/teams/update/${e}` |
| POST | `/team/assign-teams` |
| POST | `/team/remove-teams` |
| GET | `/team/get-teams-detail/${e}` |

### 4.7 Sub clients
| Method | Path |
|---|---|
| GET | `/sub_clients` |
| POST | `/sub_clients/store` |
| GET / DELETE | `/sub_clients/${e}` |
| POST | `/sub_clients/update/${e}` |

### 4.8 Patient cases
| Method | Path |
|---|---|
| GET | `/patient_cases?paginate=yes&current_page=${e}&${d}` |
| POST | `/patient_cases/store` |
| GET / DELETE | `/patient_cases/${e}` |
| POST | `/patient_cases/update/${e}` |
| POST | `/patient_cases/case_assign_to` |
| POST | `/patient_cases/update_patient_case_status` |
| GET | `/patient_cases/verified_by_client/${e}` |
| GET | `/patient_case/completed_cases` |
| GET | `/cases_histories?paginate=yes&current_page=${e}&${o}` |
| GET | `/check_case_id/${e}` |

### 4.9 Case plans
| Method | Path |
|---|---|
| GET | `/case_plans` |
| POST | `/case_plans/store` |
| GET / DELETE | `/case_plans/${e}` |
| POST | `/case_plans/update/${e}` |
| POST | `/case_plans/upload/${e}` |
| GET | `/case_plan_upload_detail/${e}` |

### 4.10 Pending approvals
| Method | Path |
|---|---|
| GET | `/pending_approvals` |
| POST | `/pending_approvals/store` |
| GET / DELETE | `/pending_approvals/${e}` |
| POST | `/pending_approvals/update/${e}` |

### 4.11 Notifications
| Method | Path |
|---|---|
| GET | `/notifications?current_page=${e}&paginate=yes` |
| GET | `/notifications/${e}` |
| POST | `/notifications/store` |
| POST | `/notifications_read_all` |

> No `notifications` permission slug exists (see §7) — notification access appears to be role/user-scoped rather than permission-gated.

---

## 5. Response schemas (captured live)

### 5.1 Standard envelope
Most endpoints return `{ message: string, data: …, status: number }`.
`/admin/dashboard`, `/permissions`, `/roles`, `/teams`, `/user/get_user_from_token` include `status` / `role` / `message` variations of the same three keys.

### 5.2 Laravel paginator (all list endpoints)
```
{
  current_page: number, data: [...], first_page_url: string, from: number|null,
  last_page: number, last_page_url: string, links: [{url, label, active}],
  next_page_url: string|null, path: string, per_page: number,
  prev_page_url: string|null, to: number|null, total: number
}
```

### 5.3 User object (shared by `/users`, `/admin/dashboard`, `/user/get_user_from_token`)
`id, guid, type, is_active, status, company_id, team_id, client_id, sub_client_id, is_account_owner, clinic_name, username, first_name, last_name, full_name, email, mobile_number, phone, country_name, extra_cases, monthly_target_cases, monthly_total_cases, is_8_hours_enabled, notification_type, profile_pic, client_login_uri, added_by, created_by, last_login, device_token, email_verified_at, deleted_at, created_at, updated_at` + `created_user_cases_count, assign_to_casses_count, planner_casses_count, qa_cases_count, post_processing_cases_count, my_cases_count, sub_client_cases_count, in_process_cases_count, pending_approval_cases_count, step_filea_ready_cases_count, need_more_info_cases_count, need_mofication_cases_count, completed_cases_count, notifications_count, cases_count, cases_0_count … cases_12_count`

**`/users` list row (reduced projection):**
`id, guid, username, first_name, last_name, email, mobile_number, phone, profile_pic, status, team_id, created_at, role_name, notifications_admin_count, notifications_case_submission_count, permissions[] (34 items for capture account), teams, roles[]`

### 5.4 Role / Permission / Team
```
Role:      { id, guid, name, guard_name, created_at, updated_at, deleted_at }
Permission: { id, guid, name, guard_name, created_at, updated_at, deleted_at }
Team:      { id, guid, name, logo, created_by, status, created_at, updated_at }
```
`GET /roles` additionally returns `role: string` at top level.

### 5.5 Patient case — list row
`id, guid, client_id, planner_id, case_id, status, case_category, case_category_type, case_priority, expected_time, start_date_time, name, email, age, gender, chief_complaint, case_type, assign_to, created_at, created_by, created_user{...}, planner`

### 5.6 Patient case — detail (`GET /patient_cases/:guid`) 62 top-level keys
```
id, guid, created_by, client_id, sub_client_id, verified_by_client, new_status_label,
status, status_label, case_id, case_category, case_category_type, case_priority,
expected_time, start_date_time, case_doctor, case_version, scan_version, arch,
case_type, tooth_label_format, setup_type, attachments, extraction, ipr,
name, email, phone, age, gender, patient_location, treatment_plan,
treatment_plan_image, treatment_plan_pdf, treatment_plan_zip, chief_complaint,
chief_complaint_image, chief_complaint_pdf, chief_complaint_zip,
stl_files_storage_location, stl_upper_file, stl_lower_file, stl_byte_scan_file,
stl_byte_scan_file2, planner_id, assign_to, qa_id, post_processing_id,
stl_file_by_post_processing, container_file_by_post_processing,
stl_file_by_post_processing_we_transfer_link, start_date_time_timestamp_string,
created_by_admin, deleted_at, updated_at, created_at,
users, images[], xrays[], pdfs[], created_user{}, case_plans[],
case_status_users[], planner, qa, post_processing
```
**Nested collections**
| Key | Observed len | Item keys |
|---|---|---|
| `images` | 13 | `id, guid, p_case_id, file_name, type, order, status, created_at, updated_at` |
| `xrays` | 1 | same as images |
| `pdfs` | 1 | `id, guid, case_id, file_name, created_at, updated_at` |
| `case_status_users` | 1 | `id, guid, p_case_id, user_id, case_status, status, created_at, updated_at, user_detail, cases_status_users_comments` |
| `case_plans` | 0 | (empty for this case) |
| `created_user` | object | full user projection (§5.3) |

`planner`, `qa`, `post_processing`, `users`, `status_label`, `new_status_label` were `null` in the capture.

### 5.7 Case plan row
`id, guid, p_case_id, upper_aligner_count, lower_aligner_count, status, text_notes, simulation_link_url, ipr_chart, container_file, zip_file, created_by, created_at, updated_at`

### 5.8 Notification row
`id, guid, title, body, url_action, user_id, is_read, is_read_admin, is_read_case_submission, created_by, is_admin_id, created_at, updated_at`

### 5.9 Case history row (reduced)
`id, guid, name, case_id, gender, status, case_priority, start_date_time, created_at`

### 5.10 `/admin/dashboard`
Returns the **full user object** plus per-status counters `cases_N_count` and totals `cases_count` / `notifications_count`. The capture was truncated at `cases_12_count`; the rendered dashboard shows **16 status tiles + 1 total**, implying counters run `cases_0_count … cases_16_count` (17 values) alongside `cases_count = 31795`. Tile percentages are computed client-side as `cases_N_count / cases_count`.

### 5.11 Teams list row
`id, guid, name, logo, created_by, status, created_at, updated_at` — live render: 5 rows (`Team test`, `Team Delta`, `Team B`, `Team C`, `Team A`), header text `Permission ▲` + `Action` (first column header renders blank/absent), paginator `Rows per page: 5 / 10 / 20`, `1-5 of 5`.

---

## 6. Case status enum (19 values, from `/history` filter)

1. `New Case`
2. `In Planning`
3. `Ready for QA`
4. `Need More Info`
5. `Case updated by ortho`
6. `Rejected By QA`
7. `Pending Ortho Check`
8. `Need Modifications`
9. `Pending Step Files`
10. `Pending Container files`
11. `Stl files ready`
12. `Container files ready`
13. `Need Stl File Modifications`
14. `Need Container File Modifications`
15. `Pending direct printing files`
16. `Direct printing files ready`
17. `Need direct printing files Modifications`
18. `Case completed`
19. `Canceled Case` *(added session 3 — was missing from this capture; present in bundle)*

> The `/cases` screen's status filter exposes only the first **7** values — a reduced subset. The `/history` filter exposes **18** (everything except `Case completed`).

> **Data usage (session 3):** status **17 never occurs** (0 current cases, 0 in 14 sampled histories → dead value); status **16 occurs (246 cases)** but the SPA cannot emit it — written out-of-band (entry path 15→16 clustered 2026-05-14→16); exits 16→3/4/18 are live. Frequent terminal path: `null→2→3→7→9→11→18`.

**Other enums**
- **Case type:** `(3-3)`, `(5-5)`, `Full arch correction`
- **Arch:** `Upper only`, `Lower only`, `Both Arch`
- **Expected time:** `Express setup delivery: 8 hrs (This option is paid)`, `Super Setup Delivery: 24 hrs`, `Normal Setup Delivery: 48 hrs`
- **Tooth label format:** `Universal notation`, `FDI Notation`, `Parlmer Notation` *(sic)*
- **Patient location:** `Overseas(No IPR, No Attachments, No Extraction)`, `Travelling (IPR/Attachments/Extraction at early steps)`, `Local (Customized)`
- **Gender:** `Male`, `Female`, `Other`
- **Attachments / IPR / Extraction:** `Yes`, `No`

---

## 7. Permissions catalog — 80 slugs

Source: `GET /permissions` → `{ id, guid, name, guard_name, created_at, updated_at, deleted_at }[]`, `name` = slug. All 80 are delivered to the client in `data.permissions` on session bootstrap.

### CRUD groups (5 each, `{resource}-{list|store|detail|update|delete}`)
- `users-*` (5)
- `roles-*` (5)
- `permissions-*` (5)
- `pending-approvals-*` (5)
- `modification-receiveds-*` (5)
- `need-more-info-*` (5)
- `step-file-ready-*` (5)
- `case-plans-*` (5) — note: ordered `list, store, update, detail, delete`
- `simulations-*` (5) — `detail, store, delete, update, list`

### Case permissions (6)
`patient-cases-list`, `patient-cases-store`, `patient-cases-detail`, `patient-cases-update`, `patient-cases-delete`, `patient-cases-case-assign-to`

### Team permissions (6)
`teams-list`, `teams-store`, `teams-detail`, `teams-update`, `teams-delete`, `teams-assings-to-users` *(sic)*

### Sub-client permissions (5)
`sub-client-list`, `sub-client-store`, `sub-client-detail`, `sub-client-update`, `sub-client-delete`

### Workflow / state-transition permissions (9)
`approve-planner-case`, `need-more-case-info`, `reject-planner-case`, `need-case-modification`, `reject-case-by-ortho`, `approve-case-by-ortho`, `case-step-files-modification`, `case-complete`, `ready-for-qa`

### File / misc (8)
`reset-password`, `upload-stl-file`, `check-stl-files`, `update-case-info`, `upload-container-file`, `case-container-files-modification`, `case-plan-update`, `case-plan-upload`

### Stray (1)
`usama` — appears to be a leftover/debug slug with no matching endpoint or UI.

**Total: 5×8 + 6 + 6 + 5 + 9 + 8 + 1 = 80 ✓**

Observations:
- The 9 workflow slugs are **not** `{resource}-{action}` CRUD — they gate individual state transitions on a case.
- `case-plan-update` / `case-plan-upload` overlap semantically with `case-plans-update` / the `/case_plans/upload/:id` endpoint — two generations of naming coexist.
- No `notifications-*`, no `dashboard-*`, no `cases-*` (plural) permission — those screens are gated by role or not at all.

---

## 8. Case create / update form (captured from `/update-case/:id`; `/create-case` shares the markup)

| Field | Required | Options / notes |
|---|---|---|
| Case Id | yes (super_admin) | free text |
| Patient Name | ✅ | |
| Patient Email | | |
| Patient Gender | ✅ | Male / Female / Other |
| Patient Age | ✅ | |
| Patient Location | | Overseas / Travelling / Local (Customized) |
| Case type | | (3-3) / (5-5) / Full arch correction |
| Arch | | Upper only / Lower only / Both Arch |
| Expected Time | ✅ | Express 8 hrs (paid) / Super 24 hrs / Normal 48 hrs |
| Tooth Label Format | ✅ | Universal / FDI / Parlmer |
| Attachments | | Yes / No |
| IPR | | Yes / No |
| Extraction | | Yes / No |
| Chief Complaint | ✅ | PDF / ZIP / Image |
| Treatment Plan | | PDF / ZIP / Image (prefilled free text + attachments) |
| Upper stl file | ✅ | file upload |
| Lower stl file | ✅ | file upload |
| Stl Bite Scan file | | file upload |
| Stl Bite Scan file 2 | | file upload |
| Xray images | | multi-file upload |
| Patient images | | multi-file upload |

Submit button: `Update Case` (on create: create-case equivalent).

**Related endpoints:** `POST /patient_cases/store`, `POST /patient_cases/update/:guid`, `POST /patient_cases/case_assign_to`, `POST /patient_cases/update_patient_case_status`, `GET /patient_cases/verified_by_client/:guid`, `GET /check_case_id/:caseId`.

---

## 9. Data model summary

```
User ──< UserTeam >── Team
User ──< UserRole >── Role ──< RolePermission >── Permission (80)
User ──< Notification
User (client) ──< SubClient
SubClient ──< PatientCase
PatientCase ──< Image | Xray | Pdf | CasePlan | CaseStatusUser
PatientCase ──> planner_id / qa_id / post_processing_id  → User
CasePlan ──< Simulation
PendingApproval ──> PatientCase
```
`PatientCase` is the aggregate root: it owns files, plans, status history, and the assignment pointers.

---

## 10. Gotchas for a rebuild

1. **No `PUT`/`PATCH`** — all writes are `POST`, including updates (`/update/:id`).
2. **Two password endpoints** (`/password/update` and `/user/password-update`) — pick one, deprecate the other.
3. **Two case-plan update paths** (`/case_plans/update/:id` and permission `case-plan-update`) plus `/case_plans/upload/:id`.
4. **Status enum mismatch** between `/cases` (7 values) and `/history` (18 values) filters — the backend likely accepts all 19.
5. **Sic spellings are load-bearing** (they are the actual API strings): `Parlmer Notation`, `patients` typo in placeholder `Search  by patien name` (double space), `teams-assings-to-users`, `need_mofication_cases_count`, `step_filea_ready_cases_count`, `Stl BIte Scan File`.
6. **White-label logins** — ~28 brand routes all funnel to the same `/login` API; `client_login_uri` on the user object suggests per-tenant redirect targets.
7. **`usama` permission** is dead weight.
8. **Dashboard counts** are precomputed server-side per status (`cases_N_count`) rather than aggregated client-side.
9. **G3 — two status vocabularies.** Dashboard tiles and `/history` filter do **not** use the same strings: **→ SUPERSEDED by `../CASESPORTAL-BLUEPRINT.md` §11.3 (canonical 19-state resolution, 2026-10-02): "On Hold"=status 4, "Approved Plan"=15, "Canceled Case"=19; table below was an alias artifact, not a second machine.**

| Dashboard tile | Nearest `/history` enum value |
|---|---|
| New Cases | `New Case` |
| In Quality Check | `Ready for QA` |
| QC Rejected | `Rejected By QA` |
| Need Case modifications | `Need Modifications` |
| Step-Files Ready | `Stl files ready` (?) |
| Need Stl File Modification | `Need Stl File Modifications` |
| Pending Ortho Check | `Pending Ortho Check` |
| In Planning / Pending Step files / Pending Container files / Container Files Ready / Direct printing files ready / Need Container File Modifications | exact match |
| **On Hold**, **Approved Plan**, **Canceled Case** | **no enum counterpart** |

A rebuild needs one canonical status set with display labels per surface — do not treat the dashboard strings as the enum.
10. **Teams table header quirk:** first column header renders empty; sortable headers are `Permission` ▲ and `Action` (almost certainly a shared-table mislabel — verify before copying).
11. **`74199`** is a notification badge in the header, not a count of unread per-user items in any captured schema — treat as an unexplained aggregate.
12. **Sole status writer (session 3):** the SPA changes case status only via `POST /patient_cases/update_patient_case_status` from two form sites (Form A `case_status` select; Form B 11/12 upload panel) — 0 JSON writers, 0 matches for emitting 16/17.

---

## 11. Methodology & compliance

| Item | Detail |
|---|---|
| Route inventory | Regex over `main.da2683a6.js` `path:"…"` literals → 63 routes |
| Endpoint inventory | Regex over the same bundle: `.get/.post/.put/.delete/.patch("…")` + `method:"…"`/`url:"…"` config objects → **55 templates** with methods |
| Permission list | `GET /api/permissions` → 80 rows |
| Schemas | `GET` of each list/detail endpoint with a live session; shapes reduced by a depth-limited type walker |
| Screen structure | DOM snapshot after 11 s render per route |
| **Write actions** | **None.** No POST/PUT/DELETE issued, no form submitted, no logout — per the read-only mandate |

**Note on endpoint count:** an earlier crawl reported 63 endpoints. The 63 figure matches the **route count**; the bundle-derived **API template count is 55**. A looser re-extraction produced only false positives (`/username`, `/user_id`, …), confirming 55 unique API paths.
