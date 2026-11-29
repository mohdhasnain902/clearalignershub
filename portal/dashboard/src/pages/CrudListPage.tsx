// CrudListPage — shared Laravel-paginator list shell for the 5 CRUD factory
// groups (permissions / teams / sub-clients / users / roles).
//
// Contract (backend/src/lib/crud.ts): GET /{base}?paginate=yes&current_page=N
// &per_page=N → LaravelPaginator<Row>. Real HTTP DELETE /{base}/:id.
// Column/action wiring is injected via props so each group stays declarative.
// RBAC (2026-10-25): pass `permPrefix` → View/Edit/Delete/Create gated on
// {prefix}-detail/-update/-delete/-store (seed slugs). Row click → detail
// when the user holds {prefix}-detail. Omit permPrefix = ungated (legacy).

import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, type CrudRow, type LaravelPaginator } from '../api'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/ConfirmDialog'
import { useAuth } from '../context/AuthContext'
import { SortHeader, nextSort, type SortState } from '../components/SortHeader'

const PAGE_SIZES = [5, 10, 20, 50, 100] as const

export interface CrudListColumn<Row extends CrudRow> {
  key: string
  header: string
  render: (row: Row) => ReactNode
  /** When set, the header is clickable → sort_by=<sortKey> (§10 sortable headers). */
  sortKey?: string
}

/** Query the shell builds — mirrors what the backend list routes accept.
 *  Index signature required: callers pass this straight into crudListQuery(),
 *  whose param type is `Record<string, string|number|undefined>`-intersected. */
interface CrudListQuery {
  page: number
  perPage: number
  search?: string
  sort_by?: string
  order?: 'asc' | 'desc'
  [key: string]: string | number | undefined
}

interface CrudListPageProps<Row extends CrudRow> {
  title: string
  basePath: string
  listEndpoint: (q: CrudListQuery) => Promise<LaravelPaginator<Row>>
  removeEndpoint: (id: number | string) => Promise<void>
  columns: CrudListColumn<Row>[]
  canCreate?: boolean
  rowTestId?: (row: Row) => string
  /** Exact App.tsx route for the create form (e.g. /create-user, /add-role). */
  createPath: string
  /** Exact App.tsx route for the update form (e.g. /edit-user/:guid). */
  updatePath: (row: Row) => string
  /** Exact App.tsx route for the detail page (e.g. /user-detail/:guid). */
  detailPath: (row: Row) => string
  /**
   * RBAC slug prefix — gates Create on `{prefix}-store`, View + row-click on
   * `{prefix}-detail`, Edit on `{prefix}-update`, Delete on `{prefix}-delete`.
   * Omit = ungated (legacy behaviour).
   */
  permPrefix?: string
  /**
   * Slugs are code-defined: the backend refuses permission writes (405), so
   * the Permissions screen hides Create/Edit/Delete instead of offering
   * actions that can only fail.
   */
  readOnly?: boolean
}

