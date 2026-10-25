// ApprovalDetailPage — S10 /approval-detail/:guid (FRONTEND-PROMPT §8B).
//
// Contract: GET /pending_approvals/:id → case_id · simulation_link_url ·
// status · comments · ipr_chart · created_at.
// ipr_chart via fetch-blob GET /api/uploads/images/${ipr_chart} with Bearer
// header → objectURL; revoke on unmount. NEVER bare <a href> / <img src> and
// never ?token= (§12). Comments rendered as plain text (original used raw
// dangerouslySetInnerHTML — we do NOT). simulation_link_url as a link.
// Delete behind confirm → DELETE /pending_approvals/:id.

import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError, pendingApprovalsApi, tokenStore, type PendingApprovalRow } from '../api'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import { fmtKarachi } from '../lib/caseDisplay'

function statusLabel(s: string | null): string {
  return '1' == s ? 'Approved' : 'Cancelled'
}

export default function ApprovalDetailPage() {
  const { guid } = useParams<{ guid: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const { confirm } = useConfirm()

  const [row, setRow] = useState<PendingApprovalRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [chartUrl, setChartUrl] = useState<string | null>(null)
  const [chartLoading, setChartLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Fetch the approval row by guid.
  useEffect(() => {
    if (!guid) return
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const r = await pendingApprovalsApi.detail(guid)
        if (!cancelled) setRow(r)
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof ApiError ? e.message : 'Failed to load approval')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [guid])

  // Fetch-blob the IPR chart (§8B + §12) when a chart filename is present.
  const loadChart = useCallback(async (fileName: string) => {
    setChartLoading(true)
    try {
      const token = tokenStore.get()
      const res = await fetch(`/api/uploads/images/${encodeURIComponent(fileName)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error(`Chart fetch failed (${res.status})`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      setChartUrl(url)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Chart load failed')
    } finally {
      setChartLoading(false)
    }
  }, [toast])

  useEffect(() => {
    if (row?.ipr_chart) loadChart(row.ipr_chart)
    return () => {
      // Revoke on unmount / row change.
      setChartUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
    }
  }, [row?.ipr_chart, loadChart])

  const onDelete = async () => {
    if (!row || !(await confirm(`Delete approval #${row.id}?`))) return
    setDeleting(true)
    try {
      await pendingApprovalsApi.remove(row.id)
      toast.success('Approval deleted')
      navigate('/approvals')
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="users-wrapper">
        <div className="loader-parent">
          <div className="_loader" />
        </div>
      </div>
    )
  }

  if (error || !row) {
    return (
      <div className="users-wrapper">
        <div className="alert alert-danger">{error || 'Not found'}</div>
        <Link to="/approvals" className="btn btn-secondary">
          Back to Approvals
        </Link>
      </div>
    )
  }

  return (
    <div className="users-wrapper">
      <div className="d-flex my-3 justify-content-between align-items-center">
        <div className="main-title mb-0">Approval #{row.id}</div>
        <div className="d-flex gap-2">
          <Link to={`/update-approval/${row.guid}`} className="btn btn-primary" data-testid="apr-detail-edit">
            Edit
          </Link>
          <button
            type="button"
            className="btn btn-danger"
            disabled={deleting}
            onClick={onDelete}
            data-testid="apr-detail-delete"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>

      <div className="card col-12 col-md-8 col-lg-6" data-testid="apr-detail-card">
        <div className="form-group mb-3">
          <label className="text-muted">Case Id</label>
          <div data-testid="apr-detail-case">{row.case_id}</div>
        </div>
        <div className="form-group mb-3">
          <label className="text-muted">Simulation link</label>
          <div data-testid="apr-detail-simlink">
            {row.simulation_link_url ? (
              <a
                href={row.simulation_link_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {row.simulation_link_url}
              </a>
            ) : (
              '—'
            )}
          </div>
        </div>
        <div className="form-group mb-3">
          <label className="text-muted">Status</label>
          <div>
            <span className="case-status-tag" data-testid="apr-detail-status">
              {statusLabel(row.status)}
            </span>
          </div>
        </div>
        <div className="form-group mb-3">
          <label className="text-muted">Comments</label>
          {/* Sanitized plain text — original used dangerouslySetInnerHTML; we do NOT. */}
          <div style={{ whiteSpace: 'pre-wrap' }} data-testid="apr-detail-comments">
            {row.comments || '—'}
          </div>
        </div>
        <div className="form-group mb-3">
          <label className="text-muted">IPR Chart</label>
          <div data-testid="apr-detail-chart">
            {!row.ipr_chart && '—'}
            {row.ipr_chart && chartLoading && 'Loading chart…'}
            {row.ipr_chart && !chartLoading && !chartUrl && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => loadChart(row.ipr_chart!)}
              >
                Load chart
              </button>
            )}
            {chartUrl && row.ipr_chart && (
              <div>
                <a href={chartUrl} download={row.ipr_chart} data-testid="apr-detail-chart-dl">
                  Download {row.ipr_chart}
                </a>
                {/\.(jpe?g|png|webp)$/i.test(row.ipr_chart) && (
                  <div className="mt-2">
                    <img
                      src={chartUrl}
                      alt={row.ipr_chart}
                      style={{ maxWidth: '100%', maxHeight: 400 }}
                    />
                  </div>
                )}
                {/\.pdf$/i.test(row.ipr_chart) && (
                  <div className="mt-2">
                    <object
                      data={chartUrl}
                      type="application/pdf"
                      width="100%"
                      height="480"
                    >
                      <p>PDF cannot be displayed — use the download link above.</p>
                    </object>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="form-group mb-3">
          <label className="text-muted">Created</label>
          <div data-testid="apr-detail-created">{fmtKarachi(row.created_at)}</div>
        </div>
      </div>

      <div className="my-3">
        <Link to="/approvals" className="btn btn-secondary" data-testid="apr-detail-back">
          Back to Approvals
        </Link>
      </div>
    </div>
  )
}
