# Regression: demo seed leaked a row into the client scope via `createdBy`

**Date:** 2026-10-18 · **Project:** clearalignershub portal

## What broke
`seed-demo.ts` v1 set `createdBy: 390` (testclient) on DEMO-002. `GET /api/patient_cases`
as `client@clearalignershub.test` returned **4 rows** instead of the e2e-pinned **3**
(`e2e-cases.mjs` scenario B: `expectRows(3)` + range `1-3 of 3`).

## Root cause
Client scoping is **`createdBy OR clientId OR subClient`**
(`portal/backend/src/routes/cases.ts:438-440`), not `clientId` only. Any demo row
authored by the testclient user leaks into its list/dashboard scope.

## Fix
- `prisma/seed-demo.ts`: DEMO-002 `createdBy` removed (defaults to SUPER=389); safety
  contract comment extended: `createdBy NEVER 390`.
- Verified: testclient sees exactly `S5-001, S5-004, S5-012` (3), demo-client sees its
  own 3 DEMO rows, super sees 30 (12 S5 + 18 DEMO).

## How tested
1. `npx tsx prisma/seed-demo.ts` (idempotent wipe+reload), then scope checks via
   `/api/patient_cases` for super / testclient / demo-client.
2. Full e2e restore cycle: `npx tsx prisma/seed-cases-s5.ts` (now wipes `DEMO-*` cases +
   their RESTRICT approvals) → total 12, DEMO count 0 → `node scripts/e2e-cases.mjs`
   **ALL CHECKS PASSED** → `node scripts/e2e-dashboard.mjs` **ALL PASS** → reload demo
   seed for browsing.

## Rule for future seeds/fixtures
Never author fixture rows as an e2e-pinned user (390). Scope dims that must stay
untouched by demo data: `createdBy`, `clientId`, `subClient` + priority
`urgent|modification` + status `4|5|17` (all pinned by `e2e-cases.mjs`).
