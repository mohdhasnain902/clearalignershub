# ClearAlignersHub — Frontend Build Prompt

**Hand this document (plus `CASESPORTAL-BLUEPRINT.md` §7 and `DATA-MODEL.md` §1.2) to the builder.** It fully specifies the `portal/dashboard` React SPA. The API lives in `portal/backend` (`ARCHITECTURE.md`); call it relatively via `/api/*`.

**Stack:** React 18 + Vite + TypeScript + Tailwind + React Router v6. No component library required (plain Tailwind); Radix primitives allowed for Select/Dialog if wanted. One page file per route under `src/pages/`.

---

## 1. Global conventions

- **API base:** `/api` (Vite proxy → `:4000` in dev, nginx in prod).
- **Auth:** bearer token in `localStorage.token` → header `Authorization: Bearer <t>`. 401 → clear token, redirect `/login`.
- **Envelope:** every response `{ message, data, status }`. Lists = Laravel paginator: render `data` rows first, then the pagination footer **BELOW the table** (user decision 2026-10-18): `Rows per page: 5/10/20/50/100` + page/range info + prev/next using `prev_page_url`/`next_page_url`. All action buttons use the real `.btn` classes (`.btn-primary` submit/create, `.btn-secondary` back/cancel, `.btn-ghost` light actions, `.btn-danger` delete, `.btn-sm` row size) — the legacy `.button`/`.button-icon` classes have no CSS and must not be used.
- **Writes:** POST only (FormData for multipart, JSON otherwise). No PUT/PATCH.
- **IDs in URLs:** `guid` (`/case-detail/:guid`).
- **Status module** (`src/status/index.ts`) exports: `STATUS_LABELS` (canonical), `MAP_T`, `MAP_F_A`, `MAP_F_B`, `MAP_B` (badge `oB`), `MAP_TILE`, `TRANSITIONS` (mirror of blueprint §7.3 guards for UX), `canTransition(current, to, perms, user)`. **Never invent a status label outside these maps.**
- **Sic strings are load-bearing** — copy verbatim where the table says so (e.g. `Approve Treatement plan`, `Need Continer Files Modification`, `teams-assings-to-users`, `Select ` with trailing space, `Stl BIte Scan File`).
- **UI states (professional bar):** loading skeletons on every list/detail; empty states with the primary CTA (e.g. “No cases yet — Create New Case”); error toast from envelope `message`; optimistic count updates on tiles after a status change; confirm dialog on delete; disable submit while pending.

---

## 2. Routes (parity minus white-label logins — deviation D2)

| Path | Page | Gate |
|---|---|---|
| `/login` | LoginPage | public |
| `/reset-password` | ResetPasswordPage | auth + `reset-password` |
| `/dashboard` | DashboardPage | auth |
| `/users`, `/create-user`, `/edit-user/:id`, `/user-detail/:id` | Users CRUD | `users-list` / `users-store` / `users-update` / `users-detail` |
| `/roles`, `/add-role`, `/update-role/:id`, `/role-detail/:id` | Roles CRUD | `roles-*` |
| `/permissions`, `/add-permission`, `/update-permission/:id`, `/permission-detail/:id` | Permissions CRUD | `permissions-*` |
| `/teams`, `/create-team`, `/update-team/:id`, `/team-detail/:id` | Teams CRUD | `teams-*` |
| `/sub-clients`, `/create-sub-client`, `/update-sub-client/:id`, `/sub-client-detail/:id` | Sub-clients CRUD | `sub-client-*` |
| `/cases/:casestatus?` | CasesListPage | `patient-cases-list` |
| `/create-case` | CaseFormPage (create) | `patient-cases-store` |
| `/update-case/:id` | CaseFormPage (edit) | `patient-cases-update` |
| `/case-detail/:id` | CaseDetailPage | `patient-cases-detail` |
| `/case-detail/plan/:id` | CasePlanPage | `case-plans-detail` |
| `/history` | HistoryPage | auth |
| `/history-detail/:id` | HistoryDetailPage | auth |
| `/completed-cases` | CompletedCasesPage | auth |
| `/approvals`, `/create-approval`, `/update-approval/:id`, `/approval-detail/:id` | Approvals CRUD | `pending-approvals-*` |
| `/notifications` | NotificationsPage | auth (no permission) |

---

## 3. App shell (`DashboardLayout`)

Sidebar (recon §3.1), collapsed-friendly:

