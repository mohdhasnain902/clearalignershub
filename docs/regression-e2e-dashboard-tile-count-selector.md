# Regression: e2e-dashboard.mjs broke on tile count font class (text-2xl → text-4xl)

**Date:** 2026-10-21
**Broke:** `portal/dashboard/scripts/e2e-dashboard.mjs` — `locator.innerText: Timeout 30000ms` at line 100, waiting `[data-testid="tile-all"] >> span.text-2xl`.

## What broke

Dashboard tile restyle (2026-10-21, "cards bigger / cover whole page") changed the
tile count span class `text-2xl` → `text-4xl` in `src/pages/UserDashboard.tsx`.
`e2e-dashboard.mjs:100` selected the count element via the styling class
`span.text-2xl`, so the locator matched nothing and the blueprint suite hung.

## Root cause

Styling-class selector used as a test hook. `text-2xl` is not a blueprint-pinned
contract (FRONTEND-PROMPT §5/§7.6 pins tile labels, hrefs, `data-testid`s only;
`grep text-2xl docs/` = 0 hits) — the e2e coupled itself to a Tailwind utility
class that the restyle legitimately changed.

## Fix

1. `src/pages/UserDashboard.tsx` — count span gains a stable semantic class
   alongside its styling: `className="tile-count text-4xl font-bold …"`.
   (`tile-count` emits no CSS — Tailwind only emits utilities — CSS bundle hash
   unchanged; markup/visible output unchanged.)
2. `scripts/e2e-dashboard.mjs:100` — selector `span.text-2xl` → `span.tile-count`.
3. Same-session fix in `scripts/e2e-users-form-ui.mjs` (self-inflicted while
   rewriting its dashboard section): `[data-testid^="tile-"]` also matched the
   inner label spans `data-testid="tile-label-*"` (34 matches, min-height 20px,
   missing hrefs). Fixed to `main a[data-testid^="tile-"]` (anchor tiles only).

## How tested

- `npx tsc --noEmit` clean; `npx vite build` OK.
- `node scripts/e2e-dashboard.mjs` → ALL PASS (incl. all tile checks).
- `node scripts/e2e-users-form-ui.mjs` → ALL CHECKS PASSED (30 checks;
  tiles 265×152px, grid 1120/1184, count font 36px).
- `node scripts/e2e-layout.mjs` → ALL CHECKS PASSED (dashboard in route list).

## Lesson

Never select on styling utility classes (text-*, p-*, grid-cols-*) in e2e.
Use blueprint `data-testid`s or add a stable semantic class (`tile-count`)
when a styling class is the only natural handle.
