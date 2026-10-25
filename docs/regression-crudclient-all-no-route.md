# Regression — crudClient.all() targets a backend route that does not exist

**Date:** 2026-10-21 · **Project:** clearalignershub (portal/dashboard + portal/backend)

## What broke

First run of `portal/dashboard/scripts/e2e-role-permissions.mjs` failed twice:

1. `FAIL — API: new role attaches 0 permissions` then `Error: permissions/all → 404`
2. `GET /api/roles/:id/permissions` also 404'd even though the backend source shipped
   `rolesExtrasRouter` (roles.ts) with that exact route.

## Root causes (two, independent)

### 1. `crudClient.all()` is an aspirational API — no backend route

`portal/dashboard/src/api/index.ts:907` documents `GET /{base}/all → Row[] (for dropdowns)`
and `crudClient` implements `all: () => request(\`${b}/all\`)`. But
`portal/backend/src/lib/crud.ts` defines only `/`, `/:id`, `/store`, `/update/:id`,
`DELETE /:id` — **no `/all`**. Any `.all()` call 404s at the backend catch-all
(`routes/index.ts` `app.use("/api", … 404)`).

- `permissionsApi.all()` (first caller of crudClient.all) hit this.
- `casePlansApi.all()` never noticed: case plans uses a **custom** client
  (`api/index.ts:665`) that forwards page/perPage to the paginator list route.
- Fix used: `permissionsApi.list({ perPage: 100 })` → paginator `data.data`
  (80 permissions in seed; raise perPage if catalog exceeds 100).
  Applied in `RolePermissionsPanel.tsx` + the e2e `permIds()` helper.
- Alternative (rejected, scope): adding `/all` to `crudRouter` churns every group.

### 2. Stale non-watch backend process hid the rolesExtras routes

The API on :4000 was a plain `tsx src/index.ts` started 2026-10-20 19:19.
`src/routes/roles.ts` was last edited 2026-10-21 03:00 — **after** boot, and
plain tsx does not reload. The running process had no `rolesExtrasRouter`
mounted → `/api/roles/:id/permissions` fell through to the catch-all 404.
An older `tsx watch` (Oct 18) was also lingering with a dead child.

- Fix: killed both stacks; restarted via `npm run dev` (tsx watch) →
  `clearalignershub-api listening on :4000`, routes live.
- Rule: the dev backend must run under **watch** (`npm run dev`), otherwise any
  route added after boot is invisible until manual restart. Symptom tell:
  source clearly has the route + unit tests pass, but live HTTP 404s
  (especially with the generic `{message:"Not found"}` envelope).

## Side effect

The crashed first run skipped its `finally` cleanup (create/permIds ran
outside the try) → orphan throwaway role id 80. Deleted via
`DELETE /api/roles/80`. Script restructured: role create now inside `try`,
`roleId` hoisted, `finally` guards on non-empty id.

## How it was tested

- `node scripts/e2e-role-permissions.mjs` → **ALL CHECKS PASSED** (23 checks,
  cleanup DELETE 200); artifacts `e2e-artifacts/role-permissions-*.png` +
  `role-detail-render.png`.
- `npx tsc --noEmit` 0; `npm run build` OK (vite).
- Backend `npm test` **125/125** (unchanged — no backend code edits).
- Live curl/node probes: `GET /api/permissions?per_page=100` → 200 total=80;
  `GET /api/roles/:id/permissions` → 200 after backend restart.
