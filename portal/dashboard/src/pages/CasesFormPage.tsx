// CasesFormPage — create / update form for /patient_cases (FRONTEND-PROMPT §2).
//
// Backend contract (backend/src/routes/cases.ts):
//   create → POST /api/patient_cases/store     multipart, perm patient-cases-store
//   update → POST /api/patient_cases/update/:guid  multipart, perm patient-cases-update
// Only `name` is server-required (recon §8); everything else optional. super_admin
// must supply case_id on create (D21). Files ride as named FormData blobs
// (stl_upper_file, stl_lower_file, stl_bite_scan_file, stl_bite_scan_file2,
//  chief_complaint_file, treatment_plan_file, xray_images, patient_images).
// POST-only — never convert to JSON (multipart boundary breaks uploads, §1).

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ApiError,
  patientCasesCrudApi,
  patientCasesWriteApi,
  type CaseScalarBody,
  type CaseUploadFiles,
} from '../api'
import { useToast } from '../components/Toast'
import { MAP_CASE_TYPES } from '../status'

const EMPTY: CaseScalarBody = {
  name: '',
  email: '',
  phone: '',
  gender: '',
  age: null,
  patient_location: '',
  case_type: '',
  arch: '',
  expected_time: '',
  case_id: '',
  case_category: '',
  case_priority: '',
  case_doctor: '',
  start_date_time: '',
  chief_complaint: '',
  treatment_plan: '',
  client_id: null,
  sub_client_id: null,
}

interface FileFields {
  stl_upper_file: File | null
  stl_lower_file: File | null
  stl_bite_scan_file: File | null
  stl_bite_scan_file2: File | null
  chief_complaint_file: File | null
  treatment_plan_file: File | null
  xray_images: File[]
  patient_images: File[]
}

const EMPTY_FILES: FileFields = {
  stl_upper_file: null,
  stl_lower_file: null,
  stl_bite_scan_file: null,
  stl_bite_scan_file2: null,
  chief_complaint_file: null,
  treatment_plan_file: null,
  xray_images: [],
  patient_images: [],
}

/** Scalar keys that must be ints when present (cases.ts:107). */
const INT_KEYS = ['age', 'case_version', 'scan_version', 'client_id', 'sub_client_id'] as const

