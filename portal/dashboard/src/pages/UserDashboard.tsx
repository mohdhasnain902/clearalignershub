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
// F-19: tile visibility follows permissions + the server's visible_statuses
// (Role.caseScope), never hard-coded role names — a custom role sees exactly
// the tiles whose counts its own list can show.
// ---------------------------------------------------------------------------

interface TileDef {
  /** status id for /cases/:casestatus and cases_N_count; null = All cases. */
  id: number | null
  /** MAP_TILE label verbatim — leading/trailing spaces are load-bearing (§5). */
  label: string
}

// Order = blueprint §7.6 table order, byte-verified against docs/CASESPORTAL-BLUEPRINT.md.
const TILES: TileDef[] = [
  { id: null, label: ' All cases ' },
  { id: 1, label: 'New Cases ' },
  { id: 2, label: 'In Planning ' },
  { id: 3, label: 'In Quality Check ' },
  { id: 6, label: 'QC Rejected  ' },
  { id: 4, label: 'On Hold ' },
  { id: 7, label: 'Pending Ortho Check' },
  { id: 8, label: 'Need Case modifications ' },
  { id: 11, label: 'Step-Files Ready' },
  { id: 10, label: 'Pending Container files' },
  { id: 15, label: 'Approved Plan' },
  { id: 19, label: 'Canceled Case' },
  { id: 12, label: 'Container Files Ready' },
  { id: 16, label: 'Direct printing files ready' },
  { id: 9, label: 'Pending Step files' },
  { id: 13, label: 'Need Stl File Modification' },
  { id: 14, label: 'Need Container File Modifications' },
]

function visible(tile: TileDef, user: SessionUser | null, has: (slug: string) => boolean): boolean {
  if (!has('patient-cases-list')) return false
  if (tile.id === null) return true
  if (tile.id === 15) return has('case-approve-plan')
  if (tile.id === 19) return has('case-cancel')
  const visibleStatuses = user?.visible_statuses
  return visibleStatuses == null || visibleStatuses.includes(tile.id)
}

export default function UserDashboard() {
  const { user, loading: authLoading, has } = useAuth()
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

  const shown = TILES.filter((t) => visible(t, user, has))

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
