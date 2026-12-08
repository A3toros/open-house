import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiClient, isUnauthorized } from '../services/apiClient'
import { toAppError, type AppError } from '../services/appError'

export type AuthContextValue = {
  username: string | null
  loading: boolean
  sessionError: AppError | null
  refreshSession: () => Promise<void>
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [username, setUsername] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState<AppError | null>(null)

  const refreshSession = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiClient.get<{ username: string }>('/session')
      setUsername(data.username)
      setSessionError(null)
    } catch (error) {
      setUsername(null)
      setSessionError(isUnauthorized(error) ? null : toAppError(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      username,
      loading,
      sessionError,
      refreshSession,
      login: async (nextUsername, password) => {
        const data = await apiClient.post<{ username: string }>('/login', {
          username: nextUsername,
          password,
        })
        setUsername(data.username)
        setSessionError(null)
      },
      logout: async () => {
        await apiClient.post('/logout')
        setUsername(null)
      },
    }),
    [username, loading, sessionError, refreshSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
