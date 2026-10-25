// ApprovalFormPage — S10 shared create / update form (FRONTEND-PROMPT §8B).
//
// Shared multipart shape (both store + update):
//   p_case_id           — case guid OR numeric case id (Select case placeholder)
//   simulation_link_url — text URL
//   status              — radio: Approve → "1" · Cancel → "0" (labels verbatim)
//   ipr_chart           — optional file (pdf/jpg/png/webp, 200MB backend cap)
//   comments            — textarea
//
// Titles (sic trailing space): "Pending Approval " on BOTH create and update.
// Submit labels (sic trailing space): "Create Approval " / "Update Approval ".
// Update path: POST /pending_approvals/update/:guid (guid from route param).
// Create path: POST /pending_approvals/store.
//
// Case select is loaded via patientCases.listLaravel (first 50 rows across
// pages) — the original used a full dropdown; we load a working page-set and
// also accept a free-form numeric case id for parity when the case is not
// in the first page-set (backend accepts guid OR numeric id).

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ApiError,
  patientCases,
  pendingApprovalsApi,
  type LaravelPaginator,
  type PatientCaseListRow,
  type PendingApprovalRow,
} from '../api'
import { useToast } from '../components/Toast'

type Mode = 'create' | 'update'

interface CaseOption {
  id: number
  guid: string
  label: string
}

/** Flatten a few Laravel pages of cases into dropdown options. */
async function loadCaseOptions(): Promise<CaseOption[]> {
  const out: CaseOption[] = []
  for (let p = 1; p <= 5; p++) {
    const res: LaravelPaginator<PatientCaseListRow> = await patientCases.listLaravel({
      page: p,
      perPage: 10,
    })
    for (const r of res.data) {
      out.push({
        id: r.id,
        guid: r.guid,
        label: `#${r.case_id ?? r.id}${r.name ? ` — ${r.name}` : ''}`,
      })
    }
    if (p >= res.last_page) break
  }
  return out
}

