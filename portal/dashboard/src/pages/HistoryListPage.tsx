// HistoryListPage — S7 /history reduced cases history list (FRONTEND-PROMPT §8).
//
// Contract sources: FRONTEND-PROMPT §8 (tabbed hybrid, not a bare table):
//   · Outer tab strip — `Case History` (default) · `All plans` (perm
//     case-plans-update) · `Create Plan` (perm case-plans-update). The two
//     plan tabs embed the SAME CasePlanEditor as §8A (identical forms; the
//     original ships the plan CRUD twice: here + /case-detail/plan/:id).
//   · Case History table — reduced fields only: id, guid, name, case_id,
//     gender, status, case_priority, start_date_time, created_at; Map T chain
//     via e.status, full 1–18 (16/17 present), 19 → "".
//   · §5.9 Laravel GET /cases_histories with paginate; §6 toolbar parity
//     (sic 'Search  by patien name' double space + missing 't').
//
// Writes: Case History tab is read-only ("View History" → /history-detail/:guid).
// Plan tabs write through CasePlanEditor (backend requirePermission enforces).
// No permission slug exists for /history itself (FRONTEND-PROMPT §2 Gate = —);
// the backend still enforces requireAuth + IDOR scope.

import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ApiError,
  historyApi,
  type HistoryListRow,
  type LaravelPaginator,
} from '../api'
import { MAP_F_B_OPTIONS, mapTDisplay } from '../status'
import { fmtKarachi } from '../lib/caseDisplay'
import { useAuth } from '../context/AuthContext'
import CasePlanEditor from '../components/CasePlanEditor'
import { SortHeader, nextSort, type SortState } from '../components/SortHeader'
import { useToast } from '../components/Toast'

const PAGE_SIZES = [5, 10, 20, 50, 100] as const

/** Outer /history tabs (FRONTEND-PROMPT §8). */
type HistTab = 'history' | 'plans' | 'create'

