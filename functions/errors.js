const { json } = require('./response')

const ERRORS = {
  BAD_JSON: {
    status: 400,
    title: 'The request could not be read',
    message: 'The kiosk sent a request the server could not understand.',
    reason: 'The request body was not valid JSON.',
    action: 'Try again. If it keeps failing, refresh the page.',
  },
  LOGIN_MISSING_FIELDS: {
    status: 400,
    title: 'Sign in details are missing',
    message: 'Enter both the kiosk name and the password.',
    reason: 'One or both sign-in fields were empty.',
    action: 'Fill in both fields, then tap Sign in.',
  },
  LOGIN_INVALID: {
    status: 401,
    title: 'Sign in failed',
    message: 'That kiosk name or password is wrong.',
    reason: 'The name and password did not match a kiosk account.',
    action: 'Check the kiosk name and password, then try again.',
  },
  UNAUTHENTICATED: {
    status: 401,
    title: 'Sign in required',
    message: 'This kiosk needs a signed-in account.',
    reason: 'No valid sign-in session was found.',
    action: 'Sign in, then try again.',
  },
  SESSION_EXPIRED: {
    status: 401,
    title: 'Sign in expired',
    message: 'This kiosk session is no longer valid.',
    reason: 'The sign-in cookie is missing, expired, or was cleared.',
    action: 'Sign in again.',
  },
  METHOD_NOT_ALLOWED: {
    status: 405,
    title: 'That action is not allowed',
    message: 'The kiosk used the wrong request type for this action.',
    reason: 'The server only accepts a specific method for this route.',
    action: 'Refresh the page and try the action again.',
  },
  UNKNOWN_ROUTE: {
    status: 404,
    title: 'That kiosk action was not found',
    message: 'The server does not have this request path.',
    reason: 'The page asked for an API route that is not available.',
    action: 'Go back home and open Prompt Picture Studio again.',
  },
  PROMPT_EMPTY: {
    status: 400,
    title: 'No picture idea yet',
    message: 'Write a picture idea before making a picture.',
    reason: 'The prompt box was empty.',
    action: 'Type an idea, then tap Make picture.',
  },
  PROMPT_TOO_LONG: {
    status: 400,
    title: 'The picture idea is too long',
    message: 'Shorten the prompt to 4000 characters or fewer.',
    reason: 'The prompt went past the 4000 character limit.',
    action: 'Delete some words, then tap Make picture.',
  },
  ORIENTATION_INVALID: {
    status: 400,
    title: 'Picture shape is not valid',
    message: 'Choose Landscape or Portrait.',
    reason: 'The request did not include a supported picture shape.',
    action: 'Pick Landscape or Portrait, then tap Make picture.',
  },
  RATE_LIMITED: {
    status: 429,
    title: 'Too many pictures',
    message: 'This kiosk has made too many pictures in a short time.',
    reason: 'The picture limit for this computer was reached.',
    action: 'Wait a few minutes, then try again.',
  },
  AUDIO_MISSING: {
    status: 400,
    title: 'No recording to transcribe',
    message: 'The kiosk did not receive any microphone audio.',
    reason: 'The audio payload was missing or empty.',
    action: 'Tap the mic, speak your idea, then tap the mic again to stop.',
  },
  AUDIO_TOO_LARGE: {
    status: 413,
    title: 'The recording is too long',
    message: 'That microphone recording is larger than the kiosk can send.',
    reason: 'The audio was over the 8 MB size limit.',
    action: 'Record a shorter idea (under about 60 seconds), then try again.',
  },
  TRANSCRIBE_EMPTY: {
    status: 400,
    title: 'Nothing was heard',
    message: 'Speech-to-text came back empty.',
    reason: 'OpenAI returned no words for this recording.',
    action: 'Speak a little louder or closer to the mic, then try again.',
  },
  OPENAI_KEY_MISSING: {
    status: 500,
    title: 'OpenAI is not configured',
    message: 'The kiosk cannot call OpenAI until the key is set.',
    reason: 'OPENAI_API_KEY is missing on the server.',
    action: 'Ask the organiser to add the OpenAI key, then try again.',
  },
  OPENAI_AUTH: {
    status: 502,
    title: 'OpenAI rejected the kiosk',
    message: 'OpenAI did not accept the server key.',
    reason: 'The OpenAI key is invalid, revoked, or not allowed for this model.',
    action: 'Ask the organiser to check the OpenAI key.',
  },
  OPENAI_RATE_LIMIT: {
    status: 429,
    title: 'OpenAI is busy',
    message: 'OpenAI asked the kiosk to slow down.',
    reason: 'The OpenAI account hit a rate or quota limit.',
    action: 'Wait a minute, then try again.',
  },
  OPENAI_CONTENT: {
    status: 400,
    title: 'That picture idea was blocked',
    message: 'The picture service would not make this picture.',
    reason: 'The prompt was rejected by the picture safety check.',
    action: 'Change the idea, then try again.',
  },
  OPENAI_BAD_REQUEST: {
    status: 400,
    title: 'The OpenAI request was rejected',
    message: 'OpenAI could not use this request.',
    reason: 'The model, audio, size, or prompt was not accepted.',
    action: 'Try again with a shorter recording or a simpler idea.',
  },
  OPENAI_UNAVAILABLE: {
    status: 502,
    title: 'OpenAI is unavailable',
    message: 'OpenAI did not finish this request.',
    reason: 'The OpenAI service failed or timed out.',
    action: 'Wait a moment, then try again.',
  },
  OPENAI_EMPTY_RESULT: {
    status: 502,
    title: 'No picture came back',
    message: 'The picture service answered without an image.',
    reason: 'OpenAI returned a success response with no picture data.',
    action: 'Tap Make picture again.',
  },
  IMAGE_SAVE_FAILED: {
    status: 500,
    title: 'The picture could not be saved',
    message: 'The picture was made, but the kiosk could not store it.',
    reason: 'Saving the image file or gallery record failed.',
    action: 'Try again. If it keeps failing, ask the organiser to check disk and database access.',
  },
  IMAGE_TOO_LARGE: {
    status: 500,
    title: 'The picture file is too large',
    message: 'The generated picture is bigger than the kiosk can save.',
    reason: 'The image was larger than 8 MB.',
    action: 'Try again with a simpler idea.',
  },
  PICTURE_ID_MISSING: {
    status: 400,
    title: 'No picture was selected',
    message: 'The kiosk needs a picture id before it can delete.',
    reason: 'The delete request did not include a picture id.',
    action: 'Open the picture again, then tap Delete.',
  },
  PICTURE_NOT_FOUND: {
    status: 404,
    title: 'Picture not found',
    message: 'That picture is no longer in the gallery.',
    reason: 'The picture id does not match a saved picture.',
    action: 'Refresh the gallery.',
  },
  PICTURE_DELETE_FAILED: {
    status: 500,
    title: 'The picture could not be deleted',
    message: 'The kiosk could not remove this picture.',
    reason: 'Deleting the gallery record or picture file failed.',
    action: 'Try again. If it keeps failing, ask the organiser to check disk and database access.',
  },
  GALLERY_LOAD_FAILED: {
    status: 500,
    title: 'The gallery could not load',
    message: 'Saved pictures could not be listed.',
    reason: 'The gallery database query failed.',
    action: 'Tap Try again. If it keeps failing, ask the organiser to check the database.',
  },
  MEDIA_NOT_FOUND: {
    status: 404,
    title: 'Picture not found',
    message: 'This saved picture file is missing.',
    reason: 'The gallery listed a picture whose file is not on disk.',
    action: 'Refresh the gallery. If the picture stays missing, make it again.',
  },
  MEDIA_PATH_INVALID: {
    status: 404,
    title: 'Picture path is not valid',
    message: 'The kiosk refused this picture address.',
    reason: 'The picture path pointed outside the saved pictures folder.',
    action: 'Open the picture from the gallery instead of a typed address.',
  },
  REQUEST_TOO_LARGE: {
    status: 413,
    title: 'The request is too large',
    message: 'The kiosk sent more data than the server accepts.',
    reason: 'The request body was over the 12 MB limit.',
    action: 'Shorten the request and try again.',
  },
  DATABASE_UNAVAILABLE: {
    status: 503,
    title: 'The kiosk database is unavailable',
    message: 'The server could not reach the saved data.',
    reason: 'PostgreSQL is down, or DATABASE_URL is missing or wrong.',
    action: 'Ask the organiser to check the database, then try again.',
  },
  CONFIG_MISSING: {
    status: 500,
    title: 'The kiosk server is not fully configured',
    message: 'A required server setting is missing.',
    reason: 'A needed environment value such as SESSION_SECRET is not set.',
    action: 'Ask the organiser to check the server settings.',
  },
  SERVER_ERROR: {
    status: 500,
    title: 'Something went wrong on the kiosk',
    message: 'The server could not finish this request.',
    reason: 'An unexpected server error happened.',
    action: 'Try again. If it keeps failing, refresh the page.',
  },
}

