# Regression: e2e-cases Map B + default bucket order — selector broke on `<a>`-wrapped Case Id, and the pinned order was the only wrong value

**Date:** 2026-10-20
**Project:** ClearAlignersHub dashboard (`portal/dashboard`) + backend seed (`portal/backend/prisma/seed-cases-s5.ts`)
**Found by:** running `scripts/e2e-cases.mjs` to verify the §7 verbatim Map B / status-chain sentences.

## What broke

`node scripts/e2e-cases.mjs` exited `1 FAILURE(S)`. Two independent failures:

1. **Every `row(page, caseId)` lookup returned 0 matches**, so every Map B /
   status-chain / quick-filter assertion that targeted a specific row was
   silently vacuous. `e2e-layout.mjs` and `e2e-footer-order.mjs` still reported
   green because they only assert structure, never a per-row sentence.
2. **`A: default bucket order`** failed with the right bucket membership but a
   scrambled within-bucket tiebreak:
   ```
   FAIL — A: default bucket order (got S5-001,S5-006,S5-011,S5-005,S5-012,S5-010,
   S5-009,S5-002,S5-003,S5-004,S5-007,S5-008)
   ```

## Root causes (two, not one)

### RC1 — Case Id cell wraps the id in an `<a>`, so `td:text-is()` matches 0

The Case Id cell renders the id inside an `<a href="/case-detail/:guid">`. Under
Playwright's CSS engine, **`:text-is()` matches the *innermost* element that
owns the text** — so the `<a>` owns `"S5-001"`, and `td:text-is("S5-001")`
matches nothing because the `td`'s own direct text node is empty.

This was a **real selector bug, not a seed bug** — 12 rows were always present
and correctly shaped; the finder simply could not address them.

### RC2 — `EXPECTED_DEFAULT` contradicted the file's own seed matrix

The `EXPECTED_DEFAULT` literal I had pinned was wrong: it put `S5-012` after
`S5-005` and produced a b4 of `008,007,004,003,002`. The **correct** order was
already documented in the same file's header seed matrix (lines 9-13):

```
b0 status1 (001) → b1 urgent (006, 011 — 011 is 2d old so sits after 006)
→ b2 modification (012, 005) → b3 status {7,10} (010, 009) → b4 rest (008, 007, 004, 003, 002)
```

The bundle's list is a server-rendered table the frontend mirrors 1:1; there is
no client-side sort layer, so the DOM order *is* the API order.

### A wrong turn worth recording

I first "fixed" this by **staggering `createdAt` 1 minute apart** in the seed
(`SEED_T0 - i * MINUTE`) so the `createdAt desc` tiebreak would be real instead
of falling through to `id desc`. That produced:

```
S5-001,S5-006,S5-011,S5-005,S5-012,S5-010,S5-009,S5-002,S5-003,S5-004,S5-007,S5-008
```

— **still wrong**, and for a different reason. The staggered stamps made the
newest row `S5-001` (index 0) rather than `S5-012` (index 11), which inverted
b2 and b4 relative to the header matrix. The header matrix was written for the
**equal-stamp + `id desc`** world, not a staggered-`createdAt` world. The fix
was to **revert the stagger**, not to chase the tiebreak.

**Lesson:** the header seed matrix is the source of truth for expected order.
If your computed order disagrees with it, the header wins — do not invent a new
timestamp scheme to match a wrong literal.

## Fix

Two files, both additive / corrective, no app DOM or logic touched:

### 1. `portal/dashboard/scripts/e2e-cases.mjs`

```js
// Before
const row = (page, caseId) => page.locator(`tbody tr:has(td:text-is("${caseId}"))`)

// After — match the <a>, fall back to a plain td
const row = (page, caseId) =>
  page.locator(`tbody tr:has(td a:text-is("${caseId}"), td:text-is("${caseId}"))`)
```

Verified against the live DOM with a throwaway probe: `td:text-is("S5-001")`
→ `0`, `row()` with the `<a>` → `1`.

