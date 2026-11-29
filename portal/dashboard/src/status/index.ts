// src/status — status vocabularies (FRONTEND-PROMPT §1 status module).
//
// Canonical table = blueprint §7.1 (server messages). Per-surface maps =
// §7.2 — NEVER invent a label outside these maps; unknown ids render the
// `|| "Unknown"` fallback string (bundle `oB[e.status] || "Unknown"`).
//
// S5 (/cases) consumes MAP_B + MAP_F_A here (blueprint §7.2 + §11.4 Q2/Q1).
// The remaining maps (MAP_T case-type badges, MAP_F_B history filter, …) land
// with their own screens (S7 detail, S8 history) — do not pre-create them.
//
// ALL label strings are BYTE-VERBATIM, including trailing spaces — blueprint
// §341 sic-strings rule ("Select " below is the canonical trailing-space
// spelling; the `caseFilters`/QA L55-59 checks assert these exact bytes).

/** §7.1 canonical id → label (server messages; UI surfaces override below). */
export const STATUS_LABELS: Record<number, string> = {
  1: 'New Case',
  2: 'In Planning',
  3: 'Ready for QA',
  4: 'Need More Info',
  5: 'Case updated by ortho',
  6: 'Rejected By QA',
  7: 'Pending Ortho Check',
  8: 'Need Modifications',
  9: 'Pending Step Files',
  10: 'Pending Container files',
  11: 'Stl files ready',
  12: 'Container files ready',
  13: 'Need Stl File Modifications',
  14: 'Need Container File Modifications',
  15: 'Pending direct printing files',
  16: 'Direct printing files ready',
  // 17 dead — no writer, no transition (blueprint §11.4 Q1); never rendered.
  18: 'Case completed',
  19: 'Canceled Case',
}

/**
 * Map B (oB) — /cases "Case Status" column + case-detail badge (§7.2).
 * Covers statuses 1–15 + 18 + 19; 16/17 are ABSENT by contract →
 * `MAP_B[s] || 'Unknown'` renders the fallback string for those ids.
 * Case-caps quirks vs canonical (bundle static JSX, byte-locked):
 *   5  → 'Case Updated by Ortho'   (canonical: 'Case updated by ortho')
 *   15 → 'Approve Plan'            (canonical: 'Pending direct printing files')
 *   19 → 'Case Canceled'           (canonical: 'Canceled Case')
 */
export const MAP_B: Record<number, string> = {
  1: 'New Case',
  2: 'In Planning',
  3: 'Ready for QA',
  4: 'Need More Info',
  5: 'Case Updated by Ortho',
  6: 'Rejected By QA',
  7: 'Pending Ortho Check',
  8: 'Need Modifications',
  9: 'Pending Step Files',
  10: 'Pending Container files',
  11: 'Stl files ready',
  12: 'Container files ready',
  13: 'Need Stl File Modifications',
  14: 'Need Container File Modifications',
  15: 'Approve Plan',
  18: 'Case completed',
  19: 'Case Canceled',
}

/** One row of a status <select>: `value` sent as `case_completed`, `label` rendered. */
export interface StatusOption {
  value: string
  label: string
}

/**
 * Map F-A (Select A) — /cases toolbar status filter (§7.2, blueprint §11.4 Q2).
 * Full list (super_admin / CAaligner@cco) = 17 options, bundle static-JSX order:
 *   `Select ` (sic, trailing space) + 1..14 (canonical labels) + 15
 *   ('Approved Plan') + 19 ('Canceled Case') + 18 ('Case completed').
 * Omits 16/17 (blueprint §11.4 Q1).
 *
 * Permission gate (F-06/F-18 — role names never decide access):
 * option 15 renders only for `case-approve-plan` holders, option 19 only for
 * `case-cancel` holders. Everyone else gets Select + 1..14 + 18.
 * Use mapFAOptions(permissions) — do not consume F_A_SUPER_ADMIN directly.
 */
const F_A_SUPER_ADMIN: StatusOption[] = [
  { value: '', label: 'Select ' }, // sic — trailing space is contract
  { value: '1', label: 'New Case' },
  { value: '2', label: 'In Planning' },
  { value: '3', label: 'Ready for QA' },
  { value: '4', label: 'Need More Info' },
  { value: '5', label: 'Case updated by ortho' }, // canonical caps, NOT Map B's
  { value: '6', label: 'Rejected By QA' },
  { value: '7', label: 'Pending Ortho Check' },
  { value: '8', label: 'Need Modifications' },
  { value: '9', label: 'Pending Step Files' },
  { value: '10', label: 'Pending Container files' },
  { value: '11', label: 'Stl files ready' },
  { value: '12', label: 'Container files ready' },
  { value: '13', label: 'Need Stl File Modifications' },
  { value: '14', label: 'Need Container File Modifications' },
  { value: '15', label: 'Approved Plan' }, // quirk — Map F-A spelling
  { value: '19', label: 'Canceled Case' }, // quirk — Map F-A spelling
  { value: '18', label: 'Case completed' },
]

