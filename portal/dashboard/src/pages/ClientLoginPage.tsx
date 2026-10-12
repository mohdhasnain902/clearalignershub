import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'

export default function ClientLoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ userRole: 'client', clientLoginUri: '' })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/client-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ uri: form.clientLoginUri }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Login failed')
      }
      const data = await res.json()
      // Update the auth context with the returned user
      login(data.user.email, data.user.tempPassword || '')
      navigate('/dashboard')
    } catch (err: any) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[--bg-white]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card w-full max-w-md"
      >
        <div className="modal-header">
          <h1 className="text-2xl font-display text-[--charcoal]">Client Login</h1>
          <p className="text-[--fg-muted] text-sm mt-1">Sign in to your portal</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div>
            <label className="label">User Role</label>
            <input
              type="text"
              value={form.userRole}
              readOnly
              className="input bg-[--bg-sage] opacity-70 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="label">Client Login URI</label>
            <input
              type="text"
              required
              value={form.clientLoginUri}
              onChange={(e) => setForm({ ...form, clientLoginUri: e.target.value })}
              className="input"
              placeholder="e.g. acme-corp"
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-4 text-center">
          <Link to="/login" className="text-[--olive-primary] text-sm hover:underline">Back to main login</Link>
        </div>
      </motion.div>
    </div>
  )
}