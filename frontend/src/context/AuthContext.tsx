import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setAuthToken, setSessionExpiredHandler } from '../services/api'
import type { AuthSession, AuthUser, LoginInput, RegisterInput } from '../types/api'

const STORAGE_KEY = 'healthtrack.session'

interface AuthContextValue {
  user: AuthUser | null
  login: (input: LoginInput) => Promise<AuthUser>
  register: (input: RegisterInput) => Promise<AuthUser>
  logout: () => void
  /** True when the last session ended because it expired (shown on the login page). */
  expired: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function isLive(session: AuthSession | null): session is AuthSession {
  return Boolean(session && Date.parse(session.expires_at) > Date.now())
}

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const session = raw ? (JSON.parse(raw) as AuthSession) : null
    return isLive(session) ? session : null
  } catch {
    return null
  }
}

function store(session: AuthSession | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* storage unavailable (private mode): the session lasts for this tab only */
  }
}

export function AuthProvider({
  children,
  initialSession,
}: {
  children: ReactNode
  initialSession?: AuthSession | null
}) {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const start = initialSession !== undefined ? initialSession : readStoredSession()
    setAuthToken(start?.access_token ?? null)
    return start
  })
  const [expired, setExpired] = useState(false)

  const apply = useCallback((next: AuthSession | null) => {
    setAuthToken(next?.access_token ?? null)
    store(next)
    setSession(next)
  }, [])

  const logout = useCallback(() => {
    setExpired(false)
    apply(null)
  }, [apply])

  const endExpired = useCallback(() => {
    setExpired(true)
    apply(null)
  }, [apply])

  // The server rejected the token, or its expiry time arrives while the app is open.
  useEffect(() => {
    setSessionExpiredHandler(endExpired)
    return () => setSessionExpiredHandler(null)
  }, [endExpired])
  useEffect(() => {
    if (!session) return
    const msLeft = Date.parse(session.expires_at) - Date.now()
    const timer = window.setTimeout(endExpired, Math.max(0, Math.min(msLeft, 2_147_000_000)))
    return () => window.clearTimeout(timer)
  }, [session, endExpired])

  const login = useCallback(
    async (input: LoginInput) => {
      const next = await api.login(input)
      setExpired(false)
      apply(next)
      return next.user
    },
    [apply],
  )
  const register = useCallback(
    async (input: RegisterInput) => {
      const next = await api.register(input)
      setExpired(false)
      apply(next)
      return next.user
    },
    [apply],
  )

  const value = useMemo(
    () => ({ user: session?.user ?? null, login, register, logout, expired }),
    [session, login, register, logout, expired],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
