# Regression: cross-suite fixture-prefix collision (test wipe nukes parallel suite)

**Date:** 2026-10-13
**Broke:** full-suite run `npm test` (`node --import tsx --test tests/*.test.ts`) → 74 pass / 25 fail
(`phase4b.test.ts` all failed). Passing: phase4b alone 25/25; phase4b paired with
`auth` / `cases` / `statusMachine` all green. Pair `crud + phase4b` reproduced 15/25-fail.

## Symptom

Every phase4b failure was the same:

```
AssertionError: login failed: {"message":"Invalid credentials","data":null,"status":401}
  at login (tests/phase4b.test.ts:54)   ← inside test.before() hook
```

`before()` failed at the first `login(ADMIN.email, ADMIN.password)`; node:test attributed
the hook error to all 25 tests (subsequent ones failing in ~0.05 ms = no server/hook state).

## Root cause

Shared DB + parallel test files (node:test runs each file in its own process, concurrently).
Fixture wipe predicates overlap:

- `tests/crud.test.ts:13` — `const P4 = "p4"`; its `wipeFixtures()` (run in **both**
  `test.before` and `test.after`, lines 62–74) deletes
  `prisma.user.findMany({ where: { username: { startsWith: "p4" } } })`.
- `tests/phase4b.test.ts:12` (then) — `const P4B = "p4b"`; usernames `p4badmin`, …

`"p4badmin".startsWith("p4") === true` → crud's wipe (its `before()` or `after()` running
mid-phase4b) deleted phase4b's freshly created users between phase4b's `createUser()` and
its `login()` → generic 401 (no-enumeration contract) → hook failure → whole file red.

Not a port issue (all suites use ephemeral `app.listen(0)`), not a password issue.

## Fix

Renamed phase4b's fixture namespace **`p4b` → `q4b`** (and `P4b` → `Q4b` in passwords,
`P4B` → `Q4B` constant) **only inside `tests/phase4b.test.ts`** —
outside crud's `p4*` wipe namespace. No crud change (its broad `startsWith "p4"` wipe is
intentional for crashed-run recovery and was pre-existing).

Namespace map after fix (keep any future suite outside these):

| Suite | username prefix | wipe predicate |
|---|---|---|
| auth.test.ts | (explicit ids) | `id in [...]` |
| cases.test.ts | `cs` | `username startsWith "cs"` |
| crud.test.ts | `p4` | `username startsWith "p4"` |
| statusMachine.test.ts | `@sm-test.local` emails | `email endsWith "@sm-test.local"` |
| phase4b.test.ts | **`q4b`** (was `p4b`) | `username startsWith "q4b"` |

## Also audited (no action needed)

- `cases.test.ts:621` uses `.find(...)` + `assert.ok(row)` (not `every()`) on an unfiltered
  histories list → other suites' case_ids don't break it.
- `crud.test.ts:371` `every(email.includes("p4"))` runs on a **search-scoped**
  (`?search=p4u1`) result → foreign users can't appear in it.
- All suites listen on port 0 (ephemeral) → no port collisions.

## How tested

1. `npx tsc --noEmit` → 0 errors.
2. `node --import tsx --test tests/phase4b.test.ts` → 25/25.
3. Repro pair `crud + phase4b` → 40/40 (was 15 pass / 25 fail).
4. Full suite `npm test` → **99/99 pass, exit 0** (was 74/25).