export default function HistoryListPage() {
  const { has } = useAuth()
  // RBAC (2026-10-25): View + row-click → /history-detail loads case detail
  // via patientCases.getDetail, whose backend gate is patient-cases-detail.
  // The /history list itself has no slug (header note above) — stays open.
  const canView = has('patient-cases-detail')
  const navigate = useNavigate()

  const openCase = (guid: string, e: MouseEvent<HTMLTableRowElement>) => {
    if (!canView) return
    if ((e.target as HTMLElement).closest('a,button,select,input,label')) return
    navigate(`/history-detail/${guid}`)
  }
  // Outer tab strip — Case History (default) / All plans / Create Plan.
  const [tab, setTab] = useState<HistTab>('history')
  // Toolbar = pending inputs (not yet sent). Applied = last-fetched request.
  const [caseId, setCaseId] = useState('')
  const [patientName, setPatientName] = useState('')
  const [clinicName, setClinicName] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [applied, setApplied] = useState<{
    search?: string
    patient_name?: string
    clinic_name?: string
    date_from?: string
    date_to?: string
    case_completed?: string
  }>({})
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(5)
  const [pager, setPager] = useState<LaravelPaginator<HistoryListRow> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // §10 sortable headers — sort in fetchList deps → effect refires on toggle.
  const [sort, setSort] = useState<SortState>(null)
  const toast = useToast()

  const fetchList = useCallback(
    async (p: number, pp: number, f: typeof applied) => {
      setLoading(true)
      setError('')
      try {
        const res = await historyApi.listLaravel({
          page: p,
          perPage: pp,
          ...(sort ? { sort_by: sort.key, order: sort.dir } : {}),
          ...f,
        })
        setPager(res)
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : 'Failed to load history'
        setError(msg)
        toast.error(msg)
      } finally {
        setLoading(false)
      }
    },
    [toast, sort],
  )

  useEffect(() => {
    // Only fetch the history list while its tab is active — plan tabs embed
    // CasePlanEditor and would otherwise trip a pointless /cases_histories
    // call plus a stray full-page spinner.
    if (tab !== 'history') return
    fetchList(page, perPage, applied)
  }, [tab, page, perPage, applied, fetchList])

  // §10: toggle asc → desc → unsorted; refetch happens via the fetchList dep.
  const onSort = (key: string) => {
    setPage(1)
    setSort((prev) => nextSort(prev, key))
  }

  // §8 toolbar: case_id → search, patient_name, clinic_name, date_from/to,
  // status → case_completed (Map F-B: 18 options, no 19).
  const applyFilters = () => {
    setApplied({
      search: caseId.trim(),
      patient_name: patientName.trim(),
      clinic_name: clinicName.trim(),
      date_from: dateFrom,
      date_to: dateTo,
      case_completed: statusFilter,
    })
    setPage(1)
  }

  const rows = pager?.data ?? []
  const total = pager?.total ?? 0
  const lastPage = pager?.last_page ?? 1

  return (
    <div className="users-wrapper">
      {/* Outer tab strip — §8: Case History (default) · All plans · Create
          Plan. The two plan tabs gated on case-plans-update (verbatim spec);
          they embed CasePlanEditor with hideTabs (the strip above already
          provides the tabs) in global mode (no case in the route). */}
      <div className="tabs mb-3" data-testid="hist-tabs">
        <button
          type="button"
          className={`tab ${tab === 'history' ? 'tab-active' : ''}`}
          onClick={() => setTab('history')}
          data-testid="hist-tab-history"
        >
          Case History
        </button>
        {has('case-plans-update') && (
          <>
            <button
              type="button"
              className={`tab ${tab === 'plans' ? 'tab-active' : ''}`}
              onClick={() => setTab('plans')}
              data-testid="hist-tab-plans"
            >
              All plans
            </button>
            <button
              type="button"
              className={`tab ${tab === 'create' ? 'tab-active' : ''}`}
              onClick={() => setTab('create')}
              data-testid="hist-tab-create"
            >
              Create Plan
            </button>
          </>
        )}
      </div>

      {/* ── Case History tab (read-only list) ── */}
      {tab === 'history' && (
        <>
          {loading && (
            <div className="loader-parent">
              <div className="_loader" />
            </div>
          )}

          {/* Toolbar — §8 GR: Case id / Patient name / Clinic / dates / status
              (Map F-B). Sic placeholders: "Search  by patien name" double space,
              "Select " trailing space. */}
          <div className="search-filer-wrapper">
        <div className="row">
          <div className="col-12 col-md-6 col-lg-3 mb-3">
            <label htmlFor="hist-case-id">Case id</label>
            <input
              id="hist-case-id"
              className="input"
              type="text"
              placeholder="Search case by case id"
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              data-testid="hist-case-id"
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3 mb-3">
            <label htmlFor="hist-patient">Patient name</label>
            <input
              id="hist-patient"
              className="input"
              type="text"
              placeholder="Search  by patien name"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              data-testid="hist-patient"
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3 mb-3">
            <label htmlFor="hist-clinic">Clinic name</label>
            <input
              id="hist-clinic"
              className="input"
              type="text"
              placeholder="Search clinic name"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              data-testid="hist-clinic"
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3 mb-3">
            <label htmlFor="hist-from">Date from</label>
            <input
              id="hist-from"
              className="input"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              data-testid="hist-from"
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3 mb-3">
            <label htmlFor="hist-to">Date to</label>
            <input
              id="hist-to"
              className="input"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              data-testid="hist-to"
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3 mb-3">
            <label htmlFor="hist-status">Case status</label>
            <select
              id="hist-status"
              className="input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              data-testid="hist-status"
            >
              {MAP_F_B_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-6 col-lg-3 mb-3 d-flex align-items-end">
            <button
              type="button"
              className="btn btn-primary"
              onClick={applyFilters}
              data-testid="hist-filter"
            >
              Filter
            </button>
          </div>
        </div>
      </div>

      <div className="d-flex my-3">
        <div className="main-title mb-0">Case History</div>
      </div>

      {error && !loading && <div className="alert alert-danger">{error}</div>}

      <div className="table-responsive">
        <table className="table table-bordered" data-testid="hist-table">
          <thead>
            <tr>
              {/* Sortable = scalar whitelist (case_id/status/name/created_at);
                  View History is an action column → static (§10 deviation). */}
              <th>
                <SortHeader label="Case Id" sortKey="case_id" active={sort} onSort={onSort} testId="hist-sort-case_id" />
              </th>
              <th>
                <SortHeader label="Case Status" sortKey="status" active={sort} onSort={onSort} testId="hist-sort-status" />
              </th>
              <th>
                <SortHeader label="Patient Name" sortKey="name" active={sort} onSort={onSort} testId="hist-sort-name" />
              </th>
              <th>
                <SortHeader label="Case Created" sortKey="created_at" active={sort} onSort={onSort} testId="hist-sort-created_at" />
              </th>
              <th>View History</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan={5} className="text-center">
                  No records found
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr
                key={r.id}
                data-testid={`hist-row-${r.id}`}
                onClick={(e) => openCase(r.guid, e)}
                style={canView ? { cursor: 'pointer' } : undefined}
              >
                <td>{r.case_id ?? ''}</td>
                <td>
                  <span className="case-status-tag">{mapTDisplay(r.status)}</span>
                </td>
                <td>{r.name ?? ''}</td>
                <td>{fmtKarachi(r.created_at)}</td>
                <td>
                  <div className="icons__parent">
                    {canView && (
                      <Link
                        title="View Case"
                        className="btn btn-ghost btn-sm"
                        to={`/history-detail/${r.guid}`}
                        data-testid={`hist-view-${r.id}`}
                      >
                        View
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* §1 paginator — BELOW the data table (user decision 2026-10-18). rpp nowrap + footer wrap keep the label single-line at 1280 (UI-review fix 2026-10-19). */}
      <div className="d-flex flex-wrap justify-content-between align-items-center my-3">
        <div className="d-flex align-items-center gap-2">
          <label className="whitespace-nowrap" htmlFor="hist-per-page">Rows per page</label>
          <select
            id="hist-per-page"
            className="input"
            value={perPage}
            onChange={(e) => {
              setPerPage(Number(e.target.value))
              setPage(1)
            }}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            data-testid="hist-prev"
          >
            Prev
          </button>
          <span data-testid="hist-page-info">
            Page {page} of {lastPage} ({total} total)
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
            data-testid="hist-next"
          >
            Next
          </button>
        </div>
      </div>
        </>
      )}

      {/* ── All plans / Create Plan tabs — same CasePlanEditor as §8A
          (identical forms; hideTabs + global mode per §8). ── */}
      {tab === 'plans' && <CasePlanEditor hideTabs initialTab="plans" />}
      {tab === 'create' && <CasePlanEditor hideTabs initialTab="create" />}
    </div>
  )
}
