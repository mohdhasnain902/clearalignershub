// TeamsFormPage — shared create / update form for /teams.
// Store: POST /teams/store · Update: POST /teams/update/:id.
// Backend schema: name (required), logo (optional), status (optional 0|1).
// Team.name is NOT unique (duplicates allowed) — no unique check in backend.

import CrudFormPage from './CrudFormPage'
import { teamsApi, type TeamRow } from '../api'
import type { CrudField } from './CrudFormPage'

const FIELDS: CrudField[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'logo', label: 'Logo', type: 'text' },
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 1, label: 'Active' },
      { value: 0, label: 'Inactive' },
    ],
  },
]

export default function TeamsFormPage({ mode }: { mode: 'create' | 'update' }) {
  return (
    <CrudFormPage<TeamRow>
      title="Teams"
      basePath="team"
      mode={mode}
      fields={FIELDS}
      getEndpoint={(id) => teamsApi.get(id)}
      storeEndpoint={(data) => teamsApi.store(data)}
      updateEndpoint={(id, data) => teamsApi.update(id, data)}
    />
  )
}
