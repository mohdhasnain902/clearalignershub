import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'

export default function RegisterPage() {
  const { login, user, loading } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'doctor' | 'patient'>('patient')
  const [error, setError] = useState('')
  const [btnLoading, setBtnLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBtnLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, role }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Registration failed')
      await login(email, password)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.message || 'Registration failed')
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
          <p className="text-[--fg-muted] text-sm">Create your account</p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="modal"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">NAME</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input"
                placeholder="Your name"
                required
              />
            </div>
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
            <div>
              <label className="label">ROLE</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'doctor' | 'patient')}
                className="input"
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
              </select>
            </div>
            {error && <p className="alert alert-error">{error}</p>}
            <button
              type="submit"
              disabled={btnLoading}
              className="btn btn-primary w-full"
            >
              {btnLoading ? 'Creating account...' : 'CREATE ACCOUNT'}
            </button>
          </form>
        </motion.div>

        <div className="mt-4 text-center">
          <Link to="/login" className="text-[--olive-primary] text-xs font-mono hover:underline">
            Already have an account? Sign in
          </Link>
        </div>
      </div>
    </div>
  )
}