- Top: notification badge (count from session `notifications_count`) → `/notifications`; account line `"{fullName} ({role_name})"`.
- **User management:** Dashboard, Users, Roles, Permissions, Teams.
- **Case management:** My cases (`/cases`), Completed Cases, Sub clients, History.
- Actions: Reset Password, Logout (clear token → `/login`), Create New Case (`/create-case`).
- Section heads rendered only if that group has ≥1 visible item (hide whole block for `client`/`sub_client` who lack admin slugs).

`AuthContext`: `{ user, permissions: string[], roles, token, has(slug), logout() }` bootstrapped from `GET /user/get_user_from_token`. `ProtectedRoute` wraps the layout.

---

## 4. Login

Single `LoginPage` (deviation D2): username/email + password → `POST /login` → store `data.token` → bootstrap session → `/dashboard`. Error toast from envelope. No brand theming.

---

## 5. Dashboard — tile board (blueprint §7.6)

17 tiles + “All cases”. Pure divs, **no headings/table** (parity). Each tile:

- Label: `MAP_TILE` verbatim (copy exactly — leading/trailing spaces included in the blueprint table, e.g. ` All cases `, `New Cases `, `QC Rejected  `).
- Link: `to="/cases/N"` (All cases → `/cases/`).
- Count: `cases_N_count` from `GET /admin/dashboard` (`cases_count` for All).
- Share: `(count / cases_count * 100).toFixed(2) + "%"`; icon `go` if share ≥ 50 else `Oo`.
- **Visibility per role** exactly per blueprint §7.6 column “Visible to roles”. Deviation D1: tiles “Approved Plan” (15) and “Canceled Case” (19) show for `super_admin` only (replaces `CAaligner@cco` check). Tile 1 “New Cases ” unguarded (all roles).
- No tiles for statuses 5, 17, 18.

---

## 6. Cases list (`/cases/:casestatus?`)

**Toolbar (top):** search inputs `Search case by case id`, `Search  by patien name` *(sic, double space)*, `Search clinic name`; selects — case type (`Select case type` / `Upper only` / `Lower only` / `(3-3)` / `(5-5)` / `Full arch correction` — options extended 2026-10-20, same list as the §9 form), status (**Map F-A**, 17 options); date-from/to; **Filter** button → `GET /patient_cases?paginate=yes&current_page=N&…` with params `status, patient_name, clinic_name, date_from, date_to, case_type, case_completed, is_prority_cases` *(sic)*, `is_modification_cases`.

**Sticky filter block (2026-10-20):** quick-filter row + toolbar live in one `sticky top-14 lg:top-0 z-10 bg-white` wrapper (mobile: below the `h-14 z-20` top bar; desktop: `top-0`), so search/filters stay visible while the table scrolls (`pb-3` keeps the last row clear).

**Quick-filter buttons** (exact param presets, verified in bundle @2889240–2890028; each clears all other filter inputs first):

| Button | Params sent (besides `page=1`) |
|---|---|
| `All cases` | none (all empty) |
| `Urgent cases` | `is_prority_cases=1` |
| `Cases Modifications` | `is_modification_cases=1` |
| `Need More Info` | `case_completed=4` |
| `Updated By Ortho` | `case_completed=5` |

**Filter button** → `L(1, search, routeSeg, patient, clinic, from, to, type, selectCC, "", "")`: route `:casestatus?` segment → `status` param; toolbar **status select** value → `case_completed` param; both `is_prority_cases` / `is_modification_cases` cleared to `""`. `Create New Case` is a plain link (not a param preset).

**Table columns (bundle-verified @2882772, 11 in order):** `Case Id` · `Case Status` (**Map B** `oB[e.status] || "Unknown"` — the `/cases` table uses Map B with Unknown fallback, **not** Map T) · `Remaining Time` (**new column** — client-side countdown: target = `moment(start_date_time).tz("Asia/Karachi").add(parseInt(expected_time), "hours")` diff vs `moment().tz("Asia/Karachi")`, clamped ≥0, live 1s tick, format `Xh Ym Zs`; color class by `remainingTimeMs`: `<=288e5` (8h) → `red-time`, `<=576e5` (16h) → `yellow-time`, else `green-time`) · `Case Category` (`case_category + " : " + case_category_type`) · `Patient Name` · `Patient Email` · `Gender` · `Case Created` (tz `Asia/Karachi`, `ddd, MMM DD YYYY : HH:mm:ss`) · `Clinic` (`created_user.username`, or literal `"null"` string when absent) · `Planner` (`first_name last_name`, or literal `"null"`) · `Action` → `Edit` link `/update-case/:guid` (gated `patient-cases-update`) + `Delete` button → confirm → `DELETE /patient_cases/:guid` (gated `patient-cases-delete`, added 2026-10-26). **No per-row View link (removed 2026-10-26)** — `/case-detail/:guid` is reached via the `Case Id` link + whole-row click (see below); same removal applies to the Completed/History/Approvals lists (their timestamp-only Completed column and row click paths unchanged otherwise).