### 2. `portal/backend/prisma/seed-cases-s5.ts`

```js
// Before — Promise.all, no explicit createdAt (all 12 got the same DB now() stamp)
const created = await Promise.all(ROWS.map((r) => prisma.patientCase.create({ ... })))

// After — serial loop, shared SEED_T0 stamp, S5-011 keeps its −2d override
const SEED_T0 = Date.now()   // computed once at process start
const created = []
for (let i = 0; i < ROWS.length; i++) {
  const r = ROWS[i]
  created.push(await prisma.patientCase.create({
    data: {
      ...,
      createdAt: r.createdAt ?? new Date(SEED_T0),
    },
  }))
}
```

`Promise.all` → serial is **not** needed for correctness any more (the order is
pinned by the header matrix, not by wall-clock), but it makes `createdAt`
assignment deterministic in one process and is harmless. The dead `MINUTE`
constant and its stale comment block were removed in a follow-up pass.

Also corrected the stale comment above `SEED_T0` (it still described the
reverted 1-minute stagger).

## How tested

| Check | Command | Result |
|---|---|---|
| Selector fix | throwaway probe `row()` vs `td:text-is()` | `0` → `1` match |
| Seed re-apply | `cd portal/backend && npx tsx prisma/seed-cases-s5.ts` | `deleted 12 stale row(s), inserted 12, live total 12` |
| Full cases suite | `cd portal/dashboard && node scripts/e2e-cases.mjs` | **ALL CHECKS PASSED** |
| Idempotent reseed | re-ran the seed after the comment-only edits | `ALL CHECKS PASSED` |
| Scope check | `grep -rln "const row = \|row(page," scripts/*.mjs` | `row()` is **local** to `e2e-cases.mjs` — no other suite shares it |
| Stray files | `ls scripts/ \| grep -i probe` | none (probe deleted) |
| Other suites | not re-run this pass | `row()` is file-local; `e2e-layout.mjs` / `e2e-footer-order.mjs` are structure-only and were already green |

**Pre-existing, untouched:** the 5 `e2e-history` scenarios C/D (409 vs 201) —
gated behind the user decision "do not touch backend status transitions".

## Rule going forward

1. **Case Id cells wrap the id in an `<a>`.** Any Playwright lookup that targets
   a specific row by `caseId` **must** use `td a:text-is(...)` (or the
   `<a>`-aware `row()` helper), never bare `td:text-is(...)`. Bare `:text-is()`
   on a `td` that only contains a link matches 0 rows and fails **silently** —
   the assertion just never fires. Prefer the shared `row()` helper over
   hand-rolling a locator.
2. **The header seed matrix in `e2e-cases.mjs` (lines 9-13) is the source of
   truth for expected list order.** If `EXPECTED_DEFAULT` and the header matrix
   disagree, the header is right. Do not "fix" the order by changing seed
   timestamps — that inverts buckets and makes it worse. Equal-stamp +
   `id desc` is the intended, documented tiebreak.
3. **A vacuously-passing assertion is a red flag.** Every Map B / status-chain
   check that uses `row()` should be spot-checked once per session that
   `row(...).count() === 1`. If it is 0, the check passed for free and proves
   nothing. A one-line probe (`node -e` or a temp script) is enough — delete it
   after, do not commit it.
4. **Never add a timestamp scheme to a seed to chase an order literal.** The
   seed's job is to reproduce the fixture matrix; the e2e file's job is to
   assert it. If they disagree, one of them has a typo — find the typo, do not
   invent a new clock.

## Files changed

- `portal/dashboard/scripts/e2e-cases.mjs` — `<a>`-aware `row()` helper
- `portal/backend/prisma/seed-cases-s5.ts` — serial insert + shared `SEED_T0`
  stamp + dead `MINUTE` removed + stale comment corrected

No app code, DOM, or API contract was modified. No other e2e suite was touched.
