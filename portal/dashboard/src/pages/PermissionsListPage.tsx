// PermissionsListPage — /permissions list (FRONTEND-PROMPT §2 + §10).
// Contract: GET /permissions (Laravel paginator, §5.4 keys).
// Real row keys: id, guid, name, guard_name, created_at, updated_at, deleted_at.

import CrudListPage from './CrudListPage'
import { permissionsApi, type PermissionRow } from '../api'

export default function PermissionsListPage() {
  return (
    <CrudListPage<PermissionRow>
      title="Permissions"
      basePath="permission"
      createPath="/add-permission"
      updatePath={(r) => `/update-permission/${r.guid ?? r.id}`}
      detailPath={(r) => `/permission-detail/${r.guid ?? r.id}`}
      listEndpoint={(q) => permissionsApi.list(q)}
      removeEndpoint={(id) => permissionsApi.remove(id)}
      permPrefix="permissions"
      // Q5: permission slugs are defined in application code (406/405 on write).
      readOnly
      columns={[
        // sortKey = backend sortFields whitelist key (permissions.ts §10).
        { key: 'name', header: 'Name', render: (r) => r.name, sortKey: 'name' },
        { key: 'guard', header: 'Guard', render: (r) => r.guard_name, sortKey: 'guard_name' },
        { key: 'created', header: 'Created', render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : ''), sortKey: 'created_at' },
      ]}
      rowTestId={(r) => r.name}
    />
  )
}