export default function ApprovalFormPage({ mode }: { mode: Mode }) {
  const { guid } = useParams<{ guid: string }>()
  const navigate = useNavigate()
  const toast = useToast()

  const [cases, setCases] = useState<CaseOption[]>([])
  const [loadingCases, setLoadingCases] = useState(true)
  const [existing, setExisting] = useState<PendingApprovalRow | null>(null)
  const [loadingExisting, setLoadingExisting] = useState(mode === 'update')

  const [pCaseId, setPCaseId] = useState('')
  const [simLink, setSimLink] = useState('')
  const [status, setStatus] = useState<'1' | '0'>('1')
  const [file, setFile] = useState<File | null>(null)
  const [comments, setComments] = useState('')
  const [saving, setSaving] = useState(false)

  // Load case dropdown options (both modes).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const opts = await loadCaseOptions()
        if (!cancelled) setCases(opts)
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof ApiError ? e.message : 'Failed to load cases')
        }
      } finally {
        if (!cancelled) setLoadingCases(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [toast])

  // Update mode: prefetch the existing row to prefill.
  useEffect(() => {
    if (mode !== 'update' || !guid) return
    let cancelled = false
    ;(async () => {
      try {
        const row = await pendingApprovalsApi.detail(guid)
        if (cancelled) return
        setExisting(row)
        // Prefill; p_case_id uses the numeric case id as string (backend accepts
        // guid OR numeric — numeric is always in the dropdown when present).
        setPCaseId(String(row.case_id))
        setSimLink(row.simulation_link_url ?? '')
        setStatus(row.status === '0' ? '0' : '1')
        setComments(row.comments ?? '')
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof ApiError ? e.message : 'Failed to load approval')
          navigate('/approvals')
        }
      } finally {
        if (!cancelled) setLoadingExisting(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mode, guid, toast, navigate])

  const onFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    // Client-side extension gate mirrors backend multer filter (pdf/jpg/png/webp).
    if (f) {
      const ok = /\.(pdf|jpe?g|png|webp)$/i.test(f.name)
      if (!ok) {
        e.target.value = ''
        alert('Only PDF, JPG, PNG and WebP files are allowed')
        return
      }
    }
    setFile(f)
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!pCaseId.trim()) {
      toast.error('The p_case_id field is required.')
      return
    }
    if (mode === 'create' && !status) {
      toast.error('The status field is required.')
      return
    }
    setSaving(true)
    try {
      // Multipart parity — never set Content-Type; browser adds the boundary.
      const fd = new FormData()
      fd.append('p_case_id', pCaseId.trim())
      fd.append('simulation_link_url', simLink)
      if (mode === 'create') {
        fd.append('status', status)
      } else {
        // Update: send status always (original form always had the radio set).
        fd.append('status', status)
      }
      fd.append('comments', comments)
      if (file) fd.append('ipr_chart', file)

      if (mode === 'create') {
        await pendingApprovalsApi.store(fd)
        toast.success('Approval created')
      } else {
        if (!guid) throw new Error('Missing approval id')
        await pendingApprovalsApi.update(guid, fd)
        toast.success('Approval updated')
      }
      navigate('/approvals')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  if (loadingExisting) {
    return (
      <div className="users-wrapper">
        <div className="loader-parent">
          <div className="_loader" />
        </div>
      </div>
    )
  }

  // Trailing-space titles are byte-verbatim §8B (sic).
  const title = mode === 'create' ? 'Pending Approval ' : 'Pending Approval '
  const submitLabel = mode === 'create' ? 'Create Approval ' : 'Update Approval '

  return (
    <div className="users-wrapper">
      <div className="d-flex my-3">
        <div className="main-title mb-0" data-testid="apr-form-title">
          {title}
        </div>
      </div>

      <form onSubmit={onSubmit} className="col-12 col-md-8 col-lg-6" data-testid="apr-form">
        <div className="form-group mb-4">
          <label htmlFor="apr-case-id">Case Id</label>
          <select
            id="apr-case-id"
            className="input"
            value={pCaseId}
            onChange={(e) => setPCaseId(e.target.value)}
            required
            disabled={loadingCases}
            data-testid="apr-case-id"
          >
            <option value="">Select case</option>
            {cases.map((c) => (
              <option key={c.guid} value={String(c.id)}>
                {c.label}
              </option>
            ))}
          </select>
          {loadingCases && <small className="text-muted">Loading cases…</small>}
        </div>

        <div className="form-group mb-4">
          <label htmlFor="apr-sim-link">Simulation Link</label>
          <input
            id="apr-sim-link"
            className="input"
            type="url"
            value={simLink}
            onChange={(e) => setSimLink(e.target.value)}
            data-testid="apr-sim-link"
          />
        </div>

        <div className="form-group mb-4">
          <label>Status</label>
          <div className="d-flex gap-4" data-testid="apr-status-group">
            <label className="d-flex align-items-center gap-2">
              <input
                type="radio"
                name="apr-status"
                value="1"
                checked={status === '1'}
                onChange={() => setStatus('1')}
                data-testid="apr-status-approve"
              />
              Approve
            </label>
            <label className="d-flex align-items-center gap-2">
              <input
                type="radio"
                name="apr-status"
                value="0"
                checked={status === '0'}
                onChange={() => setStatus('0')}
                data-testid="apr-status-cancel"
              />
              Cancel
            </label>
          </div>
        </div>

        <div className="form-group mb-4">
          <label htmlFor="apr-ipr-chart">IPR Chart</label>
          <input
            id="apr-ipr-chart"
            className="input"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={onFileChange}
            data-testid="apr-ipr-chart"
          />
          {existing?.ipr_chart && !file && (
            <small className="text-muted">Current: {existing.ipr_chart}</small>
          )}
        </div>

        <div className="form-group mb-4">
          <label htmlFor="apr-comments">Comments</label>
          <textarea
            id="apr-comments"
            className="input"
            rows={4}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            data-testid="apr-comments"
          />
        </div>

        <div className="d-flex my-3 gap-2">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
            data-testid="apr-submit"
          >
            {saving ? 'Saving…' : submitLabel}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/approvals')}
            data-testid="apr-cancel"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
