// CaseDetailPage — S6 case detail, /case-detail/:guid (FRONTEND-PROMPT §7).
//
// Contract sources: FRONTEND-PROMPT §7 (section order, top-line sentence table,
// history branch rule + per-status chains, assign widget, Form A/B, STL tiles),
// status/index.ts (MAP_B), GET /patient_cases/:id/transitions, lib/caseSentences.ts
// (verbatim sentence builders), api patientCases.getDetail/assignTo/updateStatus.
//
// Sic strings are BYTE-VERBATIM (blueprint §341): "Stl BIte Scan File",
// "Assign Case to Planner", "Select planner", "Assign now", "Case Status : ",
// Form B file field names, top-line/history sentence table.
// Intentional deviation vs SIC (documented §11 / FRONTEND-PROMPT §7): tile-4
// download gate checks its OWN file (stl_byte_scan_file2), NOT stl_byte_scan_file.
// The original's cross-field gate was a parity BUG (flagged 2026-10-16, fixed
// 2026-10-25); every other Sic string/quirk stays byte-exact.
// Comments are sanitized (we do NOT copy the original dangerouslySetInnerHTML).

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ApiError,
  patientCases,
  tokenStore,
  type CaseDetail,
  type CaseStatusUserRow,
  type UserBrief,
} from '../api'
import { MAP_B, formBOptions } from '../status'
import {
  historyBranch,
  historySep,
  historySentence,
  historyTitle,
  roleDisplayName,
  topLineSentence,
} from '../lib/caseSentences'
import { fmtCountdown, fmtKarachi } from '../lib/caseDisplay'
import { useAuth } from '../context/AuthContext'
import StlViewer from '../components/StlViewer'

// STL storage-reference select options (§7 exact list).
const STL_LOCATIONS = [
  '3Shape',
  'Medit',
  'Itero',
  'CsConnect',
  'Opera',
  'Dexis',
  'Dscore',
  'Owandy',
  'AlliedStar',
  'Shining',
] as const

// Statuses that switch the status area to Form B (F-19: the ability to upload
// post-processing files decides, not a role name).
const FORM_B_STATUSES = new Set([9, 10, 11, 12, 13, 14, 15])

// F-11: the three slots a case is assigned to. QA and post-processing had no
// UI (or API) writer, so "Ready For QA" always dead-ended.
type AssignKind = 'planner' | 'qa' | 'post_processing'
const ASSIGN_SLOTS: { value: AssignKind; label: string }[] = [
  { value: 'planner', label: 'Planner' },
  { value: 'qa', label: 'QA' },
  { value: 'post_processing', label: 'Post-processing' },
]

// Branch-B history card statuses that render a sentence (16/17/19 → "").
const BRANCH_B_VISIBLE = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18])
// Branch-A history card statuses that render a sentence.
const BRANCH_A_VISIBLE = new Set([1, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18])
// Branch-A statuses that gate off icon + header + profile img (only textt line).
const BRANCH_A_GATED = new Set([2, 3, 6])

