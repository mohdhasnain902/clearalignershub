# Regression: dashboard CRUD lists 404 — double `/api` prefix

**Date:** 2026-10-18
**Broke:** SPA admin CRUD lists (Users, Roles, Permissions, Teams, Sub-clients) + cases list/detail — every row rendered "Not found" with 0 records.
**Symptom in e2e:** none (suites target specific list rows and never hit the broken factory paths in this configuration); found by manual browsing — every list page showed the envelope error instead of rows.

## Root cause

`dashboard/src/api/index.ts` built request paths with `/api/...` hardcoded while `request()` already prepends `API_BASE = '/api'` (api/index.ts:13, fetch at :68). Two sites double-prefixed:

1. **`crudClient` factory** — paths were `` `/api/${base}/…` ``. All five CRUD lists (`usersCrudApi`, `rolesCrudApi`, `permissionsApi`, `teamsApi`, `subClientsApi`) requested `/api/api/users`, `/api/api/roles`, … → backend has no such routes → envelope `Not found`.
2. **`patientCasesWriteApi`** — `store`/`update` used literal `/api/patient_cases/store` and `/api/patient_cases/update/:id` → same double prefix on case create/update.

List/detail paths in `patientCasesCrudApi` (`/patient_cases?…`) were already correct (no `/api/` prefix), which is why the S5 cases e2e suite stayed green while the five CRUD list pages were dead.

## Fix

`dashboard/src/api/index.ts` — strip the hardcoded `/api` from every path handed to `request()`:

- `crudClient` (api/index.ts:914): path base is now `` const b = `/${base}` `` with the comment "request() already prepends API_BASE ("/api"), so base must NOT include it."
- `patientCasesWriteApi.store` → `` `/patient_cases/store` ``; `.update` → `` `/patient_cases/update/${id}` `` (api/index.ts:1082-1097).

Rule: **no path passed to `request()` may start with `/api`.** Grep `'/api/` in `src/api/index.ts` → 0 hits after the fix.

## Test

- Browser pass (super_admin @5174): Users 15 rows, Roles, Permissions, Teams, Sub-clients, Cases 32 (demo seed), Dashboard tiles, Notifications 15 — all render data, 0 console errors.
- Write-path resolution (backend :4000, bearer token):
  - `POST /api/patient_cases/store` (empty multipart) → **422** envelope `The name field is required.` (route resolves, validation fires).
  - `POST /api/patient_cases/update/no-such-guid` → **404** envelope `Not found` from `cases.ts:604` `fail(res, 404, "Not found")` after `findCase` miss — app handler, not Express no-route (no-route would be bare HTML/`Cannot POST`).
- All 6 e2e suites green post-reseed: shell, cases, dashboard, history, approvals, notifications (S5 seed for cases; demo seed restored after for browsing).

## Related but distinct

- `e2e` fixture drift (not this bug): suites pin the S5 12-row matrix; demo seed carries 32 cases → `e2e-cases` footer expects `1-5 of 12`. Fix = `npx tsx prisma/seed-cases-s5.ts` before suites (existing convention, see regression-s5-seed-pendingapproval-fk.md). Demo seed only wipes `Demo note*` notifications, so the single unread `E2E badge seed` row (shell badge=1 contract) survives `seed-demo.ts` untouched.

## Rule going forward

When adding a new API call in `src/api/index.ts`, build the path relative to the resource (`/users/store`), never with `/api` — `request()` owns the prefix. If a page shows envelope "Not found" while the backend route exists, check for a double prefix first.
