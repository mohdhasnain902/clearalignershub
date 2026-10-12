import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'

export default function LoginPage() {
  const { login, user, loading } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [btnLoading, setBtnLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBtnLoading(true)
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.message || 'Login failed')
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
              <label className="label">EMAIL</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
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

        {/* Demo credentials */}
        <div className="card mt-6" style={{ opacity: 0.7 }}>
          <p className="label" style={{ marginBottom: '0.5rem' }}>DEMO ACCOUNTS</p>
          <div className="space-y-1 text-xs text-[--slate] font-mono">
            <p>Admin: admin@clearalignershub.com / admin123</p>
            <p>Doctor: dr.smith@clearalignershub.com / doctor123</p>
            <p>Patient: patient@example.com / patient123</p>
          </div>
        </div>
      </div>
    </div>
  )
}