import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

type AudioState = {
  isRecording: boolean
  permission: PermissionState
  lastBlob?: Blob
  error?: string
}

type AudioContextValue = AudioState & {
  requestPermission: () => Promise<void>
  startRecording: () => Promise<void>
  stopRecording: () => Promise<Blob | undefined>
  reset: () => void
}

const AudioContext = createContext<AudioContextValue | null>(null)

export const AudioProvider = ({ children }: { children: ReactNode }) => {
  const mediaRecorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const isRecordingRef = useRef(false)
  const permissionRef = useRef<PermissionState>('prompt')
  const [state, setState] = useState<AudioState>({ isRecording: false, permission: 'prompt' })

  const ensureRecorder = useCallback(async () => {
    const existing = mediaRecorder.current
    const liveTracks = existing?.stream.getAudioTracks().some((track) => track.readyState === 'live')
    if (existing && liveTracks) return existing

    existing?.stream.getTracks().forEach((track) => track.stop())
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const recorder = new MediaRecorder(stream)
    mediaRecorder.current = recorder
    return recorder
  }, [])

  const requestPermission = useCallback(async () => {
    try {
      await ensureRecorder()
      permissionRef.current = 'granted'
      setState((prev) => ({ ...prev, permission: 'granted', error: undefined }))
    } catch (error) {
      permissionRef.current = 'denied'
      setState((prev) => ({ ...prev, permission: 'denied', error: (error as Error).message }))
      throw error
    }
  }, [ensureRecorder])

  const startRecording = useCallback(async () => {
    if (permissionRef.current !== 'granted') {
      await requestPermission()
    }

    const recorder = await ensureRecorder()
    if (recorder.state === 'recording') return

    chunks.current = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.current.push(event.data)
      }
    }
    recorder.start()
    isRecordingRef.current = true
    setState((prev) => ({ ...prev, isRecording: true, error: undefined }))
  }, [ensureRecorder, requestPermission])

  const stopRecording = useCallback(async () => {
    const recorder = mediaRecorder.current
    if (!recorder || !isRecordingRef.current) {
      return undefined
    }

    if (recorder.state === 'inactive') {
      isRecordingRef.current = false
      setState((prev) => ({ ...prev, isRecording: false }))
      return undefined
    }

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks.current, { type: recorder.mimeType || 'audio/webm' }))
      }
      recorder.stop()
    })

    isRecordingRef.current = false
    setState((prev) => ({ ...prev, isRecording: false, lastBlob: blob }))
    return blob
  }, [])

  const reset = useCallback(() => {
    isRecordingRef.current = false
    setState((prev) => ({
      isRecording: false,
      permission: permissionRef.current,
      lastBlob: undefined,
      error: prev.error,
    }))
  }, [])

  useEffect(() => {
    return () => {
      mediaRecorder.current?.stream.getTracks().forEach((track) => track.stop())
    }
  }, [])

  const value = useMemo<AudioContextValue>(
    () => ({
      ...state,
      requestPermission,
      startRecording,
      stopRecording,
      reset,
    }),
    [requestPermission, startRecording, state, stopRecording, reset],
  )

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>
}

export const useAudio = () => {
  const ctx = useContext(AudioContext)
  if (!ctx) throw new Error('useAudio must be used within an AudioProvider')
  return ctx
}
