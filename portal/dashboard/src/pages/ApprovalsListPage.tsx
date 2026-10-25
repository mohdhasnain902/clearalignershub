// ApprovalsListPage — S10 /approvals list (FRONTEND-PROMPT §8B).
//
// Contract: GET /pending_approvals paginator. 4 columns, verbatim headers:
//   Case Id · Simulation link · Status · Action.
// Status cell (sic): `"1" == e.status ? "Approved" : "Cancelled"` — string
// compare; API returns status as "1"/"0" strings here (never int).
// Delete behind confirm → DELETE /pending_approvals/:id (real HTTP DELETE).
// Create → /create-approval (perm pending-approvals-store).
// View → /approval-detail/:guid · Edit → /update-approval/:guid.

import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ApiError,
  pendingApprovalsApi,
  type LaravelPaginator,
  type PendingApprovalRow,
} from '../api'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import { useAuth } from '../context/AuthContext'

const PAGE_SIZES = [5, 10, 20, 50, 100] as const

/** §8B Status cell — string compare on the API's "1"/"0" strings. */
function statusLabel(s: string | null): string {
  return '1' == s ? 'Approved' : 'Cancelled'
}

export default function ApprovalsListPage() {
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(10)
  const [pager, setPager] = useState<LaravelPaginator<PendingApprovalRow> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const toast = useToast()
  const { confirm } = useConfirm()
  // RBAC (2026-10-25) — pending-approvals-* seed slugs.
  const { has } = useAuth()
  const canView = has('pending-approvals-detail')
  const canEdit = has('pending-approvals-update')
  const canDelete = has('pending-approvals-delete')
  const canCreate = has('pending-approvals-store')
  const navigate = useNavigate()

  // Row click → approval detail (same guard as CrudListPage.openRow).
  const openRow = (guid: string, e: MouseEvent<HTMLTableRowElement>) => {
    if (!canView) return
    if ((e.target as HTMLElement).closest('a,button,select,input,label')) return
    navigate(`/approval-detail/${guid}`)
  }

  const fetchList = useCallback(
    async (p: number, pp: number) => {
      setLoading(true)
      setError('')
      try {
        const res = await pendingApprovalsApi.list(p, pp)
        setPager(res)
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : 'Failed to load approvals'
        setError(msg)
        toast.error(msg)
      } finally {
        setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    fetchList(page, perPage)
  }, [page, perPage, fetchList])

  /** DELETE /pending_approvals/:id behind a confirm (§8B). */
  const onDelete = async (row: PendingApprovalRow) => {
    if (!(await confirm(`Delete approval #${row.id}?`))) return
    setDeletingId(row.id)
    try {
      await pendingApprovalsApi.remove(row.id)
      toast.success('Approval deleted')
      fetchList(page, perPage)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Delete failed')
    } finally {
      setDeletingId(null)
    }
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

      <div className="d-flex my-3 justify-content-between align-items-center">
        <div className="main-title mb-0">Approvals</div>
        {canCreate && (
          <Link to="/create-approval" className="btn btn-primary" data-testid="apr-create">
            Create Approval
          </Link>
        )}
      </div>

      {error && !loading && <div className="alert alert-danger">{error}</div>}

      <div className="table-responsive">
        <table className="table table-bordered" data-testid="apr-table">
          <thead>
            <tr>
              <th>Case Id</th>
              <th>Simulation link</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan={4} className="text-center">
                  No records found
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr
                key={r.id}
                data-testid={`apr-row-${r.id}`}
                onClick={(e) => openRow(r.guid, e)}
                style={canView ? { cursor: 'pointer' } : undefined}
              >
                <td>{r.case_id}</td>
                <td>
                  {r.simulation_link_url ? (
                    <a
                      href={r.simulation_link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`apr-simlink-${r.id}`}
                    >
                      {r.simulation_link_url}
                    </a>
                  ) : (
                    ''
                  )}
                </td>
                <td>
                  <span className="case-status-tag" data-testid={`apr-status-${r.id}`}>
                    {statusLabel(r.status)}
                  </span>
                </td>
                <td>
                  <div className="icons__parent">
                    {canView && (
                      <Link
                        title="View Approval"
                        className="btn btn-ghost btn-sm"
                        to={`/approval-detail/${r.guid}`}
                        data-testid={`apr-view-${r.id}`}
                      >
                        View
                      </Link>
                    )}
                    {canEdit && (
                      <Link
                        title="Edit Approval"
                        className="btn btn-secondary btn-sm"
                        to={`/update-approval/${r.guid}`}
                        data-testid={`apr-edit-${r.id}`}
                      >
                        Edit
                      </Link>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={deletingId === r.id}
                        onClick={() => onDelete(r)}
                        data-testid={`apr-delete-${r.id}`}
                      >
                        {deletingId === r.id ? '…' : 'Delete'}
                      </button>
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
          <label className="whitespace-nowrap" htmlFor="apr-per-page">Rows per page</label>
          <select
            id="apr-per-page"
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
            data-testid="apr-prev"
          >
            Prev
          </button>
          <span data-testid="apr-page-info">
            Page {page} of {lastPage} ({total} total)
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
            data-testid="apr-next"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}
