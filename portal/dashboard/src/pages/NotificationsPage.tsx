// NotificationsPage — S8 /notifications list (FRONTEND-PROMPT §11).
//
// Contract sources: §11 (GET /notifications?current_page=N&paginate=yes →
// title, body, url_action, is_read, created_at; POST /notifications_read_all;
// badge = notifications_admin_count super_admin / notifications_case_submission
// case_submission / else 0). No permission slug exists for this screen (recon
// §7 — never invent one); backend enforces requireAuth + own-row scope.
//
// Writes: read-only list per recon zero-write. Mark-all-read is the only
// mutation (POST /notifications_read_all, self-scoped). Staff-only creates
// (D-4B-1: super_admin / case_submission → POST /notifications/store) are NOT
// exposed in the SPA — the original had no self-serve create UI.
//
// Row click → navigate to url_action. Known writer (statusform o(id)) stores
// the raw case id (numeric), not a path; a bare number is resolved to
// /case-detail/:id (pinned inference — no original notifications bundle in
// recon; documented in IMPLEMENTATION_LOG S8).

import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ApiError,
  notificationsApi,
  type LaravelPaginator,
  type NotificationRow,
} from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'

const PAGE_SIZES = [5, 10, 20, 50, 100] as const

/** Row-click → url_action route (§11). Bare numeric id → /case-detail/:id. */
function resolveUrlAction(urlAction: string): string | null {
  const v = (urlAction || '').trim()
  if (!v) return null
  if (v.startsWith('/')) return v
  if (/^\d+$/.test(v)) return `/case-detail/${v}`
  return null
}

export default function NotificationsPage() {
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(10)
  const [pager, setPager] = useState<LaravelPaginator<NotificationRow> | null>(null)
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()

  const fetchList = useCallback(
    async (p: number, pp: number) => {
      setLoading(true)
      setError('')
      try {
        const res = await notificationsApi.list(p, pp)
        setPager(res)
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : 'Failed to load notifications'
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

  /** POST /notifications_read_all — clears own unread; refresh list + badge. */
  const markAllRead = async () => {
    setMarking(true)
    try {
      await notificationsApi.markAllRead()
      toast.success('All notifications marked as read')
      // Session badge (§11 notifications_admin_count) comes from the bootstrap
      // payload — re-fetch so the sidebar chip drops to 0 without a full reload.
      await refreshUser()
      await fetchList(page, perPage)
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Failed to mark all as read'
      toast.error(msg)
    } finally {
      setMarking(false)
    }
  }

  /** Row click → url_action route (§11); GET detail first so unread flips server-side. */
  const openRow = async (row: NotificationRow) => {
    try {
      await notificationsApi.detail(row.id)
    } catch {
      /* detail 404 (already deleted) — still navigate below */
    }
    const to = resolveUrlAction(row.url_action)
    if (to) navigate(to)
    else await fetchList(page, perPage) // no url_action — just refresh read state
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

      <div className="d-flex justify-content-between align-items-center my-3">
        <div className="main-title mb-0">Notifications</div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={markAllRead}
          disabled={marking || loading || total === 0}
          data-testid="notif-mark-all"
        >
          {marking ? 'Marking…' : 'Mark all as read'}
        </button>
      </div>

      {error && !loading && <div className="alert alert-danger">{error}</div>}

      <div className="table-responsive">
        <table className="table table-bordered" data-testid="notif-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Body</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan={4} className="text-center">
                  No notifications
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr
                key={r.id}
                style={{ cursor: 'pointer' }}
                onClick={() => openRow(r)}
                data-testid={`notif-row-${r.id}`}
              >
                <td>{r.title}</td>
                <td>{r.body}</td>
                <td>
                  <span className="case-status-tag">
                    {r.is_read ? 'Read' : 'Unread'}
                  </span>
                </td>
                <td>{r.created_at ? new Date(r.created_at).toLocaleString() : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* §1 paginator — BELOW the data table (user decision 2026-10-18). rpp nowrap + footer wrap keep the label single-line at 1280 (UI-review fix 2026-10-19). */}
      <div className="d-flex flex-wrap justify-content-between align-items-center my-3">
        <div className="d-flex align-items-center gap-2">
          <label className="whitespace-nowrap" htmlFor="notif-per-page">Rows per page</label>
          <select
            id="notif-per-page"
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
            data-testid="notif-prev"
          >
            Prev
          </button>
          <span data-testid="notif-page-info">
            Page {page} of {lastPage} ({total} total)
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
            data-testid="notif-next"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}
