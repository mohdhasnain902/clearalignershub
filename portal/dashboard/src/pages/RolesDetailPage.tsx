// RolesDetailPage — /roles/:id detail (FRONTEND-PROMPT §2 + §10).
// §5.4 quirk: no :name/permissions pivot route exists for roles (documented
// in frontend-context.md). The 2026-10-20 extension added GET /roles/:id/permissions
// (by numeric id); the checkbox matrix UI lives on RolesFormPage update mode.

import CrudDetailPage from './CrudDetailPage'
import { rolesCrudApi, type RoleCrudRow } from '../api'

export default function RolesDetailPage() {
  return (
    <CrudDetailPage<RoleCrudRow>
      title="Role"
      basePath="role"
      getEndpoint={(id) => rolesCrudApi.get(id)}
      hiddenKeys={['guid']}
    />
  )
}
