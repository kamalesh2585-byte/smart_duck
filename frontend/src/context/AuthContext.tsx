import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, clearTokens, getAccessToken, setTokens } from '../lib/api'
import { preloadPage } from '../lib/preloadPage'
import type { Role, User } from '../types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (payload: {
    email: string
    full_name: string
    phone?: string
    password: string
    license_number?: string
  }) => Promise<User>
  logout: () => void
  refreshUser: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const loadCurrentUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null)
      setLoading(false)
      return
    }
    preloadPage(window.location.pathname)
    try {
      const profile = await api.auth.me()
      setUser(profile)
    } catch {
      clearTokens()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadCurrentUser()
    const onUnauthorized = () => setUser(null)
    window.addEventListener('dockline:unauthorized', onUnauthorized)
    return () => window.removeEventListener('dockline:unauthorized', onUnauthorized)
  }, [loadCurrentUser])

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.auth.login(email, password)
    setTokens(result.access_token, result.refresh_token)
    preloadPage(`/${result.user.role}`)
    setUser(result.user)
    return result.user
  }, [])

  const register = useCallback(
    async (payload: {
      email: string
      full_name: string
      phone?: string
      password: string
      license_number?: string
    }) => {
      const result = await api.auth.register(payload)
      setTokens(result.access_token, result.refresh_token)
      preloadPage(`/${result.user.role}`)
      setUser(result.user)
      return result.user
    },
    [],
  )

  const logout = useCallback(() => {
    clearTokens()
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    setUser(await api.users.me())
  }, [])

  const hasRole = useCallback(
    (...roles: Role[]) => Boolean(user && roles.includes(user.role)),
    [user],
  )

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, register, logout, refreshUser, hasRole }),
    [user, loading, login, register, logout, refreshUser, hasRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
