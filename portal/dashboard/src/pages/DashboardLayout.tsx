import { Outlet, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function DashboardLayout() {
  const { user, logout } = useAuth()

  const handleLogout = async () => {
    await logout()
    window.location.href = '/login'
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Top Nav */}
      <nav className="nav sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg border border-[--olive-primary]/30 flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="6" stroke="var(--olive-primary)" strokeWidth="2" fill="none"/>
                <circle cx="16" cy="16" r="2" fill="var(--olive-primary)"/>
              </svg>
            </div>
            <Link to="/dashboard" className="text-sm font-bold text-[--charcoal] tracking-wider hover:text-[--olive-primary] transition-colors">
              ClearAligners<span className="text-[--olive-primary]">Hub</span>
            </Link>
            <span className="text-[--fg-muted] text-xs ml-1 font-mono hidden sm:inline">Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs text-[--fg-muted] font-mono">
              <span className="w-2 h-2 rounded-full bg-green-500 pulse-dot" />
              Portal
            </div>
            <Link to="/dashboard" className="hidden md:block text-[--fg-muted] hover:text-[--olive-primary] text-xs font-mono transition-colors">Cases</Link>
            <Link to="/dashboard/cases" className="hidden md:block text-[--fg-muted] hover:text-[--olive-primary] text-xs font-mono transition-colors">All Cases</Link>
            {user?.role === 'admin' && (
              <>
                <Link to="/dashboard/admin" className="hidden md:block text-[--fg-muted] hover:text-[--olive-primary] text-xs font-mono transition-colors">Admin</Link>
                <Link to="/dashboard/users" className="hidden md:block text-[--fg-muted] hover:text-[--olive-primary] text-xs font-mono transition-colors">Users</Link>
                <Link to="/dashboard/roles" className="hidden md:block text-[--fg-muted] hover:text-[--olive-primary] text-xs font-mono transition-colors">Roles</Link>
              </>
            )}
            {user && (
              <span className="hidden md:flex items-center gap-2 text-xs text-[--fg-muted] font-mono">
                <span className="w-5 h-5 rounded-full bg-[--olive-primary]/20 text-[--olive-primary] flex items-center justify-center text-[10px] font-bold">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                {user.name}
                <span className="text-[--fg-muted]/50">·</span>
                <span className="capitalize">{user.role}</span>
              </span>
            )}
            <button
              onClick={handleLogout}
              className="text-[--fg-muted] hover:text-[--olive-primary] text-xs font-mono transition-colors cursor-pointer bg-transparent border-none p-0"
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="w-full px-6 py-8">
        <Outlet />
      </main>
    </div>
  )
}