# Regression: CaseDetail "Create Plan" gated on non-existent `case-plans-create`

**Date:** 2026-10-16 · **Phase:** 6 S6 · **Severity:** medium (button never renders for non-wildcard holders)

## What broke

`CaseDetailPage.tsx` gated the "Create Plan" button with `has('case-plans-create')`. That slug does **not** exist in the 80-permission seed (`prisma/seed.ts`) nor in the live `Permission` table. `has()` only returns true for holders of the seed wildcard `*` (super_admin). Every other role that can open `/case-detail/plan/:guid` (route gated on `case-plans-detail`, D10) never saw the button.

## Root cause

Invented slug. The case-plans permission family is:

- `case-plans-list` · `case-plans-store` · `case-plans-update` · `case-plans-detail` · `case-plans-delete`
- legacy duals (ANY-of in `requirePermission`): `case-plan-update` · `case-plan-upload`

There is no `case-plans-create`. The original bundle also never checked a create-perm on this button (recon `casedetail_component.min.js` has zero `case-plan*` strings near the button; FRONTEND-PROMPT §7 lists the button with no gate).

## Fix

Align the button to the destination route gate (D10): `has('case-plans-detail')`. Anyone who can open the plan page now sees the button; no one invents a slug that the RBAC middleware would reject anyway.

```diff
- {has('case-plans-create') && (
+ {has('case-plans-detail') && (
```

## How tested

1. Seed permission list via live Prisma: only the 9 plan-related slugs above exist.
2. `npx tsc -b` (dashboard) **EXIT:0** after the one-line change.
3. Manual: treatment_planner (holds the whole `case-plans-*` family, no `*`) now sees "Create Plan"; a client (9 case-only slugs) does not.

## Rule

Never invent a permission slug on the frontend. Every `has('…')` / `permission=` prop must appear in `prisma/seed.ts` or the recon permission list. When the original's gate is unknown (zero-write recon), prefer the **destination route's** gate so button visibility matches navigability — do not invent a new slug.
