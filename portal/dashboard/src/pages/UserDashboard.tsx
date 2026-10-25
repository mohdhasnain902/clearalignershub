import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { dashboardApi, statusCount, userCount, SessionUser } from '../api'

// ---------------------------------------------------------------------------
// §5 Dashboard — tile board (blueprint §7.6). Pure divs, no headings/table.
// Each tile: verbatim MAP_TILE label (spaces preserved via white-space:pre),
// link /cases/N (All cases → /cases/), count from GET /admin/dashboard
// (cases_N_count / cases_count), share = count/total*100 (2 decimals),
// icon "go" when share ≥ 50% else "Oo". No tiles for statuses 5, 17, 18.
// Role visibility per blueprint §7.6 "Visible to roles"; D1: tiles 15/19
// are super_admin only (replaces the CAaligner@cco username check).
// ---------------------------------------------------------------------------

/** Blueprint "(post group)" rows: 9, 10, 12, 13, 14, 16. */
const POST_GROUP = ['super_admin', 'case_submission', 'post_processing', 'client', 'sub_client']

interface TileDef {
  /** status id for /cases/:casestatus and cases_N_count; null = All cases. */
  id: number | null
  /** MAP_TILE label verbatim — leading/trailing spaces are load-bearing (§5). */
  label: string
  /** null = unguarded (all roles); otherwise user must hold one of these. */
  roles: string[] | null
}

// Order = blueprint §7.6 table order, byte-verified against docs/CASESPORTAL-BLUEPRINT.md.
const TILES: TileDef[] = [
  { id: null, label: ' All cases ', roles: ['super_admin', 'case_submission'] },
  { id: 1, label: 'New Cases ', roles: null },
  { id: 2, label: 'In Planning ', roles: ['super_admin', 'client', 'sub_client', 'case_submission'] },
  { id: 3, label: 'In Quality Check ', roles: ['super_admin', 'case_submission', 'quality_check', 'treatment_planner'] },
  { id: 6, label: 'QC Rejected  ', roles: ['super_admin', 'treatment_planner', 'quality_check'] },
  { id: 4, label: 'On Hold ', roles: ['super_admin', 'case_submission', 'treatment_planner', 'client', 'sub_client'] },
  { id: 7, label: 'Pending Ortho Check', roles: ['super_admin', 'case_submission', 'quality_check', 'client', 'sub_client'] },
  { id: 8, label: 'Need Case modifications ', roles: ['super_admin', 'case_submission', 'treatment_planner', 'quality_check', 'client', 'sub_client'] },
  { id: 11, label: 'Step-Files Ready', roles: POST_GROUP },
  { id: 10, label: 'Pending Container files', roles: POST_GROUP },
  { id: 15, label: 'Approved Plan', roles: ['super_admin'] },
  { id: 19, label: 'Canceled Case', roles: ['super_admin'] },
  { id: 12, label: 'Container Files Ready', roles: POST_GROUP },
  { id: 16, label: 'Direct printing files ready', roles: POST_GROUP },
  { id: 9, label: 'Pending Step files', roles: POST_GROUP },
  { id: 13, label: 'Need Stl File Modification', roles: POST_GROUP },
  { id: 14, label: 'Need Container File Modifications', roles: POST_GROUP },
]

/** A tile shows when unguarded or when the user's roles[] intersects the list. */
function visible(tile: TileDef, roles: string[]): boolean {
  if (tile.roles === null) return true
  return roles.some((r) => tile.roles!.includes(r))
}

export default function UserDashboard() {
  const { user, loading: authLoading } = useAuth()
  // §5 feed: GET /admin/dashboard; session user is the fallback until it lands.
  const [feed, setFeed] = useState<SessionUser | null>(null)

  useEffect(() => {
    if (authLoading || !user) return
    dashboardApi
      .get()
      .then(setFeed)
      .catch(() => setFeed(null)) // counts fall back to the bootstrap payload
  }, [user, authLoading])

  if (authLoading || !user) return null

  // Counts: fresh feed when available, else the bootstrap session payload.
  const counts: SessionUser = feed ?? user
  const total = userCount(counts, 'cases_count')

  const shown = TILES.filter((t) => visible(t, user.roles))

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
      {shown.map((tile) => {
        const count = tile.id === null ? total : statusCount(counts, tile.id)
        // Share guard: empty board → 0.00% (no NaN% when cases_count = 0).
        const pct = total > 0 ? (count / total) * 100 : 0
        const share = pct.toFixed(2) + '%'
        const icon = pct >= 50 ? 'go' : 'Oo'
        return (
          <Link
            key={tile.label}
            to={tile.id === null ? '/cases/' : `/cases/${tile.id}`}
            className="card hover-lift cursor-pointer group flex flex-col gap-3 p-6 min-h-[9.5rem]"
            data-testid={tile.id === null ? 'tile-all' : `tile-${tile.id}`}
          >
            {/* white-space:pre keeps the verbatim label spacing (§5); no
                text-transform — the DOM label must stay byte-exact. */}
            <span
              className="text-sm font-medium text-[--slate]"
              style={{ whiteSpace: 'pre' }}
              data-testid={tile.id === null ? 'tile-label-all' : `tile-label-${tile.id}`}
            >
              {tile.label}
            </span>
            <div className="flex items-baseline justify-between gap-3">
              <span className="tile-count text-4xl font-bold text-[--charcoal] group-hover:text-[--olive-primary] transition-colors">
                {count}
              </span>
              <span className="text-xs font-mono text-[--gray-muted]">{share}</span>
            </div>
            <span
              className={`text-xs font-semibold ${
                pct >= 50 ? 'text-[--olive-primary]' : 'text-[--gray-muted]'
              }`}
            >
              {icon}
            </span>
          </Link>
        )
      })}
    </div>
  )
}
