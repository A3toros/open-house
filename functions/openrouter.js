const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args))
const crypto = require('crypto')
// const { getSql } = require('./db')

// Model configuration (inlined to avoid bundling issues)
const activityModels = {
  'voice-challenge': {
    primary: 'openai/gpt-4o-mini',
    fallback: 'anthropic/claude-3-haiku',
  },
  'photo-booth': {
    primary: 'google/gemini-2.5-flash-image',
    fallback: 'stability/stable-diffusion-xl',
  },
  'story-forge': {
    primary: 'anthropic/claude-3-haiku',
    fallback: 'mistralai/mistral-nemo-mini',
  },
  'story-ending': {
    primary: 'anthropic/claude-3-haiku',
  },
  'culture-translator': {
    primary: 'nousresearch/nous-hermes-2-vision-7b',
    fallback: 'allenai/molmo-7b-d',
  },
  'escape-mission': {
    primary: 'anthropic/claude-3-haiku',
    fallback: 'meta-llama/llama-3.1-8b-instruct',
  },
  'debate-arena': {
    primary: 'anthropic/claude-3-haiku',
    fallback: 'meta-llama/llama-3.1-8b-instruct',
  },
  'persona-builder': {
    primary: 'anthropic/claude-3-haiku',
    fallback: 'mistralai/mistral-nemo-mini',
  },
  'vocabulary-rpg': {
    primary: 'anthropic/claude-3-haiku',
  },
  'parent-corner': {
    primary: 'anthropic/claude-3-haiku',
  },
}

function getModelForActivity(activitySlug) {
  const envKey = `VITE_MODEL_${activitySlug.toUpperCase().replace(/-/g, '_')}`
  const envOverride = process.env[envKey]
  if (envOverride) {
    return { primary: envOverride }
  }
  return activityModels[activitySlug] || { primary: 'anthropic/claude-3-haiku' }
}

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'

if (!OPENROUTER_API_KEY) {
  console.warn('OPENROUTER_API_KEY is not set. OpenRouter calls will fail.')
}

const hashPayload = (payload) =>
  crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')

const getCacheEntry = async (requestHash) => {
  try {
    // Database operations removed - cache disabled
    return null // Cache disabled
  } catch (error) {
    console.error('Cache get error (non-fatal):', error.message)
    return null
  }
}

const setCacheEntry = async (requestHash, activitySlug, payload) => {
  try {
    // Database operations removed - cache disabled
  } catch (error) {
    console.error('Cache set error (non-fatal):', error.message)
  }
}

async function chatCompletion(payload, options = {}) {
  if (!OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY is required')
  }

  const activitySlug = options.activitySlug || 'general'
  const useCache = options.cache !== false
  const requestHash = useCache ? hashPayload({ activitySlug, payload }) : null

  if (requestHash) {
    const cached = await getCacheEntry(requestHash)
    if (cached) {
      return cached.payload
    }
  }

  const maxRetries = options.retries ?? 3
  let lastError

  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    try {
      const modelConfig = getModelForActivity(activitySlug)
      const requestPayload = {
        ...payload,
        model: payload.model || modelConfig.primary,
      }

      const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          'HTTP-Referer': process.env.URL || 'https://ep-open-house.netlify.app',
          'X-Title': 'Greeniverse Eco-Campus Open House 2026',
        },
        body: JSON.stringify(requestPayload),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`OpenRouter error (${response.status}): ${errorText}`)
      }

      const data = await response.json()

      if (requestHash) {
        await setCacheEntry(requestHash, activitySlug, data)
      }

      return data
    } catch (error) {
      lastError = error
      const delay = Math.min(1000, 300 * Math.pow(2, attempt))
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }

  throw lastError
}

module.exports = {
  chatCompletion,
}

