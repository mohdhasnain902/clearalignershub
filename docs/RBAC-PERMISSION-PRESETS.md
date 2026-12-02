# Role permission presets (what to tick after the view-only default)

Since commit `835174a` every non-super_admin role starts with only `patient-cases-list` + `patient-cases-detail`. A role is useless for its job until you grant the permissions below in **Roles → edit role → permissions**. The "old default" column is what the seed granted before; "Review" marks grants I recommend not copying (F-22).

Companion docs: `docs/REVIEW-FIXES-2026.md` (the fix log and default policy), `docs/DATA-MODEL.md` §3 (role ↔ permission table).

## Capability bundles the code depends on

The assign dropdowns list users by **permissions held**, not by role name. If nobody holds a bundle, nobody can be assigned:

| To assign a... | The person's role must hold ALL of |
|---|---|
| Treatment planner | `approve-planner-case` + `case-plans-store` |
| QA | `reject-planner-case` + `ready-for-qa` |
| Post-processing | `upload-stl-file` + `upload-container-file` |

| To do this | The actor's role needs |
|---|---|
| Assign planner/QA/post-processing to a case | `patient-cases-case-assign-to` |
| Create a case | `patient-cases-store` |
| Edit a case | `patient-cases-update` |
| Cancel (19) / Approve plan (15) / Direct-printing ready (16) | `case-cancel` / `case-approve-plan` / `case-direct-print-ready` |
| Send a manual notification | `notifications-store` |

Visibility: `client`/`sub_client` (case visibility `own`) see their own cases. Internal roles (`stage`) see the statuses implied by their workflow permissions **plus every case assigned to them**. A `stage` role with only list + detail sees only cases assigned to it or created by it, never unassigned cases.

## Old defaults, per role (reference)

| Role | Old default permissions | Review |
|---|---|---|
| case_submission | patient-cases-list, -detail, -store, -update, -delete, -case-assign-to, users-list, ready-for-qa, need-more-case-info, update-case-info, sub-client-list, sub-client-detail, teams-list | `users-list`, `teams-list` expose every user's email; `-delete` is broad |
| quality_check | patient-cases-list, -detail, -store, -update, -delete, -case-assign-to, ready-for-qa, reject-planner-case, approve-planner-case, need-more-case-info, update-case-info, need-case-modification | `-store`/`-delete` questionable |
| treatment_planner | patient-cases-list, -detail, -store, -update, -delete, -case-assign-to, approve-planner-case, reject-planner-case, need-case-modification, case-plans-list/-store/-update/-detail/-delete, simulations-* (5), check-stl-files | holds both approve and reject of its own plans (no separation of duties); `simulations-*` and `check-stl-files` are not enforced anywhere (dead) |
| post_processing | patient-cases-list, -detail, -update, upload-stl-file, upload-container-file, case-step-files-modification, case-container-files-modification, case-plans-list/-store/-update/-detail/-delete | the two `*-modification` permissions are the ones that request modifications (statuses 13/14); confirm they should sit with post-processing, not with the client or QA |
| client / sub_client | patient-cases-list, -detail, -store, -update, -delete, -case-assign-to, approve-case-by-ortho, reject-case-by-ortho, case-complete | `-delete` and `-case-assign-to` for clients are questionable; `reject-case-by-ortho` is not enforced anywhere (dead) |

## Dead permissions (granting them changes nothing)

`modification-receiveds-*`, `need-more-info-*`, `step-file-ready-*`, `simulations-*`, `reject-case-by-ortho`, `check-stl-files`, `case-plan-upload`, `usama`.

---

## Verification (2026-12-03, at `ed04592`)

- **Assign bundles** — `portal/backend/src/routes/cases.ts:837` `ASSIGN_KINDS`:
  `planner: ["approve-planner-case","case-plans-store"]`, `qa: ["reject-planner-case","ready-for-qa"]`,
  `post_processing: ["upload-stl-file","upload-container-file"]`. Matching is AND-ed per slug in
  `usersWithAllPerms`, and `GET /user/assignable/:kind` is gated by `patient-cases-case-assign-to`.
- **Status scope** — `portal/backend/src/lib/statusMachine.ts` `STATUS_PERM_SCOPE` is the only source of
  stage visibility; it contains no entry for list/detail, so a list + detail role gets zero stage statuses
  and falls back to `involvementWhere` (created-by, client, planner, QA, post-processing, assignee, parent client).
- **Visibility** — `portal/backend/src/lib/caseAccess.ts` `caseScopeWhere`: `all` → everything,
  `own` → involvement only, `stage` → permitted statuses OR involvement. `CASE_SCOPE` in the seed sets
  `super_admin: all`, `client`/`sub_client`: `own`, custom roles default to `stage`.
- **Dead list** — all eight groups have zero references anywhere under `portal/backend/src`.
  In contrast `case-cancel`, `case-approve-plan`, `case-direct-print-ready`, `notifications-store`,
  `ready-for-qa`, `need-case-modification`, `update-case-info`, `need-more-case-info`, `case-complete`,
  and `approve-case-by-ortho` are each wired to a guard or status scope.
- **Old defaults** — the table is reproduced from `git show 408cbd7:portal/backend/prisma/seed.ts`
  (`ROLE_BINDINGS`), which is the last seed before `835174a`.
