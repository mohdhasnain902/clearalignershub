import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ApiError } from '../api'
import { useToast } from '../components/Toast'

export default function LoginPage() {
  const { login, user, loading } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  // §4: username/email + password (identifier sent in the `email` field).
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [btnLoading, setBtnLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBtnLoading(true)
    try {
      // §4: POST /login → store data.token → bootstrap session → /dashboard.
      await login(identifier, password)
      navigate('/dashboard')
    } catch (err) {
      // §1/§4: error toast from envelope `message` (inline copy kept for a11y).
      const message = err instanceof ApiError ? err.message : 'Login failed'
      setError(message)
      toast.error(message)
    } finally {
      setBtnLoading(false)
    }
  }

  if (!loading && user) {
    navigate('/dashboard')
    return null
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl border border-[--olive-primary]/30 flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="6" stroke="var(--olive-primary)" strokeWidth="2" fill="none"/>
                <circle cx="16" cy="16" r="2" fill="var(--olive-primary)"/>
              </svg>
            </div>
            <span className="text-xl font-bold text-[--charcoal] tracking-wider">
              ClearAligners<span className="text-[--olive-primary]">Hub</span>
            </span>
          </div>
          <p className="text-[--fg-muted] text-sm">Sign in to your portal</p>
        </div>

        {/* Login form */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="modal"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">USERNAME / EMAIL</label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="input"
                placeholder="you@example.com"
                autoComplete="username"
                required
              />
            </div>
            <div>
              <label className="label">PASSWORD</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
                required
              />
            </div>
            {error && <p className="alert alert-error">{error}</p>}
            <button
              type="submit"
              disabled={btnLoading}
              className="btn btn-primary w-full"
            >
              {btnLoading ? 'Signing in...' : 'SIGN IN'}
            </button>
          </form>
        </motion.div>
      </div>
    </div>
  )
}