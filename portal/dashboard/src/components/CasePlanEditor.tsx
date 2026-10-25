// CasePlanEditor — shared §8A case-plan CRUD widget.
// Single implementation used by:
//   · /case-detail/plan/:guid  (standalone plan screen, App.tsx route)
//   · /history-detail/:guid    (embedded Case plans widget)
//   · /history All plans + Create Plan tabs (FRONTEND-PROMPT §8 outer strip)
// The original ships this form twice; we keep one component.
//
// Embed contract (FRONTEND §8):
//   · caseId omitted  → "global mode": All plans = GET /case_plans (paginator,
//     flattened to page-1 rows); Create Plan renders a case select feeding
//     p_case_id (SPA has no case in the route on /history).
//   · hideTabs        → internal strip hidden (the outer /history strip already
//     shows All plans / Create Plan, gated on case-plans-update per §8);
//     content blocks then rely on the outer gate + backend requirePermission
//     instead of re-gating on case-plans-list / case-plans-store.
//   · initialTab      → starting sub-tab when embedded (outer strip drives it).
//
// Contract (FRONTEND §8A): multi-row state array; Add More Plan appends a
// { file, simulation_link_url, text_notes } row; Submit → POST /case_plans/upload
// multipart with p_case_id + case_plans = JSON.stringify(rows) (non-file fields)
// + one ipr_chart_files[i] per row that has a file + optional ipr_chart_zip on
// the first row. Edit → POST /case_plans/upload/:id with single ipr_chart
// (no case_plans JSON on update). View → fetch blob with Bearer (never bare
// iframe /uploads — auth'd route 401s), objectURL + revoke on unmount.
// Delete behind confirm. Edit/Delete gated case-plans-update / case-plans-delete
// (backend requirePermission also enforces).

import { useCallback, useEffect, useState } from 'react'
import {
  ApiError,
  casePlansApi,
  patientCases,
  tokenStore,
  type CasePlanBrief,
  type PatientCaseListRow,
} from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { useConfirm } from './ConfirmDialog'

const CAN_UPDATE = 'case-plans-update'
const CAN_DELETE = 'case-plans-delete'
const CAN_STORE = 'case-plans-store'
const CAN_LIST = 'case-plans-list'

/** One create/edit row (§8A Add More Plan state array). */
type PlanRow = {
  file: File | null
  simulation_link_url: string
  text_notes: string
}

const emptyRow = (): PlanRow => ({ file: null, simulation_link_url: '', text_notes: '' })

