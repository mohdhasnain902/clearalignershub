import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { casesApi, adminApi } from '../api'
import { motion, AnimatePresence } from 'framer-motion'

export default function AdminDashboard() {
  const { user, loading: authLoading } = useAuth()
  const [cases, setCases] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [stats, setStats] = useState<any>({})
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [showNewCase, setShowNewCase] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [newCase, setNewCase] = useState({ caseName: '', description: '', patientName: '', patientAge: '', patientNotes: '' })
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', role: 'doctor' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (!authLoading && !user) return
    loadAll()
  }, [user, authLoading, statusFilter, searchTerm])

  const loadAll = async () => {
    try {
      setLoading(true)
      const [casesData, usersData, statsData] = await Promise.all([
        casesApi.list({ status: statusFilter || undefined, search: searchTerm || undefined }),
        adminApi.getUsers(),
        adminApi.getStats(),
      ])
      // Sort by priority: urgent first
      const priorityOrder: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
      const sorted = (casesData.cases || []).sort((a: any, b: any) =>
        (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2)
      )
      setCases(sorted)
      setUsers(usersData)
      setStats(statsData)
    } catch {
      setError('Failed to load data')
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
      loadAll()
    } catch (err: any) {
      setError(err.message || 'Failed to create case')
    } finally {
      setSubmitting(false)
    }
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    setSuccess('')
    try {
      const data = await adminApi.inviteUser({
        name: inviteForm.name,
        email: inviteForm.email,
        role: inviteForm.role,
        sendEmail: true,
      })
      setSuccess(`User invited! Temp password: ${data.tempPassword}`)
      setInviteForm({ name: '', email: '', role: 'doctor' })
      loadAll()
    } catch (err: any) {
      setError(err.message || 'Failed to invite user')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleStatus = async (userId: string, isActive: boolean) => {
    await adminApi.toggleUserStatus(userId, isActive)
    loadAll()
  }

  const changeRole = async (userId: string, role: string) => {
    await adminApi.updateUserRole(userId, role)
    loadAll()
  }

  const changeCaseStatus = async (caseId: string, status: string) => {
    await casesApi.update(caseId, { status })
    loadAll()
  }

  const changePriority = async (caseId: string, priority: string) => {
    await casesApi.update(caseId, { priority })
    loadAll()
  }

  if (authLoading || !user) return null

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="stats-grid stagger">
        {[
          { label: 'Total Cases', value: stats.totalCases || 0, color: 'text-[--olive-primary]' },
          {label: 'Pending', value: stats.pendingCases || 0, color: 'text-[--gold-accent]'},
                    {label: 'In Progress', value: stats.inProgressCases || 0, color: 'text-[--olive-primary]'},
          { label: 'Completed', value: stats.completedCases || 0, color: 'text-[--color-success]' },
          { label: 'Users', value: stats.totalUsers || 0, color: 'text-[--olive-primary]' },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="card stat-card"
          >
            <p className={`stat-value ${s.color}`}>{s.value}</p>
            <p className="stat-label">{s.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Actions */}
      <div className="toolbar">
        <button onClick={() => setShowInvite(true)} className="btn btn-secondary btn-sm">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
          Invite User
        </button>
        <button onClick={() => setShowNewCase(true)} className="btn btn-primary btn-sm">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New Case
        </button>
        <div className="toolbar-search">
          <input type="text" placeholder="Search all cases..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="input" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input" style={{ width: 'auto', paddingRight: '2.5rem' }}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="review">Review</option>
            <option value="completed">Completed</option>
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input" style={{ width: 'auto', paddingRight: '2.5rem' }}>
            <option value="">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid grid-main">
        {/* Cases list */}
        <div>
          <h2 className="text-lg font-bold text-[--charcoal] mb-4">All Cases ({cases.length})</h2>
          <AnimatePresence mode="popLayout">
            {loading ? (
              <div className="grid-cards">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: '8rem' }} />
                ))}
              </div>
            ) : cases.length === 0 ? (
              <p className="text-[--fg-muted] text-center py-8">No cases found</p>
            ) : (
              <div className="grid-cards">
                {cases.map((c) => (
                  <motion.a
                    key={c.id}
                    href={`/dashboard/cases/${c.id}`}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="card hover-lift group cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[--charcoal] font-semibold group-hover:text-[--olive-primary] transition-colors">{c.caseName}</h3>
                        {c.patientName && <p className="text-[--fg-muted] text-xs mt-1">Patient: {c.patientName}</p>}
                      </div>
                      <div className="flex gap-1">
                        {['pending', 'in_progress', 'review', 'completed'].map((s) => (
                          <button
                            key={s}
                            onClick={(e) => { e.preventDefault(); changeCaseStatus(c.id, s) }}
                            className={`badge ${c.status === s ? s === 'pending' ? 'badge-pending' : s === 'in_progress' ? 'badge-in_progress' : s === 'review' ? 'badge-review' : 'badge-completed' : ''} ${c.status !== s ? 'bg-[--bg-sage] text-[--fg-muted] border-transparent hover:border-[--olive-primary]/30' : 'ring-1 ring-[--olive-primary]/50'}`}
                          >
                            {s.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 mt-3 text-[--fg-muted] text-xs">
                      <span className={`badge ${c.priority === 'urgent' ? 'badge-error' : c.priority === 'high' ? 'badge-warning' : c.priority === 'medium' ? 'badge-info' : 'badge-ghost'} cursor-pointer hover:opacity-80`} onClick={() => { const next: Record<string, string> = { urgent: 'high', high: 'medium', medium: 'low', low: 'urgent' }; changePriority(c.id, next[c.priority || 'medium']) }}>{c.priority || 'medium'}</span>
                      <span>{c.files?.length || 0} files</span>
                      <span>by {c.createdByUser?.name || 'Unknown'}</span>
                      <span>·</span>
                      <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                    </div>
                    {(c.modifications || c.needMoreInfo) && (
                      <div className="flex gap-2 mt-2">
                        {c.modifications && <span className="badge badge-warning text-xs">Modifications</span>}
                        {c.needMoreInfo && <span className="badge badge-error text-xs">Need More Info</span>}
                      </div>
                    )}
                    <div className="flex gap-2 mt-2">
                      <button onClick={(e) => { e.preventDefault(); changeCaseStatus(c.id, 'review') }} className="btn btn-ghost btn-xs">Updated by Ortho</button>
                    </div>
                  </motion.a>
                ))}
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Users list */}
        <div>
          <h2 className="text-lg font-bold text-[--charcoal] mb-4">Users ({users.length})</h2>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.id} className="card">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${u.role === 'admin' ? 'bg-[--olive-primary]/20 text-[--olive-primary]' : u.role === 'doctor' ? 'bg-blue-500/20 text-blue-400' : 'bg-[--color-success]/20 text-[--color-success]'}`}>
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[--charcoal] text-sm font-medium truncate">{u.name}</p>
                    <p className="text-[--fg-muted] text-xs truncate">{u.email}</p>
                  </div>
                  <span className={`badge ${u.role === 'admin' ? 'badge-review' : u.role === 'doctor' ? 'badge-in_progress' : 'badge-completed'}`}>
                    {u.role}
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" checked={u.isActive} onChange={(e) => toggleStatus(u.id, e.target.checked)} className="sr-only" />
                    <div className={`w-9 h-5 rounded-full transition-colors ${u.isActive ? 'bg-green-500' : 'bg-slate-300'}`}>
                      <div className={`w-4 h-4 rounded-full bg-white shadow translate-x-0.5 transition-transform ${u.isActive ? 'translate-x-4' : 'translate-x-0.5'}`} style={{ transform: u.isActive ? 'translateX(16px)' : 'translateX(0)' }} />
                    </div>
                  </label>
                </div>
                <div className="flex gap-2 mt-3">
                  {['doctor', 'patient'].map((r) => (
                    <button
                      key={r}
                      onClick={() => changeRole(u.id, r)}
                      className={`text-xs px-2 py-1 rounded capitalize transition-colors ${u.role === r ? 'btn btn-primary btn-sm' : 'text-[--fg-muted] hover:text-[--charcoal] hover:bg-[--bg-sage]'}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <p className="text-[--fg-muted] text-xs mt-2">{u._count?.cases || 0} cases · {new Date(u.createdAt).toLocaleDateString()}</p>
              </div>
            ))}
            {users.length === 0 && <p className="text-[--fg-muted] text-sm text-center py-4">No users yet</p>}
          </div>
        </div>
      </div>

      {/* New case modal */}
      <AnimatePresence>
        {showNewCase && (
          <div className="modal-overlay" onClick={() => setShowNewCase(false)}>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} onClick={(e) => e.stopPropagation()} className="modal">
              <div className="modal-header">
                <h2 className="modal-title">Create Case (Admin)</h2>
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
                    <label className="label">Age</label>
                    <input type="number" value={newCase.patientAge} onChange={(e) => setNewCase({ ...newCase, patientAge: e.target.value })} className="input" />
                  </div>
                </div>
                <div>
                  <label className="label">Notes</label>
                  <textarea rows={2} value={newCase.patientNotes} onChange={(e) => setNewCase({ ...newCase, patientNotes: e.target.value })} className="input resize-none" />
                </div>
                <div className="flex gap-3 justify-end">
                  <button type="button" onClick={() => setShowNewCase(false)} className="btn btn-ghost btn-sm">Cancel</button>
                  <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">{submitting ? 'Creating...' : 'Create Case'}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Invite user modal */}
      <AnimatePresence>
        {showInvite && (
          <div className="modal-overlay" onClick={() => setShowInvite(false)}>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} onClick={(e) => e.stopPropagation()} className="modal">
              <div className="modal-header">
                <h2 className="modal-title">Invite User</h2>
              </div>
              <form onSubmit={handleInvite} className="space-y-4">
                <div>
                  <label className="label">Full Name *</label>
                  <input required value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })} className="input" placeholder="Dr. Jane Doe" />
                </div>
                <div>
                  <label className="label">Email *</label>
                  <input type="email" required value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} className="input" placeholder="doctor@clinic.com" />
                </div>
                <div>
                  <label className="label">Role *</label>
                  <select value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })} className="input">
                    <option value="doctor">Doctor</option>
                    <option value="patient">Patient</option>
                  </select>
                </div>
                <div className="flex gap-3 justify-end">
                  <button type="button" onClick={() => setShowInvite(false)} className="btn btn-ghost btn-sm">Cancel</button>
                  <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">{submitting ? 'Sending...' : 'Send Invite'}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}