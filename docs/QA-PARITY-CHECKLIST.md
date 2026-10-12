# ClearAlignersHub — QA Parity Checklist

**When:** after each implementation phase (ARCHITECTURE §11) and before calling the rebuild “done”. **Against:** `CASESPORTAL-BLUEPRINT.md` (+ recon where noted). **Modes:** automated API tests (vitest/supertest on backend) + Playwright (dashboard) + manual threat-model pass.

Legend: `[ ]` open · `[x]` pass · `[!]` failed (must log in `docs/regression-*.md` per hard rule).

---

## 1. Schema & seed

- [ ] `prisma migrate` clean; old demo models (Case/CaseFile/Conversation/Message) gone; old seed deleted (deviation D7).
- [ ] 80 permission slugs present, verbatim (`GET /permissions` count = 80; spot-check `teams-assings-to-users`, `usama`, `Parlmer Notation` enum).
- [ ] 7 roles present; `super_admin` bound to all 80.
- [ ] Demo users exist for all 7 roles; login works for each.
- [ ] ~15 demo cases cover statuses {1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,18,19}; **no case in 17**.
- [ ] Every non-19 case has ≥1 `case_status_users` row; timelines render.

## 2. Auth & session

- [ ] `POST /login` wrong password → 401 + envelope; no token leak.
- [ ] `GET /user/get_user_from_token` returns `permissions[]` (80 for super_admin), `role_name`, `cases_N_count` set.
- [ ] Bearer missing/expired → 401 on every protected route (fuzz 3 routes).
- [ ] `POST /password/update` changes password; old token still valid (parity choice) or invalidated — document actual.
- [ ] Alias `POST /user/password-update` hits same handler.
- [ ] SPA 401 handler clears token and redirects `/login`.

## 3. Status machine — exhaustive (automate)

For **every** row of blueprint §7.3 (Form A) and Form B:

- [ ] **Allowed:** setup case in `from` status with an actor holding the perm → POST succeeds, `CaseStatusUser` row written, status updated.
- [ ] **Blocked (perm):** actor lacks perm → 403, status unchanged, no row.
- [ ] **Blocked (from):** case in wrong status → 403, status unchanged.
- [ ] **Blocked (username, D1):** transition 15/19 and 15→9 require `super_admin`; non-super_admin with `approve-case-by-ortho` gets 403.
- [ ] **No options for 1, 2, 16, 17** in Form A; 17 has **no writer anywhere** (grep API tests for `case_status: 17` → only the `/history` filter accepts it as a query value).
- [ ] **D3:** `super_admin` 15→16 works; exits from 16 are exactly 3/4/18.
- [ ] Terminal states: 18 and 19 accept no outgoing transitions.
- [ ] Loops: 11→13→11 and 12→14→12 round-trip.

**Q6 `user_id` routing** (inference-as-spec):

| Target | Assert `CaseStatusUser.user_id` resolves to |
|---|---|
| 3 | case.qa_id |
| 4,5,6,8 | case.planner_id |
| 7,9,10,11,12,15,18,19 | case.client_id (owner) |
| 13,14 | case.post_processing_id |

**Q5:** `POST /patient_cases/case_assign_to` sets status **2** + history comment `Case is assigned to <planner>`.

**Q4:** status 15 POST produces a `case_status_users` row even though no client `V()` event exists for 15 (server-written). Verbatim `V()` comment strings (blueprint §7.4, 11 rows incl. sic `STL FIles Ready`, `Direct Priniting Files Ready`) present as `cases_status_users_comments` for statuses 5,8,9,10,11,12,13,14,16,18,19.

## 4. Label maps — byte-for-byte

- [ ] Map F-A `/cases` filter: 17 options, `Select ` trailing space, 15 = `Approved Plan`, includes 19, omits 16/17.
- [ ] Map F-B `/history` filter: 18 options, 15 = `Pending direct printing files`, omits 19.
- [ ] Map B badge: 1–15+18+19; 5 = `Case Updated by Ortho`, 15 = `Approve Plan`, 19 = `Case Canceled`; **16/17 render blank** (not `undefined` text — blank).
- [ ] **`/cases` table status cell** = Map B `oB[status] || "Unknown"` (Map B + Unknown fallback — **not** Map T). Unknown fallback renders only for out-of-enum values.
- [ ] **`/history` table** = full Map T chain statuses **1–18** (15 = `Pending direct printing files`, 16 = `Direct printing files ready`, 17 = `Need direct printing files Modifications`), 19 → `""`.
- [ ] **`/history-detail` chips: two chains, both reproduced.** Chain A (status ∉ {2,3,6}): 1–15+18, 15 = `Approve Plan`. Chain B (else): 1–15+18, 15 = `Plan Approved`. Both omit 16/17/19 → `""`. They intentionally disagree **only** at 15 — byte-check both.
- [ ] Map TILE: all 17 labels verbatim incl. padding spaces; share = 2 decimals; icon threshold 50 %.
- [ ] Form A/B option labels verbatim (leading/trailing spaces, `Approve Treatement plan`, `Need Continer Files Modification`).

## 5. Dashboard tiles × roles (blueprint §7.6)

Per role (7), assert each tile visible/hidden exactly per the table (D1: tiles 15/19 = super_admin only). Counts equal SQL `COUNT` per status; `All cases` = total; percentage = count/total.

## 6. Screen gating × roles

