import { AppError, appErrorFromCode, appErrorFromResponse, toAppError } from './appError'

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
}

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'
const DEFAULT_TIMEOUT_MS = 20000
const TRANSCRIBE_TIMEOUT_MS = 60000
const GENERATE_TIMEOUT_MS = 120000

const timeoutFor = (path: string) => {
  if (path.startsWith('/prompt-picture')) return GENERATE_TIMEOUT_MS
  if (path.startsWith('/transcribe')) return TRANSCRIBE_TIMEOUT_MS
  return DEFAULT_TIMEOUT_MS
}

const request = async <T>(path: string, init: RequestInit): Promise<T> => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw appErrorFromCode('NETWORK_OFFLINE')
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutFor(path))

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...DEFAULT_HEADERS,
        ...init.headers,
      },
      signal: controller.signal,
    })
    return handleResponse<T>(response)
  } catch (error) {
    throw toAppError(error)
  } finally {
    window.clearTimeout(timer)
  }
}

export const apiClient = {
  get<T>(path: string, init?: RequestInit): Promise<T> {
    return request<T>(path, { ...init, method: 'GET' })
  },

  post<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
    return request<T>(path, {
      ...init,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  },

  delete<T>(path: string, init?: RequestInit): Promise<T> {
    return request<T>(path, { ...init, method: 'DELETE' })
  },
}

async function handleResponse<T>(response: Response): Promise<T> {
  const raw = await response.text()
  let data: unknown = null
  if (raw) {
    try {
      data = JSON.parse(raw)
    } catch {
      if (!response.ok) throw appErrorFromCode('BAD_RESPONSE', response.status)
    }
  }
  if (!response.ok) {
    throw appErrorFromResponse(response.status, data)
  }
  return data as T
}

export const isUnauthorized = (error: unknown) => error instanceof AppError && error.status === 401
