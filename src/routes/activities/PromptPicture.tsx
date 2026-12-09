import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { ActivityLayout } from '../ActivityLayout'
import { apiClient } from '../../services/apiClient'
import { useClearLocalStorage } from '../../hooks/useClearLocalStorage'
import { useAudio } from '../../contexts/AudioContext'
import { GeneratedPictureWall } from '../../components/gallery/GeneratedPictureWall'
import { PictureLightbox } from '../../components/gallery/PictureLightbox'
import { ErrorBanner } from '../../components/ui/ErrorBanner'
import { appErrorFromCode, toAppError, type AppError } from '../../services/appError'
import { toBase64 } from '../../utils/validators'

type PictureOrientation = 'landscape' | 'portrait'

const ORIENTATIONS: Array<{ id: PictureOrientation; label: string }> = [
  { id: 'landscape', label: 'Landscape' },
  { id: 'portrait', label: 'Portrait' },
]

const MAX_PROMPT = 4000
const MAX_RECORD_MS = 120000

const mergeTranscript = (current: string, transcript: string) => {
  const next = transcript.trim()
  if (!next) return current
  const existing = current.trim()
  if (!existing) return next.slice(0, MAX_PROMPT)
  return `${existing}\n${next}`.slice(0, MAX_PROMPT)
}

