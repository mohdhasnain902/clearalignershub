import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import { authApi, tokenStore, SessionUser } from '../api'

// AuthContext per FRONTEND-PROMPT §3:
//   { user, permissions: string[], roles, token, has(slug), logout() }
// bootstrapped from GET /user/get_user_from_token (§1).

interface AuthContextType {
  user: SessionUser | null
  permissions: string[]
  roles: string[]
  token: string | null
  /** true while the bootstrap request is in flight (initial session restore). */
  loading: boolean
  has: (slug: string) => boolean
  login: (identifier: string, password: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [token, setToken] = useState<string | null>(() => tokenStore.get())
  const [loading, setLoading] = useState(true)

  // Session restore / refresh: GET /user/get_user_from_token.
  // A 401 inside request() clears the token and redirects to /login itself (§1);
  // here we only mirror the (possibly null) session into state.
  const refreshUser = useCallback(async () => {
    if (!tokenStore.get()) {
      setUser(null)
      return
    }
    const me = await authApi.me()
    setUser(me)
  }, [])

  useEffect(() => {
    refreshUser()
      .catch(() => setUser(null)) // network / 401 already handled in request()
      .finally(() => setLoading(false))
  }, [refreshUser])

  // §4: store data.token → bootstrap session → caller navigates to /dashboard.
  const login = useCallback(
    async (identifier: string, password: string) => {
      const { token: fresh } = await authApi.login(identifier, password)
      tokenStore.set(fresh)
      setToken(fresh)
      try {
        await refreshUser()
      } catch (err) {
        // Token minted but bootstrap failed — do not keep a half session.
        tokenStore.clear()
        setToken(null)
        setUser(null)
        throw err
      }
    },
    [refreshUser],
  )

  // §3: logout = clear token → /login (full navigation so all client state resets).
  const logout = useCallback(() => {
    tokenStore.clear()
    setToken(null)
    setUser(null)
    window.location.assign('/login')
  }, [])

  // Seed '*' (super_admin wildcard syntax in the permission seed) = allow all.
  const has = useCallback(
    (slug: string) => {
      const perms = user?.permissions ?? []
      return perms.includes('*') || perms.includes(slug)
    },
    [user],
  )

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      permissions: user?.permissions ?? [],
      roles: user?.roles ?? [],
      token,
      loading,
      has,
      login,
      logout,
      refreshUser,
    }),
    [user, token, loading, has, login, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
