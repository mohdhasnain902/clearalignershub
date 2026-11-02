// UsersListPage — /users list (FRONTEND-PROMPT §2 + §10).
// Contract: GET /users (Laravel paginator, reduced snake_case rows).

import CrudListPage from './CrudListPage'
import { usersCrudApi, type UserCrudRow } from '../api'

export default function UsersListPage() {
  return (
    <CrudListPage<UserCrudRow>
      title="Users"
      basePath="user"
      createPath="/create-user"
      updatePath={(r) => `/edit-user/${r.guid ?? r.id}`}
      detailPath={(r) => `/user-detail/${r.guid ?? r.id}`}
      listEndpoint={(q) => usersCrudApi.list(q)}
      removeEndpoint={(id) => usersCrudApi.remove(id)}
      permPrefix="users"
      columns={[
        // §10 sortable: Name → first_name, Email → email (whitelisted in
        // routes/users.ts SORT). Username/Role were never recon-noted as
        // sortable → static headers.
        { key: 'name', header: 'Name', render: (r) => `${r.first_name} ${r.last_name}`, sortKey: 'first_name' },
        { key: 'email', header: 'Email', render: (r) => r.email, sortKey: 'email' },
        { key: 'username', header: 'Username', render: (r) => r.username },
        { key: 'role', header: 'Role', render: (r) => r.role_name ?? '—' },
      ]}
    />
  )
}
