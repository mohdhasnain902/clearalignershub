import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { casesApi } from '../api'
import { motion } from 'framer-motion'

export default function UserDashboard() {
  const { user, loading: authLoading } = useAuth()
  const [cases, setCases] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showNewCase, setShowNewCase] = useState(false)
  const [newCase, setNewCase] = useState({ caseName: '', description: '', patientName: '', patientAge: '', patientNotes: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!authLoading && !user) return
    loadCases()
  }, [user, authLoading, statusFilter, searchTerm])

  const loadCases = async () => {
    try {
      setLoading(true)
      const params: any = {}
      if (statusFilter) params.status = statusFilter
      if (searchTerm) params.search = searchTerm
      const data = await casesApi.list(params)
      setCases(data.cases)
    } catch {
      setError('Failed to load cases')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await casesApi.create({
        caseName: newCase.caseName,
        description: newCase.description || undefined,
        patientName: newCase.patientName || undefined,
        patientAge: newCase.patientAge ? parseInt(newCase.patientAge) : undefined,
        patientNotes: newCase.patientNotes || undefined,
      })
      setShowNewCase(false)
      setNewCase({ caseName: '', description: '', patientName: '', patientAge: '', patientNotes: '' })
      loadCases()
    } catch (err: any) {
      setError(err.message || 'Failed to create case')
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading || !user) return null

  const statusColors: Record<string, string> = {
    pending: 'badge-pending',
    in_progress: 'badge-in_progress',
    review: 'badge-review',
    completed: 'badge-completed',
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[--charcoal]">My Cases</h1>
          <p className="text-[--fg-muted] text-sm mt-1">{user.name} — {cases.length} case{cases.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="toolbar">
          <div className="toolbar-search">
            <input
              type="text"
              placeholder="Search cases..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input"
            style={{ width: 'auto' }}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="review">Review</option>
            <option value="completed">Completed</option>
          </select>
          <button
            onClick={() => setShowNewCase(true)}
            className="btn btn-primary"
          >
            New Case
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Cases grid */}
      {loading ? (
        <div className="grid-cards stagger">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: '8rem' }} />
          ))}
        </div>
      ) : cases.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-[--fg-muted]">No cases yet</p>
          <button onClick={() => setShowNewCase(true)} className="mt-4 text-[--olive-primary] text-sm hover:underline">Create your first case</button>
        </div>
      ) : (
        <div className="grid-cards stagger">
          {cases.map((c) => (
            <motion.a
              key={c.id}
              href={`/dashboard/cases/${c.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="card hover-lift cursor-pointer group"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[--charcoal] font-semibold group-hover:text-[--olive-primary] transition-colors">{c.caseName}</h3>
                <span className={`badge ${statusColors[c.status] || ''}`}>
                  {c.status.replace('_', ' ')}
                </span>
              </div>
              {c.patientName && <p className="text-[--fg-muted] text-xs mt-2">Patient: {c.patientName}{c.patientAge ? `, ${c.patientAge}y` : ''}</p>}
              <p className="text-[--fg-muted] text-xs mt-1 line-clamp-2">{c.description || 'No description'}</p>
              <div className="flex items-center gap-3 mt-3 text-[--fg-muted] text-xs">
                <span>{c.files?.length || 0} file{c.files?.length !== 1 ? 's' : ''}</span>
                <span>·</span>
                <span>{new Date(c.createdAt).toLocaleDateString()}</span>
              </div>
            </motion.a>
          ))}
        </div>
      )}

      {/* New case modal */}
      {showNewCase && (
        <div className="modal-overlay" onClick={() => setShowNewCase(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="modal"
          >
            <div className="modal-header">
              <h2 className="modal-title">Create New Case</h2>
            </div>
            <form onSubmit={handleCreateCase} className="space-y-4">
              <div>
                <label className="label">Case Name *</label>
                <input required value={newCase.caseName} onChange={(e) => setNewCase({ ...newCase, caseName: e.target.value })} className="input" placeholder="e.g. Lower Arch Expansion" />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea rows={3} value={newCase.description} onChange={(e) => setNewCase({ ...newCase, description: e.target.value })} className="input resize-none" placeholder="Case details..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Patient Name</label>
                  <input value={newCase.patientName} onChange={(e) => setNewCase({ ...newCase, patientName: e.target.value })} className="input" placeholder="Full name" />
                </div>
                <div>
                  <label className="label">Patient Age</label>
                  <input type="number" value={newCase.patientAge} onChange={(e) => setNewCase({ ...newCase, patientAge: e.target.value })} className="input" placeholder="Age" />
                </div>
              </div>
              <div>
                <label className="label">Patient Notes</label>
                <textarea rows={2} value={newCase.patientNotes} onChange={(e) => setNewCase({ ...newCase, patientNotes: e.target.value })} className="input resize-none" placeholder="Medical notes..." />
              </div>
              <div className="flex gap-3 justify-end">
                <button type="button" onClick={() => setShowNewCase(false)} className="btn btn-ghost btn-sm">Cancel</button>
                <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
                  {submitting ? 'Creating...' : 'Create Case'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  )
}