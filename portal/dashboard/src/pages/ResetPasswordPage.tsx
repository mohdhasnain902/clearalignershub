// ResetPasswordPage — S8 /reset-password (FRONTEND-PROMPT §2 gate reset-password).
//
// Contract: POST /password/update (D4 primary; alias /user/password-update not
// used here) body { current_password, password, password_confirmation }.
// Validation: min 8 chars (backend zod); confirmation must match. On success
// D9: clear localStorage.token → redirect /login (SPA cannot keep a live
// session after a password change without a sessions table).
//
// Gate: §2 `reset-password` permission slug (seed has it; client/sub_client
// never see the nav item per §3 hide-rules, and ProtectedRoute blocks the URL).

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, authApi, tokenStore } from '../api'
import { useToast } from '../components/Toast'

export default function ResetPasswordPage() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    // Client-side guards mirror backend zod (min 8 + confirmation match) so the
    // user gets inline feedback before the round-trip; server still validates.
    if (next.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    if (next !== confirm) {
      toast.error('Password confirmation does not match')
      return
    }
    setSaving(true)
    try {
      await authApi.updatePassword({
        current_password: current,
        password: next,
        password_confirmation: confirm,
      })
      // D9: password change invalidates nothing server-side (no sessions
      // table); the SPA clears the token and forces a fresh login.
      tokenStore.clear()
      toast.success('Password updated — please sign in again')
      navigate('/login', { replace: true })
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to update password'
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="users-wrapper">
      <div className="d-flex my-3">
        <div className="main-title mb-0">Reset Password</div>
      </div>

      <form onSubmit={onSubmit} className="col-12 col-md-6 col-lg-4" data-testid="reset-pw-form">
        <div className="form-group mb-4">
          <label htmlFor="current-password">Current Password</label>
          <input
            id="current-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            required
            data-testid="reset-current"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="new-password">New Password</label>
          <input
            id="new-password"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
            data-testid="reset-new"
          />
        </div>
        <div className="form-group mb-4">
          <label htmlFor="confirm-password">Confirm New Password</label>
          <input
            id="confirm-password"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            data-testid="reset-confirm"
          />
        </div>
        <div className="d-flex my-3">
          <button type="submit" className="btn btn-primary" disabled={saving} data-testid="reset-submit">
            {saving ? 'Saving…' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  )
}
