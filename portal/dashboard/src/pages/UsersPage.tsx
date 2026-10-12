import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { usersApi, rolesApi } from '../api'
import { motion } from 'framer-motion'

export default function UsersPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState<any[]>([])
  const [roles, setRoles] = useState<any[]>([])
  const [perms, setPerms] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState({ email: '', password: '', name: '', monthlyTarget: 0, mobileNumber: '', roleName: 'client', permissions: [] as string[] })

  const load = async () => {
    try {
      setLoading(true)
      const [usersData, rolesData, permsData] = await Promise.all([
        usersApi.list(),
        rolesApi.list(),
        rolesApi.listPermissions(),
      ])
      setUsers(usersData)
      setRoles(rolesData)
      setPerms(permsData)
    } catch {
      setError('Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const togglePerm = (code: string) => {
    setForm(prev => ({
      ...prev,
      permissions: prev.permissions.includes(code)
        ? prev.permissions.filter(p => p !== code)
        : [...prev.permissions, code]
    }))
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      await usersApi.create(form)
      setSuccess('User created')
      setShowModal(false)
      setForm({ email: '', password: '', name: '', monthlyTarget: 0, mobileNumber: '', roleName: 'client', permissions: [] })
      load()
    } catch (err: any) {
      setError(err.message || 'Failed to create user')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this user?')) return
    try {
      await usersApi.delete(id)
      load()
    } catch (err: any) {
      setError(err.message || 'Failed to delete')
    }
  }

  const handleToggle = async (id: string, isActive: boolean) => {
    try {
      await usersApi.update(id, { isActive })
      load()
    } catch (err: any) {
      setError(err.message || 'Failed to update')
    }
  }

  if (!user) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display text-[--charcoal]">Users</h1>
        <button onClick={() => setShowModal(true)} className="btn btn-primary btn-sm">+ New User</button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {loading ? (
        <div className="grid-cards">{[...Array(4)].map((_, i) => <div key={i} className="skeleton" style={{ height: '6rem' }} />)}</div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[--bg-sage]">
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Name</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Email</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Role</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Target</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Status</th>
                <th className="text-right py-3 px-4 text-[--fg-muted] font-mono text-xs">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[--bg-sage]/50 hover:bg-[--bg-sage]/30 transition-colors">
                  <td className="py-3 px-4 text-[--charcoal] font-medium">{u.name}</td>
                  <td className="py-3 px-4 text-[--fg-muted]">{u.email}</td>
                  <td className="py-3 px-4"><span className="badge badge-review capitalize">{u.role}</span></td>
                  <td className="py-3 px-4 text-[--fg-muted]">{u.monthlyTarget || 0}</td>
                  <td className="py-3 px-4">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" checked={u.isActive !== false} onChange={(e) => handleToggle(u.id, e.target.checked)} className="sr-only" />
                      <div className={`w-9 h-5 rounded-full transition-colors ${u.isActive !== false ? 'bg-green-500' : 'bg-slate-300'}`} />
                    </label>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button onClick={() => handleDelete(u.id)} className="text-[--olive-primary] hover:text-[--olive-dark] text-xs font-mono">Delete</button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-[--fg-muted]">No users</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* New User Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} onClick={(e) => e.stopPropagation()} className="modal" style={{ maxWidth: '700px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Create User</h2>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Name *</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" placeholder="Full name" />
                </div>
                <div>
                  <label className="label">Email *</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" placeholder="email@example.com" />
                </div>
              </div>
              <div>
                <label className="label">Password *</label>
                <input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" placeholder="Min 6 chars" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Monthly Target</label>
                  <input type="number" value={form.monthlyTarget} onChange={(e) => setForm({ ...form, monthlyTarget: parseInt(e.target.value) || 0 })} className="input" />
                </div>
                <div>
                  <label className="label">Mobile</label>
                  <input value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className="input" placeholder="+92..." />
                </div>
              </div>
              <div>
                <label className="label">Role</label>
                <select value={form.roleName} onChange={(e) => setForm({ ...form, roleName: e.target.value })} className="input">
                  {roles.map((r: any) => (
                    <option key={r.name} value={r.name}>{r.name}</option>
                  ))}
                </select>
              </div>
              {/* Permissions grid — 3 columns like screenshot */}
              <div>
                <label className="label">Permissions</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[40vh] overflow-y-auto border border-[--bg-sage] rounded-lg p-3">
                  {perms.map((p: any) => (
                    <label key={p.code} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-[--bg-sage]/50 px-2 py-1 rounded">
                      <input
                        type="checkbox"
                        checked={form.permissions.includes(p.code)}
                        onChange={() => togglePerm(p.code)}
                        className="accent-[--olive-primary]"
                      />
                      <span className="font-mono text-xs">{p.code}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 justify-end">
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-ghost btn-sm">Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Create</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  )
}