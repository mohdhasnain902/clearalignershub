# Regression: bare-date `date_to` filter closed the day window 5h early on non-UTC hosts

**Date:** 2026-10-23 (found during post-reseed backend suite run)
**Severity:** real product bug (time-of-day-dependent), not test-only
**Status:** FIXED

## What broke

`phase3-parity.test.ts` → `/cases_histories filters … date range` failed with
`date range missing today's case` — but only when run between **18:00–24:00 UTC**
(local UTC+5: 00:00–05:00). During the rest of the day it passed.

## Root cause

`src/lib/filters.ts` `dateRange()`:

- `new Date("YYYY-MM-DD")` parses a bare date as **UTC** midnight.
- The inclusive end-of-day adjustment then called **`lte.setHours(23,59,59,999)`**
  — `setHours` sets **local** time components.
- On a UTC+5 host that produced `lte` = `2026-10-22T23:59:59.999+05:00`
  = `2026-10-22T18:59:59.999Z` — the window ended **5 hours early (UTC)**.
- Cases created after 18:59Z ("today" on the server) were filtered out of
  `?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` queries.

On a UTC host the two conventions coincide, so the bug is invisible there —
it only shows on hosts whose local tz ≠ UTC, and only in the offset window.

## Fix (parity-correct)

`src/lib/filters.ts:39` — `lte.setHours(...)` → **`lte.setUTCHours(23, 59, 59, 999)`**
(+ comment citing this regression). Matches Laravel Carbon bare-date semantics
(end of day in UTC) and the UTC parse of `new Date("YYYY-MM-DD")`.

`dist/` rebuilt (`npm run build`); the dev API runs `tsx watch src/index.ts`
so the edit hot-reloaded — verified listener pid changed/healthy (401 on
unauthenticated `/api/patient_cases` = up).

## How it was tested

- `npx tsx --test tests/phase3-parity.test.ts` → **8/8** (was 7/8 during the
  18:00–24:00 UTC window; now window-independent by construction — the fix
  makes the test pass *because* the window is right, not because of the clock).
- Full backend `npm test` → **135 pass / 0 fail**.
- `node scripts/e2e-cases.mjs` → ALL CHECKS PASSED (server reloaded + filter
  change; no list/countdown regressions).

## Lesson

Never mix UTC date parsing (`new Date("YYYY-MM-DD")`) with local-time
mutators (`setHours`/`getHours`) in the same value — pick one tz axis and
stay on it (here: UTC, matching Carbon). Time-of-day flakes on a dev box are
a tell for a tz-mixing bug, not flaky tests.
