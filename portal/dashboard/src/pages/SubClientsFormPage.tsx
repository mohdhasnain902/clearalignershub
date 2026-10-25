// SubClientsFormPage — shared create / update form for /sub-clients.
// Store: POST /sub-clients/store · Update: POST /sub-clients/update/:id.
// Backend schema: name (required), client_id (required positive int),
// status (optional 0|1). Row shape was NOT captured in recon (gap) —
// modeled on Team group + schema columns.

import CrudFormPage from './CrudFormPage'
import { subClientsApi, type SubClientRow } from '../api'
import type { CrudField } from './CrudFormPage'

const FIELDS: CrudField[] = [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'client_id', label: 'Client Id', type: 'number', required: true },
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

export default function SubClientsFormPage({ mode }: { mode: 'create' | 'update' }) {
  return (
    <CrudFormPage<SubClientRow>
      title="Sub Clients"
      basePath="sub-client"
      mode={mode}
      fields={FIELDS}
      getEndpoint={(id) => subClientsApi.get(id)}
      storeEndpoint={(data) => subClientsApi.store(data)}
      updateEndpoint={(id, data) => subClientsApi.update(id, data)}
    />
  )
}
