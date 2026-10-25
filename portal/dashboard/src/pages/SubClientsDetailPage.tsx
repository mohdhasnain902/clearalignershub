// SubClientsDetailPage — /sub-clients/:id detail (FRONTEND-PROMPT §2 + §10).

import CrudDetailPage from './CrudDetailPage'
import { subClientsApi, type SubClientRow } from '../api'

export default function SubClientsDetailPage() {
  return (
    <CrudDetailPage<SubClientRow>
      title="Sub Client"
      basePath="sub-client"
      getEndpoint={(id) => subClientsApi.get(id)}
      hiddenKeys={['guid']}
      renderers={{
        status: (v) => (Number(v) === 1 ? 'Active' : 'Inactive'),
      }}
    />
  )
}