const PromptPicture = () => {
  useClearLocalStorage(['prompt-picture-storage'])
  const audio = useAudio()
  const [prompt, setPrompt] = useState('')
  const [savedPrompt, setSavedPrompt] = useState('')
  const [orientation, setOrientation] = useState<PictureOrientation>('landscape')
  const [imageUrl, setImageUrl] = useState<string>()
  const [error, setError] = useState<AppError>()
  const [imageError, setImageError] = useState<AppError>()
  const [isGenerating, setIsGenerating] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const recordTimer = useRef<ReturnType<typeof window.setTimeout> | null>(null)
  const finishingRef = useRef(false)
  const finishRecordingRef = useRef<() => Promise<void>>(async () => undefined)

  useEffect(() => {
    return () => {
      if (recordTimer.current !== null) window.clearTimeout(recordTimer.current)
    }
  }, [])

  const finishRecording = async () => {
    if (finishingRef.current) return
    finishingRef.current = true

    if (recordTimer.current !== null) {
      window.clearTimeout(recordTimer.current)
      recordTimer.current = null
    }

    setError(undefined)
    setIsTranscribing(true)
    try {
      const blob = await audio.stopRecording()
      if (!blob || blob.size === 0) {
        setError(appErrorFromCode('AUDIO_MISSING'))
        return
      }

      const audioBlob = await toBase64(blob)
      const response = await apiClient.post<{ text: string }>('/transcribe', {
        audioBlob,
        mimeType: blob.type || 'audio/webm',
      })
      const text = String(response.text || '').trim()
      if (!text) {
        setError(appErrorFromCode('TRANSCRIBE_EMPTY'))
        return
      }
      setPrompt((current) => mergeTranscript(current, text))
    } catch (err) {
      setError(toAppError(err))
    } finally {
      setIsTranscribing(false)
      finishingRef.current = false
      audio.reset()
    }
  }

  finishRecordingRef.current = finishRecording

  const handleMicToggle = async () => {
    if (isGenerating || isTranscribing) return
    setError(undefined)

    if (audio.isRecording) {
      await finishRecording()
      return
    }

    try {
      await audio.startRecording()
      if (recordTimer.current !== null) window.clearTimeout(recordTimer.current)
      recordTimer.current = window.setTimeout(() => {
        void finishRecordingRef.current()
      }, MAX_RECORD_MS)
    } catch {
      setError(appErrorFromCode('MIC_PERMISSION_DENIED'))
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (audio.isRecording || isTranscribing) return
    setError(undefined)
    setImageError(undefined)
    if (!prompt.trim()) {
      setError(appErrorFromCode('PROMPT_EMPTY'))
      return
    }
    setIsGenerating(true)
    try {
      const response = await apiClient.post<{ imageUrl: string }>('/prompt-picture', {
        prompt: prompt.trim(),
        orientation,
      })
      setImageUrl(response.imageUrl)
      setSavedPrompt(prompt.trim())
      setPrompt('')
      setExpanded(false)
    } catch (err) {
      setError(toAppError(err))
    } finally {
      setIsGenerating(false)
    }
  }

  const micBusy = isGenerating || isTranscribing
  const micLabel = audio.isRecording
    ? 'Stop recording'
    : isTranscribing
      ? 'Listening…'
      : 'Speak picture idea'

  return (
    <ActivityLayout
      title="Prompt Picture Studio"
      subtitle="Type or speak an idea and make a Greeniverse picture."
    >
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-[#1F7A38]/20 bg-[#E8F3E4] p-5">
        <label className="block text-sm text-[#1B3324]/80" htmlFor="picture-prompt">
          Your picture idea
          <textarea
            id="picture-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            rows={8}
            maxLength={MAX_PROMPT}
            spellCheck
            disabled={audio.isRecording || isTranscribing}
            placeholder="A class selfie under the solar campus dome…"
            className="mt-2 w-full rounded-xl border border-[#1F7A38]/30 bg-[#FFFEF8] px-3 py-3 text-base text-[#1B3324] placeholder:text-[#1B3324]/45 focus:border-[#1F7A38] focus:outline-none focus:ring-2 focus:ring-[#1F7A38]/30 disabled:opacity-70"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.currentTarget.form?.requestSubmit()
              }
            }}
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void handleMicToggle()}
              disabled={micBusy && !audio.isRecording}
              aria-pressed={audio.isRecording}
              aria-label={micLabel}
              className={`inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
                audio.isRecording
                  ? 'border-[#B42318] bg-[#B42318] text-white'
                  : 'border-[#1F7A38]/40 bg-[#FFFEF8] text-[#1F7A38] hover:border-[#1F7A38] hover:bg-[#1F7A38]/10'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-3 w-3 rounded-full ${
                  audio.isRecording ? 'animate-pulse bg-white' : isTranscribing ? 'animate-pulse bg-[#1F7A38]' : 'bg-[#1F7A38]'
                }`}
              />
              {micLabel}
            </button>
            <span className="text-xs text-[#3F5A48]">
              {prompt.length} / {MAX_PROMPT}
            </span>
          </div>
        </label>

        <fieldset disabled={isGenerating || audio.isRecording || isTranscribing}>
          <legend className="text-sm text-[#1B3324]/80">Picture shape</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {ORIENTATIONS.map((option) => {
              const selected = orientation === option.id
              return (
                <label
                  key={option.id}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-base text-[#1B3324] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1F7A38] ${
                    selected
                      ? 'border-[#1F7A38] bg-[#1F7A38]/15'
                      : 'border-[#1F7A38]/30 bg-[#FFFEF8] hover:border-[#1F7A38]/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="picture-orientation"
                    value={option.id}
                    checked={selected}
                    onChange={() => setOrientation(option.id)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`shrink-0 rounded-sm border-2 ${
                      selected ? 'border-[#1F7A38] bg-[#1F7A38]/20' : 'border-[#3F5A48] bg-[#E8F3E4]'
                    } ${option.id === 'landscape' ? 'h-6 w-10' : 'h-10 w-6'}`}
                  />
                  <span className="font-medium">{option.label}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={isGenerating || audio.isRecording || isTranscribing}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1F7A38] bg-[#1F7A38] font-semibold text-white hover:bg-[#186830] disabled:border-[#1F7A38]/40 disabled:bg-[#1F7A38]/40"
        >
          {isGenerating && (
            <motion.span
              className="h-4 w-4 rounded-full border-2 border-[#1F7A38]/30 border-t-[#1F7A38]"
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, ease: 'linear', duration: 0.8 }}
            />
          )}
          {isGenerating ? 'Making picture…' : 'Make picture'}
        </button>
      </form>

      {error && (
        <ErrorBanner
          error={error}
          onRetry={() => {
            if (error.code === 'MIC_PERMISSION_DENIED' || error.code === 'AUDIO_MISSING' || error.code === 'TRANSCRIBE_EMPTY') {
              void handleMicToggle()
              return
            }
            document.querySelector('form')?.requestSubmit()
          }}
        />
      )}

      {isGenerating && (
        <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-[#1B3324]/12 bg-[#FFFEF8] p-6">
          <motion.span
            className="h-12 w-12 rounded-full border-4 border-[#1B3324]/15 border-t-[#1F7A38]"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, ease: 'linear', duration: 1 }}
          />
          <p className="mt-4 text-sm text-[#3F5A48]">This can take a few moments.</p>
        </div>
      )}

      {imageUrl && !isGenerating && (
        <div className="space-y-3 rounded-2xl border border-[#1F7A38]/40 bg-[#1F7A38]/10 p-4">
          <p className="text-sm text-[#3F5A48]">Saved to the gallery. Click the picture to view it full screen.</p>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="block w-full"
            aria-label="View generated picture full screen"
          >
            <img
              src={imageUrl}
              alt={savedPrompt || 'Generated picture'}
              className="mx-auto max-h-[70vh] w-auto max-w-full cursor-zoom-in rounded-xl border border-[#1B3324]/12"
              onError={() => setImageError(appErrorFromCode('IMAGE_LOAD_FAILED'))}
            />
          </button>
          {imageError && <ErrorBanner error={imageError} />}
          <a
            href={imageUrl}
            download="greeniverse-picture.png"
            className="inline-flex rounded-full border border-[#1B3324]/20 px-4 py-2 text-sm text-[#1B3324] hover:border-[#1B3324]/40"
          >
            Download picture
          </a>
        </div>
      )}

      {expanded && imageUrl && (
        <PictureLightbox
          src={imageUrl}
          alt={savedPrompt || 'Generated picture'}
          caption={savedPrompt}
          downloadName="greeniverse-picture.png"
          onClose={() => setExpanded(false)}
          onImageError={() => setImageError(appErrorFromCode('IMAGE_LOAD_FAILED'))}
        />
      )}

      <GeneratedPictureWall
        limit={12}
        title="Generated pictures"
        emptyText="Pictures you make here will appear in this gallery."
        refreshKey={imageUrl}
      />
    </ActivityLayout>
  )
}

export default PromptPicture