export default function CasePlanEditor({
  /** Case id (number or guid) — sent as p_case_id. Omitted → global mode. */
  caseId,
  /** Called after any successful create/update/delete so the parent can refresh. */
  onChanged,
  /** Starting sub-tab when embedded (default 'plans'). */
  initialTab = 'plans',
  /** Hide the internal All plans / Create Plan strip (outer /history strip drives it). */
  hideTabs = false,
}: {
  caseId?: string | number
  onChanged?: () => void
  initialTab?: 'plans' | 'create'
  hideTabs?: boolean
}) {
  const { permissions } = useAuth()
  const toast = useToast()
  const { confirm } = useConfirm()

  const [tab, setTab] = useState<'plans' | 'create' | 'edit'>(initialTab)
  const [plans, setPlans] = useState<CasePlanBrief[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Global-mode case select (Create Plan with no route case).
  const [caseOptions, setCaseOptions] = useState<PatientCaseListRow[]>([])
  const [caseSel, setCaseSel] = useState('')

  // Create = multi-row array; Edit = single-row form.
  const [rows, setRows] = useState<PlanRow[]>([emptyRow()])
  const [zip, setZip] = useState<File | null>(null)
  const [editPlan, setEditPlan] = useState<CasePlanBrief | null>(null)
  const [editFile, setEditFile] = useState<File | null>(null)
  const [editSim, setEditSim] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  // View blob (§8A iframe-src trick is dead on auth'd route → fetch-blob).
  const [viewUrl, setViewUrl] = useState<string | null>(null)
  const [viewName, setViewName] = useState('')

  // ------------------------------------------------------------------
  // Load plans: per-case array when caseId is set, global page-1
  // paginator flattened otherwise (global mode).
  // ------------------------------------------------------------------
  const loadPlans = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (caseId !== undefined && caseId !== null && String(caseId) !== '') {
        setPlans(await casePlansApi.forCase(String(caseId)))
      } else {
        // Global mode — one page is enough for the embedded list; the
        // original All plans tab also lists without per-page controls.
        const pager = await casePlansApi.all({ page: 1, perPage: 100 })
        setPlans(pager.data)
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load plans')
    } finally {
      setLoading(false)
    }
  }, [caseId])

  useEffect(() => {
    void loadPlans()
  }, [loadPlans])

  // Case select options (global-mode Create Plan only).
  useEffect(() => {
    if (caseId !== undefined && caseId !== null && String(caseId) !== '') return
    let cancelled = false
    void (async () => {
      try {
        const pager = await patientCases.listLaravel({ page: 1, perPage: 100 })
        if (!cancelled) setCaseOptions(pager.data)
      } catch {
        // Select stays empty; Submit validates the missing choice.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [caseId])

  // Revoke objectURL on unmount / change.
  useEffect(
    () => () => {
      if (viewUrl) URL.revokeObjectURL(viewUrl)
    },
    [viewUrl],
  )

  // ------------------------------------------------------------------
  // Submit create (multipart multi-row) / update (single row).
  // ------------------------------------------------------------------
  const submitCreate = async () => {
    // Effective p_case_id: route case, else the global-mode select.
    const targetCase =
      caseId !== undefined && caseId !== null && String(caseId) !== ''
        ? String(caseId)
        : caseSel
    if (!targetCase) {
      toast.error('Select a case first')
      return
    }
    // Drop completely empty trailing rows (user may have pressed Add More
    // then not filled them) — but keep at least one row.
    const filled = rows.filter(
      (r) => r.file || r.simulation_link_url.trim() || r.text_notes.trim(),
    )
    if (filled.length === 0) {
      toast.error('At least one plan row is required')
      return
    }
    setSubmitting(true)
    try {
      const fd = new FormData()
      // case_plans = JSON of non-file fields (index-aligned to files).
      const jsonRows = filled.map((r) => ({
        simulation_link_url: r.simulation_link_url,
        text_notes: r.text_notes,
      }))
      fd.append('case_plans', JSON.stringify(jsonRows))
      filled.forEach((r, i) => {
        if (r.file) fd.append(`ipr_chart_files[${i}]`, r.file)
      })
      if (zip) fd.append('ipr_chart_zip', zip)
      await casePlansApi.upload(targetCase, fd)
      toast.success('Plan created')
      setRows([emptyRow()])
      setZip(null)
      setTab('plans')
      await loadPlans()
      onChanged?.()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to save plan')
    } finally {
      setSubmitting(false)
    }
  }

  const submitEdit = async () => {
    if (!editPlan) return
    setSubmitting(true)
    try {
      const fd = new FormData()
      if (editFile) fd.append('ipr_chart', editFile)
      fd.append('simulation_link_url', editSim)
      fd.append('text_notes', editNotes)
      await casePlansApi.uploadUpdate(editPlan.id, fd)
      toast.success('Plan updated')
      setEditPlan(null)
      setTab('plans')
      await loadPlans()
      onChanged?.()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to update plan')
    } finally {
      setSubmitting(false)
    }
  }

  const deletePlan = async (id: number) => {
    if (!(await confirm('Are you sure you want to delete this plan?'))) return
    setDeletingId(id)
    try {
      await casePlansApi.delete(id)
      toast.success('Plan deleted')
      await loadPlans()
      onChanged?.()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Failed to delete plan')
    } finally {
      setDeletingId(null)
    }
  }

  // ------------------------------------------------------------------
  // View — fetch with Bearer → objectURL (FP §12 / §8A).
  // ------------------------------------------------------------------
  const viewPlan = async (plan: CasePlanBrief) => {
    if (!plan.ipr_chart) return
    try {
      const token = tokenStore.get()
      const res = await fetch(`/api/uploads/pdf/${encodeURIComponent(plan.ipr_chart)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error(`View failed (${res.status})`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      setViewUrl(url)
      setViewName(plan.ipr_chart)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'View failed')
    }
  }

  const openEdit = (plan: CasePlanBrief) => {
    setEditPlan(plan)
    setEditFile(null)
    setEditSim(plan.simulation_link_url ?? '')
    setEditNotes(plan.text_notes ?? '')
    setTab('edit')
  }

  const setRow = (i: number, patch: Partial<PlanRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  // Content gating: embedded (hideTabs) relies on the outer /history strip's
  // case-plans-update gate + backend requirePermission; standalone keeps the
  // §8A case-plans-list / case-plans-store checks.
  const showList = hideTabs || permissions?.includes(CAN_LIST) === true
  const showStore = hideTabs || permissions?.includes(CAN_STORE) === true
  const isGlobal = caseId === undefined || caseId === null || String(caseId) === ''

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  return (
    <div className="card mb-4" data-testid="case-plan-editor">
      <div className="user-details">
        {/* Tab strip — All plans / Create Plan (§8A screens). Hidden when the
            outer /history strip already drives these tabs (hideTabs). */}
        {!hideTabs && (
          <div className="tabs">
            {permissions?.includes(CAN_LIST) && (
              <button
                type="button"
                className={`tab ${tab === 'plans' ? 'tab-active' : ''}`}
                onClick={() => setTab('plans')}
                data-testid="plans-tab"
              >
                All plans
              </button>
            )}
            {permissions?.includes(CAN_STORE) && (
              <button
                type="button"
                className={`tab ${tab === 'create' || tab === 'edit' ? 'tab-active' : ''}`}
                onClick={() => {
                  setRows([emptyRow()])
                  setZip(null)
                  setEditPlan(null)
                  setTab('create')
                }}
                data-testid="create-plan-tab"
              >
                Create Plan
              </button>
            )}
          </div>
        )}

        {/* ── All plans list ── */}
        {tab === 'plans' && showList && (
          <div className="table-responsive">
            {loading && (
              <div className="loader-parent">
                <div className="_loader" />
              </div>
            )}
            {error && !loading && <div className="alert alert-danger">{error}</div>}
            <table className="table table-bordered" data-testid="plans-table">
              <thead>
                <tr>
                  <th>Case plans</th>
                  <th>Case Id</th>
                  <th>Ipr Chart</th>
                  <th>Smulation Link</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {plans.length === 0 && !loading && (
                  <tr>
                    <td colSpan={5} className="text-center">
                      No plans
                    </td>
                  </tr>
                )}
                {plans.map((p) => (
                  <tr key={p.id} data-testid={`plan-row-${p.id}`}>
                    <td>{p.id}</td>
                    <td>{p.p_case_id}</td>
                    <td>
                      {p.ipr_chart ? (
                        <button
                          type="button"
                          className="custom-link"
                          onClick={() => void viewPlan(p)}
                          data-testid={`plan-view-${p.id}`}
                        >
                          {p.ipr_chart}
                        </button>
                      ) : (
                        ''
                      )}
                    </td>
                    <td>
                      {p.simulation_link_url ? (
                        <a
                          className="custom-link"
                          target="_blank"
                          rel="noreferrer"
                          href={p.simulation_link_url}
                        >
                          {p.simulation_link_url}
                        </a>
                      ) : (
                        ''
                      )}
                    </td>
                    <td>
                      <div className="icons__parent">
                        {permissions?.includes(CAN_UPDATE) && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title="Edit"
                            onClick={() => openEdit(p)}
                            data-testid={`plan-edit-${p.id}`}
                          >
                            Edit
                          </button>
                        )}
                        {permissions?.includes(CAN_DELETE) && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            title="Delete"
                            disabled={deletingId === p.id}
                            onClick={() => void deletePlan(p.id)}
                            data-testid={`plan-delete-${p.id}`}
                          >
                            {deletingId === p.id ? '…' : 'Del'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Create Plan (multi-row + Add More Plan + zip dropzone) ── */}
        {tab === 'create' && showStore && (
          <div className="mb-3" data-testid="plan-create-form">
            {/* Global mode: pick the case the plan belongs to (§8A p_case_id). */}
            {isGlobal && (
              <div className="mb-3">
                <label className="label" htmlFor="plan-case-select">
                  Case Id
                </label>
                <select
                  id="plan-case-select"
                  className="input"
                  value={caseSel}
                  onChange={(e) => setCaseSel(e.target.value)}
                  data-testid="plan-case-select"
                >
                  <option value="">Select case</option>
                  {caseOptions.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.case_id ?? c.guid} — {c.name ?? ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {rows.map((r, i) => (
              <div key={i} className="single-simulation mb-3 border rounded p-3" data-testid={`plan-row-input-${i}`}>
                <label className="label">IPR chart file(s)</label>
                <input
                  type="file"
                  className="input"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setRow(i, { file: e.target.files?.[0] ?? null })}
                  data-testid={`plan-ipr-chart-${i}`}
                />
                <label className="label">Simulation link</label>
                <input
                  type="text"
                  className="input"
                  value={r.simulation_link_url}
                  onChange={(e) => setRow(i, { simulation_link_url: e.target.value })}
                  placeholder="Simulation link"
                  data-testid={`plan-sim-link-${i}`}
                />
                <label className="label">Text notes</label>
                <textarea
                  className="input"
                  rows={3}
                  value={r.text_notes}
                  onChange={(e) => setRow(i, { text_notes: e.target.value })}
                  data-testid={`plan-text-notes-${i}`}
                />
              </div>
            ))}

            <button
              type="button"
              className="btn btn-secondary mb-3"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}
              data-testid="plan-add-more"
            >
              Add More Plan
            </button>

            {/* Separate .zip dropzone (§8A) → field name ipr_chart_zip. */}
            <div className="mb-3">
              <label className="label">.zip dropzone (ipr_chart_zip)</label>
              <input
                type="file"
                className="input"
                accept=".zip"
                onChange={(e) => setZip(e.target.files?.[0] ?? null)}
                data-testid="plan-zip"
              />
            </div>

            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={() => void submitCreate()}
                data-testid="plan-submit-create"
              >
                {submitting ? 'Saving…' : 'Submit Plan'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setTab('plans')}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── Edit plan (single-row update: ipr_chart + sim + notes) ── */}
        {tab === 'edit' && editPlan && permissions?.includes(CAN_UPDATE) && (
          <div className="single-simulation mb-3" data-testid="plan-edit-form">
            <label className="label">IPR chart (file)</label>
            <input
              type="file"
              className="input"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setEditFile(e.target.files?.[0] ?? null)}
              data-testid="plan-edit-ipr-chart"
            />
            <label className="label">Simulation link</label>
            <input
              type="text"
              className="input"
              value={editSim}
              onChange={(e) => setEditSim(e.target.value)}
              data-testid="plan-edit-sim-link"
            />
            <label className="label">Text notes</label>
            <textarea
              className="input"
              rows={3}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              data-testid="plan-edit-text-notes"
            />
            <div className="d-flex gap-2 mt-3">
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={() => void submitEdit()}
                data-testid="plan-submit-edit"
              >
                {submitting ? 'Saving…' : 'Update Plan'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditPlan(null)
                  setTab('plans')
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View overlay — objectURL iframe (fetch-blob pattern, §8A). */}
      {viewUrl && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setViewUrl(null)}
        >
          <div className="bg-white rounded p-2 max-w-full max-h-full overflow-auto">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span>{viewName}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setViewUrl(null)}>
                Close
              </button>
            </div>
            <iframe title={viewName} src={viewUrl} className="w-full h-[70vh]" />
          </div>
        </div>
      )}
    </div>
  )
}
