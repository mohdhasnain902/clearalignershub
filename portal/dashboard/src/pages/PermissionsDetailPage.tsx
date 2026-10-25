// PermissionsDetailPage — /permissions/:id detail (FRONTEND-PROMPT §2 + §10).

import CrudDetailPage from './CrudDetailPage'
import { permissionsApi, type PermissionRow } from '../api'

export default function PermissionsDetailPage() {
  return (
    <CrudDetailPage<PermissionRow>
      title="Permission"
      basePath="permission"
      getEndpoint={(id) => permissionsApi.get(id)}
      hiddenKeys={['guid']}
    />
  )
}
