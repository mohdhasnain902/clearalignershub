// AllCasesPage — S5 cases list, /cases/:casestatus? (FRONTEND-PROMPT §6).
//
// Contract sources: FRONTEND-PROMPT §6 (toolbar/quick-filters/table/footer),
// blueprint §7.2 (Map B / Map F-A), §11.4 Q1 (16/17 never shown, Unknown
// fallback) + Q2 (F-A role gate — user decision 2026-10-15), §1 (Laravel
// paginator footer, envelope errors, empty-state CTA, skeleton loading).
//
// Sic strings are BYTE-VERBATIM (blueprint §341): search placeholders
// ('Search  by patien name' has a double space + missing 't'), quick-filter
// labels, `Select ` trailing space (status select, from status module).
//
// Writes: Delete only, gated on patient-cases-delete (2026-10-26 user request).
// Edit is a plain Link; no other write surface here. Whole row + Case Id link
// navigate to case detail (user decision 2026-10-20). View row-link removed
// (2026-10-26 — row click + Case Id link already reach detail).

import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError, patientCases, type LaravelPaginator, type PatientCaseListRow } from '../api'
import { MAP_B, MAP_CASE_TYPES, mapFAOptions } from '../status'
import { fmtCountdown, fmtKarachiDate, remainingMs, timeColorClass } from '../lib/caseDisplay'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import { SortHeader, nextSort, type SortState } from '../components/SortHeader'

// Applied filter set — keys mirror CaseListQuery (only supplied keys hit the
// query string; the Filter button always supplies every key incl. '').
interface AppliedFilters {
  search?: string
  status?: string
  patient_name?: string
  clinic_name?: string
  date_from?: string
  date_to?: string
  case_type?: string
  case_completed?: string
  is_prority_cases?: string
  is_modification_cases?: string
}

// Toolbar = pending inputs (not yet sent). Applied = last-fetched request.
const EMPTY_TOOLBAR = {
  search: '',
  patient: '',
  clinic: '',
  from: '',
  to: '',
  type: '',
  caseCompleted: '',
}

// §6 quick filters — EXACT param presets (bundle @2889240–2890028). Each
// clears all other toolbar inputs first and sends ONLY its preset keys
// (current_page=1) — notably NO status, even when a :casestatus? segment is
// active (bundle parity).
const QUICK_FILTERS: { label: string; testid: string; params: AppliedFilters }[] = [
  { label: 'All cases', testid: 'quick-all', params: {} },
  { label: 'Urgent cases', testid: 'quick-urgent', params: { is_prority_cases: '1' } },
  { label: 'Cases Modifications', testid: 'quick-mods', params: { is_modification_cases: '1' } },
  { label: 'Need More Info', testid: 'quick-nmi', params: { case_completed: '4' } },
  { label: 'Updated By Ortho', testid: 'quick-ubo', params: { case_completed: '5' } },
]

// §1 footer rows-per-page control.
const PAGE_SIZES = [5, 10, 20, 50, 100] as const

