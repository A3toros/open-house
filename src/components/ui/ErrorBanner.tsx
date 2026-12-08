import { Link } from 'react-router-dom'
import type { AppError } from '../../services/appError'

type ErrorBannerProps = {
  error: AppError
  onRetry?: () => void
}

export const ErrorBanner = ({ error, onRetry }: ErrorBannerProps) => {
  const needsSignIn = error.status === 401 || error.code === 'UNAUTHENTICATED' || error.code === 'SESSION_EXPIRED'

  return (
    <div className="rounded-xl border border-rose-700/30 bg-rose-500/15 p-4 text-sm text-rose-900" role="alert">
      <p className="font-semibold">{error.title}</p>
      <p className="mt-1">{error.message}</p>
      <p className="mt-2 text-rose-800">Why: {error.reason}</p>
      <p className="mt-1 text-rose-800">What to do: {error.action}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg border border-rose-800/30 px-3 py-1.5 text-rose-900 hover:bg-rose-500/10"
          >
            Try again
          </button>
        )}
        {needsSignIn && (
          <Link
            to="/login"
            className="rounded-lg border border-rose-800/30 px-3 py-1.5 text-rose-900 hover:bg-rose-500/10"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  )
}