**Row navigation (2026-10-20):** the `Case Id` cell is itself a link to `/case-detail/:guid`, and the **whole row is clickable** to the same target (guard: clicks landing on `a/button/select/input/label` keep their own behavior — no double navigation); rows carry `cursor-pointer`.

---

## 7. Case detail (`/case-detail/:id`) ★ most complex screen

**Section order (recon §3.3, exact):** countdown strip (`Time left HH:MM:SS` — **formula (bundle @2828885):** target = `new Date(start_date_time).getTime() + 3600 * parseInt(expected_time) * 1000`, i.e. **`expected_time` is in HOURS** (not minutes); browser-local clock, 1s interval, `max(0)` clamp, padStart(2) on each HH/MM/SS segment; **no color thresholds on this strip** — the ≤8h red / ≤16h yellow classes belong to the `/cases` **list** `Remaining Time` column only) + **dynamic top-line status sentence** (statuses 1–15, full chain table below — status 1 renders `Case is created by <created_user.username>`, other statuses differ; 16–19 → `""`) + `View PDF` / `View images` / `All plans` / `Create Plan` buttons · **assign widget** (perm `patient-cases-case-assign-to`; full verbatim spec in the STL/assign paragraph below — unassigned status form shows `Case is not assigned yet to any planner`) · Patient info · Chief complaint · Treatment Plan · Patient Images (gallery) · X-Ray Files · Stl Files Storage Reference (select: 3Shape, Medit, Itero, CsConnect, Opera, Dexis, Dscore, Owandy, AlliedStar, Shining) · Stl Upper File · Stl Lower File · Stl BIte Scan File *(sic)* · Stl BIte Scan File 2 · **Case history** timeline.

**Status area — branch rule (blueprint §7.3, live-verified):**

```
if (status ∉ {9,10,11,12,13,14,15} ∨ role ∉ {post_processing, super_admin})
    → Form A: "Update Case Status" select + comments + submit
else
    → read-only badge "Case Status : " + MAP_B[status]
      + post-processing upload panel (Form B) + Form B select
```

**Form A** → `POST /patient_cases/update_patient_case_status` (multipart): `p_case_id`, `case_status`, `user_id`, optional `comments`. Options rendered only when `TRANSITIONS` guard passes (current status + permission + D1: super_admin instead of CAaligner@cco). Option labels **verbatim** from blueprint §7.3 (incl. `Ready For QA`, `Approve Treatement plan`, ` Need Step Files` leading space, `Need Stl Files Modification ` trailing, ` Need Continer Files Modification`, `Approve Plan`, `Complete Case`, `Cancel Case`, `Update case`, `Reject Planner Case`, `Need More Info`, `Need Modifications`, `Need Container Files`). Side effects: targets 7,9,10,11,12,15,18,19 → `user_id` = client; 4,5,6,8 → planner; 3 → QA; 13,14 → post-processing (Q6). On 15/18/19 also fire notification hook `o(id)`.

**Form B** (same endpoint): fields `p_case_id`, `user_id` (always client `q`), `case_status` ∈ {11, 12}, optional `comments`, plus file `stl_file_by_post_processing` **or** link `stl_file_by_post_processing_we_transfer_link`. Options: `Ready Stl Files` (perm `upload-stl-file`, status ∈ {9,13}), `Ready Container Files` (perm `upload-container-file`, status ∈ {10,14}); empty select when guards fail.

**Top-line status sentence** (casedetail_component @6600–10567, verbatim ternary on `U.status`; statuses **1–15 only**, 16–19 → `""`; sentence-only — **no date, no comments**; sentence text comes **before** the span for statuses 1–3, after the span for 4–15):

