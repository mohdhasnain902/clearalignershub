// RolePermissionsPanel — permission matrix for ONE role (extension, 2026-10-20).
//
// Contract (backend/src/routes/roles.ts rolesExtrasRouter):
//   GET /roles/:id/permissions → attached rows (gated `roles-detail`)
//   PUT /roles/:id/permissions { permission_ids: number[] } → full replace,
//        transactional (gated `roles-update`)
// Catalog comes from GET /permissions?per_page=100 (paginated crud list,
// gated `permissions-list`) — NOT crudClient.all(), whose GET /{base}/all
// target does not exist in the backend router (discovered 2026-10-21).
// 80 permissions exist in seed; raise perPage if the catalog ever exceeds 100.
// Save sends the COMPLETE id set (replace semantics) — empty array clears.
// Stale attached ids (permission soft-deleted → absent from catalog) are
// dropped from the selection so a save can't 422 on unknown ids.

import { useEffect, useMemo, useState } from 'react'
import {
  ApiError,
  permissionsApi,
  rolePermissionsApi,
  type PermissionRow,
  type RolePermissionRow,
} from '../api'
import { useToast } from './Toast'

interface Props {
  /** Role id from the URL (numeric id — roles have no guid column). */
  roleId: string
}

/** Set equality ignoring order (dirty check). */
function sameSet(a: Set<number>, b: Set<number>): boolean {
  if (a.size !== b.size) return false
  for (const v of a) if (!b.has(v)) return false
  return true
}

export default function RolePermissionsPanel({ roleId }: Props) {
  const toast = useToast()
  const [catalog, setCatalog] = useState<PermissionRow[] | null>(null)
  const [selected, setSelected] = useState<Set<number> | null>(null)
  const [baseline, setBaseline] = useState<Set<number> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Load catalog + attached set in parallel. `cancelled` guards setState after
  // unmount / role switch (the panel re-runs when roleId changes).
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    ;(async () => {
      try {
        const [pager, attached] = await Promise.all([
          permissionsApi.list({ perPage: 100 }),
          rolePermissionsApi.get(roleId),
        ])
        if (cancelled) return
        const allPerms = pager.data
        const catalogIds = new Set(allPerms.map((p) => p.id))
        // Keep only ids the catalog knows about (see header comment).
        const sel = new Set(attached.map((p: RolePermissionRow) => p.id).filter((id) => catalogIds.has(id)))
        setCatalog(allPerms)
        setSelected(sel)
        setBaseline(new Set(sel))
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiError ? e.message : 'Failed to load permissions')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [roleId])

  // Group by slug resource prefix (cases-store → group "cases").
  const groups = useMemo(() => {
    if (!catalog) return []
    const map = new Map<string, PermissionRow[]>()
    for (const p of catalog) {
      const key = p.name.split('-')[0] ?? 'other'
      const arr = map.get(key)
      if (arr) arr.push(p)
      else map.set(key, [p])
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [catalog])

  const dirty = selected !== null && baseline !== null && !sameSet(selected, baseline)

  const toggle = (permId: number) => {
    setSelected((prev) => {
      if (!prev) return prev
      const next = new Set(prev)
      if (next.has(permId)) next.delete(permId)
      else next.add(permId)
      return next
    })
  }

  const selectAll = () => setSelected(new Set(catalog?.map((p) => p.id) ?? []))
  const selectNone = () => setSelected(new Set())

  const save = async () => {
    if (!selected) return
    setSaving(true)
    try {
      await rolePermissionsApi.replace(roleId, [...selected])
      setBaseline(new Set(selected))
      toast.success('Permissions updated')
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="col-12 col-md-8 col-lg-6 mt-4" data-testid="role-permissions">
        <div className="loader-parent">
          <div className="_loader" />
        </div>
      </div>
    )
  }

  if (error || !catalog || !selected) {
    // Non-fatal: the name/guard form above still works without this panel.
    return (
      <div className="col-12 col-md-8 col-lg-6 mt-4" data-testid="role-permissions">
        <div className="main-title mb-2">Permissions</div>
        <div className="text-danger" data-testid="role-permissions-error">
          {error || 'Failed to load permissions'}
        </div>
      </div>
    )
  }

  return (
    <div className="col-12 col-md-8 col-lg-6 mt-4" data-testid="role-permissions">
      <div className="main-title mb-2">Permissions</div>

      <div className="d-flex gap-2 mb-3">
        <button type="button" className="btn btn-secondary" onClick={selectAll} data-testid="role-permissions-all">
          Select all
        </button>
        <button type="button" className="btn btn-secondary" onClick={selectNone} data-testid="role-permissions-none">
          Clear
        </button>
      </div>

      {groups.map(([resource, perms]) => (
        <div key={resource} className="mb-3" data-testid={`role-perm-group-${resource}`}>
          <h6 className="text-muted mb-1">{resource}</h6>
          <div className="d-flex flex-wrap gap-3">
            {perms.map((p) => (
              <label
                key={p.id}
                className="d-flex align-items-center gap-1"
                style={{ whiteSpace: 'nowrap', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={selected.has(p.id)}
                  onChange={() => toggle(p.id)}
                  data-testid={`role-perm-${p.id}`}
                />
                <span>{p.name}</span>
              </label>
            ))}
          </div>
        </div>
      ))}

      <button
        type="button"
        className="btn btn-primary my-3"
        disabled={!dirty || saving}
        onClick={save}
        data-testid="role-permissions-save"
      >
        {saving ? 'Saving…' : 'Save permissions'}
      </button>
    </div>
  )
}
