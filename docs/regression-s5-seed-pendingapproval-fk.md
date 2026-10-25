# Regression: S5 seed blocked by PendingApproval RESTRICT FK

**Date:** 2026-10-18
**Broke:** `npx tsx prisma/seed-cases-s5.ts` (portal/backend) — reseed after S10 approvals work.
**Symptom in e2e:** `e2e-cases.mjs` 4 countdown-color failures (`S5-002/004/009/012` expected yellow/green, got `red-time`) because the DB still held a seed run ≥7h old — remaining-time buckets are relative to seed-run NOW.

## Root cause

1. **FK 23001 on reseed** — `PendingApproval.caseId → PatientCase.id` is RESTRICT (schema.prisma:352-353). S10/e2e-approvals created approval rows against S5 cases. `seed-cases-s5.ts` deleted only `PatientCase` (`S5-*` + `E2E share seed` names), so `deleteMany` failed and the stale countdown data stayed.
2. **Stale-seed color drift** — seed writes `startDateDateTime` relative to NOW (`at(-N * HOUR)`); thresholds in `src/lib/caseDisplay.ts:79-81` (red ≤ 8h, yellow ≤ 16h, green > 16h). Aging past a bucket boundary flips the class with no code change. Red rows still pass when expired (clamped `0h 0m 0s`).

## Fix

`prisma/seed-cases-s5.ts` — before the `PatientCase.deleteMany`, wipe approvals pointing at the same rows:

```ts
await prisma.pendingApproval.deleteMany({
  where: {
    OR: [
      { pCase: { caseId: { startsWith: 'S5-' } } },
      { pCase: { name: { startsWith: 'E2E share seed' } } },
    ],
  },
})
```

Other `PatientCase` relations (comments/notifications/…) were empty for S5 in this environment; if a future suite populates them, extend the same pre-delete pattern.

## Test

- `npx tsx prisma/seed-cases-s5.ts` → `deleted 12 stale row(s), inserted 12, live total 12`.
- `node portal/dashboard/scripts/e2e-cases.mjs` → ALL CHECKS PASSED (was 4 FAIL).
- `node portal/dashboard/scripts/e2e-approvals.mjs` → ALL CHECKS PASSED (rows recreated by its own seed path).

## Rule going forward

Run the S5 seed immediately before any countdown-color e2e pass; colors are seed-age-dependent, not code-stable. If a `PatientCase` wipe hits FK 23001, find the referencing table via the constraint name in the error and delete those rows first — never drop the constraint.