| st | span actor field | verbatim sentence |
|----|------------------|-------------------|
| 1 | `created_user.username` | `"Case is created by "` before span |
| 2 | `planner.full_name` | `"Case is assigned to "` before span |
| 3 | `qa.username` | `"Case is assigned to "` before span + `" for QC "` after (trailing space) |
| 4 | `planner.full_name` | `" Holds case"` |
| 5 | `created_user.username` | `" Updated the case"` |
| 6 | `qa.username` | `" Rejected the case"` |
| 7 | `qa.username` | `" Submitted case for ortho check"` |
| 8 | `created_user.username` | `" Asked modifications"` |
| 9 | `created_user.username` | `" Required stl files"` |
| 10 | `created_user.username` | `" Required container files"` |
| 11 | `post_processing.username` | `" uploaded stl files"` |
| 12 | `post_processing.username` | `" uploaded container files"` |
| 13 | `created_user.username` | `" Need stl files modifications"` |
| 14 | `created_user.username` | `" Need container files modifications"` |
| 15 | `created_user.username` | `" Marked case as completed"` ← history/status-form 15 say `Approve Plan` / `Plan Approved` — the three chains disagree on 15 (see §8 history-detail chains) |

**History timeline — branch rule + per-branch chains** (casedetail_component @23700–54450): every `case_status_users[]` row renders a `single-case` card; the chain picked depends on the **viewer's** `he.role_name`:

- **Branch A — viewer is `client` or `sub_client`** (gate `he.role_name==="client"||"sub_client"`): statuses **1,4,5,7,8,9,10,11,12,13,14,15,18**; statuses **2,6,3 and everything else → `""`**. The card's icon + `header` div + profile img are **also** gated off when status ∈ {2,6,3} — for those three statuses only the `textt` line inside `profile` renders.
- **Branch B — all other viewers**: full chain **1–15 + 18** (16/17/19 → `""`); icon + header **always** rendered.

Card chrome (both branches): `header.tit` = `oB[case_status]` (Map B, Unknown fallback); `sub_header` = `Name: <user_detail.first_name> <user_detail.last_name>` / `Role: <ve(user_detail.role_name)>`; header `date` = `moment(created_at).tz(te).format("ddd, MMM DD YYYY")` + separator + `format("HH:mm:ss")`. Profile row: `user_detail.profile_pic` image (**Branch B falls back to imported default-avatar `Hw` when no pic**; Branch A has no fallback); then the `textt` sentence.

Per-status history suffix, actor, and date separator (`" :  "` = two spaces, `" : "` = one — branches disagree at 5 and 9):

| st | actor (history reads case-level briefs; A1 uses `e.user_detail`) | suffix sentence | A sep | B sep | notes |
|----|------------------------------------------------------------------|-----------------|-------|-------|-------|
| 1 | `user_detail.first_name + " " + last_name + " "` (trailing space) | `" Case is created by "` before span | — | — | **no date, no comments** in both branches |
| 2 | `planner.full_name` | `"Case is assigned to "` before span | gated off | `" :  "` | |
| 3 | `qa` first + last | before-span `"Case is assigned to "` + after `" for QC"` (**no** trailing space — differs from top-line `" for QC "`) | gated off | `" :  "` | |
| 4 | `planner.full_name` (span itself padded `" "` both sides) | `" Holds case"` | `" :  "` | `" :  "` | |
| 5 | `created_user` first + last | `" Updated the case"` | `" : "` | `" :  "` | separators disagree between branches |
| 6 | `qa` first + last | `" Rejected the case"` | gated off | `" :  "` | |
| 7 | `qa` first + last | `" Submitted case for ortho check"` + instructions block | `" : "` | `" : "` | |
| 8 | `created_user` first + last | `" Asked modifications"` + instructions block | `" : "` | `" : "` | |
| 9 | `created_user` first + last | `" Required stl files"` | `" : "` | `" :  "` | separators disagree between branches |
| 10 | `created_user` first + last | `" Required container files"` | `" :  "` | `" :  "` | |
| 11 | `post_processing` first + last | `" uploaded stl files"` | `" :  "` | `" :  "` | |
| 12 | `post_processing` first + last | `" uploaded container files"` | `" :  "` | `" :  "` | |
| 13 | `created_user` first + **`lastt_name`** (sic — double-t typo in the original bundle) | `" Need stl files modifications"` | `" :  "` | `" :  "` | |
| 14 | `created_user` first + **`lastt_name`** | `" Need container files modifications"` | `" :  "` | `" :  "` | |
| 15 | `created_user` first + **`lastt_name`** | `" Plan Approved"` | `" :  "` | `" :  "` | **Branch A15 has extra guard `e.created_by===288`** — status 15 with `created_by≠288` in Branch A falls through to `""`; Branch B15 has no guard. History 15 ≠ top-line 15 (`" Marked case as completed"`) |
| 18 | `created_user.username` | `" Marked case as completed"` | `" :  "` | `" :  "` | |

