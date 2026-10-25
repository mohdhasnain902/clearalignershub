// TeamsDetailPage — /teams/:id detail (FRONTEND-PROMPT §2 + §10).

import CrudDetailPage from './CrudDetailPage'
import { teamsApi, type TeamRow } from '../api'

export default function TeamsDetailPage() {
  return (
    <CrudDetailPage<TeamRow>
      title="Team"
      basePath="team"
      getEndpoint={(id) => teamsApi.get(id)}
      hiddenKeys={['guid']}
      renderers={{
        status: (v) => (Number(v) === 1 ? 'Active' : 'Inactive'),
      }}
    />
  )
}
