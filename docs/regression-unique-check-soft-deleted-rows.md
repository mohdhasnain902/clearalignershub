# Regression — unique checks filtered `deletedAt`, DB `@unique` did not (500 instead of 422)

**Date:** 2026-10-25 · **Project:** clearalignershub portal backend · **Severity:** 500 on valid user input

## What broke

Three write paths returned **500** (Prisma P2002) instead of the intended **422 Laravel-style validation message** whenever the duplicate value was held by a **soft-deleted** row:

1. `POST /patient_cases/store` / `update` — duplicate `caseId` (surfaced by `e2e-stl-files.mjs` re-run: first run's `finally` soft-deleted `STL-GATE-1`, second run's store 500'd).
2. `POST /users/store` / `update` — duplicate `username` / `email`.
3. Generic CRUD `store` (roles, permissions, teams, sub-clients, …) — duplicate `uniqueField` (e.g. role `name`); generic CRUD `update` had the same blind spot via `assertUnique`.

Additionally `GET /check_case_id/:caseId` filtered `deletedId: null`, so the SPA form probe reported a deleted-held id as **free** — then the store 500'd on it.

## Root cause

- Schema: every `@unique` field (`caseId`, `username`, `email`, `Role.name`, …) has **no partial index** — the DB constraint spans *all* rows, including `deletedAt != null`. This is intentional and required: the project uses `prisma db push` (no migration files), so **partial unique indexes are not an option** (they'd need raw SQL migrations and would diverge from schema.prisma truth).
- App: `assertUnique` (`src/lib/crud.ts`) and the CRUD `store` inline check both ran `findFirst({ where: { deletedAt: null, ... } })` → soft-deleted duplicate invisible → check passed → `create`/`update` hit the DB `@unique` → **P2002 → 500**.

Classic check-then-act split: the check's row set ≠ the constraint's row set.

## Fix (2026-10-25)

App checks now span soft-deleted rows, matching the constraint — **no schema change**:

| Location | Change |
|---|---|
| `src/lib/crud.ts` `assertUnique` | dropped `deletedAt: null` from the dupe query (covers users router + generic CRUD update) |
| `src/lib/crud.ts` CRUD `store` inline `uniqueField` check | dropped `deletedAt: null` (was a separate copy of the check, not routed through `assertUnique` — caught by the new test as 500) |
| `src/routes/cases.ts` `check_case_id` | dropped `deletedId: null` — deleted-held id now returns `exists: true` |
| `src/routes/cases.ts` store/update | already routed through `assertUnique` → fixed by the same change |

Behavior now: active dupe → 422 "…has already been taken." · soft-deleted dupe → **same 422** · free id → 201. `check_case_id` and store agree (deleted id = taken both places).

## Test

- New: `tests/crud.test.ts` — soft-deleted role name → 422 (store) + soft-deleted user email/username reuse → 422; **this test failed 500 on first run, exposing the separate `store` inline copy of the check.**
- New: `tests/cases.test.ts` — soft-deleted `caseId` store → 422; `check_case_id` on deleted id → `exists: true`.
- Gates: backend `npm test` **137/137**; live stack (backend 4000 / vite 5174 / PG 5433): `e2e-stl-files` **55/55**, `e2e-users` **19/19**, `e2e-cases` **201/201** (mid-run 4 color FAILs = known stale-seed drift, green after `npx tsx prisma/seed-cases-s5.ts` re-run — unrelated).

## Lesson

**A soft-delete layer and a global unique constraint must be reconciled in ONE place.** Either:
- the app check spans all rows (chosen here — cheapest, matches `db push`-only workflow), or
- the constraint is narrowed to live rows via partial index (rejected: needs migrations, schema.prisma can't express it, `db push` won't apply it).

Never add `deletedAt: null` to a uniqueness probe "for consistency with list/detail" — lists exclude deleted rows for *visibility*; uniqueness is a *storage* property and follows the constraint, not the view. Related: `check_case_id` (or any "is this free?" probe) must use the exact same row set as the store that consumes its answer, or the form offers ids the store rejects. Doc test: grep the codebase for any claim that a soft-deleted unique value is reusable.