Instructions block (statuses **7** and **8**, both branches, appended after sentence+date): `h6` `"Instructions (Setup ID: " + setup_id + ")"` + `h6` `"Check List Actions"` + `<ul style="list-style:disc;padding:0.5rem 1.5rem">` of checklist items joined with `" | "`.

Comments (statuses other than 1): `.map(cases_status_users_comments[])` → comment icon `lB`, comment date same `"ddd, MMM DD YYYY"` + `" :  "` + `"HH:mm:ss"` pattern, body rendered via `dangerouslySetInnerHTML` (**we sanitize** — do not copy the raw sink).

**STL tiles + Case history header** (casedetail_component @22600–23300): four `col-12 col-md-3` tiles, titles verbatim `Stl Upper File` / `Stl Lower File` / `Stl BIte Scan File` *(sic)* / `Stl BIte Scan File 2`; each tile body gated on its URL-state file var; download buttons `ze(file, key)` with labels `"Download upper stl for case " | "Download lower stl for case " | "Download bite scan stl for case " + U.name`. **Parity bug — FIXED 2026-10-25 (D11):** tile 4's download-button visibility originally checked `U.stl_byte_scan_file` (tile 3's field); each tile now gates download on its OWN file (`stl_byte_scan_file2` for tile 4) — bite2-only case shows tile 3 as `—` (no download) and tile 4 with a working download. Do NOT reintroduce the cross-field gate. After the tiles: imported slot `nB({caseId})` — **decoded 2026-10-22 (D12): `nB` is the case-plan editor** (main bundle `const nB=e=>{ let{caseId:n}=e; … getCaseDetail → case_plans.map → tab state `"plans"` → getCasePlan / ipr_chart+text_notes+simulation_link_url edit form }`) — we mount our `CasePlanEditor` at this slot (parity, not a separate widget; open item closed), then header `["Case history ", he.role_name]` (trailing space before role name).

**Assign widget** (top-sticky, perm `patient-cases-case-assign-to`): title = `"This case is assigned to "` + `planner.full_name` when assigned, else literal `"Assign Case to Planner"`; label `"Select Planner"`, empty option `"Select planner"`, options from `GET /user/treatment-planners?caseUid=…`; button `"Assign now"` → `POST /patient_cases/case_assign_to` with `p_case_id`, `user_id` (selected planner), and `p_case_status` = `"2"` when current status is `"1"` else current status (**assign auto-advances status 1→2**); followed by imported slot `aB({id})` (notification widget). When unassigned, the status-form chunk replaces the form with `message-div` `"Case is not assigned yet to any planner"`.

**Contract (backend, since 2026-10-16 / Phase 7):** each history row also carries `created_by` (the **actor** who performed the transition — G3; distinct from `user_id`, which stays the Q6 route target — **and it gates Branch-A status 15 above via `created_by===288`**), comment objects carry both `body` and the **`comments` alias** (original SPA read `comments` — G2), and every user brief (`created_user`, `client`, `planner`, `qa`, `post_processing`, history `user_detail`) now embeds `role_name` (primary/first role, null when unassigned — G5).

After a successful status POST: refetch case, toast `message`, optimistically bump the matching dashboard counter when next visiting.

---

## 8. History & completed

**`/history` (GR @3513477 — tabbed hybrid, not a bare table):** toolbar searches (`Search case by case id`, `Search  by patien name`), status select **Map F-B** (18 options, no 19), clinic/date filters → `GET /cases_histories?…`. Tab strip (rendered only when the matching permission is held): `Case History` (default) · `All plans` (perm `case-plans-update`) · `Create Plan` (perm `case-plans-update`) — the two plan tabs embed the **same Case plan editor** as §8A (identical forms; the original ships the plan CRUD twice: once here, once on `/case-detail/plan/:id`).

**`Case History` table:** Case id, Patient name, Case status — **Map T chain via `e.status`, full 1–18** (bundle @3517079: 15 = `Pending direct printing files`, **16 = `Direct printing files ready` present**, 17 = `Need direct printing files Modifications` present), 19 → `""`. *(The older "1–15 + 18 only" claim was wrong — that describes the history-**detail** chips, see below.)* Row → `/history-detail/:id`.

