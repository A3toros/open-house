import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { EcoBackdrop } from '../components/ui/EcoBackdrop'
import { ErrorBanner } from '../components/ui/ErrorBanner'
import { useAuth } from '../hooks/useAuth'
import { appErrorFromCode, toAppError, type AppError } from '../services/appError'

const Login = () => {
  const { username, loading, login } = useAuth()
  const navigate = useNavigate()
  const [kioskName, setKioskName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<AppError>()
  const [submitting, setSubmitting] = useState(false)

  if (!loading && username) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(undefined)
    try {
      if (!kioskName.trim() || !password) {
        throw appErrorFromCode('LOGIN_MISSING_FIELDS')
      }
      await login(kioskName.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(toAppError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 text-[#1B3324]">
      <EcoBackdrop />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-md space-y-5 rounded-3xl border border-[#1F7A38]/30 bg-[#FFFEF8] p-8 shadow-[0_0_30px_rgba(31,122,56,0.18)]"
      >
        <div className="space-y-2 text-center">
          <p className="text-xs uppercase tracking-[0.35em] text-[#1F7A38]">Kiosk sign in</p>
          <h1 className="font-display text-3xl">Greeniverse Eco-Campus</h1>
          <p className="text-sm text-[#3F5A48]">Use the kiosk name and password for this computer.</p>
        </div>

        <label className="block text-sm text-[#1B3324]/80" htmlFor="kiosk-name">
          Kiosk name
          <input
            id="kiosk-name"
            name="username"
            autoComplete="username"
            spellCheck={false}
            className="mt-2 w-full rounded-xl border border-[#1F7A38]/30 bg-[#E8F3E4] px-3 py-3 text-base text-[#1B3324] placeholder:text-[#1B3324]/45 focus:border-[#1F7A38] focus:outline-none focus:ring-2 focus:ring-[#1F7A38]/30"
            placeholder="user1"
            value={kioskName}
            onChange={(event) => setKioskName(event.target.value)}
          />
        </label>

        <label className="block text-sm text-[#1B3324]/80" htmlFor="kiosk-password">
          Password
          <input
            id="kiosk-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="mt-2 w-full rounded-xl border border-[#1F7A38]/30 bg-[#E8F3E4] px-3 py-3 text-base text-[#1B3324] placeholder:text-[#1B3324]/45 focus:border-[#1F7A38] focus:outline-none focus:ring-2 focus:ring-[#1F7A38]/30"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error && <ErrorBanner error={error} />}

        <button
          type="submit"
          disabled={submitting}
          className="flex h-12 w-full items-center justify-center rounded-xl border-2 border-[#1F7A38] bg-[#1F7A38] text-base font-semibold text-white transition hover:bg-[#186830] disabled:border-[#1F7A38]/40 disabled:bg-[#1F7A38]/40"
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}

export default Login
