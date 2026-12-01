// UsersFormPage — shared create / update form for /users.
// Store: POST /users/store · Update: POST /users/update/:id.
// Backend schema (users.ts storeSchema / updateSchema):
//   store requires username, email, first_name, last_name, password (min 8).
//   update is partial; password optional; roles is M2M replace-on-send.
// Roles = SINGLE-select dropdown (every user has exactly one role; role_name
// drives all guards/sidebar/history). Sent as a one-element number[] (backend
// expects array). NO Teams field — original portal user form has no teams
// option; teams are assigned via the teams screens / assign-teams endpoints
// (omit `teams` key on update = leave team links untouched).
// F-02: permissions are ROLE-ONLY. The grid below is a read-only preview of
// what the selected role grants (GET /roles/:id/permissions) — editing them
// happens in Roles → edit role. The user write payload no longer carries
// `permissions` at all.

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ApiError, permissionsApi, rolePermissionsApi, rolesCrudApi, usersCrudApi } from '../api'
import SelectDropdown from '../components/SelectDropdown'
import { useToast } from '../components/Toast'

interface FormValues {
  username: string
  email: string
  first_name: string
  last_name: string
  password: string
  mobile_number: string
  phone: string
  status: string
  role_ids: string // single role id (string for form-state compat)
}

const parseIds = (s: string): number[] =>
  s
    .split(',')
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)

const EMPTY: FormValues = {
  username: '',
  email: '',
  first_name: '',
  last_name: '',
  password: '',
  mobile_number: '',
  phone: '',
  status: '1',
  role_ids: '',
}