/**
 * Map F-A options for the current session user (blueprint §11.4 Q2 gate).
 * F-18: gated by the same permissions the API enforces, never by username or
 * role name. 15/19 appear only for case-approve-plan / case-cancel holders.
 * @param permissions user.permissions[] from useAuth()
 */
export function mapFAOptions(permissions: readonly string[] = []): StatusOption[] {
  return F_A_SUPER_ADMIN.filter((o) => {
    if (o.value === '15') return permissions.includes('case-approve-plan')
    if (o.value === '19') return permissions.includes('case-cancel')
    return true
  })
}

/**
 * Map — case-type select options (§6 toolbar filter + create/update form
 * CasesFormPage, user decision 2026-10-20: free text → select). Values are
 * sent verbatim as the `case_type` param/field (backend caseFilters compares
 * the raw string; create/update store it as-is).
 */
export interface CaseTypeOption {
  value: string
  label: string
}

export const MAP_CASE_TYPES: CaseTypeOption[] = [
  { value: '', label: 'Select case type' },
  { value: 'Upper only', label: 'Upper only' },
  { value: 'Lower only', label: 'Lower only' },
  { value: '(3-3)', label: '(3-3)' },
  { value: '(5-5)', label: '(5-5)' },
  { value: 'Full arch correction', label: 'Full arch correction' },
]

// F-10: the frontend no longer mirrors the transition matrix. The list of
// options comes from GET /patient_cases/:id/transitions, so a button can
// never be offered that the API would reject.

export interface TransitionOption {
  to: number
  label: string
}

/** Form B option list — Ready Stl / Ready Container only (§7 Form B). */
export function formBOptions(options: TransitionOption[]): TransitionOption[] {
  return options.filter((o) => o.to === 11 || o.to === 12)
}


// ---------------------------------------------------------------------------
// Map T — /history list status filter (GR select). Unlike Map F-A this one
// INCLUDES 16 and 17 (bundle GR ternary: 15/16/17 all present). Labels are
// the canonical STATUS_LABELS spellings except 15 which uses "Pending direct
// printing files" (canonical) not MAP_B's "Approve Plan".
// ---------------------------------------------------------------------------
export const MAP_T: Record<number, string> = {
  1: 'New Case',
  2: 'In Planning',
  3: 'Ready for QA',
  4: 'Need More Info',
  5: 'Case updated by ortho',
  6: 'Rejected By QA',
  7: 'Pending Ortho Check',
  8: 'Need Modifications',
  9: 'Pending Step Files',
  10: 'Pending Container files',
  11: 'Stl files ready',
  12: 'Container files ready',
  13: 'Need Stl File Modifications',
  14: 'Need Container File Modifications',
  15: 'Pending direct printing files',
  16: 'Direct printing files ready',
  17: 'Need direct printing files Modifications',
  18: 'Case completed',
  19: 'Canceled Case',
}

/** Map T status <select> options (history list GR). `Select ` has sic trailing space. */
export const MAP_T_OPTIONS: StatusOption[] = [
  { value: '', label: 'Select ' },
  ...Object.entries(MAP_T).map(([id, label]) => ({ value: id, label })),
]

/**
 * Map T display — /history list CASE STATUS COLUMN (FRONTEND §8 "Map T chain
 * via e.status, full 1–18, 19 → ''").
 *   1..18 → canonical STATUS_LABELS/MAP_T spelling
 *   19    → ""   (the one documented omission)
 *   other → ""   (defensive; 17 is the highest live id)
 * Never invent a label outside the maps.
 */
export function mapTDisplay(status: number): string {
  if (status >= 1 && status <= 18) return MAP_T[status] ?? ''
  return ''
}

/**
 * Map F-B (Select B) — /history toolbar status filter (FRONTEND §8).
 * Bundle GR ternary: Select + 1..18 — **no 19** (unlike Map F-A which includes 19).
 * Labels are the canonical MAP_T spellings (15 = 'Pending direct printing files').
 */
export const MAP_F_B_OPTIONS: StatusOption[] = [
  { value: '', label: 'Select ' }, // sic — trailing space is contract
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((id) => ({
    value: String(id),
    label: MAP_T[id],
  })),
]
