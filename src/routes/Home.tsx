import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { activities } from './activities/activityList'
import { EcoBackdrop } from '../components/ui/EcoBackdrop'
import { PresentationModal } from '../components/presentation/PresentationModal'
import { GeneratedPictureWall } from '../components/gallery/GeneratedPictureWall'
import { useAuth } from '../hooks/useAuth'
import { ErrorBanner } from '../components/ui/ErrorBanner'
import { toAppError, type AppError } from '../services/appError'

const promptStudio = activities[0]

const Home = () => {
  const [showPresentation, setShowPresentation] = useState(false)
  const [logoutError, setLogoutError] = useState<AppError>()
  const { username, logout } = useAuth()

  const handleLogout = async () => {
    setLogoutError(undefined)
    try {
      await logout()
    } catch (error) {
      setLogoutError(toAppError(error))
    }
  }

  return (
    <main className="relative min-h-screen text-[#1B3324]">
      <EcoBackdrop />

      <div className="relative z-10 w-full">
        <img
          src="/pics/eco-campus-banner.jpg"
          alt="EP Greeniverse Open House 2026. Explore, Learn, Be Sustainable."
          className="block h-auto w-full"
          loading="eager"
          fetchPriority="high"
        />
      </div>

      <div className="relative z-10 px-6 py-10 md:px-12 lg:px-20">
        <div className="relative mx-auto max-w-6xl space-y-10 rounded-3xl border border-[#1F7A38]/25 bg-[#FFFEF8] p-8 shadow-[0_0_40px_rgba(31,122,56,0.12)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#3F5A48]">Signed in as {username}</p>
            <div className="flex gap-3">
              <Link
                to="/gallery"
                className="rounded-xl border border-[#1F7A38]/40 px-4 py-2 text-sm text-[#1F7A38] hover:bg-[#1F7A38]/10"
              >
                Open gallery
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="rounded-xl border border-[#1B3324]/15 px-4 py-2 text-sm text-[#1B3324]/80 hover:border-[#1B3324]/35"
              >
                Sign out
              </button>
            </div>
          </div>

          {logoutError && <ErrorBanner error={logoutError} onRetry={() => void handleLogout()} />}

          <section className="space-y-6">
            <Link to={`/activity/${promptStudio.slug}`} className="block">
              <motion.article
                className="cursor-pointer rounded-2xl border border-[#1F7A38]/30 bg-[#E8F3E4] p-8 text-center transition hover:-translate-y-1 hover:border-[#1F7A38]/60"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <p className="text-xs uppercase tracking-[0.4em] text-[#1F7A38]">Activity</p>
                <h2 className="mt-3 font-display text-3xl text-[#1B3324]">{promptStudio.title}</h2>
                <p className="mx-auto mt-3 max-w-2xl text-base text-[#3F5A48]">{promptStudio.description}</p>
                <span className="mt-6 inline-flex rounded-xl bg-[#1F7A38] px-6 py-3 text-base font-semibold text-white">
                  Open Prompt Picture Studio
                </span>
              </motion.article>
            </Link>
          </section>

          <GeneratedPictureWall
            limit={3}
            title="Generated pictures"
            emptyText="No pictures yet. Open Prompt Picture Studio and make the first one."
          />

          <section className="flex justify-center">
            <motion.button
              onClick={() => setShowPresentation(true)}
              className="w-full max-w-md rounded-xl border border-[#1F7A38]/30 bg-[#E8F3E4] px-6 py-4 transition hover:border-[#1F7A38]/60 hover:bg-[#E8F3E4]/80"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="flex items-center justify-center gap-2 text-lg font-semibold text-[#1B3324]">
                <svg
                  className="h-6 w-6 text-[#1F7A38]"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Watch Presentation
              </span>
            </motion.button>
          </section>

          <footer className="flex flex-col gap-2 text-center text-sm text-[#3F5A48]">
            <span>Mathayomwatsing EP Open House · 2026</span>
          </footer>
        </div>
      </div>

      <PresentationModal isOpen={showPresentation} onClose={() => setShowPresentation(false)} />
    </main>
  )
}

export default Home