export default function CaseDetailPage() {
  const { guid } = useParams<{ guid: string }>()
  const { user, has } = useAuth()

  const [kase, setKase] = useState<CaseDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Live countdown (1s interval, no color thresholds on this strip).
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])

  // Assign widget — one list per slot; the server decides who is eligible.
  const [assignKind, setAssignKind] = useState<AssignKind>('planner')
  const [assignees, setAssignees] = useState<UserBrief[]>([])
  const [selectedPlanner, setSelectedPlanner] = useState('')
  const [assigning, setAssigning] = useState(false)

  // Form A (Update Case Status)
  const [statusTo, setStatusTo] = useState('')
  const [comments, setComments] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Form B (post-processing upload)
  const [formBTo, setFormBTo] = useState('')
  const [formBComments, setFormBComments] = useState('')
  const [formBFile, setFormBFile] = useState<File | null>(null)
  const [formBLink, setFormBLink] = useState('')

  // Lightbox for images
  const [lightbox, setLightbox] = useState<string | null>(null)
  // 3D STL preview modal (additive — opens on "View 3D" per tile; lazy-loads
  // three.js + fetches the mesh on demand, see components/StlViewer.tsx).
  const [stlPreview, setStlPreview] = useState<{ path: string; name: string } | null>(null)

  const loadCase = useCallback(async () => {
    if (!guid) return
    try {
      setLoading(true)
      setError('')
      const data = await patientCases.getDetail(guid)
      setKase(data)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load case')
      setKase(null)
    } finally {
      setLoading(false)
    }
  }, [guid])

  useEffect(() => {
    void loadCase()
  }, [loadCase])

  // F-10: the server owns the transition matrix; the UI only renders it.
  const [transitions, setTransitions] = useState<{ to: number; label: string }[]>([])
  const loadedStatus = kase?.status
  const loadedGuid = kase?.guid
  useEffect(() => {
    if (!loadedGuid) return
    let cancelled = false
    void patientCases
      .transitions(loadedGuid)
      .then((rows) => {
        if (!cancelled) setTransitions(rows)
      })
      .catch(() => {
        if (!cancelled) setTransitions([])
      })
    return () => {
      cancelled = true
    }
  }, [loadedGuid, loadedStatus])

  // Assignable users for the selected slot — only when the assign perm is held.
  useEffect(() => {
    if (!has('patient-cases-case-assign-to') || !guid) return
    let cancelled = false
    void patientCases
      .assignable(assignKind)
      .then((rows) => {
        if (!cancelled) setAssignees(rows)
      })
      .catch(() => {
        if (!cancelled) setAssignees([])
      })
    return () => {
      cancelled = true
    }
  }, [guid, has, assignKind])

  // F-19: history branch follows the role's case scope, not its name.
  const branch = historyBranch((user?.case_scopes ?? []).includes('own'))
  const isFormBViewer =
    kase != null && FORM_B_STATUSES.has(kase.status) && (has('upload-stl-file') || has('upload-container-file'))

  // Status area: options are exactly what the API would accept.
  const formAOptions = transitions
  const formBSelectOptions = formBOptions(transitions)

  const topLine = kase ? topLineSentence(kase) : ''

  // Countdown: target = start_date_time + expected_time (HOURS) * 3600s.
  const countdown = useMemo(() => {
    if (!kase?.start_date_time || !kase?.expected_time) return null
    const start = new Date(kase.start_date_time).getTime()
    const hours = parseInt(String(kase.expected_time), 10)
    if (Number.isNaN(start) || Number.isNaN(hours)) return null
    const target = start + 3600 * hours * 1000
    const ms = Math.max(0, target - now)
    return fmtCountdown(ms)
  }, [kase?.start_date_time, kase?.expected_time, now])

  const flash = (msg: string, ok = true) => {
    if (ok) setSuccess(msg)
    else setError(msg)
    window.setTimeout(() => {
      setSuccess('')
      setError('')
    }, 4000)
  }

  // -------------------------------------------------------------------------
  // Assign now → POST /patient_cases/case_assign_to
  // p_case_status = "2" when current status is "1" else current status (sic).
  // -------------------------------------------------------------------------
  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!kase || !selectedPlanner) return
    setAssigning(true)
    try {
      const pCaseStatus = kase.status === 1 ? '2' : String(kase.status)
      await patientCases.assignTo({
        p_case_id: kase.guid,
        user_id: Number(selectedPlanner),
        assign_role: assignKind,
        p_case_status: pCaseStatus,
      })
      await loadCase()
      setSelectedPlanner('')
      flash('Case assigned')
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Assign failed', false)
    } finally {
      setAssigning(false)
    }
  }

  // -------------------------------------------------------------------------
  // Form A submit → POST /patient_cases/update_patient_case_status (multipart)
  // -------------------------------------------------------------------------
  const handleFormA = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!kase || !statusTo) return
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('p_case_id', kase.guid)
      fd.append('case_status', statusTo)
      // user_id is accepted for parity but ignored server-side (Q6 routing).
      if (user?.id != null) fd.append('user_id', String(user.id))
      if (comments.trim()) fd.append('comments', comments)
      await patientCases.updateStatus(fd)
      await loadCase()
      setStatusTo('')
      setComments('')
      flash('Status updated')
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Status update failed', false)
    } finally {
      setSubmitting(false)
    }
  }

  // -------------------------------------------------------------------------
  // Form B submit — same endpoint + optional stl_file_by_post_processing
  // file OR stl_file_by_post_processing_we_transfer_link.
  // -------------------------------------------------------------------------
  const handleFormB = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!kase || !formBTo) return
    if (!formBFile && !formBLink.trim()) {
      flash('Provide a file or a WeTransfer link', false)
      return
    }
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('p_case_id', kase.guid)
      fd.append('case_status', formBTo)
      // Form B user_id is always the client (q) — server ignores and routes via Q6.
      if (kase.client_id != null) fd.append('user_id', String(kase.client_id))
      if (formBComments.trim()) fd.append('comments', formBComments)
      if (formBFile) fd.append('stl_file_by_post_processing', formBFile)
      if (formBLink.trim()) fd.append('stl_file_by_post_processing_we_transfer_link', formBLink.trim())
      await patientCases.updateStatus(fd)
      await loadCase()
      setFormBTo('')
      setFormBComments('')
      setFormBFile(null)
      setFormBLink('')
      flash('Status updated')
    } catch (err) {
      flash(err instanceof ApiError ? err.message : 'Status update failed', false)
    } finally {
      setSubmitting(false)
    }
  }

  // -------------------------------------------------------------------------
  // Authenticated file fetch (FP §12: fetch-blob + Bearer; never ?token= URLs).
  // D16 dual resolution: row-backed files by row guid; scalar columns via
  // ?field=snake_case on the case guid.
  // -------------------------------------------------------------------------
  const fetchFileBlob = async (path: string): Promise<Response> => {
    const token = tokenStore.get()
    return fetch(`/api${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  }

  const openStlPreview = (fileName: string, field: string) => {
    if (!kase) return
    setStlPreview({
      path: `/files/${encodeURIComponent(kase.guid)}?field=${encodeURIComponent(field)}`,
      name: fileName,
    })
  }

  const downloadStl = async (
    fileName: string | null,
    label: string,
    field?: string,
  ) => {
    if (!fileName || !kase) return
    try {
      const path = field
        ? `/files/${encodeURIComponent(kase.guid)}?field=${encodeURIComponent(field)}`
        : `/files/${encodeURIComponent(fileName)}`
      const res = await fetchFileBlob(path)
      if (!res.ok) throw new Error(`Download failed (${res.status})`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      flash(err instanceof Error ? err.message : `${label} download failed`, false)
    }
  }

  // Scalar-column open (PDFs, zips, attachments) — ?field= path.
  const openScalarBlob = async (
    fileName: string | null,
    field: string,
  ): Promise<string | null> => {
    if (!fileName || !kase) return null
    const res = await fetchFileBlob(
      `/files/${encodeURIComponent(kase.guid)}?field=${encodeURIComponent(field)}`,
    )
    if (!res.ok) return null
    const blob = await res.blob()
    return URL.createObjectURL(blob)
  }

  // Row-backed open (images/xrays/pdfs) — by row guid.
  const openRowBlob = async (rowGuid: string): Promise<string | null> => {
    const res = await fetchFileBlob(`/files/${encodeURIComponent(rowGuid)}`)
    if (!res.ok) return null
    const blob = await res.blob()
    return URL.createObjectURL(blob)
  }

  const [imgUrls, setImgUrls] = useState<Record<string, string>>({})
  useEffect(() => {
    // Build object URLs for images/xrays on load; revoke on unmount.
    let cancelled = false
    const urls: Record<string, string> = {}
    const all = [...(kase?.images ?? []), ...(kase?.xrays ?? [])]
    void Promise.all(
      all.map(async (img) => {
        const u = await openRowBlob(img.guid)
        if (u && !cancelled) urls[img.guid] = u
      }),
    ).then(() => {
      if (!cancelled) setImgUrls(urls)
    })
    return () => {
      cancelled = true
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kase?.images, kase?.xrays])

  if (loading) {
    return (
      <div className="text-center py-16">
        <div className="text-[--olive-primary] text-sm animate-pulse">Loading case...</div>
      </div>
    )
  }
  if (!kase) {
    return (
      <div className="text-center py-16">
        <p className="text-red-400">Case not found</p>
        <Link to="/cases" className="btn btn-ghost btn-sm mt-4">
          Back to cases
        </Link>
      </div>
    )
  }

  const canAssign = has('patient-cases-case-assign-to')
  const assignedLabel = kase.planner?.full_name ?? kase.planner?.username ?? null

  return (
    <div className="space-y-6" data-testid="case-detail">
      <Link
        to="/cases"
        className="btn btn-ghost btn-sm inline-flex items-center gap-1 text-[--fg-muted] hover:text-[--charcoal] transition-colors"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        Back
      </Link>

      {error && <div className="alert alert-error" data-testid="case-detail-error">{error}</div>}
      {success && <div className="alert alert-success" data-testid="case-detail-success">{success}</div>}

      {/* ── Countdown strip + top-line sentence + action buttons ── */}
      <div className="card" data-testid="case-topline">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="min-w-0">
            {countdown != null && (
              <div className="text-sm-mono text-[--fg-muted] tracking-widest mb-2" data-testid="countdown">
                Time left {countdown}
              </div>
            )}
            <h1 className="text-xl font-bold text-[--charcoal] mb-1">{kase.name || '—'}</h1>
            <p className="text-sm text-[--fg-muted]" data-testid="topline-sentence">
              {topLine}
            </p>
            <p className="text-xs-mono text-[--fg-muted] mt-1">
              Status: <span className="badge">{MAP_B[kase.status] || 'Unknown'}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {kase.treatment_plan_pdf && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  void openScalarBlob(kase.treatment_plan_pdf, 'treatment_plan_pdf').then(
                    (u) => u && window.open(u, '_blank'),
                  )
                }
              >
                View PDF
              </button>
            )}
            {(kase.images.length > 0 || kase.xrays.length > 0) && (
              <a href="#patient-images" className="btn btn-ghost btn-sm">
                View images
              </a>
            )}
            <Link to={`/cases`} className="btn btn-ghost btn-sm">
              All plans
            </Link>
            {/* Gate matches the destination route (D10 case-plans-detail). No case-plans-create slug exists. */}
            {has('case-plans-detail') && (
              <Link to={`/case-detail/plan/${kase.guid}`} className="btn btn-primary btn-sm">
                Create Plan
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ── Assign widget (top-sticky) ── */}
      {canAssign && (
        <div className="card sticky top-4 z-10" data-testid="assign-widget">
          <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-3">
            {assignedLabel ? `This case is assigned to ${assignedLabel}` : 'Assign Case to Planner'}
          </h3>
          <form onSubmit={handleAssign} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="w-full sm:w-44">
              <label className="label" htmlFor="select-assign-role">
                Assign to
              </label>
              <select
                id="select-assign-role"
                className="input"
                value={assignKind}
                onChange={(e) => {
                  setAssignKind(e.target.value as AssignKind)
                  setSelectedPlanner('')
                }}
                data-testid="select-assign-role"
              >
                {ASSIGN_SLOTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 w-full">
              <label className="label" htmlFor="select-planner">
                Select {ASSIGN_SLOTS.find((s) => s.value === assignKind)?.label ?? 'Planner'}
              </label>
              <select
                id="select-planner"
                className="input"
                value={selectedPlanner}
                onChange={(e) => setSelectedPlanner(e.target.value)}
                data-testid="select-planner"
              >
                <option value="">Select {assignKind === 'qa' ? 'QA' : assignKind === 'post_processing' ? 'post-processing' : 'planner'}</option>
                {assignees.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.full_name || p.username}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!selectedPlanner || assigning}
              data-testid="assign-now"
            >
              {assigning ? 'Assigning...' : 'Assign now'}
            </button>
          </form>
        </div>
      )}

      {/* ── Status area — Form A vs Form B ── */}
      {isFormBViewer ? (
        <div className="card" data-testid="form-b">
          <div className="mb-4">
            <span className="text-sm-mono text-[--fg-muted] tracking-widest">Case Status : </span>
            <span className="badge">{MAP_B[kase.status] || 'Unknown'}</span>
          </div>
          <form onSubmit={handleFormB} className="space-y-3">
            <div>
              <label className="label">Status</label>
              <select
                className="input"
                value={formBTo}
                onChange={(e) => setFormBTo(e.target.value)}
                data-testid="form-b-status"
              >
                <option value="">Select</option>
                {formBSelectOptions.map((o) => (
                  <option key={o.to} value={String(o.to)}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            {formBTo && (
              <>
                <div>
                  <label className="label">Comments (optional)</label>
                  <textarea
                    className="input"
                    rows={2}
                    value={formBComments}
                    onChange={(e) => setFormBComments(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">File (stl_file_by_post_processing)</label>
                  <input
                    type="file"
                    className="w-full text-xs text-[--fg-muted]"
                    onChange={(e) => setFormBFile(e.target.files?.[0] ?? null)}
                    data-testid="form-b-file"
                  />
                </div>
                <div>
                  <label className="label">Or WeTransfer link</label>
                  <input
                    type="url"
                    className="input"
                    placeholder="https://we.tl/..."
                    value={formBLink}
                    onChange={(e) => setFormBLink(e.target.value)}
                    data-testid="form-b-link"
                  />
                </div>
              </>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!formBTo || submitting}
              data-testid="form-b-submit"
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        </div>
      ) : (
        <div className="card" data-testid="form-a">
          <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-3">Update Case Status</h3>
          {kase.status === 2 && !assignedLabel ? (
            <div className="message-div text-sm text-[--fg-muted]" data-testid="unassigned-msg">
              Case is not assigned yet to any planner
            </div>
          ) : (
            <form onSubmit={handleFormA} className="space-y-3">
              <div>
                <label className="label">Status</label>
                <select
                  className="input"
                  value={statusTo}
                  onChange={(e) => setStatusTo(e.target.value)}
                  data-testid="form-a-status"
                >
                  <option value="">Select</option>
                  {formAOptions.map((o) => (
                    <option key={o.to} value={String(o.to)}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Comments (optional)</label>
                <textarea
                  className="input"
                  rows={2}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!statusTo || submitting}
                data-testid="form-a-submit"
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </form>
          )}
        </div>
      )}

      <div className="grid-main">
        <div className="space-y-4">
          {/* ── Patient info ── */}
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-4">Patient info</h3>
            <div className="space-y-2">
              <InfoRow label="Name" value={kase.name || '—'} />
              <InfoRow label="Email" value={kase.email || '—'} />
              <InfoRow label="Phone" value={kase.phone || '—'} />
              <InfoRow label="Age" value={kase.age != null ? String(kase.age) : '—'} />
              <InfoRow label="Gender" value={kase.gender || '—'} />
              <InfoRow label="Location" value={kase.patient_location || '—'} />
              <InfoRow label="Case ID" value={kase.case_id || '—'} />
              <InfoRow label="Case type" value={kase.case_type || '—'} />
              <InfoRow label="Created" value={kase.created_at ? fmtKarachi(kase.created_at) : '—'} />
              <InfoRow label="Updated" value={kase.updated_at ? fmtKarachi(kase.updated_at) : '—'} />
              <InfoRow
                label="Created by"
                value={kase.created_user?.full_name || kase.created_user?.username || '—'}
              />
            </div>
          </div>

          {/* ── Chief complaint ── */}
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-3">Chief complaint</h3>
            <p className="text-sm text-[--charcoal] whitespace-pre-wrap">
              {kase.chief_complaint || '—'}
            </p>
            {(kase.chief_complaint_image || kase.chief_complaint_pdf || kase.chief_complaint_zip) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {kase.chief_complaint_image && (
                  <AttachmentChip
                    name="Image"
                    file={kase.chief_complaint_image}
                    field="chief_complaint_image"
                    onOpen={openScalarBlob}
                  />
                )}
                {kase.chief_complaint_pdf && (
                  <AttachmentChip
                    name="PDF"
                    file={kase.chief_complaint_pdf}
                    field="chief_complaint_pdf"
                    onOpen={openScalarBlob}
                  />
                )}
                {kase.chief_complaint_zip && (
                  <AttachmentChip
                    name="ZIP"
                    file={kase.chief_complaint_zip}
                    field="chief_complaint_zip"
                    onOpen={openScalarBlob}
                  />
                )}
              </div>
            )}
          </div>

          {/* ── Treatment plan ── */}
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-3">Treatment Plan</h3>
            <p className="text-sm text-[--charcoal] whitespace-pre-wrap">{kase.treatment_plan || '—'}</p>
            {(kase.treatment_plan_image || kase.treatment_plan_pdf || kase.treatment_plan_zip) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {kase.treatment_plan_image && (
                  <AttachmentChip
                    name="Image"
                    file={kase.treatment_plan_image}
                    field="treatment_plan_image"
                    onOpen={openScalarBlob}
                  />
                )}
                {kase.treatment_plan_pdf && (
                  <AttachmentChip
                    name="PDF"
                    file={kase.treatment_plan_pdf}
                    field="treatment_plan_pdf"
                    onOpen={openScalarBlob}
                  />
                )}
                {kase.treatment_plan_zip && (
                  <AttachmentChip
                    name="ZIP"
                    file={kase.treatment_plan_zip}
                    field="treatment_plan_zip"
                    onOpen={openScalarBlob}
                  />
                )}
              </div>
            )}
          </div>

          {/* ── Patient images gallery ── */}
          <div className="card" id="patient-images">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-3">Patient Images</h3>
            {kase.images.length === 0 ? (
              <p className="text-[--fg-muted] text-sm">No images</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {kase.images.map((img) => {
                  const url = imgUrls[img.guid]
                  return (
                    <button
                      key={img.id}
                      type="button"
                      className="rounded-lg overflow-hidden border border-[--border-light] hover:opacity-90"
                      onClick={() => url && setLightbox(url)}
                    >
                      {url ? (
                        <img src={url} alt={img.file_name} className="w-full h-28 object-cover" />
                      ) : (
                        <div className="h-28 bg-[--bg-sage] flex items-center justify-center text-xs text-[--fg-muted]">
                          Loading...
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* ── X-Ray files ── */}
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-3">X-Ray Files</h3>
            {kase.xrays.length === 0 ? (
              <p className="text-[--fg-muted] text-sm">No x-rays</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {kase.xrays.map((img) => {
                  const url = imgUrls[img.guid]
                  return (
                    <button
                      key={img.id}
                      type="button"
                      className="rounded-lg overflow-hidden border border-[--border-light] hover:opacity-90"
                      onClick={() => url && setLightbox(url)}
                    >
                      {url ? (
                        <img src={url} alt={img.file_name} className="w-full h-28 object-cover" />
                      ) : (
                        <div className="h-28 bg-[--bg-sage] flex items-center justify-center text-xs text-[--fg-muted]">
                          Loading...
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* ── Stl Files Storage Reference ── */}
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-3">
              Stl Files Storage Reference
            </h3>
            <select className="input" value={kase.stl_files_storage_location ?? ''} disabled>
              <option value="">Select</option>
              {STL_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            {(kase.stl_file_by_post_processing_we_transfer_link ||
              kase.stl_file_by_post_processing ||
              kase.container_file_by_post_processing) && (
              <div className="mt-3 space-y-1 text-xs text-[--fg-muted]">
                {kase.stl_file_by_post_processing_we_transfer_link && (
                  <p>
                    WeTransfer:{' '}
                    <a
                      href={kase.stl_file_by_post_processing_we_transfer_link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[--olive-primary] hover:underline"
                    >
                      {kase.stl_file_by_post_processing_we_transfer_link}
                    </a>
                  </p>
                )}
                {kase.stl_file_by_post_processing && (
                  <p>STL (post-processing): {kase.stl_file_by_post_processing}</p>
                )}
                {kase.container_file_by_post_processing && (
                  <p>Container (post-processing): {kase.container_file_by_post_processing}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Right column: STL tiles + Case history ── */}
        <div className="space-y-4">
          {/* STL tiles — verbatim titles (sic BIte). */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="stl-tiles">
            <StlTile
              title="Stl Upper File"
              file={kase.stl_upper_file}
              field="stl_upper_file"
              downloadLabel={`Download upper stl for case ${kase.name ?? ''}`}
              onDownload={downloadStl}
              onPreview={openStlPreview}
            />
            <StlTile
              title="Stl Lower File"
              file={kase.stl_lower_file}
              field="stl_lower_file"
              downloadLabel={`Download lower stl for case ${kase.name ?? ''}`}
              onDownload={downloadStl}
              onPreview={openStlPreview}
            />
            <StlTile
              title="Stl BIte Scan File"
              file={kase.stl_byte_scan_file}
              field="stl_bite_scan_file"
              downloadLabel={`Download bite scan stl for case ${kase.name ?? ''}`}
              onDownload={downloadStl}
              onPreview={openStlPreview}
            />
            <StlTile
              title="Stl BIte Scan File 2"
              file={kase.stl_byte_scan_file2}
              field="stl_bite_scan_file2"
              downloadLabel={`Download bite scan stl for case ${kase.name ?? ''}`}
              onDownload={downloadStl}
              onPreview={openStlPreview}
            />
          </div>

          {/* Case history header — trailing space before role name (sic). */}
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-4" data-testid="case-history-header">
              Case history
            </h3>
            {kase.case_status_users.length === 0 ? (
              <p className="text-[--fg-muted] text-sm">No history yet</p>
            ) : (
              <div className="space-y-3" data-testid="case-history">
                {kase.case_status_users
                  .slice()
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                  .map((row) => (
                    <HistoryCard key={row.id} row={row} branch={branch} kase={kase} />
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <img src={lightbox} alt="preview" className="max-h-full max-w-full object-contain" />
        </div>
      )}

      {/* STL 3D viewer (additive — parses the mesh client-side on demand). */}
      {stlPreview && (
        <StlViewer
          path={stlPreview.path}
          fileName={stlPreview.name}
          onClose={() => setStlPreview(null)}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-xs-mono text-[--fg-muted] shrink-0">{label}</span>
      <span className="text-sm text-[--charcoal] text-right break-words">{value}</span>
    </div>
  )
}

function AttachmentChip({
  name,
  file,
  field,
  onOpen,
}: {
  name: string
  file: string
  field: string
  onOpen: (f: string, field: string) => Promise<string | null>
}) {
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm text-xs"
      onClick={() => void onOpen(file, field).then((u) => u && window.open(u, '_blank'))}
    >
      {name}
    </button>
  )
}

function StlTile({
  title,
  file,
  field,
  downloadLabel,
  onDownload,
  onPreview,
}: {
  title: string
  file: string | null
  field: string
  downloadLabel: string
  onDownload: (file: string, label: string, field?: string) => void | Promise<void>
  onPreview: (file: string, field: string) => void
}) {
  return (
    <div className="card" data-testid={`stl-tile-${title}`}>
      <h4 className="text-xs-mono text-[--fg-muted] tracking-widest mb-2">{title}</h4>
      {file ? (
        <div className="space-y-2">
          <p className="text-sm text-[--charcoal] break-all">{file}</p>
          <div className="flex flex-wrap gap-2">
              {/* Additive 3D preview (original Sic has no viewer). */}
              <button
                type="button"
                className="btn btn-ghost btn-sm text-xs"
                onClick={() => onPreview(file, field)}
                data-testid={`stl-view-${title}`}
              >
                View 3D
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm text-xs"
                onClick={() => void onDownload(file, downloadLabel, field)}
              >
                {downloadLabel}
              </button>
            </div>
        </div>
      ) : (
        <p className="text-[--fg-muted] text-sm">—</p>
      )}
    </div>
  )
}

function HistoryCard({
  row,
  branch,
  kase,
}: {
  row: CaseStatusUserRow
  branch: 'A' | 'B'
  kase: CaseDetail
}) {
  const st = row.case_status
  const visible = branch === 'A' ? BRANCH_A_VISIBLE.has(st) : BRANCH_B_VISIBLE.has(st)
  if (!visible) return null

  const sentence = historySentence(row, branch, kase)
  // Branch A gates icon + header + profile img for 2,6,3 — only textt line.
  const gatedChrome = branch === 'A' && BRANCH_A_GATED.has(st)
  const sep = historySep(branch, st)
  const ud = row.user_detail
  const dateStr = st === 1 ? '' : fmtKarachi(row.created_at)
  const title = historyTitle(st, branch)
  const comments = row.cases_status_users_comments ?? []

  return (
    <div
      className="border border-[--border-light] rounded-lg p-4 bg-[--bg-sage]/30"
      data-testid={`history-row-${st}`}
      data-status={st}
    >
      {!gatedChrome && (
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            {/* Simple avatar circle (Branch B falls back when no pic; A does not). */}
            {ud?.profile_pic || branch === 'B' ? (
              <div className="w-8 h-8 rounded-full bg-[--olive-primary]/20 flex items-center justify-center text-xs text-[--olive-primary] shrink-0">
                {(ud?.first_name ?? '?').charAt(0).toUpperCase()}
              </div>
            ) : null}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[--charcoal]">{title}</div>
              <div className="text-xs text-[--fg-muted] truncate">
                Name: {ud?.first_name ?? ''} {ud?.last_name ?? ''}
              </div>
              <div className="text-xs text-[--fg-muted] truncate">
                Role: {roleDisplayName(ud?.role_name)}
              </div>
            </div>
          </div>
          {dateStr && (
            <div className="text-xs text-[--fg-muted] shrink-0 text-right">
              {dateStr}
              {sep && <span className="ml-1">{sep.trim()}</span>}
            </div>
          )}
        </div>
      )}
      {/* textt sentence — always rendered (even when chrome is gated). */}
      <p className="text-sm text-[--charcoal] whitespace-pre-wrap" data-testid="history-sentence">
        {sentence}
      </p>
      {comments.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-[--border-light] pt-2">
          {comments.map((c) => (
            <div key={c.id} className="text-xs text-[--fg-muted]">
              <span className="block text-[--olive-primary]">{fmtKarachi(c.created_at)}</span>
              {/* Sanitized — plain text only (never dangerouslySetInnerHTML). */}
              <span className="text-[--charcoal]">{c.body}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
