// TeamsListPage — /teams list (FRONTEND-PROMPT §2 + §10).
// Contract: GET /teams (Laravel paginator, §5.4 keys — no deleted_at exposed).
// Real row keys: id, guid, name, logo, created_by, status, created_at, updated_at.

import CrudListPage from './CrudListPage'
import { teamsApi, type TeamRow } from '../api'

export default function TeamsListPage() {
  return (
    <CrudListPage<TeamRow>
      title="Teams"
      basePath="team"
      createPath="/create-team"
      updatePath={(r) => `/update-team/${r.guid ?? r.id}`}
      detailPath={(r) => `/team-detail/${r.guid ?? r.id}`}
      listEndpoint={(q) => teamsApi.list(q)}
      removeEndpoint={(id) => teamsApi.remove(id)}
      permPrefix="teams"
      columns={[
        // sortKey = backend sortFields whitelist key (teams.ts §10).
        { key: 'name', header: 'Name', render: (r) => r.name, sortKey: 'name' },
        { key: 'status', header: 'Status', render: (r) => (r.status === 1 ? 'Active' : 'Inactive'), sortKey: 'status' },
        { key: 'created', header: 'Created', render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : ''), sortKey: 'created_at' },
      ]}
      rowTestId={(r) => r.name}
    />
  )
}
