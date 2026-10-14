# Regression — cases test suite: Prisma wipe field, ignored assertUnique, Zod bare "Required", double body-read, snake_case file lookup, relative sendFile

**Date:** 2026-10-13 · **Broke:** `node --import tsx --test tests/cases.test.ts` (7/24 fail after suite was written) · **Status:** fixed, suite 24/24 · full suite 74/74 · `tsc --noEmit` clean

## What broke (in order discovered)

1. `test.before` → `PrismaClientValidationError` — `pendingApproval` has no field `pCaseId`.
2. `store: name required → 422` — body message was bare `Required`, not `/name/i`.
3. `store: duplicate case_id → 422` and `update: case_id uniqueness` — **500** instead of 422.
4. Three tests — `Body is unusable: Body has already been read` (response `.json()` called twice).
5. Lifecycle test — `403 Invalid status transition: In Planning → Ready for QA` (planner lacks `ready-for-qa`).
6. Lifecycle — `prisma.user.create` missing required `firstName`.
7. Files test — `GET /api/files/:guid?field=stl_upper_file` → 404, then 500 `path must be absolute or specify root to res.sendFile`.

## Root causes & exact fixes

| # | Root cause | Fix (file) |
|---|---|---|
| 1 | `PendingApproval` FK is `caseId` (schema L269), not `pCaseId` (Image/Xray/CasePlan use `pCaseId`). | `tests/cases.test.ts` wipe → `pendingApproval.deleteMany({ where: { caseId: … } })` |
| 2 | Zod v3 default for missing required string is `"Required"`; `min(1, msg)` never runs. | `src/routes/cases.ts` `scalarSchema.name` → `z.string({ required_error: "The name field is required." })` |
| 3 | `assertUnique` **returns** `string \| null` — both call sites `await`ed it and discarded the result; Prisma then threw P2002 on create → 500. | store + update: `const dupe = await assertUnique(…); if (dupe) return fail(res, 422, dupe);` (update also passes `kase.id` as excludeId). |
| 4 | Tests called `await j(r)` twice (`JSON.stringify(await j(r))` as assert message, then `j(r)` again). Body is a one-shot stream. | Parse once: `const b = await j(r); assert.equal(r.status, 200, JSON.stringify(b));` — assign_to, status ok/r9/r11/r18, files store. |
| 5 | `treatment_planner` ROLE_BINDINGS (seed) has **no** `ready-for-qa`; only `case_submission`/`quality_check` do. 2→3 after Q5 assign needs that perm. | Lifecycle test: 2→3 via `submitToken` (not planner token). |
| 6 | `User.firstName`/`lastName` are required in schema. | Lifecycle post_processing fixture adds `firstName`/`lastName`. |
| 7a | `/files` scalar branch read `kase["stl_upper_file"]` — Prisma returns camelCase `stlUpperFile` → `null` → 404. | `src/routes/cases.ts`: `snakeToCamel` map over `SCALAR_FILE_FIELDS`; lookup uses camelCase column. |
| 7b | `.env` has `STORAGE_DIR=./storage` (relative); `res.sendFile` requires absolute path. | `STORAGE_DIR = path.resolve(process.env.STORAGE_DIR ?? "storage")`. |

## How tested

- `node --import tsx --test tests/cases.test.ts` → **24/24**.
- Full suite `node --import tsx --test tests/*.test.ts` → **74/74, exit 0**.
- `npx tsc --noEmit` → clean.

## Do-not-repeat rules

- **`assertUnique` is not an exception** — it returns a message; always `if (dupe) return fail(res, 422, dupe)`. Never assume await alone enforces uniqueness.
- **Never `.json()` a Response twice** — always buffer once, assert on the buffered body.
- **Zod v3**: for a required field whose message must name the field, pass `required_error` (v4-style `error:` option is ignored by v3.25).
- **File serve field lookups**: request snake_case ≠ Prisma camelCase — map before indexing the row.
- **`res.sendFile`** requires an absolute path — `path.resolve` STORAGE_DIR (and any similar env path) at startup.
- **Seed ROLE_BINDINGS are the source of truth for who can transition** — planner has no `ready-for-qa`; 2→3 is submission/QA.
