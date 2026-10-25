// PermissionsFormPage — shared create / update form for /permissions.
// Store: POST /permissions/store · Update: POST /permissions/update/:id.
// Backend schema: name (required), guard_name (optional, defaults "web").

import CrudFormPage from './CrudFormPage'
import { permissionsApi, type PermissionRow } from '../api'
import type { CrudField } from './CrudFormPage'

const FIELDS: CrudField[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'guard_name', label: 'Guard Name', type: 'text', placeholder: 'web' },
]

export default function PermissionsFormPage({ mode }: { mode: 'create' | 'update' }) {
  return (
    <CrudFormPage<PermissionRow>
      title="Permissions"
      basePath="permission"
      mode={mode}
      fields={FIELDS}
      getEndpoint={(id) => permissionsApi.get(id)}
      storeEndpoint={(data) => permissionsApi.store(data)}
      updateEndpoint={(id, data) => permissionsApi.update(id, data)}
    />
  )
}
