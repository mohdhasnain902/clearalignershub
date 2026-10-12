import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { rolesApi } from '../api'
import { motion } from 'framer-motion'

export default function RolesPage() {
  const { user } = useAuth()
  const [roles, setRoles] = useState<any[]>([])
  const [perms, setPerms] = useState<any[]>([])
  const [selectedRole, setSelectedRole] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')

  const load = async () => {
    try {
      setLoading(true)
      const [rolesData, permsData] = await Promise.all([
        rolesApi.list(),
        rolesApi.listPermissions(),
      ])
      setRoles(rolesData)
      setPerms(permsData)
      if (rolesData.length > 0) setSelectedRole(rolesData[0].name)
    } catch {
      setMsg('Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const togglePerm = async (code: string, checked: boolean) => {
    try {
      if (checked) {
        await rolesApi.assignPermission(selectedRole, code)
      } else {
        await rolesApi.removePermission(selectedRole, code)
      }
      setMsg(checked ? 'Permission added' : 'Permission removed')
      load()
    } catch (err: any) {
      setMsg(err.message || 'Failed')
    }
  }

  if (!user) return null

  const rolePerms = roles.find((r: any) => r.name === selectedRole)?.rolePerms || []
  const rolePermCodes = new Set(rolePerms.map((rp: any) => rp.permission.code))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-display text-[--charcoal]">Roles & Permissions</h1>
      {msg && <div className="alert alert-success">{msg}</div>}

      {loading ? (
        <div className="skeleton" style={{ height: '20rem' }} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Role list */}
          <div className="card space-y-1">
            {roles.map((r: any) => (
              <button
                key={r.name}
                onClick={() => setSelectedRole(r.name)}
                className={`w-full text-left px-4 py-3 rounded-lg text-sm font-mono transition-colors ${
                  selectedRole === r.name
                    ? 'bg-[--olive-primary]/10 text-[--olive-primary] border-l-2 border-[--olive-primary]'
                    : 'text-[--fg-muted] hover:bg-[--bg-sage]'
                }`}
              >
                <span className="font-bold">{r.name}</span>
                <span className="block text-xs opacity-60">{r._count?.rolePerms || 0} perms</span>
              </button>
            ))}
          </div>

          {/* Permissions grid */}
          <div className="lg:col-span-3 card">
            <h2 className="text-sm font-bold text-[--charcoal] mb-4 capitalize">{selectedRole} — Permissions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-[60vh] overflow-y-auto">
              {perms.map((p: any) => (
                <label key={p.code} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-[--bg-sage]/50 px-2 py-1 rounded">
                  <input
                    type="checkbox"
                    checked={rolePermCodes.has(p.code)}
                    onChange={(e) => togglePerm(p.code, e.target.checked)}
                    className="accent-[--olive-primary]"
                  />
                  <span className="font-mono text-xs">{p.code}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="mt-6">
        <button onClick={() => window.location.href = '/dashboard/users'} className="btn btn-primary btn-sm">
          + Create User
        </button>
      </div>
    </div>
  )
}