export default function UsersFormPage({ mode }: { mode: 'create' | 'update' }) {
  // Route is /edit-user/:guid — accept both segment names.
  const { id: idParam, guid } = useParams<{ id?: string; guid?: string }>()
  const id = idParam ?? guid
  const navigate = useNavigate()
  const toast = useToast()

  const [values, setValues] = useState<FormValues>(EMPTY)
  const [roleOptions, setRoleOptions] = useState<{ id: number; name: string }[]>([])
  // All known slugs (for the grid) + the selected role's slugs (checked).
  const [permOptions, setPermOptions] = useState<string[]>([])
  const [rolePerms, setRolePerms] = useState<string[]>([])
  const [loading, setLoading] = useState(mode === 'update')
  const [saving, setSaving] = useState(false)

  // Load role + permission option lists (best-effort).
  useEffect(() => {
    ;(async () => {
      try {
        const r = await rolesCrudApi.list({ page: 1, perPage: 100 })
        setRoleOptions(r.data.map((x) => ({ id: x.id, name: x.name ?? String(x.id) })))
      } catch {
        setRoleOptions([])
      }
      try {
        const p = await permissionsApi.list({ page: 1, perPage: 100 })
        setPermOptions(p.data.map((x) => x.name ?? '').filter(Boolean))
      } catch {
        setPermOptions([])
      }
    })()
  }, [])

  // Update mode: prefetch existing row to prefill.
  useEffect(() => {
    if (mode !== 'update' || !id) return
    let cancelled = false
    ;(async () => {
      try {
        const row = await usersCrudApi.get(id)
        if (cancelled) return
        setValues({
          username: row.username ?? '',
          email: row.email ?? '',
          first_name: row.first_name ?? '',
          last_name: row.last_name ?? '',
          password: '', // leave blank = no change
          mobile_number: row.mobile_number ?? '',
          phone: row.phone ?? '',
          status: row.status === undefined ? '1' : String(row.status),
          // Single-select: first role only (all users have exactly one).
          role_ids: (row.roles ?? []).length > 0 ? String(row.roles![0].id) : '',
        })
      } catch (e) {
        if (!cancelled) {
          toast.error(e instanceof ApiError ? e.message : 'Failed to load user')
          navigate('/users')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mode, id, navigate, toast])

  // Preview = exactly what the selected role grants (F-02). Without
  // roles-detail the fetch fails and the grid shows nothing checked.
  useEffect(() => {
    const roleId = parseIds(values.role_ids)[0]
    if (!roleId) {
      setRolePerms([])
      return
    }
    let cancelled = false
    rolePermissionsApi
      .get(roleId)
      .then((rows) => {
        if (!cancelled) setRolePerms(rows.map((r) => r.name))
      })
      .catch(() => {
        if (!cancelled) setRolePerms([])
      })
    return () => {
      cancelled = true
    }
  }, [values.role_ids])

  const setValue = useCallback((k: keyof FormValues, v: string) => {
    setValues((prev) => ({ ...prev, [k]: v }))
  }, [])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    // Client-side required checks (mirror backend storeSchema).
    if (!values.username.trim()) return toast.error('The username field is required.')
    if (!values.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
      return toast.error('The email must be a valid email address.')
    if (!values.first_name.trim()) return toast.error('The first name field is required.')
    if (!values.last_name.trim()) return toast.error('The last name field is required.')
    // N-06: a user with no role can log in and do nothing.
    if (!parseIds(values.role_ids).length) return toast.error('The roles field is required.')
    if (mode === 'create' && values.password.length < 8)
      return toast.error('The password must be at least 8 characters.')
    if (mode === 'update' && values.password && values.password.length < 8)
      return toast.error('The password must be at least 8 characters.')

    setSaving(true)
    try {
      const base: Record<string, unknown> = {
        username: values.username.trim(),
        email: values.email.trim(),
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
        mobile_number: values.mobile_number.trim() || null,
        phone: values.phone.trim() || null,
        status: Number(values.status) || 0,
        // Single-select → 0- or 1-element array; backend syncLinks accepts array.
        roles: parseIds(values.role_ids),
        // `teams` key intentionally OMITTED: no teams field on this form.
        // Update: omitting the key leaves existing team links untouched.
        // `permissions` is intentionally NOT sent (role-only, F-02).
      }
      if (values.password) base.password = values.password

      if (mode === 'create') {
        await usersCrudApi.store(base)
        toast.success('User created')
      } else {
        if (!id) throw new Error('Missing id')
        // updateSchema is .partial() — only send keys the form actually has.
        await usersCrudApi.update(id, base)
        toast.success('User updated')
      }
      navigate('/users')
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

  const submitLabel = mode === 'create' ? 'Create User' : 'Update User'

  return (
    <div className="users-wrapper">
      <div className="d-flex my-3">
        <div className="main-title mb-0" data-testid="user-form-title">
          User
        </div>
      </div>

      <form onSubmit={onSubmit} className="col-12 col-md-8 col-lg-6" data-testid="user-form">
        <div className="form-group mb-4">
          <label htmlFor="user-username">Username</label>
          <input
            id="user-username"
            className="input"
            type="text"
            value={values.username}
            onChange={(e) => setValue('username', e.target.value)}
            required
            data-testid="user-username"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="user-email">Email</label>
          <input
            id="user-email"
            className="input"
            type="email"
            value={values.email}
            onChange={(e) => setValue('email', e.target.value)}
            required
            data-testid="user-email"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="user-first_name">First Name</label>
          <input
            id="user-first_name"
            className="input"
            type="text"
            value={values.first_name}
            onChange={(e) => setValue('first_name', e.target.value)}
            required
            data-testid="user-first_name"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="user-last_name">Last Name</label>
          <input
            id="user-last_name"
            className="input"
            type="text"
            value={values.last_name}
            onChange={(e) => setValue('last_name', e.target.value)}
            required
            data-testid="user-last_name"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="user-password">
            Password{mode === 'update' ? ' (leave blank to keep current)' : ''}
          </label>
          <input
            id="user-password"
            className="input"
            type="password"
            value={values.password}
            onChange={(e) => setValue('password', e.target.value)}
            required={mode === 'create'}
            minLength={mode === 'update' && !values.password ? undefined : 8}
            data-testid="user-password"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="user-mobile_number">Mobile Number</label>
          <input
            id="user-mobile_number"
            className="input"
            type="text"
            value={values.mobile_number}
            onChange={(e) => setValue('mobile_number', e.target.value)}
            data-testid="user-mobile_number"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="user-phone">Phone</label>
          <input
            id="user-phone"
            className="input"
            type="text"
            value={values.phone}
            onChange={(e) => setValue('phone', e.target.value)}
            data-testid="user-phone"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="user-status">Status</label>
          <select
            id="user-status"
            className="input"
            value={values.status}
            onChange={(e) => setValue('status', e.target.value)}
            data-testid="user-status"
          >
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
        </div>
        {/* Single-select dropdown (no checkboxes) — every user has one role.
            Was <select multiple>, then a checkbox MultiSelectDropdown (wrong:
            dropdowns are single-selection). No Teams field — original portal
            user form has no teams option; teams assigned via teams screens. */}
        <div className="form-group mb-4">
          <label htmlFor="user-role_ids">Roles</label>
          <SelectDropdown
            id="user-role_ids"
            options={roleOptions}
            selected={parseIds(values.role_ids)}
            onChange={(ids) => setValue('role_ids', ids.length > 0 ? String(ids[0]) : '')}
            placeholder="Select role…"
            testId="user-role_ids"
          />
        </div>

        {/* Read-only preview of the selected role's permission set (F-02).
            Full-width grid, no inner scroller — the PAGE scrolls. */}
        <div className="form-group mb-4">
          <label data-testid="user-permissions-label">
            Permissions granted by this role (read-only)
          </label>
          <div className="perm-grid" data-testid="user-permissions">
            {permOptions.map((slug) => (
              <label key={slug} className="perm-item">
                <input type="checkbox" checked={rolePerms.includes(slug)} disabled readOnly />
                <span>{slug}</span>
              </label>
            ))}
            {permOptions.length === 0 && (
              <span className="text-muted" style={{ fontSize: '0.85rem' }}>
                No permissions loaded
              </span>
            )}
          </div>
          <small className="text-muted">
            Change what a role can do under Roles → edit role.
          </small>
        </div>

        <div className="d-flex my-3 gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving} data-testid="user-submit">
            {saving ? 'Saving…' : submitLabel}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/users')}
            data-testid="user-cancel"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
