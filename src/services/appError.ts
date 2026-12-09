export type AppErrorDetails = {
  code: string
  title: string
  message: string
  reason: string
  action: string
  status?: number
}

const CLIENT_ERRORS: Record<string, Omit<AppErrorDetails, 'code' | 'status'>> = {
  NETWORK_OFFLINE: {
    title: 'This computer is offline',
    message: 'The kiosk cannot reach the server.',
    reason: 'The browser reports that the network is disconnected.',
    action: 'Check the internet or local network, then try again.',
  },
  NETWORK_TIMEOUT: {
    title: 'The request took too long',
    message: 'The kiosk stopped waiting for a reply.',
    reason: 'The server or picture service did not answer in time.',
    action: 'Wait a moment, then try again.',
  },
  NETWORK_UNREACHABLE: {
    title: 'The kiosk server did not answer',
    message: 'The page could not complete this request.',
    reason: 'The local server is down, or the connection dropped.',
    action: 'Refresh the page. If it keeps failing, ask the organiser to restart the kiosk server.',
  },
  BAD_RESPONSE: {
    title: 'The server reply could not be read',
    message: 'The kiosk received a response it does not understand.',
    reason: 'The server did not return valid JSON.',
    action: 'Refresh the page and try again.',
  },
  IMAGE_LOAD_FAILED: {
    title: 'This picture could not be shown',
    message: 'The saved picture did not load on this screen.',
    reason: 'The image file is missing, blocked, or the session cannot read it.',
    action: 'Refresh the gallery. If it stays missing, sign in again or make the picture again.',
  },
  LOGIN_MISSING_FIELDS: {
    title: 'Sign in details are missing',
    message: 'Enter both the kiosk name and the password.',
    reason: 'One or both sign-in fields were empty.',
    action: 'Fill in both fields, then tap Sign in.',
  },
  PROMPT_EMPTY: {
    title: 'No picture idea yet',
    message: 'Write a picture idea before making a picture.',
    reason: 'The prompt box was empty.',
    action: 'Type an idea, then tap Make picture.',
  },
  MIC_PERMISSION_DENIED: {
    title: 'Microphone access blocked',
    message: 'This kiosk cannot hear you until the mic is allowed.',
    reason: 'The browser denied or could not open the microphone.',
    action: 'Allow the microphone for this site, then tap the mic again.',
  },
  AUDIO_MISSING: {
    title: 'No recording to transcribe',
    message: 'The kiosk did not capture any microphone audio.',
    reason: 'Recording stopped without usable audio.',
    action: 'Tap the mic, speak your idea, then tap the mic again to stop.',
  },
  TRANSCRIBE_EMPTY: {
    title: 'Nothing was heard',
    message: 'Speech-to-text came back empty.',
    reason: 'No words were recognized in the recording.',
    action: 'Speak a little louder or closer to the mic, then try again.',
  },
  UNKNOWN: {
    title: 'Something went wrong',
    message: 'The kiosk could not finish this action.',
    reason: 'An unexpected error happened on this screen.',
    action: 'Try again. If it keeps failing, refresh the page.',
  },
}

export class AppError extends Error {
  code: string
  title: string
  reason: string
  action: string
  status?: number

  constructor(details: AppErrorDetails) {
    super(details.message)
    this.name = 'AppError'
    this.code = details.code
    this.title = details.title
    this.reason = details.reason
    this.action = details.action
    this.status = details.status
  }
}

export const appErrorFromCode = (code: string, status?: number) => {
  const preset = CLIENT_ERRORS[code] || CLIENT_ERRORS.UNKNOWN
  return new AppError({ code: CLIENT_ERRORS[code] ? code : 'UNKNOWN', status, ...preset })
}

export const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) return error
  if (error instanceof DOMException && error.name === 'AbortError') {
    return appErrorFromCode('NETWORK_TIMEOUT')
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return appErrorFromCode('NETWORK_OFFLINE')
  }
  if (error instanceof TypeError) {
    return appErrorFromCode('NETWORK_UNREACHABLE')
  }
  if (error instanceof Error && error.message) {
    return new AppError({
      code: 'UNKNOWN',
      title: CLIENT_ERRORS.UNKNOWN.title,
      message: CLIENT_ERRORS.UNKNOWN.message,
      reason: error.message,
      action: CLIENT_ERRORS.UNKNOWN.action,
    })
  }
  return appErrorFromCode('UNKNOWN')
}

export const appErrorFromResponse = (status: number, data: unknown) => {
  const payload = data as Partial<AppErrorDetails> | null
  if (payload?.title && payload?.message && payload?.reason) {
    return new AppError({
      code: payload.code || 'UNKNOWN',
      title: payload.title,
      message: payload.message,
      reason: payload.reason,
      action: payload.action || CLIENT_ERRORS.UNKNOWN.action,
      status,
    })
  }
  if (payload?.message) {
    return new AppError({
      code: payload.code || 'UNKNOWN',
      title: 'The request failed',
      message: payload.message,
      reason: `The server returned status ${status}.`,
      action: CLIENT_ERRORS.UNKNOWN.action,
      status,
    })
  }
  return appErrorFromCode('BAD_RESPONSE', status)
}
