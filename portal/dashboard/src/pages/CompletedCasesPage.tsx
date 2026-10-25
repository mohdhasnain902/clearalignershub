// CompletedCasesPage — S9 /completed-cases (FRONTEND-PROMPT §4.8).
//
// Contract: same §5.5 listRow shape + Laravel paginator as /patient_cases;
// backend fixes status=18 server-side. Table columns mirror the Case History
// tab (§8: Case id · Patient name · Case status) + View link to /case-detail/:guid.
// Gate = patient-cases-list (backend requirePermission). Toolbar: search +
// patient name filter (same caseFilters keys as /cases; status select omitted
// because the server pins status=18 — sending case_completed is a no-op).

import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ApiError,
  completedCasesApi,
  type LaravelPaginator,
  type PatientCaseListRow,
} from '../api'
import { MAP_T } from '../status'
import { fmtKarachi } from '../lib/caseDisplay'
import { useToast } from '../components/Toast'
import { useAuth } from '../context/AuthContext'
import { SortHeader, nextSort, type SortState } from '../components/SortHeader'

const PAGE_SIZES = [5, 10, 20, 50, 100] as const

export default function CompletedCasesPage() {
  // Toolbar = pending inputs (not yet sent). Applied = last-fetched request.
  const [search, setSearch] = useState('')
  const [patientName, setPatientName] = useState('')
  const [applied, setApplied] = useState<{ search?: string; patient_name?: string }>({})
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(5)
  const [pager, setPager] = useState<LaravelPaginator<PatientCaseListRow> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // §10 sortable headers — sort in fetchList deps → effect refires on toggle.
  const [sort, setSort] = useState<SortState>(null)
  const toast = useToast()
  // RBAC (2026-10-25): View + row-click need patient-cases-detail (backend
  // detail gate). list perm is already enforced server-side on fetch.
  const { has } = useAuth()
  const canView = has('patient-cases-detail')
  const navigate = useNavigate()

  // Row click → case detail, same bail-out guard as AllCasesPage (skip real
  // controls so the View link keeps its own navigation).
  const openCase = (guid: string, e: MouseEvent<HTMLTableRowElement>) => {
    if (!canView) return
    if ((e.target as HTMLElement).closest('a,button,select,input,label')) return
    navigate(`/case-detail/${guid}`)
  }

  const fetchList = useCallback(
    async (p: number, pp: number, f: typeof applied) => {
      setLoading(true)
      setError('')
      try {
        const res = await completedCasesApi.list({
          page: p,
          perPage: pp,
          ...(sort ? { sort_by: sort.key, order: sort.dir } : {}),
          ...f,
        })
        setPager(res)
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : 'Failed to load completed cases'
        setError(msg)
        toast.error(msg)
      } finally {
        setLoading(false)
      }
    },
    [toast, sort],
  )

  useEffect(() => {
    fetchList(page, perPage, applied)
  }, [page, perPage, applied, fetchList])

  // §10: toggle asc → desc → unsorted; refetch happens via the fetchList dep.
  const onSort = (key: string) => {
    setPage(1)
    setSort((prev) => nextSort(prev, key))
  }

  const applyFilters = () => {
    setApplied({
      search: search.trim(),
      patient_name: patientName.trim(),
    })
    setPage(1)
  }

  const rows = pager?.data ?? []
  const total = pager?.total ?? 0
  const lastPage = pager?.last_page ?? 1

  return (
    <div className="users-wrapper">
      {loading && (
        <div className="loader-parent">
          <div className="_loader" />
        </div>
      )}

      {/* Toolbar — §6 filter parity minus the status select (server pins 18). */}
      <div className="search-filer-wrapper">
        <div className="row">
          <div className="col-12 col-md-6 col-lg-4 mb-3">
            <label htmlFor="cc-search">Case id</label>
            <input
              id="cc-search"
              className="input"
              type="text"
              placeholder="Search case by case id"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="cc-search"
            />
          </div>
          <div className="col-12 col-md-6 col-lg-4 mb-3">
            <label htmlFor="cc-patient">Patient name</label>
            <input
              id="cc-patient"
              className="input"
              type="text"
              placeholder="Search  by patien name"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              data-testid="cc-patient"
            />
          </div>
          <div className="col-12 col-md-6 col-lg-4 mb-3 d-flex align-items-end">
            <button
              type="button"
              className="btn btn-primary"
              onClick={applyFilters}
              data-testid="cc-filter"
            >
              Filter
            </button>
          </div>
        </div>
      </div>

      <div className="d-flex my-3">
        <div className="main-title mb-0">Completed Cases</div>
      </div>

      {error && !loading && <div className="alert alert-danger">{error}</div>}

      <div className="table-responsive">
        <table className="table table-bordered" data-testid="cc-table">
          <thead>
            <tr>
              {/* Sortable = scalar whitelist (case_id/status/name/created_at);
                  View Case is an action column → static (§10 deviation). */}
              <th>
                <SortHeader label="Case Id" sortKey="case_id" active={sort} onSort={onSort} testId="cc-sort-case_id" />
              </th>
              <th>
                <SortHeader label="Patient Name" sortKey="name" active={sort} onSort={onSort} testId="cc-sort-name" />
              </th>
              <th>
                <SortHeader label="Case Status" sortKey="status" active={sort} onSort={onSort} testId="cc-sort-status" />
              </th>
              <th>
                <SortHeader label="Case Created" sortKey="created_at" active={sort} onSort={onSort} testId="cc-sort-created_at" />
              </th>
              <th>View Case</th>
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
                data-testid={`cc-row-${r.id}`}
                onClick={(e) => openCase(r.guid, e)}
                style={canView ? { cursor: 'pointer' } : undefined}
              >
                <td>{r.case_id ?? ''}</td>
                <td>{r.name ?? ''}</td>
                <td>
                  <span className="case-status-tag">{MAP_T[r.status] || 'Unknown'}</span>
                </td>
                <td>{fmtKarachi(r.created_at)}</td>
                <td>
                  <div className="icons__parent">
                    {canView && (
                      <Link
                        title="View Case"
                        className="btn btn-ghost btn-sm"
                        to={`/case-detail/${r.guid}`}
                        data-testid={`cc-view-${r.id}`}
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
          <label className="whitespace-nowrap" htmlFor="cc-per-page">Rows per page</label>
          <select
            id="cc-per-page"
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
            data-testid="cc-prev"
          >
            Prev
          </button>
          <span data-testid="cc-page-info">
            Page {page} of {lastPage} ({total} total)
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
            data-testid="cc-next"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}
