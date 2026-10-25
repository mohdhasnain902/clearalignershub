import { Link, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Auth + permission gate (FRONTEND-PROMPT §2/§3). Used two ways:
//   <Route element={<ProtectedRoute />}>            — auth-only shell
//   <Route element={<ProtectedRoute permission=…}>  — one §2 gate group
interface ProtectedRouteProps {
  /** Permission slug (§2 Gate column). Omit for auth-only routes. */
  permission?: string
}

export default function ProtectedRoute({ permission }: ProtectedRouteProps) {
  const { user, loading, has } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-[--olive-primary] text-sm animate-pulse">Loading...</div>
      </div>
    )
  }

  // Not signed in → /login (§1: session recovery fails → /login).
  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Signed in but lacking the gate's slug → explicit 403 panel (never a blank
  // page, never a silent redirect — matches the backend 403 for the same slug).
  if (permission && !has(permission)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4">
        <div className="text-center max-w-md">
          <p className="text-lg font-semibold text-[--charcoal] mb-1">403 — Access denied</p>
          <p className="text-sm text-[--fg-muted] mb-4">
            Your role does not include the <code className="font-mono">{permission}</code> permission.
          </p>
          <Link
            to="/dashboard"
            className="text-sm text-[--olive-primary] hover:underline font-medium"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    )
  }

  return <Outlet />
}
