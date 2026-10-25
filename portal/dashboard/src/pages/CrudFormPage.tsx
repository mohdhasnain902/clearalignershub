// CrudFormPage — shared create / update form shell for the 5 CRUD factory
// groups.
//
// Contract (backend/src/lib/crud.ts):
//   create → POST /{base}/store    { …snake_case… }
//   update → POST /{base}/update/:id { …snake_case… }   (POST-only, §1)
// Fields are declarative (CrudField[]); required / type / options are per-group.
// Validation is client-side (required + email) then server-side (envelope 422).

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ApiError, type CrudRow } from '../api'
import { useToast } from '../components/Toast'

export interface CrudField {
  key: string
  label: string
  type: 'text' | 'email' | 'password' | 'number' | 'textarea' | 'select' | 'checkbox'
  required?: boolean
  options?: { value: string | number; label: string }[]
  placeholder?: string
  helpText?: string
}

interface CrudFormPageProps<Row extends CrudRow> {
  title: string
  basePath: string
  mode: 'create' | 'update'
  fields: CrudField[]
  getEndpoint?: (id: string) => Promise<Row>
  storeEndpoint: (data: Record<string, unknown>) => Promise<Row>
  updateEndpoint: (id: string, data: Record<string, unknown>) => Promise<Row>
  /** Map a loaded row → form values (default: pick field keys from the row). */
  toValues?: (row: Row) => Record<string, string>
  /** Optional section rendered below the form (caller decides mode, e.g. the
   *  role-permission matrix panel on /update-role — update mode only). */
  extra?: ReactNode
}

export default function CrudFormPage<Row extends CrudRow>({
  title,
  basePath,
  mode,
  fields,
  getEndpoint,
  storeEndpoint,
  updateEndpoint,
  toValues,
  extra,
}: CrudFormPageProps<Row>) {
  // Routes mount :guid (§1 "IDs in URLs") — accept both segment names.
  const { id: idParam, guid } = useParams<{ id?: string; guid?: string }>()
  const id = idParam ?? guid
  const navigate = useNavigate()
  const toast = useToast()

  const [values, setValues] = useState<Record<string, string>>({})
  const [loadingExisting, setLoadingExisting] = useState(mode === 'update')
  const [saving, setSaving] = useState(false)

  // Update mode: prefetch the existing row to prefill.
  useEffect(() => {
    if (mode !== 'update' || !id || !getEndpoint) return
    let cancelled = false
    ;(async () => {
      try {
        const row = await getEndpoint(id)
        if (cancelled) return
        if (toValues) {
          setValues(toValues(row))
        } else {
          const init: Record<string, string> = {}
          for (const f of fields) {
            const v = (row as Record<string, unknown>)[f.key]
            init[f.key] = v === null || v === undefined ? '' : String(v)
          }
          setValues(init)
        }
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof ApiError ? e.message : 'Failed to load')
          navigate(`/${basePath}s`)
        }
      } finally {
        if (!cancelled) setLoadingExisting(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mode, id, getEndpoint, toValues, fields, navigate, toast, basePath])

  const setValue = useCallback((key: string, v: string) => {
    setValues((prev) => ({ ...prev, [key]: v }))
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    // Client-side required + email checks before hitting the server.
    for (const f of fields) {
      if (f.required && !values[f.key]?.trim()) {
        toast.error(`The ${f.label.toLowerCase()} field is required.`)
        return
      }
      if (f.type === 'email' && values[f.key] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values[f.key])) {
        toast.error('Please enter a valid email address.')
        return
      }
    }
    setSaving(true)
    try {
      // Build payload — only send keys that exist in `fields`.
      const payload: Record<string, unknown> = {}
      for (const f of fields) {
        const raw = values[f.key] ?? ''
        if (f.type === 'number') payload[f.key] = raw === '' ? null : Number(raw)
        else if (f.type === 'checkbox') payload[f.key] = raw === 'true' ? 1 : 0
        else payload[f.key] = raw
      }
      if (mode === 'create') {
        await storeEndpoint(payload)
        toast.success(`${title.replace(/s$/, '')} created`)
      } else {
        if (!id) throw new Error('Missing id')
        await updateEndpoint(id, payload)
        toast.success(`${title.replace(/s$/, '')} updated`)
      }
      navigate(`/${basePath}s`)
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

  const submitLabel = mode === 'create' ? `Create ${title.replace(/s$/, '')}` : `Update ${title.replace(/s$/, '')}`

  return (
    <div className="users-wrapper">
      <div className="d-flex my-3">
        <div className="main-title mb-0" data-testid={`${basePath}-form-title`}>
          {title.replace(/s$/, '')}
        </div>
      </div>

      <form onSubmit={onSubmit} className="col-12 col-md-8 col-lg-6" data-testid={`${basePath}-form`}>
        {fields.map((f) => (
          <div className="form-group mb-4" key={f.key}>
            <label htmlFor={`${basePath}-${f.key}`}>{f.label}</label>
            {f.type === 'textarea' ? (
              <textarea
                id={`${basePath}-${f.key}`}
                className="input"
                rows={4}
                value={values[f.key] ?? ''}
                onChange={(e) => setValue(f.key, e.target.value)}
                required={f.required}
                placeholder={f.placeholder}
                data-testid={`${basePath}-${f.key}`}
              />
            ) : f.type === 'select' ? (
              <select
                id={`${basePath}-${f.key}`}
                className="input"
                value={values[f.key] ?? ''}
                onChange={(e) => setValue(f.key, e.target.value)}
                required={f.required}
                data-testid={`${basePath}-${f.key}`}
              >
                <option value="">Select {f.label.toLowerCase()}</option>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === 'checkbox' ? (
              <input
                id={`${basePath}-${f.key}`}
                type="checkbox"
                checked={values[f.key] === 'true' || values[f.key] === '1'}
                onChange={(e) => setValue(f.key, e.target.checked ? 'true' : 'false')}
                data-testid={`${basePath}-${f.key}`}
              />
            ) : (
              <input
                id={`${basePath}-${f.key}`}
                className="input"
                type={f.type}
                value={values[f.key] ?? ''}
                onChange={(e) => setValue(f.key, e.target.value)}
                required={f.required}
                placeholder={f.placeholder}
                data-testid={`${basePath}-${f.key}`}
              />
            )}
            {f.helpText && <small className="text-muted">{f.helpText}</small>}
          </div>
        ))}

        <div className="d-flex my-3 gap-2">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
            data-testid={`${basePath}-submit`}
          >
            {saving ? 'Saving…' : submitLabel}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate(`/${basePath}s`)}
            data-testid={`${basePath}-cancel`}
          >
            Cancel
          </button>
        </div>
      </form>

      {extra}
    </div>
  )
}