- [ ] `client` / `sub_client`: admin sections hidden (Users/Roles/Permissions/Teams blocks absent); `/users` route 403s without `users-list`.
- [ ] `post_processing`: sees post-group tiles; case detail on status 9/13 shows Form B branch.
- [ ] `super_admin`: sees everything; Form A on a status-16 case shows exactly `Ready For QA / Need More Info / Complete Case`.
- [ ] Notifications: only `super_admin`/`case_submission` badge counts nonzero; `/notifications` reachable by all, `read_all` works.
- [ ] Approvals gates: `pending-approvals-list` gates `/approvals`, `-store` gates `/create-approval`, `-update` gates `/update-approval/:id`, `-detail` gates `/approval-detail/:id` (these four are correctly gated in the original — 403 without the slug).
- [ ] Case-plan page `/case-detail/plan/:id` is **properly gated** on `case-plans-detail` (deviation D10 — the original's route check was a dead comma-operator and always rendered; we fix it; assert 403 without the slug).
- [ ] `/history` plan tabs (`All plans` / `Create Plan`) hidden without `case-plans-update`.

## 7. API inventory (55 templates)

Smoke each (GET list/detail, POST store/update, DELETE) for happy path + auth rejection. Confirm **zero** PUT/PATCH handlers exist. Filters (blueprint §4.3) return filtered rows; sic param `is_prority_cases` accepted.

## 8. Case form & files

- [ ] Create required-field validation matches recon §8; `check_case_id` rejects duplicates.
- [ ] Update preserves guid; files land under `storage/<caseGuid>/`; `/api/files/…` 401s without token.
- [ ] STL storage-reference select = 10 options verbatim.
- [ ] Upload cap 200 MB enforced (server rejects oversize with envelope, not crash).
- [ ] **Case plan editor (FP §8A):** multi-row create posts `p_case_id` + `case_plans` JSON + `ipr_chart_files[i]`; Add More Plan appends rows; Edit posts single-row to `POST /case_plans/upload/:id`; Delete confirms; PDF iframe resolves `${API}/uploads/pdf/${ipr_chart}`; zip dropzone posts field `ipr_chart_zip`.
- [ ] **Approvals (FP §8B):** list Status cell `"1"` → `Approved` else `Cancelled`; create/update multipart fields `p_case_id`, `simulation_link_url`, `status` (`Approve`/`Cancel`), `ipr_chart`, `comments`; detail renders comments **sanitized** (not raw `dangerouslySetInnerHTML`); delete confirms.

## 9. History

- [ ] `/cases_histories` filters work; `/history` table = full Map T 1–18, 19 → `""` (see §4).
- [ ] `/history` tab hybrid: `Case History` / `All plans` / `Create Plan` tabs render; plan tabs hidden without `case-plans-update`; embedded plan editor works identically to §8A.
- [ ] `/history-detail` chips: both ternary chains render; 15 = `Approve Plan` in chain A, `Plan Approved` in chain B (see §4).
- [ ] `/cases` list **Remaining Time** column: countdown ticks live; `<=8h` → `red-time`, `<=16h` → `yellow-time`, else `green-time`; case-detail strip has **no** color class (only `Time left HH:MM:SS`).
- [ ] Quick-filter param presets: Urgent → `is_prority_cases=1`, Modifications → `is_modification_cases=1`, Need More Info → `case_completed=4`, Updated By Ortho → `case_completed=5`; Filter button clears both `is_*` flags and maps route segment → `status`, select → `case_completed`.
- [ ] Timeline on case detail shows suffix + comments (sanitized).
- [ ] After Form A submit of 5/8/9/10/13/14/18/19/11/12/16, matching comment text appears.

## 10. Threat-model / edge pass (manual)

- [ ] IDOR: client A cannot `GET /patient_cases/:guid` of client B (403/404).
- [ ] Permission forgery: non-super_admin POSTing `users/store` → 403.
- [ ] Status forgery: POST `case_status: 99` or negative → 400/403.
- [ ] Upload: `.exe` renamed `.stl` rejected (ext allow-list); path traversal in filename neutralized (UUID rename).
- [ ] XSS: comment body with `<script>` renders inert.
- [ ] Pagination: `current_page` beyond last → empty data, no 500.
- [ ] Soft-deleted user/case excluded from lists and login.
- [ ] Rate-limit login (≥5 rapid failures → 429) — new hardening (D8, not in original; document).
- [ ] After `POST /password/update`: token is **cleared** and session dead on next call (deviation D9 — the original redirected to `/login` but left `localStorage.token` valid; we clear it).

## 11. Deviations register (intentional — do not “fix” back)

| ID | Deviation | Verified as intended |
|---|---|---|
| D1 | `CAaligner@cco` → `super_admin` gates (transitions 9/15/19, tiles 15/19) | [ ] |
| D2 | Single `/login`, no white-label routes | [ ] |
| D3 | `super_admin` setter for 15→16 | [ ] |
| D4 | One password endpoint + alias | [ ] |
| D5 | Local-disk storage | [ ] |
| D6 | `usama` slug exists, gates nothing | [ ] |
| D7 | Old demo data deleted | [ ] |
| D8 | Login rate-limit (≥5 rapid failures → 429) — new hardening | [ ] |
| D9 | Password change clears token (original left token valid after redirect to `/login`) | [ ] |
| D10 | `/case-detail/plan/:id` properly gated on `case-plans-detail` (original comma-operator bug left it open to any authed user) | [ ] |

## 12. Sign-off

| Gate | Owner | Date | Result |
|---|---|---|---|
| §1–3 backend automated | | | |
| §4–6 frontend automated (Playwright) | | | |
| §7–9 integration | | | |
| §10 manual threat pass | | | |
| §11 deviations acknowledged | | | |

**Done = all §1–11 checked, zero open `[!]`, regressions documented in `docs/regression-*.md` with root cause + fix + test.**
