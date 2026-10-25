# Regression — auth bootstrap test asserted GLOBAL cases_count === 0 (broke after S5 seed)

**Date:** 2026-10-16
**Project:** ClearAlignersHub backend (portal/backend)
**Found by:** full suite during Phase 7 contract-bundle Story 4 (`tests/auth.test.ts:175`)
**Severity:** test-only — production code unaffected; suite red on any DB carrying the S5 seed

## What broke

`tests/auth.test.ts` bootstrap test asserted, after login as a fresh fixture user:

```ts
assert.equal(u.cases_count, 0);
assert.equal(u.cases_1_count, 0);
```

Both failed once the dev DB carried the S5 seed (`prisma/seed-cases-s5.ts`,
rows S5-001..S5-012, createdBy = superadmin id 389). Observed: `cases_count = 12`.

Note: the neighboring assertions `created_user_cases_count === 0` and
`notifications_count === 0` still passed — those are **user-scoped** counts.

## Root cause

`cases_count` and `cases_1_count … cases_19_count` are **GLOBAL by design**
(`src/lib/userJson.ts` header comment): dashboard tile math needs
`cases_N / cases_count` over the whole tenant, not the caller's rows. The
test was written when the dev DB had zero `PatientCase` rows, so `=== 0`
doubled as "DB is empty". After the S5 seed landed (2026-10-15) that
assumption is permanently false on any seeded DB, and the test silently
became a "no cases exist anywhere" check.

The Phase 7 work did **not** cause this — it only re-ran the suite on a
seeded DB; the new `role_name` assertion in the same test passed.

## Fix

`tests/auth.test.ts` — keep user-scoped assertions at `0`, assert GLOBAL
counts against the live DB instead of a hardcoded zero:

```ts
const totalCases = await prisma.patientCase.count();
const totalStatus1 = await prisma.patientCase.count({ where: { status: 1 } });
assert.equal(u.created_user_cases_count, 0);
assert.equal(u.cases_count, totalCases);
assert.equal(u.notifications_count, 0);
assert.equal(u.cases_1_count, totalStatus1);
```

Strictly stronger than before: it now verifies the *parity contract*
(response count === DB count) under any seed state, not just an empty DB.

## Also fixed in the same session (same suite run)

`tests/cases.test.ts` G2/G3/G5 test read the fetch `Response` body twice
(`j(r)` inside an assert message + `j(r)` again on the next line) →
`TypeError: Body has unusable: Body has already been read`. Fixed to a
single `const rb = await j(r)` then reuse.

## How tested

- Full backend suite after both fixes: **101/101 pass** (98 pre-existing + 3 new).
- Re-verified the auth test still fails correctly if counts diverge: the
  assertion compares against `prisma` directly, same process/DB as the API.

## Lesson

1. Never assert a GLOBAL/tenant-wide counter against a hardcoded `0` in a
   suite that shares a seeded dev DB — assert against a live DB count.
2. A `Response` body can be read exactly once; reuse the parsed object.
3. Pre-existing green tests can break without code changes when **data**
   (seeds) changes underneath them — when a suite goes red after an
   unrelated feature lands, check the assertion's data assumptions first.
