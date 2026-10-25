// SortHeader — shared clickable <th> content for §10 sortable headers.
// Extracted from CrudListPage (2026-10-19) so the case lists (AllCases /
// Completed / History) reuse the exact same toggle + marker rendering.
// Cycle: asc → desc → unsorted; ▲/▼ marks the active key.

export type SortState = { key: string; dir: 'asc' | 'desc' } | null

export function SortHeader({
  label,
  sortKey,
  active,
  onSort,
  testId,
}: {
  label: string
  sortKey: string
  active: SortState
  onSort: (key: string) => void
  testId: string
}) {
  const isActive = active?.key === sortKey
  return (
    <button
      type="button"
      className="btn btn-link btn-sm p-0 text-decoration-none"
      onClick={() => onSort(sortKey)}
      data-testid={testId}
      aria-label={`Sort by ${label}`}
    >
      {label}
      {isActive && <span aria-hidden="true">{active!.dir === 'asc' ? ' ▲' : ' ▼'}</span>}
    </button>
  )
}

/**
 * Cycle helper shared by every list page: asc → desc → null (unsorted).
 * Mutating setter + page-reset responsibility stays with the caller.
 */
export function nextSort(
  current: SortState,
  key: string,
): SortState {
  if (!current || current.key !== key) return { key, dir: 'asc' }
  if (current.dir === 'asc') return { key, dir: 'desc' }
  return null
}
