const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const { query } = require('./db')

const COOKIE_NAME = 'oh_session'
const SESSION_HOURS = 16

const getSecret = () => {
  const secret = process.env.SESSION_SECRET
  if (!secret) throw new Error('SESSION_SECRET is required')
  return secret
}

const parseCookies = (cookieHeader = '') => {
  return cookieHeader.split(';').reduce((acc, part) => {
    const [rawKey, ...rest] = part.trim().split('=')
    if (!rawKey) return acc
    acc[rawKey] = decodeURIComponent(rest.join('=') || '')
    return acc
  }, {})
}

const sign = (value) => crypto.createHmac('sha256', getSecret()).update(value).digest('base64url')

const createSessionToken = (username) => {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_HOURS * 60 * 60 * 1000 }),
  ).toString('base64url')
  return `${payload}.${sign(payload)}`
}

const readSession = (cookieHeader) => {
  try {
    const token = parseCookies(cookieHeader)[COOKIE_NAME]
    if (!token) return null
    const [payload, signature] = token.split('.')
    if (!payload || !signature) return null
    const expected = sign(payload)
    const left = Buffer.from(signature)
    const right = Buffer.from(expected)
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!data?.u || !data?.exp || Date.now() > data.exp) return null
    return { username: data.u }
  } catch {
    return null
  }
}

const cookieHeader = (token, { clear = false } = {}) => {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  if (clear) {
    return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
  }
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_HOURS * 60 * 60}${secure}`
}

const findUser = async (username) => {
  const result = await query('SELECT username, password_hash FROM kiosk_users WHERE username = $1', [username])
  return result.rows[0] || null
}

const login = async (username, password) => {
  const user = await findUser(username)
  if (!user) return null
  const ok = await bcrypt.compare(password, user.password_hash)
  return ok ? { username: user.username } : null
}

const hashPassword = (password) => bcrypt.hash(password, 10)

module.exports = {
  COOKIE_NAME,
  parseCookies,
  createSessionToken,
  readSession,
  cookieHeader,
  login,
  hashPassword,
}