const classifyUnknown = (error) => {
  const message = String(error?.message || '')
  const code = String(error?.code || '')

  if (message.includes('DATABASE_URL') || code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === '57P01') {
    return 'DATABASE_UNAVAILABLE'
  }
  if (message.includes('SESSION_SECRET')) return 'CONFIG_MISSING'
  if (message.includes('OPENAI_API_KEY')) return 'OPENAI_KEY_MISSING'
  if (message.includes('Request is too large')) return 'REQUEST_TOO_LARGE'
  if (error instanceof SyntaxError) return 'BAD_JSON'
  if (code === 'ENOENT' || code === 'EACCES' || code === 'EPERM') return 'IMAGE_SAVE_FAILED'
  return 'SERVER_ERROR'
}

const errorBody = (code, extras = {}) => {
  const preset = ERRORS[code] || ERRORS.SERVER_ERROR
  const resolved = ERRORS[code] ? code : 'SERVER_ERROR'
  return {
    status: extras.status || preset.status,
    body: {
      success: false,
      code: resolved,
      title: extras.title || preset.title,
      message: extras.message || preset.message,
      reason: extras.reason || preset.reason,
      action: extras.action || preset.action,
    },
  }
}

const fail = (code, extras = {}) => {
  const payload = errorBody(code, extras)
  return json(payload.status, payload.body)
}

const failFromError = (error, fallbackCode = 'SERVER_ERROR') => {
  if (error?.appCode) return fail(error.appCode)
  const classified = classifyUnknown(error)
  if (classified !== 'SERVER_ERROR') return fail(classified)
  return fail(fallbackCode)
}

const appError = (code, extras = {}) => {
  const error = new Error(extras.message || ERRORS[code]?.message || 'Server error')
  error.appCode = code
  return error
}

module.exports = {
  ERRORS,
  errorBody,
  fail,
  failFromError,
  appError,
  classifyUnknown,
}
