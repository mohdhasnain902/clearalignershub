# Regression: dropdown panel rendered transparent — `--bg-tertiary` undefined

**Date:** 2026-10-21 (token definition applied 2026-10-22, user-approved)
**Reported:** "the drop down are transparent … make it opaque so i can see it properly"
**Broke (pre-existing):** `.multi-select-panel` (Roles dropdown on UsersFormPage)
— panel rendered see-through over page content. (Teams field was later removed
from the form 2026-10-22; the dropdown is now `SelectDropdown.tsx`, single-select,
but keeps the `.multi-select*` CSS class names.)

## Root cause

`src/styles/components.css:153` set `background: var(--bg-tertiary)`, but
**`--bg-tertiary` is never declared anywhere** in the project.

```
grep -rn '\-\-bg-tertiary:' src/  →  (no matches)
```

CSS custom properties fail *silently and per-property*: an undefined variable
makes the declaration invalid-at-computed-value-time, so the property falls back
to its initial value (`background-color: transparent`) instead of erroring.
Nothing is logged; tsc/vite/e2e all stay green. That's why this survived many
visual review rounds — the panel is an *overlay*, so transparency only becomes
obvious when it sits on top of other content.

## Scope of the same bug (8 consumers of `--bg-tertiary`)

Audit: of every `var(--…)` used in a `background` across `src/styles/*.css`,
`--bg-tertiary` is the **only** undefined one (`--bg-secondary`, `--bg-white`,
`--border`, `--brand`, `--gray-muted`, `--blue/green/purple/red/yellow-bg`,
`--olive-primary`, `--border-medium` all defined).

| File:line | Selector | Visible effect today |
|---|---|---|
| components.css:153 | `.multi-select-panel` | **see-through overlay** ← reported, FIXED 2026-10-21 (white) / 2026-10-22 (token) |
| components.css:120 | `.multi-select-trigger` | transparent (masked: sits on white, has border) |
| components.css:74 | `.input` | transparent (masked: white page + border) |
| components.css:32 | `.btn-secondary` | transparent (masked: border) |
| components.css:47 | `.btn-ghost:hover` | **hover feedback invisible** |
| components.css:452 | `.nav-item:hover` | **hover feedback invisible** |
| components.css:368 | `.modal-close:hover` | **hover feedback invisible** |
| animations.css:75 | skeleton shimmer | gradient broken (2 of 3 stops transparent) |

Only the panel was fixed first (scoped change — it was the report). The other 7
were repaired by the token definition (2026-10-22, user-approved — see Fix).

## Fix (final, 2026-10-22)

1. **Scoped stopgap (2026-10-21):** `.multi-select-panel` → `background: var(--bg-white)`.
2. **Root-cause fix (2026-10-22, user approved "define token once"):**
   `design-tokens.css` — `--bg-tertiary: var(--bg-sage);` added under the legacy
   aliases (`--bg-sage` = `#F0F4F1`, already declared earlier in the same `:root`).
   `.multi-select-panel` reverted to `var(--bg-tertiary)`.
   This repairs all 8 consumers at once (inputs, secondary/ghost buttons, nav
   hover, modal-close hover, skeleton shimmer) — one definition, no more silent
   transparent properties.

## How tested

- `npx tsc --noEmit` clean; `npx vite build` OK.
- **Guard** in `scripts/e2e-users-form-ui.mjs`: asserts
  `getComputedStyle(.multi-select-panel).backgroundColor` is fully opaque
  (alpha === 1). **After token fix:** `PASS — panel fill is opaque (computed
  rgb(240, 244, 241))` = `#F0F4F1` = `--bg-sage` via `--bg-tertiary`.
  Without the guard this class of bug stays invisible to the suite.
- `node scripts/e2e-users-form-ui.mjs` → **ALL CHECKS PASSED (33 checks,
  2026-10-22)** — includes single-select roles contract (no checkboxes,
  roles[0] only, no teams key) after the user-form rework.
- Visual: `e2e-artifacts/users-form-roles-open.png` — options opaque over form.

## Lesson

1. A CSS `var()` that is *never declared* fails **silently** — no build error,
   no console warning, property just goes transparent. Before relying on a token,
   confirm it is declared: `grep -rn -- '--token-name:' src/styles/`.
2. Never select/verify a surface by class alone — assert the **computed
   backgroundColor alpha** for any floating overlay (dropdown/modal/tooltip),
   because transparency is invisible to text-content assertions.
