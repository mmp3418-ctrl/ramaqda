import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  hasPermission,
  loginAdmin,
  updateAdminUser,
} from '@/services/adminUserService'
import type { AdminUser, PermissionKey } from '@/types/database'

const STORAGE_KEY = 'ramaq_admin_session_v1'

interface AuthContextValue {
  user: AdminUser | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  refreshUser: (next: AdminUser) => void
  can: (key: PermissionKey) => boolean
  updateCredentials: (username: string, password: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readSession(): AdminUser | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AdminUser
    if (!parsed?.id || !parsed?.username) return null
    return parsed
  } catch {
    return null
  }
}

function writeSession(user: AdminUser | null) {
  if (!user) {
    sessionStorage.removeItem(STORAGE_KEY)
    return
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setUser(readSession())
    setLoading(false)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const next = await loginAdmin(username, password)
    setUser(next)
    writeSession(next)
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    writeSession(null)
  }, [])

  const refreshUser = useCallback((next: AdminUser) => {
    setUser(next)
    writeSession(next)
  }, [])

  const can = useCallback(
    (key: PermissionKey) => hasPermission(user, key),
    [user],
  )

  const updateCredentials = useCallback(
    async (username: string, password: string) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً')
      const next = await updateAdminUser(user.id, { username, password })
      setUser(next)
      writeSession(next)
    },
    [user],
  )

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      refreshUser,
      can,
      updateCredentials,
    }),
    [user, loading, login, logout, refreshUser, can, updateCredentials],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
