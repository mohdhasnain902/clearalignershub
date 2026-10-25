# Regression — Remaining Time countdown color thresholds were 10× off

**Date:** 2026-10-15
**Project:** ClearAlignersHub dashboard (portal/dashboard)
**Found by:** `portal/dashboard/scripts/e2e-cases.mjs` (S5 E2E)
**Severity:** visual/contract — every row ≤80h showed red instead of the §6 yellow/green bands

## What broke

The `/cases` table `Remaining Time` column colored rows with `timeColorClass` in
`portal/dashboard/src/lib/caseDisplay.ts`. Thresholds were hardcoded as:

```ts
if (ms <= 288_000_000) return 'red-time'
if (ms <= 576_000_000) return 'yellow-time'
```

`288_000_000` ms = **80 hours**, not 8. `576_000_000` = **160 hours**, not 16.
The doc comment on the function even said `<=8h red, <=16h yellow` — the
constants simply had an extra zero (someone wrote the hours digit × 10⁶ instead
of × 10⁵).

**Symptom:** every seeded case with 1–48h remaining rendered `red-time`. The E2E
caught it: S5-002 (10h) / S5-009 (9h) / S5-012 (14h) expected `yellow-time`,
got `red-time`; S5-004 (21h) expected `green-time`, got `red-time`.

## Root cause

Contract source is `docs/FRONTEND-PROMPT.md` §6 (bundle-verified thresholds):
`<=288e5` (8h) → `red-time`, `<=576e5` (16h) → `yellow-time`, else `green-time`.
The source used `288_000_000` / `576_000_000` (10× too large). No unit test or
E2E covered the color bands before S5, so the bug survived the S4 build.

## Fix

`portal/dashboard/src/lib/caseDisplay.ts` — use the contract literals verbatim:

```ts
/** §6 thresholds on remaining ms: <=8h red, <=16h yellow, else green. */
export function timeColorClass(ms: number): string {
  if (ms <= 288e5) return 'red-time'
  if (ms <= 576e5) return 'yellow-time'
  return 'green-time'
}
```

## How tested

`node portal/dashboard/scripts/e2e-cases.mjs` (dev API :4000 + vite :5174,
12 seeded S5 rows):

- S5-001 (~0h 20m) → `red-time` (≤8h)
- S5-005 (~3h) → `red-time` (≤8h)
- S5-002 (~10h), S5-009 (~9h), S5-012 (~14h) → `yellow-time` (>8h, ≤16h)
- S5-004 (~21h) → `green-time` (>16h)
- expired/NaN rows (S5-006..008, 010, 011) → clamped `0h 0m 0s` + `red-time`

All 160+ checks pass. **Lesson:** when a threshold constant carries a doc comment
in hours, write it as `288e5` (the contract literal) — bare digit strings with
underscores invite an extra-zero typo that no type checker catches.
