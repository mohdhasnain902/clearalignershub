// CrudDetailPage — shared detail shell for the 5 CRUD factory groups.
//
// Contract: GET /{base}/:id → single snake_case row. All keys rendered as a
// key/value table (no column guessing). Actions: Edit → /{base}-update/:guid ·
// Back → /{base}s.

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, type CrudRow } from '../api'
import { useToast } from '../components/Toast'

interface CrudDetailPageProps<Row extends CrudRow> {
  title: string
  basePath: string
  getEndpoint: (id: string) => Promise<Row>
  /** Optional: hide noisy keys from the auto-rendered table. */
  hiddenKeys?: string[]
  /** Optional: custom renderers for specific keys (e.g. arrays, booleans). */
  renderers?: Record<string, (value: unknown, row: Row) => ReactNode>
}

export default function CrudDetailPage<Row extends CrudRow>({
  title,
  basePath,
  getEndpoint,
  hiddenKeys = [],
  renderers = {},
}: CrudDetailPageProps<Row>) {
  // Routes mount :guid (§1 "IDs in URLs") — accept both segment names.
  const { id: idParam, guid } = useParams<{ id?: string; guid?: string }>()
  const id = idParam ?? guid
  const [row, setRow] = useState<Row | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const toast = useToast()

  const fetchDetail = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError('')
    try {
      const res = await getEndpoint(id)
      setRow(res)
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : `Failed to load ${title.toLowerCase()}`
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [id, getEndpoint, title, toast])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  if (loading) {
    return (
      <div className="users-wrapper">
        <div className="loader-parent">
          <div className="_loader" />
        </div>
      </div>
    )
  }

  if (error || !row) {
    return (
      <div className="users-wrapper">
        <div className="alert alert-danger">{error || 'Not found'}</div>
        <Link to={`/${basePath}s`} className="btn btn-secondary">
          Back
        </Link>
      </div>
    )
  }

  const hidden = new Set(hiddenKeys)
  const keys = Object.keys(row).filter((k) => !hidden.has(k))

  return (
    <div className="users-wrapper">
      <div className="d-flex my-3 justify-content-between align-items-center">
        <div className="main-title mb-0" data-testid={`${basePath}-detail-title`}>
          {title} Detail
        </div>
        <div className="d-flex gap-2">
          <Link
            to={`/${basePath}-update/${row.guid ?? row.id}`}
            className="btn btn-primary"
            data-testid={`${basePath}-detail-edit`}
          >
            Edit
          </Link>
          <Link to={`/${basePath}s`} className="btn btn-secondary" data-testid={`${basePath}-detail-back`}>
            Back
          </Link>
        </div>
      </div>

      <table className="table table-bordered" data-testid={`${basePath}-detail-table`}>
        <tbody>
          {keys.map((k) => {
            const v = (row as Record<string, unknown>)[k]
            const custom = renderers[k]
            return (
              <tr key={k}>
                <td style={{ width: '30%', fontWeight: 600 }}>{k}</td>
                <td>{custom ? custom(v, row) : v === null || v === undefined ? '' : String(v)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
