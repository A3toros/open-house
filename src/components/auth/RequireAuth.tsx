import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { ErrorBanner } from '../ui/ErrorBanner'

export const RequireAuth = () => {
  const { username, loading, sessionError, refreshSession } = useAuth()
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-[#1B3324]">
        Checking kiosk sign-in…
      </div>
    )
  }
  if (sessionError) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-lg">
          <ErrorBanner error={sessionError} onRetry={() => void refreshSession()} />
        </div>
      </div>
    )
  }
  if (!username) return <Navigate to="/login" replace />
  return <Outlet />
}
