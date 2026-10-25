// UsersDetailPage — /users/:id detail (FRONTEND-PROMPT §2 + §10).
// Contract: GET /users/:id → full §5.3 object + counts + roles[] + permissions[]
// (users.ts). Custom renderers for the nested role/team arrays + permission slugs.

import CrudDetailPage from './CrudDetailPage'
import { usersCrudApi, type UserCrudRow } from '../api'

export default function UsersDetailPage() {
  return (
    <CrudDetailPage<UserCrudRow>
      title="User"
      basePath="user"
      getEndpoint={(id) => usersCrudApi.get(id)}
      hiddenKeys={['guid']}
      renderers={{
        status: (v) => (Number(v) === 1 ? 'Active' : 'Inactive'),
        profile_pic: (v) => (v ? String(v) : ''),
        roles: (v) => {
          const arr = (v ?? []) as { id: number; name: string }[]
          return arr.length ? arr.map((r) => `${r.id}: ${r.name}`).join(', ') : ''
        },
        teams: (v) => {
          const arr = (v ?? []) as { id: number; name: string }[]
          return arr.length ? arr.map((t) => `${t.id}: ${t.name}`).join(', ') : ''
        },
        permissions: (v) => {
          const arr = (v ?? []) as string[]
          return arr.length ? arr.join(', ') : ''
        },
      }}
    />
  )
}