export default function CrudListPage<Row extends CrudRow>({
  title,
  basePath,
  listEndpoint,
  removeEndpoint,
  columns,
  canCreate = true,
  rowTestId,
  createPath,
  updatePath,
  detailPath,
  permPrefix,
  readOnly = false,
}: CrudListPageProps<Row>) {
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState<number>(10)
  const [pager, setPager] = useState<LaravelPaginator<Row> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  // §10: search box (applied via Filter button, page resets to 1) + sortable
  // headers (sortKey columns toggle asc → desc → unsorted).
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortState>(null)
  const toast = useToast()
  const { confirm } = useConfirm()
  const { has } = useAuth()
  const navigate = useNavigate()

  // RBAC gates — permPrefix omitted → always true (legacy).
  const canView = !permPrefix || has(`${permPrefix}-detail`)
  const canEdit = !readOnly && (!permPrefix || has(`${permPrefix}-update`))
  const canDelete = !readOnly && (!permPrefix || has(`${permPrefix}-delete`))
  const showCreate = !readOnly && canCreate && (!permPrefix || has(`${permPrefix}-store`))

  // Row click → detail. Bail when the click landed on a real control (View/
  // Edit/Delete) so those keep their own handlers — no double-handling.
  const openRow = (r: Row, e: MouseEvent<HTMLTableRowElement>) => {
    if (!canView) return
    if ((e.target as HTMLElement).closest('a,button,select,input,label')) return
    navigate(detailPath(r))
  }

  const fetchList = useCallback(
    async (p: number, pp: number) => {
      setLoading(true)
      setError('')
      try {
        const res = await listEndpoint({
          page: p,
          perPage: pp,
          search: search || undefined,
          sort_by: sort?.key,
          order: sort?.dir,
        })
        setPager(res)
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : `Failed to load ${title.toLowerCase()}`
        setError(msg)
        toast.error(msg)
      } finally {
        setLoading(false)
      }
    },
    [listEndpoint, title, toast, search, sort],
  )

  useEffect(() => {
    fetchList(page, perPage)
  }, [page, perPage, fetchList])

  const onFilter = () => {
    setPage(1) // new query → back to page 1 (sort/search don't page-shift)
    setSearch(searchInput.trim())
  }

  const onSort = (key: string) => {
    setPage(1) // new query → back to page 1 (sort/search don't page-shift)
    setSort((prev) => nextSort(prev, key))
  }

  const onDelete = async (row: Row) => {
    const label = row.name ?? row.email ?? `#${row.id}`
    if (!(await confirm(`Delete "${label}"?`))) return
    setDeletingId(row.id)
    try {
      await removeEndpoint(row.id)
      toast.success('Deleted')
      fetchList(page, perPage)
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Delete failed')
    } finally {
      setDeletingId(null)
    }
  }

  const rows = pager?.data ?? []
  const total = pager?.total ?? 0
  const lastPage = pager?.last_page ?? 1
  const actionCols = columns.length + 2 // + Actions + Id

  return (
    <div className="users-wrapper">
      {loading && (
        <div className="loader-parent">
          <div className="_loader" />
        </div>
      )}

      <div className="d-flex my-3 justify-content-between align-items-center">
        <div className="main-title mb-0">{title}</div>
        <div className="d-flex gap-2 align-items-center">
          {showCreate && (
            <Link to={createPath} className="btn btn-primary" data-testid={`${basePath}-create`}>
              Create {title.replace(/s$/, '')}
            </Link>
          )}
        </div>
      </div>

      {/* §10 search box + Filter button (applies on Filter/Enter, not per keystroke). */}
      <div className="d-flex gap-2 align-items-center my-3" data-testid={`${basePath}-toolbar`}>
        <input
          type="text"
          className="input"
          placeholder="Search"
          aria-label={`Search ${title.toLowerCase()}`}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onFilter()
          }}
          data-testid={`${basePath}-search`}
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onFilter}
          data-testid={`${basePath}-filter`}
        >
          Filter
        </button>
        {search && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setSearchInput('')
              setPage(1)
              setSearch('')
            }}
            data-testid={`${basePath}-search-clear`}
          >
            Clear
          </button>
        )}
      </div>

      {error && !loading && <div className="alert alert-danger">{error}</div>}

      <div className="table-responsive">
        <table className="table table-bordered" data-testid={`${basePath}-table`}>
          <thead>
            <tr>
              <th>
                <SortHeader label="Id" sortKey="id" active={sort} onSort={onSort} testId={`${basePath}-sort-id`} />
              </th>
              {columns.map((c) => (
                <th key={c.key}>
                  {c.sortKey ? (
                    <SortHeader
                      label={c.header}
                      sortKey={c.sortKey}
                      active={sort}
                      onSort={onSort}
                      testId={`${basePath}-sort-${c.sortKey}`}
                    />
                  ) : (
                    c.header
                  )}
                </th>
              ))}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan={actionCols} className="text-center">
                  No records found
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const rid = rowTestId?.(r) ?? String(r.id)
              return (
                <tr
                  key={r.id}
                  data-testid={`${basePath}-row-${rid}`}
                  onClick={(e) => openRow(r, e)}
                  style={canView ? { cursor: 'pointer' } : undefined}
                >
                  <td>{r.id}</td>
                  {columns.map((c) => (
                    <td key={c.key}>{c.render(r)}</td>
                  ))}
                  <td>
                    <div className="icons__parent">
                      {canView && (
                        <Link
                          title={`View ${title.replace(/s$/, '')}`}
                          className="btn btn-ghost btn-sm"
                          to={detailPath(r)}
                          data-testid={`${basePath}-view-${rid}`}
                        >
                          View
                        </Link>
                      )}
                      {canEdit && (
                        <Link
                          title={`Edit ${title.replace(/s$/, '')}`}
                          className="btn btn-secondary btn-sm"
                          to={updatePath(r)}
                          data-testid={`${basePath}-edit-${rid}`}
                        >
                          Edit
                        </Link>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={deletingId === r.id}
                          onClick={() => onDelete(r)}
                          data-testid={`${basePath}-delete-${rid}`}
                        >
                          {deletingId === r.id ? '…' : 'Delete'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* §1 paginator — BELOW the data table (user decision 2026-10-18). rpp nowrap + footer wrap keep the label single-line at 1280 (UI-review fix 2026-10-19). */}
      <div className="d-flex flex-wrap justify-content-between align-items-center my-3">
        <div className="d-flex align-items-center gap-2">
          <label className="whitespace-nowrap" htmlFor={`${basePath}-per-page`}>Rows per page</label>
          <select
            id={`${basePath}-per-page`}
            className="input"
            value={perPage}
            onChange={(e) => {
              setPerPage(Number(e.target.value))
              setPage(1)
            }}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            data-testid={`${basePath}-prev`}
          >
            Prev
          </button>
          <span data-testid={`${basePath}-page-info`}>
            Page {page} of {lastPage} ({total} total)
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
            data-testid={`${basePath}-next`}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}

