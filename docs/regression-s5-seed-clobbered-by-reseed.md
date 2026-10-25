# Regression: S5 e2e-cases timed out — seed matrix clobbered by a later reseed

**Date:** 2026-10-18
**Project:** ClearAlignersHub dashboard (`portal/dashboard`)
**Found by:** running `scripts/e2e-cases.mjs` to verify the paginator-above-table move.

## What broke

`e2e-cases.mjs` timed out in `scenarioA` at `expectRows(page, 12)` (expand
per_page=5→20 and wait for all 12 S5 rows). Everything before it that
doesn't depend on the total passed (placeholders, quick-filter labels, 11
headers, rows-per-page options, Prev disabled on page 1). The very first
footer assertion failed:

```
FAIL — A: footer range "1-5 of 12" at default per_page=5
```

Observed instead: **`"1-5 of 32"`** — the paginator was rendering correctly
(per_page=5 applied, 5 rows shown) but against **32** live `PatientCase`
rows, not the **12** the suite's seed matrix defines.

## Root cause

The suite does **not** reseed — its header comment requires the S5 seed to
already be applied (`npx tsx prisma/seed-cases-s5.ts` from `portal/backend`).

A later reseed (the S10 approvals work / demo seed) had wiped and re-inserted
**32** rows instead of the 12-row S5 matrix. The `PatientCase` table held
`S5-*` **and** `DEMO-*` rows together (confirmed: `caseId` spanned
`DEMO-001` … `S5-012`, 12 `S5-%` + 20 others = 32 live). Because the list
endpoint returns every live case for the super_admin, the paginator's
`total` became 32, so `range` computed `1-5 of 32` instead of `1-5 of 12`,
and `expectRows(12)` could never match.

This is **not** a paginator-DOM bug from the footer move — every `data-testid`
(`cases-footer`/`cases-range`/`cases-per-page`/`cases-prev`/`cases-next`) was
unchanged and located fine; the range label simply reflected real (wrong) data.

## Fix

Re-run the idempotent S5 seed to restore the pristine 12-row matrix:

```bash
cd portal/backend && npx tsx prisma/seed-cases-s5.ts
# → deleted 32 stale row(s), inserted 12, live total 12
```

The script already deletes prior `S5-*` + `DEMO-*` + `E2E share seed`
(empty-`caseId`) rows before re-inserting (seed-cases-s5.ts:160-174), so it
cleans up the extra DEMO rows automatically.

No code change required.

## How tested

- `npx tsx prisma/seed-cases-s5.ts` → `deleted 32 stale row(s), inserted 12, live total 12`.
- `node portal/dashboard/scripts/e2e-cases.mjs` → **ALL CHECKS PASSED** (was: timeout after the range FAIL).
- Re-ran the other 5 suites to confirm the paginator move itself is sound:
  `e2e-approvals` / `e2e-dashboard` / `e2e-history` / `e2e-notifications` /
  `e2e-shell` → **all green**.
- `npx tsc --noEmit` in `portal/dashboard` → clean.

## Rule going forward

1. The S5 e2e suite shares the dev DB with every other seed (demo, S10
   approvals, dashboard share-seeds). Any reseed that inserts rows outside the
   S5 matrix will inflate the list `total` and break `expectRows(12)` + the
   `1-5 of 12` range assertion — **re-run `seed-cases-s5.ts` immediately
   before any `e2e-cases.mjs` pass**, same as the countdown-color rule in
   `regression-s5-seed-pendingapproval-fk.md`.
2. A paginator timeout at `expectRows(N)` is a **data** precondition failure,
   not a DOM/testid regression — check `PatientCase` live count (and that
   `caseId` matches the expected matrix) before suspecting the footer move.
3. Distinguish "seed matrix missing" (0 S5 rows) from "seed matrix clobbered"
   (S5 rows present but extra DEMO/share rows inflate `total`) — both show up
   as a wrong `range`, only the latter has `S5-%` rows present.