**`/history-detail/:id` (JR @3530175) sub-header chips — two different ternary chains** on `e.case_status` (both must be reproduced verbatim; they disagree **only** at 15):

- Chain A (@3542803, rendered when status ∉ {2,3,6}): **1–15 + 18**, 15 = `Approve Plan`.
- Chain B (@3556287, the else/sub-header branch): **1–15 + 18**, 15 = `Plan Approved`.

Both chains **omit 16/17/19** — they jump 15 → 18 and render `""` for anything else (React renders nothing). Bundle-verified: neither window contains a `16===` or `17===` branch.

**`/completed-cases`:** `GET /patient_case/completed_cases` (status 18), same table shape as the Case History tab.

---

## 8A. Case plan editor (`/case-detail/plan/:id` + embedded in `/history`)

Route (VR @3276508). **Parity bug + decision D10:** the original route gate is a comma-operator mistake — `(perm.includes("case-plan-update"), jsx(VR))` — the permission check is evaluated and **discarded**, so the page always renders for anyone who can reach the dashboard. **We gate it properly on `case-plans-detail`** (matches the §2 route table; deviation D10 — do not replicate the bug).

**Screens (tab strip, same as GR):** `All plans` (default list) · `Create Plan`.

**Create Plan form** (multipart, no JSON):

| Field | Name sent | Notes |
|---|---|---|
| Case Id | `p_case_id` | case select |
| IPR chart file(s) | `ipr_chart_files[i]` | multi-file; the row's file input |
| Simulation link | `simulation_link_url` | text URL |
| Text notes | `text_notes` | textarea (render sanitized — original used `dangerouslySetInnerHTML`) |

- **Add More Plan** appends another `{ file, simulation_link_url, text_notes }` row (multi-row state array).
- **Submit Plan** → `POST /case_plans/upload` with `p_case_id`, `case_plans` = `JSON.stringify(rows)` (the non-file fields), and one `ipr_chart_files[i]` entry per row that has a file. Fire-and-observe the original's FormData keys exactly.
- **All plans** list → `GET /case_plans/:caseId`; each row: IPR chart link, simulation link, text notes, Edit / Delete / View actions.
- **Edit row** → single-row update: `POST /case_plans/upload/:id` with `ipr_chart` (file), `simulation_link_url`, `text_notes` (no `case_plans` JSON on the update path).
- **View** → the original iframe-src trick `src = ${API}/uploads/pdf/${ipr_chart}` is **dead on the rebuild**: `/api/uploads/pdf/:name` is bearer-auth'd (no `?token=` in URLs — §12), so a bare iframe gets 401. Fetch the file with the Authorization header (`GET /api/uploads/pdf/${ipr_chart}` → blob → `URL.createObjectURL`), then render the iframe/object with the objectURL; revoke on unmount. (Backend: `portal/backend/src/routes/casePlans.ts` serves it.)
- **Delete** → `DELETE /case_plans/:id` behind a confirm dialog.
- **`.zip` dropzone** (separate from the per-row file inputs) → field name **`ipr_chart_zip`**, `POST` to the plan upload endpoint with a visible progress bar (original uses an axios upload-progress handler; mirror the UX).
- Edit/Delete buttons gated `case-plans-update` / `case-plans-delete` (the original only checks `case-plans-update` for the Create tab; we keep the finer split from the API permissions table).

---

## 8B. Approvals CRUD (`/approvals`, `/create-approval`, `/update-approval/:id`, `/approval-detail/:id`)

All four routes are **correctly gated** in the original (`pending-approvals-list` / `-store` / `-update` / `-detail`) — unlike the case-plan route. Components: list `$R` @3576356, create `ZR` @3572926, detail `eS` @3578818, update `tS` @3580625.

**List** (`GET /pending-approvals?…`, paginated) — 4 columns, verbatim headers: `Case Id` · `Simulation link` · `Status` · `Action`. **Status cell:** `"1" == e.status ? "Approved" : "Cancelled"` (string compare — API returns status as `"1"`/`"0"`-style strings here).

**Create / Update form** (multipart, shared shape):

| Field | Name sent | Notes |
|---|---|---|
| Case Id | `p_case_id` | case select (`Select case` placeholder) |
| Simulation Link | `simulation_link_url` | text |
| Status | `status` | radio/select: `Approve` → `"1"`, `Cancel` → `"0"` (labels verbatim) |
| IPR Chart | `ipr_chart` | file upload |
| Comments | `comments` | textarea |

