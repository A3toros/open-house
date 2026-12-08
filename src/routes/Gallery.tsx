import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EcoBackdrop } from '../components/ui/EcoBackdrop'
import { ErrorBanner } from '../components/ui/ErrorBanner'
import { GeneratedPictureWall } from '../components/gallery/GeneratedPictureWall'
import { useAuth } from '../hooks/useAuth'
import { toAppError, type AppError } from '../services/appError'

const Gallery = () => {
  const { logout } = useAuth()
  const [logoutError, setLogoutError] = useState<AppError>()

  const handleLogout = async () => {
    setLogoutError(undefined)
    try {
      await logout()
    } catch (error) {
      setLogoutError(toAppError(error))
    }
  }

  return (
    <main className="relative min-h-screen px-6 py-8 text-[#1B3324]">
      <EcoBackdrop />
      <div className="relative z-10 mx-auto max-w-6xl space-y-6 rounded-3xl border border-[#1F7A38]/25 bg-[#FFFEF8] p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl">Generated pictures</h1>
            <p className="text-sm text-[#3F5A48]">New pictures appear here as they are made.</p>
          </div>
          <div className="flex gap-3">
            <Link
              to="/"
              className="rounded-xl border border-[#1F7A38]/40 px-4 py-2 text-sm text-[#1F7A38] hover:bg-[#1F7A38]/10"
            >
              Back to home
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-xl border border-[#1B3324]/15 px-4 py-2 text-sm text-[#1B3324]/80 hover:border-[#1B3324]/35"
            >
              Sign out
            </button>
          </div>
        </header>

        {logoutError && <ErrorBanner error={logoutError} onRetry={() => void handleLogout()} />}

        <GeneratedPictureWall limit="all" title="All saved pictures" />
      </div>
    </main>
  )
}

export default Gallery
