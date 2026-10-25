import { useEffect, useState, type ReactElement } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { userCount } from '../api'

// ============================================================================
// App shell — FRONTEND-PROMPT §3 (sidebar, collapsed-friendly).
//
// Contract:
//   - Top block: notification badge → /notifications (count per §11: super_admin
//     reads notifications_admin_count, case_submission reads
//     notifications_case_submission_count, everyone else sees 0) +
//     account line "{fullName} ({role_name})" (role_name = first role, the
//     session payload carries roles[] only — userJson.ts has no role_name key).
//   - Groups: User management / Case management / Actions (§3 order verbatim).
//   - Each item carries its §2 gate slug; an item with no slug = auth-only.
//   - A section head renders only when its group has >=1 visible item, so
//     client/sub_client sessions (no admin slugs) never see empty groups.
//   - Collapsed-friendly: icon rail on lg+ (persisted), drawer below lg.
// ============================================================================

interface NavItem {
  to: string
  label: string
  /** §2 Gate slug; undefined = auth-only (no permission required). */
  slug?: string
  icon: string
  /** Exact-match active state (no children under this path). */
  end?: boolean
}

// §3 "User management" group — gates from the §2 Gate column.
const USER_MANAGEMENT: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/users', label: 'Users', slug: 'users-list', icon: 'users' },
  { to: '/roles', label: 'Roles', slug: 'roles-list', icon: 'shield' },
  { to: '/permissions', label: 'Permissions', slug: 'permissions-list', icon: 'key' },
  { to: '/teams', label: 'Teams', slug: 'teams-list', icon: 'team' },
]

// §3 "Case management" group (My cases = /cases list gate patient-cases-list).
const CASE_MANAGEMENT: NavItem[] = [
  { to: '/cases', label: 'My cases', slug: 'patient-cases-list', icon: 'folder' },
  { to: '/completed-cases', label: 'Completed Cases', icon: 'check' },
  { to: '/sub-clients', label: 'Sub clients', slug: 'sub-client-list', icon: 'link' },
  { to: '/history', label: 'History', icon: 'clock' },
]

// Minimal 24x24 stroke icons — no icon dep (scope: shell only).
const ICON_PATHS: Record<string, ReactElement> = {
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M16 11a3 3 0 1 0 0-6" />
      <path d="M18 20c0-2.2-.9-4.2-2.4-5.6" />
    </>
  ),
  shield: <path d="M12 3l7 3v5c0 4.4-3 8.3-7 9.5C8 19.3 5 15.4 5 11V6l7-3z" />,
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l9-9" />
      <path d="M17 6l2 2" />
    </>
  ),
  team: (
    <>
      <circle cx="12" cy="7" r="3" />
      <path d="M6 21v-1a6 6 0 0 1 12 0v1" />
    </>
  ),
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />,
  check: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.5 2.5L16 9.5" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1.5 1.5" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1.5-1.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  logout: (
    <>
      <path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" />
      <path d="M15 17l5-5-5-5" />
      <path d="M20 12H9" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  chevron: <path d="M15 6l-6 6 6 6" />,
}

function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  )
}