export default function CasesFormPage({ mode }: { mode: 'create' | 'update' }) {
  // Route is /update-case/:guid — accept both segment names.
  const { id: idParam, guid } = useParams<{ id?: string; guid?: string }>()
  const id = idParam ?? guid
  const navigate = useNavigate()
  const toast = useToast()

  const [values, setValues] = useState<CaseScalarBody>(EMPTY)
  const [files, setFiles] = useState<FileFields>(EMPTY_FILES)
  const [loading, setLoading] = useState(mode === 'update')
  const [saving, setSaving] = useState(false)

  // Update mode: prefetch existing row to prefill scalars.
  useEffect(() => {
    if (mode !== 'update' || !id) return
    let cancelled = false
    ;(async () => {
      try {
        const row = await patientCasesCrudApi.get(id)
        if (cancelled) return
        setValues({
          name: row.name ?? '',
          email: row.email ?? '',
          phone: row.phone ?? '',
          gender: row.gender ?? '',
          age: row.age ?? null,
          patient_location: row.patient_location ?? '',
          case_type: row.case_type ?? '',
          arch: row.arch ?? '',
          expected_time: row.expected_time ?? '',
          case_id: row.case_id ?? '',
          case_category: row.case_category ?? '',
          case_priority: row.case_priority ?? '',
          case_doctor: row.case_doctor ?? '',
          start_date_time: row.start_date_time ?? '',
          chief_complaint: row.chief_complaint ?? '',
          treatment_plan: row.treatment_plan ?? '',
          client_id: row.client_id ?? null,
          sub_client_id: row.sub_client_id ?? null,
        })
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof ApiError ? e.message : 'Failed to load case')
          navigate('/cases')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mode, id, navigate, toast])

  const setValue = useCallback((k: keyof CaseScalarBody, v: string) => {
    setValues((prev) => {
      if ((INT_KEYS as readonly string[]).includes(k)) {
        const n = v.trim() === '' ? null : Number(v)
        return { ...prev, [k]: n !== null && Number.isInteger(n) ? n : null }
      }
      return { ...prev, [k]: v }
    })
  }, [])

  const setSingleFile = useCallback((k: keyof FileFields, f: File | null) => {
    setFiles((prev) => ({ ...prev, [k]: f }))
  }, [])

  const setMultiFiles = useCallback((k: 'xray_images' | 'patient_images', list: FileList | null) => {
    setFiles((prev) => ({ ...prev, [k]: list ? Array.from(list) : [] }))
  }, [])

  const buildPayload = (includeBlankAsNull = false): CaseScalarBody => {
    const payload: CaseScalarBody = { name: values.name.trim() }
    for (const k of Object.keys(values) as (keyof CaseScalarBody)[]) {
      if (k === 'name') continue
      const v = values[k]
      if (v === '' || v === undefined) continue
      if (includeBlankAsNull && (v === null || v === '')) {
        // update: explicit blank → null so backend clears the column
        ;(payload as unknown as Record<string, unknown>)[k] = null
        continue
      }
      ;(payload as unknown as Record<string, unknown>)[k] = v
    }
    return payload
  }

  const buildUploads = (): CaseUploadFiles | undefined => {
    const up: CaseUploadFiles = {}
    const singles = [
      'stl_upper_file',
      'stl_lower_file',
      'stl_bite_scan_file',
      'stl_bite_scan_file2',
      'chief_complaint_file',
      'treatment_plan_file',
    ] as const
    for (const k of singles) {
      const f = files[k]
      if (f) up[k] = f
    }
    if (files.xray_images.length) up.xray_images = files.xray_images
    if (files.patient_images.length) up.patient_images = files.patient_images
    return Object.keys(up).length ? up : undefined
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!values.name?.trim()) return toast.error('The name field is required.')

    setSaving(true)
    try {
      const body = buildPayload(mode === 'update')
      const uploads = buildUploads()
      if (mode === 'create') {
        await patientCasesWriteApi.store(body, uploads)
        toast.success('Case created')
      } else {
        if (!id) throw new Error('Missing id')
        await patientCasesWriteApi.update(id, body, uploads)
        toast.success('Case updated')
      }
      navigate('/cases')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Save failed')
    } finally {
      setSaving(false)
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

  const submitLabel = mode === 'create' ? 'Create Case' : 'Update Case'

  // Case Type select (user decision 2026-10-20: free text → select). Edit mode
  // may hold a legacy value outside the 5 options — keep it selectable instead
  // of silently resetting to the first option.
  const currentType = values.case_type ?? ''
  const typeOptions =
    currentType && !MAP_CASE_TYPES.some((t) => t.value === currentType)
      ? [...MAP_CASE_TYPES, { value: currentType, label: currentType }]
      : MAP_CASE_TYPES

  return (
    <div className="users-wrapper">
      <div className="d-flex my-3">
        <div className="main-title mb-0" data-testid="case-form-title">
          Case
        </div>
      </div>

      <form onSubmit={onSubmit} className="col-12 col-md-10 col-lg-8" data-testid="case-form">
        {/* Required identity */}
        <div className="form-group mb-4">
          <label htmlFor="case-name">Patient Name *</label>
          <input
            id="case-name"
            className="input"
            type="text"
            value={values.name ?? ''}
            onChange={(e) => setValue('name', e.target.value)}
            required
            data-testid="case-name"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-email">Email</label>
          <input
            id="case-email"
            className="input"
            type="email"
            value={values.email ?? ''}
            onChange={(e) => setValue('email', e.target.value)}
            data-testid="case-email"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-phone">Phone</label>
          <input
            id="case-phone"
            className="input"
            type="text"
            value={values.phone ?? ''}
            onChange={(e) => setValue('phone', e.target.value)}
            data-testid="case-phone"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-gender">Gender</label>
          <select
            id="case-gender"
            className="input"
            value={values.gender ?? ''}
            onChange={(e) => setValue('gender', e.target.value)}
            data-testid="case-gender"
          >
            <option value="">Select</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-age">Age</label>
          <input
            id="case-age"
            className="input"
            type="number"
            value={values.age ?? ''}
            onChange={(e) => setValue('age', e.target.value)}
            data-testid="case-age"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-patient_location">Patient Location</label>
          <input
            id="case-patient_location"
            className="input"
            type="text"
            value={values.patient_location ?? ''}
            onChange={(e) => setValue('patient_location', e.target.value)}
            data-testid="case-patient_location"
          />
        </div>

        {/* Case classification — Case Type is a select now (options from
            MAP_CASE_TYPES, shared with the §6 toolbar filter). */}
        <div className="form-group mb-4">
          <label htmlFor="case-case_type">Case Type</label>
          <select
            id="case-case_type"
            className="input"
            value={values.case_type ?? ''}
            onChange={(e) => setValue('case_type', e.target.value)}
            data-testid="case-case_type"
          >
            {typeOptions.map((t) => (
              <option key={t.value || 'select'} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-arch">Arch</label>
          <input
            id="case-arch"
            className="input"
            type="text"
            value={values.arch ?? ''}
            onChange={(e) => setValue('arch', e.target.value)}
            data-testid="case-arch"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-case_id">Case Id{mode === 'create' ? ' (required for super_admin)' : ''}</label>
          <input
            id="case-case_id"
            className="input"
            type="text"
            value={values.case_id ?? ''}
            onChange={(e) => setValue('case_id', e.target.value)}
            data-testid="case-case_id"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-case_category">Case Category</label>
          <select
            id="case-case_category"
            className="input"
            value={values.case_category ?? ''}
            onChange={(e) => setValue('case_category', e.target.value)}
            data-testid="case-case_category"
          >
            <option value="">Select Category</option>
            <option value="Aligner">Aligner</option>
            <option value="Retainer">Retainer</option>
            <option value="Clear Aligner">Clear Aligner</option>
            <option value="Night Guard">Night Guard</option>
          </select>
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-case_priority">Case Priority</label>
          <select
            id="case-case_priority"
            className="input"
            value={values.case_priority ?? ''}
            onChange={(e) => setValue('case_priority', e.target.value)}
            data-testid="case-case_priority"
          >
            <option value="">Select Priority</option>
            <option value="urgent">Urgent</option>
            <option value="modification">Modification</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-case_doctor">Case Doctor</label>
          <select
            id="case-case_doctor"
            className="input"
            value={values.case_doctor ?? ''}
            onChange={(e) => setValue('case_doctor', e.target.value)}
            data-testid="case-case_doctor"
          >
            <option value="">Select Doctor</option>
            <option value="Dr. Smith">Dr. Smith</option>
            <option value="Dr. Johnson">Dr. Johnson</option>
            <option value="Dr. Williams">Dr. Williams</option>
            <option value="Dr. Brown">Dr. Brown</option>
            <option value="Dr. Davis">Dr. Davis</option>
            <option value="Dr. Miller">Dr. Miller</option>
            <option value="Dr. Wilson">Dr. Wilson</option>
            <option value="Dr. Moore">Dr. Moore</option>
            <option value="Dr. Anderson">Dr. Anderson</option>
          </select>
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-start_date_time">Start Date/Time</label>
          <input
            id="case-start_date_time"
            className="input"
            type="datetime-local"
            value={values.start_date_time ?? ''}
            onChange={(e) => setValue('start_date_time', e.target.value)}
            data-testid="case-start_date_time"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-expected_time">Expected Time (hours)</label>
          <input
            id="case-expected_time"
            className="input"
            type="number"
            min="0.5"
            max="168"
            step="0.5"
            value={values.expected_time ?? ''}
            onChange={(e) => setValue('expected_time', e.target.value)}
            data-testid="case-expected_time"
          />
        </div>

        {/* Clinical notes */}
        <div className="form-group mb-4">
          <label htmlFor="case-chief_complaint">Chief Complaint</label>
          <textarea
            id="case-chief_complaint"
            className="input"
            rows={3}
            value={values.chief_complaint ?? ''}
            onChange={(e) => setValue('chief_complaint', e.target.value)}
            data-testid="case-chief_complaint"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-treatment_plan">Treatment Plan</label>
          <textarea
            id="case-treatment_plan"
            className="input"
            rows={3}
            value={values.treatment_plan ?? ''}
            onChange={(e) => setValue('treatment_plan', e.target.value)}
            data-testid="case-treatment_plan"
          />
        </div>

        {/* File uploads — field names must match applyUploads (cases.ts:462-496) */}
        <div className="form-group mb-4">
          <label htmlFor="case-stl_upper_file">Upper STL</label>
          <input
            id="case-stl_upper_file"
            type="file"
            accept=".stl,.zip,.pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setSingleFile('stl_upper_file', e.target.files?.[0] ?? null)}
            data-testid="case-stl_upper_file"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-stl_lower_file">Lower STL</label>
          <input
            id="case-stl_lower_file"
            type="file"
            accept=".stl,.zip,.pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setSingleFile('stl_lower_file', e.target.files?.[0] ?? null)}
            data-testid="case-stl_lower_file"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-stl_bite_scan_file">Bite Scan</label>
          <input
            id="case-stl_bite_scan_file"
            type="file"
            accept=".stl,.zip,.pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setSingleFile('stl_bite_scan_file', e.target.files?.[0] ?? null)}
            data-testid="case-stl_bite_scan_file"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-stl_bite_scan_file2">Bite Scan 2</label>
          <input
            id="case-stl_bite_scan_file2"
            type="file"
            accept=".stl,.zip,.pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setSingleFile('stl_bite_scan_file2', e.target.files?.[0] ?? null)}
            data-testid="case-stl_bite_scan_file2"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-chief_complaint_file">Chief Complaint Attachment</label>
          <input
            id="case-chief_complaint_file"
            type="file"
            accept=".pdf,.zip,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setSingleFile('chief_complaint_file', e.target.files?.[0] ?? null)}
            data-testid="case-chief_complaint_file"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-treatment_plan_file">Treatment Plan Attachment</label>
          <input
            id="case-treatment_plan_file"
            type="file"
            accept=".pdf,.zip,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setSingleFile('treatment_plan_file', e.target.files?.[0] ?? null)}
            data-testid="case-treatment_plan_file"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-xray_images">X-Ray Images</label>
          <input
            id="case-xray_images"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp"
            onChange={(e) => setMultiFiles('xray_images', e.target.files)}
            data-testid="case-xray_images"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="case-patient_images">Patient Images</label>
          <input
            id="case-patient_images"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp"
            onChange={(e) => setMultiFiles('patient_images', e.target.files)}
            data-testid="case-patient_images"
          />
        </div>

        <div className="d-flex my-3 gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving} data-testid="case-submit">
            {saving ? 'Saving…' : submitLabel}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/cases')}
            data-testid="case-cancel"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
