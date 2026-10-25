// SubClientsListPage — /sub-clients list (FRONTEND-PROMPT §2 + §10).
// Contract: GET /sub-clients (Laravel paginator).
// Real row keys: id, guid, name, client_id, status, created_by, created_at, updated_at.

import CrudListPage from './CrudListPage'
import { subClientsApi, type SubClientRow } from '../api'

export default function SubClientsListPage() {
  return (
    <CrudListPage<SubClientRow>
      title="Sub Clients"
      basePath="sub-client"
      createPath="/create-sub-client"
      updatePath={(r) => `/update-sub-client/${r.guid ?? r.id}`}
      detailPath={(r) => `/sub-client-detail/${r.guid ?? r.id}`}
      listEndpoint={(q) => subClientsApi.list(q)}
      removeEndpoint={(id) => subClientsApi.remove(id)}
      permPrefix="sub-client"
      columns={[
        // sortKey = backend sortFields whitelist key (subClients.ts §10).
        { key: 'name', header: 'Name', render: (r) => r.name, sortKey: 'name' },
        { key: 'client', header: 'Client Id', render: (r) => r.client_id, sortKey: 'client_id' },
        { key: 'status', header: 'Status', render: (r) => (r.status === 1 ? 'Active' : 'Inactive'), sortKey: 'status' },
        { key: 'created', header: 'Created', render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : ''), sortKey: 'created_at' },
      ]}
      rowTestId={(r) => r.name}
    />
  )
}
