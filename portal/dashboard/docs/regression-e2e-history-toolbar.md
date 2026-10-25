# Regression — /history toolbar + CasePlanEditor e2e

**Date:** 2026-10-17  
**File:** `scripts/e2e-history.mjs` (new)

## What broke
1. **Toast misuse** — I passed a 2nd arg (`toast.error(msg, false)`) to `ToastApi`, whose signatures are `(message: string) => void`. `tsc` caught it: `TS2554: Expected 1 arguments, but got 2`.  
   **Fix:** drop the 2nd arg. The Toast API already auto-dismisses after 4500ms.
2. **Orphaned `useAuth`** — `HistoryDetailPage` briefly imported `useAuth` / destructured `permissions` and `{ toast }` off it (wrong — toast lives in `useToast`, and `permissions` was unused).  
   **Fix:** remove the dead `useAuth` import and `permissions`; use `const toast = useToast()`.
3. **Wrong e2e selector** — asserted `button:has-text("Add Row")`; the real control is labeled **`Add More Plan`** (testid `plan-add-more`) and only appears on the **Create Plan** tab.  
   **Fix:** click `[data-testid="create-plan-tab"]` first, then assert `[data-testid="plan-add-more"]`.

## How it's verified
- `npx tsc --noEmit` → clean (no errors).  
- `node scripts/e2e-history.mjs` → **ALL CHECKS PASSED** (20 PASS).

## Gotchas to reuse
- `ToastApi` = `{ error(msg), success(msg) }` only — no 2nd arg.  
- `CasePlanEditor` tabs: `plans-tab` / `create-plan-tab`; multi-row = `plan-add-more`.  
- `/history` status filter → `case_completed` (alias of `status`); Map F-B = 19 `<option>` nodes (1 blank "Select " + 18 statuses, no 19).  
- A filtered table can be empty — guard row-level asserts with a count check.
