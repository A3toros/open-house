const { ok } = require('./response')
const { fail, failFromError, appError } = require('./errors')

const OPENAI_API_KEY = process.env.OPENAI_API_KEY
const TRANSCRIBE_MODEL = 'whisper-1'
const OPENAI_TIMEOUT_MS = 60000
const MAX_AUDIO_BYTES = 8 * 1024 * 1024
const MAX_BASE64_CHARS = 10 * 1024 * 1024

const classifyOpenAiFailure = (status, payload) => {
  const code = String(payload?.error?.code || payload?.error?.type || '').toLowerCase()
  const message = String(payload?.error?.message || '').toLowerCase()
  if (status === 401 || status === 403) return 'OPENAI_AUTH'
  if (status === 429) return 'OPENAI_RATE_LIMIT'
  if (status === 400 && (code.includes('audio') || message.includes('audio') || message.includes('format'))) {
    return 'OPENAI_BAD_REQUEST'
  }
  if (status === 400) return 'OPENAI_BAD_REQUEST'
  return 'OPENAI_UNAVAILABLE'
}

const extensionForMime = (mimeType) => {
  const mime = String(mimeType || '').toLowerCase()
  if (mime.includes('mp4') || mime.includes('m4a')) return 'm4a'
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3'
  if (mime.includes('wav')) return 'wav'
  if (mime.includes('ogg')) return 'ogg'
  return 'webm'
}

const transcribeWithOpenAi = async (buffer, mimeType) => {
  if (!OPENAI_API_KEY) {
    throw appError('OPENAI_KEY_MISSING')
  }

  const form = new FormData()
  const filename = `recording.${extensionForMime(mimeType)}`
  form.append('file', new Blob([buffer], { type: mimeType || 'audio/webm' }), filename)
  form.append('model', TRANSCRIBE_MODEL)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS)

  try {
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: form,
      signal: controller.signal,
    })

    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      throw appError(classifyOpenAiFailure(response.status, payload))
    }

    const text = String(payload?.text || '').trim()
    if (!text) {
      throw appError('TRANSCRIBE_EMPTY')
    }
    return text
  } catch (error) {
    if (error?.appCode) throw error
    throw appError('OPENAI_UNAVAILABLE')
  } finally {
    clearTimeout(timer)
  }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return ok()
  if (event.httpMethod !== 'POST') return fail('METHOD_NOT_ALLOWED')

  try {
    let body
    try {
      body = JSON.parse(event.body || '{}')
    } catch {
      return fail('BAD_JSON')
    }

    const audioBlob = typeof body.audioBlob === 'string' ? body.audioBlob.trim() : ''
    const mimeType = typeof body.mimeType === 'string' && body.mimeType.trim() ? body.mimeType.trim() : 'audio/webm'

    if (!audioBlob) {
      return fail('AUDIO_MISSING')
    }
    if (audioBlob.length > MAX_BASE64_CHARS) {
      return fail('AUDIO_TOO_LARGE')
    }

    let buffer
    try {
      buffer = Buffer.from(audioBlob, 'base64')
    } catch {
      return fail('AUDIO_MISSING')
    }

    if (!buffer.length) {
      return fail('AUDIO_MISSING')
    }
    if (buffer.length > MAX_AUDIO_BYTES) {
      return fail('AUDIO_TOO_LARGE')
    }

    const text = await transcribeWithOpenAi(buffer, mimeType)
    return ok({ text })
  } catch (error) {
    return failFromError(error, 'OPENAI_UNAVAILABLE')
  }
}
