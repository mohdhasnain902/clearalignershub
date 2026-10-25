# Regression — generic detail/update screens hang on `:guid` routes (`useParams().id` never set)

**Date:** 2026-10-20 · **Broke:** all CrudDetailPage + CrudFormPage(update) routes (roles, permissions, teams, sub-clients, users, cases) · **Status:** fixed, verified by live probe + e2e

## What broke

Clicking **View** or **Edit** from any generic CRUD list (or `/role-detail/1`, `/update-role/1` direct) rendered an **infinite loading spinner** — never a form, never an error. No console error; the page just sat in its `loadingExisting`/`loading` state forever.

## Root cause

- Route table (`src/App.tsx`) declares URL params as `:guid` (§1 "IDs in URLs"), e.g. `/update-role/:guid`, `/user-detail/:guid`.
- The generic shells read the param under a **different key**:
  - `src/pages/CrudFormPage.tsx:47` — `const { id } = useParams<{ id: string }>()`
  - `src/pages/CrudDetailPage.tsx:29` — same
  - `src/pages/UsersFormPage.tsx:40`, `src/pages/CasesFormPage.tsx:71` — same pattern
- react-router-dom **6.30** keys `useParams()` by the segment name actually in the path (`guid`), so `id` is `undefined`.
- Each shell guards on it (`if (mode !== 'update' || !id …) return` / `if (!id) return`) **without clearing `loading`** → state stuck `true` → spinner forever.

Why it shipped unnoticed:

- Custom pages (`ApprovalDetailPage`, `CaseDetailPage`, `HistoryDetailPage`, `ApprovalFormPage`) correctly read `guid` — those are the flows the e2e suites exercise (detail/edit e2e only covered custom pages; `e2e-layout`/`e2e-footer-order` only cover list routes, never `*-detail`/`update-*`).
- List/create flows never touch the param, so all list e2e stayed green.

**Detection method (live probe):** `scripts/_probe_params.mjs` (throwaway, deleted after use) logged in as super_admin on vite :5174, opened `/role-detail/1` and `/update-role/1`, waited 2.5 s → `.loader-parent` = 1, `form` = 0 on both. (Stack: backend :4000, vite :5174.)

## Exact fix (2026-10-20)

Read **both** param names in the four shells, preferring the path's actual key:

```ts
const { id: idParam, guid } = useParams<{ id?: string; guid?: string }>()
const id = idParam ?? guid
```

- `src/pages/CrudFormPage.tsx`, `src/pages/CrudDetailPage.tsx`, `src/pages/UsersFormPage.tsx`, `src/pages/CasesFormPage.tsx` — one-line pattern each; no other logic touched.

No backend change needed: `lib/crud.ts activeMatch(param)` already resolves **numeric id OR guid** (`/^d+$/ → {id} else {guid}`), and the list rows put `guid` in the URL for permissions/teams/sub-clients/users (`r.guid ?? r.id`; roles rows have no `guid` → numeric id). `users.ts` detail lookup accepts both as well.

## How it was tested

1. Re-run probe → both pages render (title/form present, spinner gone).
2. New `scripts/e2e-role-permissions.mjs` walks the full roles update route (`/update-role/:guid`) — form prefill + permission matrix load/save.
3. Existing e2e suites re-run (layout/footer/cases/users) — param rename is additive (`id ?? guid`), list flows untouched.
4. `tsc --noEmit` + `vite build` clean; backend suite unaffected (125/125).

## Lesson / recurrence guard

- **Param-name contract lives in the route table**, not in the page: when routes declare `:guid` (§1 parity), every consumer must read `guid` — or read both. Any new screen using `useParams` must check the actual `path=` string it is mounted on.
- Never leave a `loading` state `true` behind an early `return` on a missing param — surface an explicit "missing id" error instead (a stuck spinner hides the bug).