export default function AllCasesPage() {
  const { user, has } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { confirm } = useConfirm()
  // RBAC (2026-10-25) — patient-cases-* seed slugs. Delete added 2026-10-26.
  const canView = has('patient-cases-detail')
  const canEdit = has('patient-cases-update')
  const canCreate = has('patient-cases-store')
  const canDelete = has('patient-cases-delete')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  // Route segment → `status` param only (toolbar select → case_completed).
  const { casestatus } = useParams<{ casestatus?: string }>()

  const [toolbar, setToolbar] = useState(EMPTY_TOOLBAR)
  const [applied, setApplied] = useState<AppliedFilters>({})
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(5) // §1: default page size
  const [pager, setPager] = useState<LaravelPaginator<PatientCaseListRow> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // §10 sortable headers (full scope 2026-10-19): asc → desc → unsorted.
  const [sort, setSort] = useState<SortState>(null)

  // Live countdown tick (§6: 1s). Only runs while the list is mounted.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])

  const fetchList = useCallback(
    async (nextPage: number, size: number, filters: AppliedFilters, s: SortState) => {
      try {
        setLoading(true)
        setError('')
        const result = await patientCases.listLaravel({
          page: nextPage,
          perPage: size,
          // §10: only emitted when a header is active (backend whitelists the
          // key — unsorted/unknown keys hit the backend BUCKET default order
          // for this list: status 1 → urgent → modification → status
          // {7,9,10,15} → rest, newest first; FP §10, 2026-10-20).
          ...(s ? { sort_by: s.key, order: s.dir } : {}),
          ...filters,
        })
        setPager(result)
      } catch (err) {
        // §1: surface the envelope `message` from the error response.
        setError(err instanceof ApiError ? err.message : 'Failed to load cases')
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  // §10: click a header → toggle sort, reset to page 1, refetch immediately
  // (sort passed explicitly — setState wouldn't be visible to this closure).
  const onSort = (key: string) => {
    const next = nextSort(sort, key)
    setSort(next)
    setPage(1)
    void fetchList(1, perPage, applied, next)
  }

  /** DELETE /patient_cases/:guid behind a confirm (gated on patient-cases-delete, 2026-10-26). */
  const onDelete = async (row: PatientCaseListRow) => {
    if (!(await confirm(`Delete case ${row.case_id}?`))) return
    setDeletingId(row.guid)
    try {
      await patientCases.remove(row.guid)
      toast.success('Case deleted')
      void fetchList(page, perPage, applied, sort)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Delete failed')
    } finally {
      setDeletingId(null)
    }
  }

  // Load on mount and whenever the route segment changes (tile nav re-enters
  // /cases/:id — re-fetch with the new `status`, preserving other applied
  // filters and the toolbar as-is).
  useEffect(() => {
    const next: AppliedFilters = { ...applied, status: casestatus ?? '' }
    setApplied(next)
    setPage(1)
    void fetchList(1, perPage, next, sort)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casestatus])

  // Map F-A — role-gated options (blueprint §11.4 Q2).
  const faOptions = useMemo(
    () => mapFAOptions(user?.roles ?? [], user?.username ?? null),
    [user?.roles, user?.username],
  )

  // Filter button — L(1, search, routeSeg, patient, clinic, from, to, type,
  // selectCC, "", ""): page resets to 1, priority/mod filters force-cleared.
  const applyFilter = () => {
    const next: AppliedFilters = {
      search: toolbar.search,
      status: casestatus ?? '',
      patient_name: toolbar.patient,
      clinic_name: toolbar.clinic,
      date_from: toolbar.from,
      date_to: toolbar.to,
      case_type: toolbar.type,
      case_completed: toolbar.caseCompleted,
      is_prority_cases: '',
      is_modification_cases: '',
    }
    setApplied(next)
    setPage(1)
    void fetchList(1, perPage, next, sort)
  }

  // Quick filter — clears ALL other inputs, sends only the preset (+ page 1).
  const applyQuick = (params: AppliedFilters) => {
    setToolbar(EMPTY_TOOLBAR)
    setApplied(params)
    setPage(1)
    void fetchList(1, perPage, params, sort)
  }

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    void fetchList(nextPage, perPage, applied, sort)
  }

  const changePerPage = (size: number) => {
    setPerPage(size)
    setPage(1)
    void fetchList(1, size, applied, sort)
  }

  // Row click → case detail (user decision 2026-10-20). Bail when the click
  // landed on a real control (Case Id link, View/Edit, selects) so those keep
  // their own navigation — no double-handling.
  const openCase = (guid: string, e: MouseEvent<HTMLTableRowElement>) => {
    if (!canView) return
    if ((e.target as HTMLElement).closest('a,button,select,input,label')) return
    navigate(`/case-detail/${guid}`)
  }

  const rows = pager?.data ?? []
  const canPrev = Boolean(pager?.prev_page_url)
  const canNext = Boolean(pager?.next_page_url)
  // Footer range: `1-5 of 5` (MUI-style; empty → `0-0 of 0`).
  const rangeLabel = `${pager?.from ?? 0}-${pager?.to ?? 0} of ${pager?.total ?? 0}`

  return (
    <div className="space-y-6">
      {/* Header — Create New Case visible as a real button above the table
          (restyle decision 2026-10-18; §6 plain-link parity dropped by user). */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display text-[--charcoal]">All Cases</h1>
        {canCreate && (
          <Link to="/create-case" className="btn btn-primary" data-testid="cases-create">
            Create New Case
          </Link>
        )}
      </div>

      {/* Sticky filter block (user decision 2026-10-20): quick filters + toolbar
          stay visible while the table scrolls. top-14 = below the mobile top
          bar (h-14, sticky z-20 in DashboardLayout); lg:top-0 — no top bar on
          desktop. bg-white masks the rows sliding underneath; z-10 keeps it
          above the table but below the header. */}
      <div className="sticky top-14 lg:top-0 z-10 bg-white space-y-6 pb-3">
        {/* Quick filters — exact labels (§6). */}
        <div className="flex flex-wrap gap-2">
          {QUICK_FILTERS.map((q) => (
            <button
              key={q.testid}
              type="button"
              data-testid={q.testid}
              onClick={() => applyQuick(q.params)}
              className="btn btn-ghost btn-sm"
            >
              {q.label}
            </button>
          ))}
        </div>

        {/* Toolbar — sic placeholders byte-verbatim (§6). */}
        <div className="card">
          <div className="toolbar flex flex-wrap gap-3">
            <div className="toolbar-search flex-1 min-w-[180px]">
              <input
                className="input"
                placeholder="Search case by case id"
                value={toolbar.search}
                onChange={(e) => setToolbar({ ...toolbar, search: e.target.value })}
                data-testid="search-case-id"
              />
            </div>
            <div className="toolbar-search flex-1 min-w-[180px]">
              <input
                className="input"
                placeholder="Search  by patien name" /* sic — double space + missing 't' (§6) */
                value={toolbar.patient}
                onChange={(e) => setToolbar({ ...toolbar, patient: e.target.value })}
                data-testid="search-patient"
              />
            </div>
            <div className="toolbar-search flex-1 min-w-[180px]">
              <input
                className="input"
                placeholder="Search clinic name"
                value={toolbar.clinic}
                onChange={(e) => setToolbar({ ...toolbar, clinic: e.target.value })}
                data-testid="search-clinic"
              />
            </div>
            <select
              className="input"
              value={toolbar.type}
              onChange={(e) => setToolbar({ ...toolbar, type: e.target.value })}
              data-testid="select-case-type"
            >
              {MAP_CASE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            {/* Status select — Map F-A (role-gated, blueprint §11.4 Q2).
                Value → case_completed param; route segment is a separate `status`. */}
            <select
              className="input"
              value={toolbar.caseCompleted}
              onChange={(e) => setToolbar({ ...toolbar, caseCompleted: e.target.value })}
              data-testid="select-status"
            >
              {faOptions.map((o) => (
                <option key={o.value || 'select'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              className="input"
              value={toolbar.from}
              onChange={(e) => setToolbar({ ...toolbar, from: e.target.value })}
              data-testid="date-from"
            />
            <input
              type="date"
              className="input"
              value={toolbar.to}
              onChange={(e) => setToolbar({ ...toolbar, to: e.target.value })}
              data-testid="date-to"
            />
            <button type="button" onClick={applyFilter} className="btn btn-primary btn-sm" data-testid="filter-btn">
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* §1: error banner with envelope message. */}
      {error && (
        <div className="alert alert-error" role="alert" data-testid="cases-error">
          {error}
        </div>
      )}

      {/* §1: skeleton loading rows. */}
      {loading && !pager && (
        <div className="space-y-2" data-testid="cases-skeleton">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: '2.5rem' }} />
          ))}
        </div>
      )}

      {/* Table — 11 columns, exact headers (§6, bundle @2882772).
          Sortable: scalar whitelist only (case_id/status/case_category/name/
          email/gender/created_at). Remaining Time is computed, Clinic/Planner
          are relation usernames → static (pinned §10 deviation 2026-10-19). */}
      {!loading || pager ? (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm" data-testid="cases-table">
            <thead>
              <tr className="border-b border-[--bg-sage]">
                {(
                  [
                    ['Case Id', 'case_id'],
                    ['Case Status', 'status'],
                    ['Remaining Time', null],
                    ['Case Category', 'case_category'],
                    ['Patient Name', 'name'],
                    ['Patient Email', 'email'],
                    ['Gender', 'gender'],
                    ['Case Created', 'created_at'],
                    ['Clinic', null],
                    ['Planner', null],
                    ['Action', null],
                  ] as [string, string | null][]
                ).map(([h, sortKey]) => (
                  <th key={h} className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs whitespace-nowrap">
                    {sortKey ? (
                      <SortHeader
                        label={h}
                        sortKey={sortKey}
                        active={sort}
                        onSort={onSort}
                        testId={`cases-sort-${sortKey}`}
                      />
                    ) : (
                      h
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                // §6: Map B with Unknown fallback (statuses 16/17 absent from MAP_B).
                const statusLabel = MAP_B[c.status] || 'Unknown'
                const ms = remainingMs(c, now)
                return (
                  <tr
                    key={c.id}
                    className={`border-b border-[--bg-sage]/50 hover:bg-[--bg-sage]/30 transition-colors${canView ? ' cursor-pointer' : ''}`}
                    data-testid={`case-row-${c.guid}`}
                    onClick={(e) => openCase(c.guid, e)}
                  >
                    {/* Case Id doubles as the detail link (row click also
                        navigates — openCase's closest('a') guard prevents
                        double-handling). Hidden without detail perm so the
                        row click stays the only path off-list. */}
                    <td className="py-3 px-4 font-medium whitespace-nowrap">
                      {canView && (
                        <Link
                          to={`/case-detail/${c.guid}`}
                          className="text-[--charcoal] hover:text-[--olive-primary] hover:underline"
                        >
                          {c.case_id}
                        </Link>
                      )}
                      {!canView && c.case_id}
                    </td>
                    <td className="py-3 px-4 text-[--charcoal] whitespace-nowrap" data-testid={`case-status-${c.guid}`}>
                      {statusLabel}
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap" data-testid={`case-countdown-${c.guid}`}>
                      <span className={timeColorClass(ms)}>{fmtCountdown(ms)}</span>
                    </td>
                    {/* Bundle concat: missing fields render the literal 'null'. */}
                    <td className="py-3 px-4 text-[--fg-muted] whitespace-nowrap">
                      {`${c.case_category} : ${c.case_category_type}`}
                    </td>
                    <td className="py-3 px-4 text-[--charcoal] whitespace-nowrap">{c.name}</td>
                    <td className="py-3 px-4 text-[--fg-muted] whitespace-nowrap">{c.email}</td>
                    <td className="py-3 px-4 text-[--fg-muted] whitespace-nowrap">{c.gender}</td>
                    {/* Date-only (user request 2026-10-26 — no HH:mm:ss in this table). */}
                    <td className="py-3 px-4 text-[--fg-muted] font-mono text-xs whitespace-nowrap">{fmtKarachiDate(c.created_at)}</td>
                    {/* Literal 'null' when the creator brief is absent (§6). */}
                    <td className="py-3 px-4 text-[--fg-muted] whitespace-nowrap">{c.created_user?.username ?? 'null'}</td>
                    {/* 'First Last' or literal 'null' (§6). */}
                    <td className="py-3 px-4 text-[--fg-muted] whitespace-nowrap">
                      {c.planner ? `${c.planner.first_name} ${c.planner.last_name}` : 'null'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {canEdit && (
                        <Link to={`/update-case/${c.guid}`} className="btn btn-secondary btn-sm mr-3">
                          Edit
                        </Link>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={deletingId === c.guid}
                          onClick={() => onDelete(c)}
                          data-testid={`case-delete-${c.guid}`}
                        >
                          {deletingId === c.guid ? '…' : 'Delete'}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {/* §1: empty-state CTA. */}
              {rows.length === 0 && !loading && (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-[--fg-muted]" data-testid="cases-empty">
                    No cases yet{canCreate && <> — <Link to="/create-case" className="text-[--olive-primary] hover:text-[--olive-dark]">Create New Case</Link></>}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* §1 paginator — BELOW the table (user decision 2026-10-18). rpp nowrap + footer wrap keep the label single-line (UI-review fix 2026-10-19). */}
      {!loading || pager ? (
        <div className="flex flex-wrap items-center justify-between px-4 py-3 border-t border-b border-[--bg-sage]" data-testid="cases-footer">
          <label className="text-xs text-[--fg-muted] font-mono flex items-center gap-2 whitespace-nowrap">
            Rows per page:
            <select
              className="input"
              value={perPage}
              onChange={(e) => changePerPage(Number(e.target.value))}
              data-testid="cases-per-page"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <span className="text-xs text-[--fg-muted] font-mono" data-testid="cases-range">
            {rangeLabel}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!canPrev}
              onClick={() => changePage(page - 1)}
              data-testid="cases-prev"
            >
              Prev
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!canNext}
              onClick={() => changePage(page + 1)}
              data-testid="cases-next"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