Submit → `POST /pending-approvals/store` or `POST /pending-approvals/update/:id` (both multipart). Page title `Pending Approval ` *(sic, trailing space)* on both forms; submit labels `Create Approval ` / `Update Approval `.

**Detail** (`GET /pending-approvals/:id`): `ipr_chart` fetched via the same **fetch-blob** pattern as §8A View (`GET /api/uploads/images/${ipr_chart}` with the Authorization header → objectURL; never a bare `<a href>` / `<img src>` and never `?token=` — the original hardcoded `https://api.casesportal.com/uploads/images/...` as an open link, which our auth'd route cannot mirror), `comments` rendered **sanitized** (original used raw `dangerouslySetInnerHTML` — we don't), `simulation_link_url` as a link. Delete from the list/detail behind a confirm (`DELETE /pending-approvals/:id`).

---

## 9. Case create/update form (`/create-case`, `/update-case/:id`)

Fields per recon §8 (required marked):

| Field | Req | Widget |
|---|---|---|
| Case Id | yes (super_admin) | text + `GET /check_case_id/:caseId` uniqueness check |
| Patient Name | ✅ | text |
| Patient Email | | email |
| Patient Gender | ✅ | Male/Female/Other |
| Patient Age | | number |
| Patient Location | | Overseas / Travelling / Local (Customized) |
| Case type | | **select** `Select case type` / `Upper only` / `Lower only` / `(3-3)` / `(5-5)` / `Full arch correction` (was free text; converted 2026-10-20, options = §6 toolbar list — edit mode keeps an out-of-list legacy value as an extra option) |
| Arch | | Upper only / Lower only / Both Arch |
| Expected Time | ✅ | Express 8 hrs (paid) / Super 24 hrs / Normal 48 hrs |
| Tooth Label Format | ✅ | Universal / FDI / Parlmer *(sic)* |
| Attachments / IPR / Extraction | | Yes/No |
| Chief Complaint | ✅ | text + PDF/ZIP/Image upload |
| Treatment Plan | | text + PDF/ZIP/Image upload |
| Upper stl file | ✅ | file |
| Lower stl file | ✅ | file |
| Stl Bite Scan file / 2 | | file |
| Xray images | | multi-file |
| Patient images | | multi-file |

Submit → `POST /patient_cases/store` or `POST /patient_cases/update/:guid` (multipart). Cancel → back to `/cases`.

**Uniqueness contract (2026-10-25):** `GET /check_case_id/:caseId` → `{ case_id, exists }`. `exists: true` means the id is taken — **including when held by a soft-deleted row** (probe and store both span deleted rows; the DB `@unique` on `caseId` has no partial index). Store/update return **422** `The case id has already been taken.` for any duplicate — active *or* soft-deleted — never 500. Same semantics for users (`username`/`email`) and every generic CRUD unique field.

---

## 10. Admin CRUD screens (pattern)

Shared pattern for users/roles/permissions/teams/sub-clients/approvals:

