// RolesFormPage — shared create / update form for /roles.
// Store: POST /roles/store · Update: POST /roles/update/:id.
// Backend schema: name (required), guard_name (optional, defaults "web").
//
// Update mode additionally renders RolePermissionsPanel (extension 2026-10-20):
// GET/PUT /roles/:id/permissions replaces the full attached set. Roles have no
// guid column — the URL segment (`:guid` route) carries the numeric id, which
// rolesCrudApi passes straight through (backend roles.ts uses Number()).

import { useParams } from 'react-router-dom'
import CrudFormPage from './CrudFormPage'
import RolePermissionsPanel from '../components/RolePermissionsPanel'
import { rolesCrudApi, type RoleCrudRow } from '../api'
import type { CrudField } from './CrudFormPage'

const FIELDS: CrudField[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'guard_name', label: 'Guard Name', type: 'text', placeholder: 'web' },
]

export default function RolesFormPage({ mode }: { mode: 'create' | 'update' }) {
  // Route is /update-role/:guid — accept both segment names (same fix as the
  // other form pages; see docs/regression-guid-param-vs-useparams-id.md).
  const { id: idParam, guid } = useParams<{ id?: string; guid?: string }>()
  const roleId = idParam ?? guid

  return (
    <CrudFormPage<RoleCrudRow>
      title="Roles"
      basePath="role"
      mode={mode}
      fields={FIELDS}
      getEndpoint={(id) => rolesCrudApi.get(id)}
      storeEndpoint={(data) => rolesCrudApi.store(data)}
      updateEndpoint={(id, data) => rolesCrudApi.update(id, data)}
      extra={mode === 'update' && roleId ? <RolePermissionsPanel roleId={roleId} /> : undefined}
    />
  )
}
