// RolesListPage — /roles list (FRONTEND-PROMPT §2 + §10).
// Contract: GET /roles (Laravel paginator, §5.4 roleJson keys).
// Real row keys: id, guid, name, guard_name, created_at, updated_at, deleted_at.
// Top-level `role` string quirk (§5.4) is carried in the envelope but not
// rendered here (§5.4 note: missing slugs → "").

import CrudListPage from './CrudListPage'
import { rolesCrudApi, type RoleCrudRow } from '../api'

export default function RolesListPage() {
  return (
    <CrudListPage<RoleCrudRow>
      title="Roles"
      basePath="role"
      createPath="/add-role"
      updatePath={(r) => `/update-role/${r.guid ?? r.id}`}
      detailPath={(r) => `/role-detail/${r.guid ?? r.id}`}
      listEndpoint={(q) => rolesCrudApi.list(q)}
      removeEndpoint={(id) => rolesCrudApi.remove(id)}
      permPrefix="roles"
      columns={[
        // sortKey = backend sortFields whitelist key (roles.ts §10).
        { key: 'name', header: 'Name', render: (r) => r.name, sortKey: 'name' },
        { key: 'guard', header: 'Guard', render: (r) => r.guard_name, sortKey: 'guard_name' },
        { key: 'case_scope', header: 'Case visibility', render: (r) => r.case_scope ?? '—' },
        { key: 'created', header: 'Created', render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : ''), sortKey: 'created_at' },
      ]}
      rowTestId={(r) => r.name}
    />
  )
}
