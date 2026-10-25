// HistoryDetailPage — S7 /history-detail/:guid (FRONTEND-PROMPT §8A).
//
// Contract sources: FRONTEND-PROMPT §8A (reduced detail + case plans widget
// + history timeline; NO assign widget, NO Form A/B — those are §7 case-detail
// only). Case plans table columns/sic: "Case plans", "Case Id", "Ipr Chart",
// "Smulation Link" (sic), Action gated by case-plans-* perms.
//
// Writes: case plans CRUD (store/update/delete) via casePlansApi, gated by
// backend requirePermission (case-plans-list / case-plans-store / case-plans-update /
// case-plans-delete). History timeline itself is read-only.
// Comments are sanitized — we do NOT copy the original dangerouslySetInnerHTML.

import { useCallback, useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ApiError,
  patientCases,
  type CaseDetail,
} from '../api'
import CasePlanEditor from '../components/CasePlanEditor'
import {
  historySentence,
  historyTitle,
  roleDisplayName,
} from '../lib/caseSentences'
import { fmtKarachi } from '../lib/caseDisplay'
import { useToast } from '../components/Toast'

export default function HistoryDetailPage() {
  const { guid } = useParams<{ guid: string }>()
  const toast = useToast()

  const [kase, setKase] = useState<CaseDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Lightbox for images/xrays
  const [lightbox, setLightbox] = useState<string | null>(null)

  // ------------------------------------------------------------------
  // Load case detail (plans are owned by the shared CasePlanEditor widget)
  // ------------------------------------------------------------------
  const loadCase = useCallback(async () => {
    if (!guid) return
    try {
      setLoading(true)
      setError('')
      const detail = await patientCases.getDetail(guid)
      setKase(detail)
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Failed to load case history'
      if (e instanceof ApiError && e.status === 401) {
        toast.error('Session expired. Please log in again.')
      } else {
        setError(msg)
        toast.error(msg)
      }
    } finally {
      setLoading(false)
    }
  }, [guid, toast])

  useEffect(() => {
    loadCase()
  }, [loadCase])

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  if (loading) {
    return (
      <div className="loader-parent">
        <div className="_loader" />
      </div>
    )
  }

  if (error || !kase) {
    return (
      <div className="alert alert-danger">
        {error || 'Case not found'}
        <Link to="/history" className="btn btn-ghost btn-sm ml-2">
          Back to History
        </Link>
      </div>
    )
  }

  // Branch A hides the case history table for non-client/sub_client roles.
  // Branch A is the default when no role matches. Client/sub_client → A.
  const branch = 'A'
  const rows = kase.case_status_users ?? []
  const visibleRows = rows.filter((r) => {
    const st = r.case_status
    if (branch === 'A') {
      // Branch A: gate off 2, 3, 6 entirely (no card).
      return ![2, 3, 6].includes(st)
    }
    return true
  })

  return (
    <div className="users-wrapper patinet-info mb-4" data-testid="history-detail">
      {/* ── Patient images ── */}
      <div className="card mb-4">
        <div className="title">Patient Images</div>
        {kase.images.length === 0 ? (
          <p className="text-[--fg-muted] text-sm">No images</p>
        ) : (
          <div className="files-wrapper mb-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {kase.images.map((img) => (
              <div key={img.id} className="image cursor-pointer" onClick={() => setLightbox(img.file_name)}>
                <img src={`/uploads/images/${img.file_name}`} alt={img.file_name} loading="lazy" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── X-Ray files ── */}
      <div className="card mb-4">
        <div className="title">X-Ray Files</div>
        {kase.xrays.length === 0 ? (
          <p className="text-[--fg-muted] text-sm">No x-rays</p>
        ) : (
          <div className="files-wrapper mb-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {kase.xrays.map((img) => (
              <div key={img.id} className="image cursor-pointer" onClick={() => setLightbox(img.file_name)}>
                <img src={`/uploads/xrays/${img.file_name}`} alt={img.file_name} loading="lazy" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── STL tiles (read-only display — same sic "Stl BIte Scan File" as §7) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mb-4" data-testid="stl-tiles">
        <div>
          <div className="title mb-3">Stl Upper File</div>
          {kase.stl_upper_file && (
            <a href={`/uploads/stl/${kase.stl_upper_file}`} target="_blank" rel="noreferrer" className="custom-link">
              {kase.stl_upper_file}
            </a>
          )}
        </div>
        <div>
          <div className="title mb-3">Stl Lower File</div>
          {kase.stl_lower_file && (
            <a href={`/uploads/stl/${kase.stl_lower_file}`} target="_blank" rel="noreferrer" className="custom-link">
              {kase.stl_lower_file}
            </a>
          )}
        </div>
        <div>
          <div className="title mb-3">Stl BIte Scan File</div>
          {kase.stl_byte_scan_file && (
            <a href={`/uploads/stl/${kase.stl_byte_scan_file}`} target="_blank" rel="noreferrer" className="custom-link">
              {kase.stl_byte_scan_file}
            </a>
          )}
        </div>
      </div>

      {/* ── Case plans widget — shared §8A editor (multi-row + zip + View blob) ── */}
      {kase && <CasePlanEditor caseId={kase.id} onChanged={() => void loadCase()} />}

      {/* ── Case history timeline ── */}
      <div className="title">Case history</div>
      <div className="history-wrapper" data-testid="history-timeline">
        {visibleRows.map((row) => {
          const sentence = historySentence(row, branch, kase)
          if (!sentence) return null
          const title = historyTitle(row.case_status, branch)
          const roleLabel = roleDisplayName(row.user_detail?.role_name)
          const created = fmtKarachi(row.created_at)
          // Split created into date + time (bundle: "ddd, MMM DD YYYY" + " : " + "HH:mm:ss")
          const [datePart, timePart] = created.split(', ').length >= 2 ? [created.split(' ')[0] + ', ' + created.split(' ')[1] + ' ' + created.split(' ')[2], created.split(' ')[3] ?? ''] : [created, '']

          return (
            <div key={row.id} className="single-case" data-testid={`history-card-${row.case_status}`}>
              <div className="image">
                <div className="icon">•</div>
              </div>
              <div>
                {' '}
                <div className="header">
                  <div className="tit">{title}</div>
                  <div className="sub_header">
                    <div className="inner">
                      <span className="label">Name:</span>
                      <span className="value">
                        ({row.user_detail?.first_name ?? ''} {row.user_detail?.last_name ?? ''})
                      </span>
                    </div>
                    <div className="inner">
                      <span className="label">Role:</span>
                      <span className="value">({roleLabel})</span>
                    </div>
                  </div>
                  <div className="date">
                    {datePart}
                    {' : '}
                    {timePart}
                  </div>
                </div>
              </div>
              <div className="bodyy">
                <div className="profile mb-3">
                  {row.user_detail?.profile_pic && (
                    <img src={`/uploads/${row.user_detail.profile_pic}`} alt="" loading="lazy" />
                  )}
                  <div className="textt">
                    <div className="info">{sentence}</div>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Lightbox overlay */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <img src={`/uploads/images/${lightbox}`} alt="" className="max-h-full max-w-full object-contain" />
        </div>
      )}

    </div>
  )
}