export default function DashboardLayout() {
  const { user, has, logout } = useAuth()
  const location = useLocation()
  // Icon-rail collapse (lg+ only) — persisted so a refresh keeps the rail state.
  const [collapsed, setCollapsed] = useState(
    () => window.localStorage.getItem('cah_nav_collapsed') === '1',
  )
  // Below lg the sidebar is an overlay drawer; closed on every navigation.
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      window.localStorage.setItem('cah_nav_collapsed', next ? '1' : '0')
      return next
    })
  }

  // §11 badge: role-specific unread counters from the session payload;
  // any other role renders no count ("other roles see 0 badge").
  const roles = user?.roles ?? []
  const badgeCount = roles.includes('super_admin')
    ? userCount(user, 'notifications_admin_count')
    : roles.includes('case_submission')
      ? userCount(user, 'notifications_case_submission_count')
      : 0

  // Section visibility rule (§3): head renders only if >=1 item visible.
  const visible = (item: NavItem) => !item.slug || has(item.slug)
  const visibleUserMgmt = USER_MANAGEMENT.filter(visible)
  const visibleCaseMgmt = CASE_MANAGEMENT.filter(visible)

  const roleName = user?.roles[0] ?? '—'

  const renderNavItem = (item: NavItem): ReactElement => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        `nav-item ${isActive ? 'nav-item-active' : ''} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`
      }
    >
      <Icon name={item.icon} className="shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </NavLink>
  )

  const sectionHead = (label: string): ReactElement | null =>
    collapsed ? null : (
      <div className="label mt-5 mb-1.5 px-3" style={{ fontSize: '0.65rem' }}>
        {label}
      </div>
    )

  const sidebarInner = (
    <>
      {/* Brand + collapse toggle */}
      <div className={`flex items-center gap-2.5 px-3 h-14 border-b border-[--border-light] ${collapsed ? 'lg:justify-center' : ''}`}>
        <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0" title="ClearAlignersHub">
          <span className="w-8 h-8 shrink-0 rounded-lg border border-[--olive-primary]/30 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <circle cx="16" cy="16" r="6" stroke="var(--olive-primary)" strokeWidth="2" fill="none" />
              <circle cx="16" cy="16" r="2" fill="var(--olive-primary)" />
            </svg>
          </span>
          {!collapsed && (
            <span className="text-sm font-bold text-[--charcoal] tracking-wider truncate">
              ClearAligners<span className="text-[--olive-primary]">Hub</span>
            </span>
          )}
        </Link>
        <button
          onClick={toggleCollapsed}
          className="hidden lg:flex ml-auto p-1.5 rounded-md text-[--fg-muted] hover:text-[--charcoal] hover:bg-[--bg-sage] transition-colors cursor-pointer border-none bg-transparent"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <Icon name="chevron" className={`transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Top block (§3): notification badge + account line "{fullName} ({role_name})" */}
      <div className={`px-3 py-3 border-b border-[--border-light] flex items-center gap-2 ${collapsed ? 'lg:justify-center' : ''}`}>
        <Link
          to="/notifications"
          title="Notifications"
          className="relative p-2 rounded-lg text-[--fg-muted] hover:text-[--olive-primary] hover:bg-[--bg-sage] transition-colors"
        >
          <Icon name="bell" />
          {badgeCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-4 px-1 rounded-full bg-[--red] text-white text-[10px] font-bold flex items-center justify-center leading-none">
              {badgeCount > 99 ? '99+' : badgeCount}
            </span>
          )}
        </Link>
        {!collapsed && user && (
          <div className="min-w-0 leading-tight">
            <div className="text-xs font-semibold text-[--charcoal] truncate">
              {user.full_name} ({roleName})
            </div>
            <div className="text-[10px] text-[--fg-muted] font-mono truncate">{user.email}</div>
          </div>
        )}
        {collapsed && (
          <span
            title={`${user?.full_name ?? ''} (${roleName})`}
            className="hidden lg:flex w-8 h-8 rounded-full bg-[--olive-primary]/15 text-[--olive-primary] items-center justify-center text-xs font-bold"
          >
            {(user?.full_name ?? '?').charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      {/* Nav sections — heads hidden with their group when empty (§3) */}
      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {visibleUserMgmt.length > 0 && (
          <div>
            {sectionHead('User management')}
            {visibleUserMgmt.map(renderNavItem)}
          </div>
        )}
        {visibleCaseMgmt.length > 0 && (
          <div>
            {sectionHead('Case management')}
            {visibleCaseMgmt.map(renderNavItem)}
          </div>
        )}
      </nav>

      {/* Actions (§3 order: Reset Password, Logout, Create New Case) */}
      <div className="border-t border-[--border-light] px-2 py-3 space-y-1">
        {!collapsed && sectionHead('Actions')}
        {has('reset-password') &&
          renderNavItem({ to: '/reset-password', label: 'Reset Password', icon: 'lock' })}
        <button
          onClick={logout}
          title={collapsed ? 'Logout' : undefined}
          className={`nav-item w-full border-none bg-transparent cursor-pointer ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
        >
          <Icon name="logout" className="shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
        {has('patient-cases-store') && (
          <Link
            to="/create-case"
            title={collapsed ? 'Create New Case' : undefined}
            className={`btn btn-primary w-full mt-2 ${collapsed ? 'lg:px-0' : ''}`}
          >
            <Icon name="plus" />
            {!collapsed && <span>Create New Case</span>}
          </Link>
        )}
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-white flex">
      {/* Sidebar — fixed drawer below lg, static rail on lg+ */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[--bg-secondary] border-r border-[--border-light] transition-all duration-200 w-60 ${
          collapsed ? 'lg:w-[4.5rem]' : 'lg:w-64'
        } ${drawerOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {sidebarInner}
      </aside>

      {/* Drawer scrim (below lg only) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Content column — static offset matches the sidebar width (rail when collapsed) */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-all duration-200 ${
          collapsed ? 'lg:ml-[4.5rem]' : 'lg:ml-64'
        }`}
      >
        {/* Mobile top bar — drawer trigger + bell (badge lives in the sidebar top block, §3) */}
        <header className="lg:hidden sticky top-0 z-20 flex items-center gap-2 px-4 h-14 bg-[--bg-secondary] border-b border-[--border-light]">
          <button
            onClick={() => setDrawerOpen(true)}
            className="p-2 rounded-md text-[--fg-muted] hover:text-[--charcoal] hover:bg-[--bg-sage] transition-colors cursor-pointer border-none bg-transparent"
            aria-label="Open navigation"
          >
            <Icon name="menu" />
          </button>
          <span className="text-sm font-bold text-[--charcoal] tracking-wider">
            ClearAligners<span className="text-[--olive-primary]">Hub</span>
          </span>
          <Link
            to="/notifications"
            className="relative ml-auto p-2 rounded-lg text-[--fg-muted] hover:text-[--olive-primary] transition-colors"
            aria-label="Notifications"
          >
            <Icon name="bell" />
            {badgeCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-4 px-1 rounded-full bg-[--red] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </Link>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