- **List:** paginated table, **sortable headers — full scope (2026-10-19 parity)**: click cycles **asc → desc → unsorted**; active header carries `sort_by=<key>&order=<asc|desc>` on the wire plus a `▲`/`▼` marker, sorting resets to page 1, third click strips both params (the endpoint's default order returns). Keys are a **per-endpoint whitelist** (never send anything else): generic groups via `sortFields` in `lib/crud.ts` (default `{id}`; roles/permissions add `name`+`guard_name`+`created_at`, teams `name`+`status`+`created_at`, sub-clients `name`+`client_id`+`status`+`created_at`), users via `SORT` in `routes/users.ts` (`first_name`, `last_name`, `email`, `id` — UI exposes `id`, `first_name` on the Name col, `email`), cases via `CASE_SORT` in `routes/cases.ts` (`id`, `case_id`, `status`, `case_category`, `name`, `email`, `gender`, `case_priority`, `start_date_time`, `created_at`, `updated_at`; UI exposes `case_id`, `status`, `case_category`, `name`, `email`, `gender`, `created_at` on `/cases`, `case_id`/`status`/`name`/`created_at` on completed+history). Unknown key → **200 + default order (id asc for generic; createdAt desc for completed+history; **`/cases` = bucket order since 2026-10-20** — status `NEW_CASE`(1) first, then `casePriority=urgent`, then `casePriority=modification`, then status {`7`,`9`,`10`,`15`}, then the rest; newest first by `createdAt` desc / `id` desc tiebreak inside every bucket)**, never 500. The bucket default is computed **only when no whitelisted `sort_by` is sent** (JS sort of id/status/priority/keys then hydrate — Prisma has no CASE orderBy) and **only on `GET /patient_cases`** (completed/history keep createdAt desc). **Static columns (pinned deviation 2026-10-19):** computed/relation columns never sort — Cases "Remaining Time" (computed countdown), "Clinic"/"Planner" (relation usernames), every screen's "Action" column; frontend must render them as plain `<th>` (no SortHeader button). Shared component `components/SortHeader.tsx` (`SortState` = `{key, dir} | null`, `nextSort()` handles the 3-state cycle). Plus search box + `Filter` + `Create New …` buttons. Teams header quirk (recon #10): first column header renders blank, headers `Permission ▲` / `Action` — **do not copy the mislabel**; use `Name` / `Action` (deviation, cosmetic only).
- **Create/Edit:** form → `POST /…/store` or `POST /…/update/:id`.
- **Detail:** `GET /…/:id` + delete button (`DELETE /…/:id`, confirm dialog).
- **Users extra (updated 2026-10-22):** roles = **single-select dropdown** (every user has exactly one role; wire = `roles: [id]` one-element number array — backend schema stays array). **NO teams field on the user form** (original portal user form has none; `teams` key omitted from store/update — omitting leaves existing team links untouched; teams are assigned via `POST /team/assign-teams` / `remove-teams` from the teams screens, not the user form). **permissions checkbox grid (2026-10-21 A1/B1)**: slugs from `GET /permissions` (perPage 100); prefill from detail-only `direct_permissions` (direct `UserPermission` layer only — role-inherited slugs are NOT pre-checked, checking them converts them to direct grants); submit always sends `permissions: string[]` (wholesale replace of the direct set; unknown slug → 422 from the server). `permissions` on the row = role ∪ direct (RBAC payload, display-only). Profile-pic upload `POST /user/profile-pic-update`, team detail `GET /team/get-teams-detail/:id`.
- **Roles/Permissions:** name (slug) + guard_name. Permission pages: page-size select 5/10/20.

---

## 11. Notifications

`GET /notifications?current_page=N&paginate=yes` → rows (title, body, url_action, is_read, created_at). `GET /notifications/:id` detail. `POST /notifications_read_all` (self — clears the auth user's own unread; no permission slug required). Badge count: `notifications_admin_count` (super_admin) or `notifications_case_submission_count` (case_submission) from session; other roles see 0 badge. Row click → `url_action` route.

**Writes (`POST /notifications/store`):** **no `notifications-*` permission slug exists** (recon §7 — never invent one). The SPA exposes **no self-serve create UI** (recon zero-write; the screen is list/read-only), so the endpoint is staff-only by **role**: `super_admin` + `case_submission` → 403 for everyone else (deviation D-4B-1, logged in `portal/IMPLEMENTATION_LOG.md` — the original's gate is unknown, this is a safe-default tightening). Body: `{title, body, url_action, user_id}` (multipart tolerated; `user_id` = notification recipient). Server stamps `created_by` = actor; unread counters pick it up automatically via `userJson.ts`.

---

## 12. File handling

Upload with the owning form (multipart field names from recon §8 / §4.2). Preview/download of any protected file — case files (`GET /api/files/:guid`), case-plan IPR charts (`GET /api/uploads/pdf/:name`), approval IPR charts (`GET /api/uploads/images/:name`) — is **fetch-blob only**: request with the `Authorization: Bearer …` header, read the response as a blob, `URL.createObjectURL` for `<img>`/`<iframe>`/download, revoke the objectURL on unmount. **Never** `?token=` in URLs (leaks via logs/history/referrer) and never a bare `<img src>`/`<a href>` to an auth'd route (401). Show file-size and type guards client-side (STL/ZIP/PDF/PNG/JPG; ≤200 MB).

---

## 13. Definition of done (frontend)

- Every route in §2 renders with correct gating (see `QA-PARITY-CHECKLIST.md` role matrix).
- All 5 label maps + transition guards match the blueprint tables byte-for-byte (sic included).
- Loading/empty/error states on all data screens; no unhandled promise rejections; no `dangerouslySetInnerHTML` without sanitizer.
- `npm run build` clean; Playwright smoke: login → dashboard tiles → case list filter → case detail Form A submit → timeline row appears → history shows the event.
