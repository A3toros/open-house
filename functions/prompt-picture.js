const { ok } = require('./response')
const { fail, failFromError, appError } = require('./errors')
const { saveGeneratedImage } = require('./imageStore')

const OPENAI_API_KEY = process.env.OPENAI_API_KEY
const IMAGE_MODEL = 'gpt-image-2.5-flare'
const IMAGE_QUALITY = 'medium'
const ORIENTATION_SIZE = {
  landscape: '1536x1024',
  portrait: '1024x1536',
}
const OPENAI_TIMEOUT_MS = 90000

const findImageUrl = (payload) => {
  const first = payload?.data?.[0]
  if (!first) return null
  if (typeof first.b64_json === 'string' && first.b64_json) {
    return `data:image/png;base64,${first.b64_json}`
  }
  if (typeof first.url === 'string' && first.url.startsWith('http')) return first.url
  return null
}

const classifyOpenAiFailure = (status, payload) => {
  const code = String(payload?.error?.code || payload?.error?.type || '').toLowerCase()
  const message = String(payload?.error?.message || '').toLowerCase()
  if (status === 401 || status === 403) return 'OPENAI_AUTH'
  if (status === 429) return 'OPENAI_RATE_LIMIT'
  if (
    status === 400 &&
    (code.includes('content') ||
      code.includes('safety') ||
      message.includes('safety') ||
      message.includes('content policy') ||
      message.includes('rejected'))
  ) {
    return 'OPENAI_CONTENT'
  }
  if (status === 400) return 'OPENAI_BAD_REQUEST'
  return 'OPENAI_UNAVAILABLE'
}

const generateOpenAiImage = async (prompt, size) => {
  if (!OPENAI_API_KEY) {
    throw appError('OPENAI_KEY_MISSING')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS)

  try {
    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt,
        n: 1,
        size,
        quality: IMAGE_QUALITY,
      }),
      signal: controller.signal,
    })

    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      throw appError(classifyOpenAiFailure(response.status, payload))
    }
    return payload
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

    const prompt = String(body.prompt || '').trim()
    const sessionId = body.sessionId || null
    const orientation = String(body.orientation || 'landscape').trim().toLowerCase()
    const size = ORIENTATION_SIZE[orientation]

    if (!prompt) return fail('PROMPT_EMPTY')
    if (prompt.length > 4000) return fail('PROMPT_TOO_LONG')
    if (!size) return fail('ORIENTATION_INVALID')

    const imagePrompt = [
      orientation === 'portrait'
        ? 'Compose the picture as a tall portrait image.'
        : 'Compose the picture as a wide landscape image.',
      prompt,
      'No text, logos, or watermarks in the picture.',
    ].join(' ')

    const imageResponse = await generateOpenAiImage(imagePrompt, size)
    const generated = findImageUrl(imageResponse)
    if (!generated) {
      throw appError('OPENAI_EMPTY_RESULT')
    }

    const saved = await saveGeneratedImage({
      imageValue: generated,
      activitySlug: 'prompt-picture',
      prompt,
      style: orientation,
      sessionId,
    })

    return ok({
      imageUrl: saved.publicUrl,
      prompt,
      orientation,
    })
  } catch (error) {
    console.error('prompt-picture error', error)
    return failFromError(error)
  }
}
