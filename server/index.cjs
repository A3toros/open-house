const fs = require('fs')
const path = require('path')
const http = require('http')
const { URL } = require('url')

require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

const { readSession, cookieHeader, createSessionToken, login } = require('../functions/auth')
const { getMediaDir } = require('../functions/imageStore')
const { errorBody, failFromError } = require('../functions/errors')

const PORT = Number(process.env.PORT || 8787)
const HOST = process.env.HOST || '127.0.0.1'
const DIST_DIR = path.join(__dirname, '..', 'dist')
const PUBLIC_DIR = path.join(__dirname, '..', 'public')
const MAX_BODY = 12 * 1024 * 1024
const GENERATE_LIMIT = 20
const GENERATE_WINDOW_MS = 10 * 60 * 1000
const generateHits = new Map()

const FUNCTION_FILES = {
  'prompt-picture': '../functions/prompt-picture',
  transcribe: '../functions/transcribe',
  gallery: '../functions/gallery',
  'photo-booth': '../functions/photo-booth',
  'superhero-portrait': '../functions/superhero-portrait',
  'send-photo-email': '../functions/send-photo-email',
  'voice-challenge': '../functions/voice-challenge',
  'story-forge': '../functions/story-forge',
  'story-ending': '../functions/story-ending',
  'culture-translator': '../functions/culture-translator',
  riddles: '../functions/riddles',
  'debate-arena': '../functions/debate-arena',
  'persona-builder': '../functions/persona-builder',
  'persona-chat': '../functions/persona-chat',
  'vocabulary-rpg': '../functions/vocabulary-rpg',
  'parent-corner': '../functions/parent-corner',
  'escape-mission': '../functions/escape-mission',
  'log-event': '../functions/log-event',
  'thai-tts': '../functions/thai-tts',
  'english-tts': '../functions/english-tts',
  assemblyai: '../functions/assemblyai',
  debug: '../functions/debug',
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
}

const send = (res, status, body, headers = {}) => {
  const payload = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': typeof body === 'string' || Buffer.isBuffer(body) ? headers['Content-Type'] || 'text/plain' : 'application/json',
    ...headers,
  })
  res.end(payload)
}

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('Request is too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })

const clientIp = (req) => req.socket.remoteAddress || 'unknown'

const allowGenerate = (ip) => {
  const now = Date.now()
  const current = generateHits.get(ip) || []
  const recent = current.filter((stamp) => now - stamp < GENERATE_WINDOW_MS)
  if (recent.length >= GENERATE_LIMIT) {
    generateHits.set(ip, recent)
    return false
  }
  recent.push(now)
  generateHits.set(ip, recent)
  return true
}

const safeJoin = (root, requestPath) => {
  // Strip leading slashes so path.resolve keeps `root` on Linux
  // (absolute "/assets/..." would otherwise resolve to the filesystem root).
  const decoded = decodeURIComponent(String(requestPath || '').split('?')[0])
  const relative = decoded.replace(/^[/\\]+/, '')
  if (!relative || relative.includes('\0')) return null
  const resolvedRoot = path.resolve(root)
  const resolved = path.resolve(resolvedRoot, relative)
  const rootPrefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : resolvedRoot + path.sep
  if (resolved !== resolvedRoot && !resolved.startsWith(rootPrefix)) return null
  return resolved
}

const sendFile = (res, filePath) => {
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return false
  const ext = path.extname(filePath).toLowerCase()
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' }
  if (filePath.includes(`${path.sep}pics${path.sep}`)) {
    headers['Cache-Control'] = 'public, max-age=31536000, immutable'
  }
  res.writeHead(200, headers)
  fs.createReadStream(filePath).pipe(res)
  return true
}

const sendFail = (res, code) => {
  const payload = errorBody(code)
  send(res, payload.status, payload.body)
}

const requireSession = (req, res) => {
  const session = readSession(req.headers.cookie)
  if (session) return session
  sendFail(res, req.headers.cookie ? 'SESSION_EXPIRED' : 'UNAUTHENTICATED')
  return null
}

const handleLogin = async (req, res) => {
  let body
  try {
    body = JSON.parse((await readBody(req)) || '{}')
  } catch {
    return sendFail(res, 'BAD_JSON')
  }
  const username = String(body.username || '').trim()
  const password = String(body.password || '')
  if (!username || !password) {
    return sendFail(res, 'LOGIN_MISSING_FIELDS')
  }
  const user = await login(username, password)
  if (!user) {
    return sendFail(res, 'LOGIN_INVALID')
  }
  const token = createSessionToken(user.username)
  send(res, 200, { success: true, username: user.username }, { 'Set-Cookie': cookieHeader(token) })
}

const handleLogout = (_req, res) => {
  send(res, 200, { success: true }, { 'Set-Cookie': cookieHeader('', { clear: true }) })
}

const handleSession = (req, res) => {
  const session = readSession(req.headers.cookie)
  if (!session) return sendFail(res, req.headers.cookie ? 'SESSION_EXPIRED' : 'UNAUTHENTICATED')
  send(res, 200, { success: true, username: session.username })
}

const handleApi = async (req, res, pathname, searchParams) => {
  if (pathname === '/api/login') {
    if (req.method !== 'POST') return sendFail(res, 'METHOD_NOT_ALLOWED')
    return handleLogin(req, res)
  }
  if (pathname === '/api/logout') {
    if (req.method !== 'POST') return sendFail(res, 'METHOD_NOT_ALLOWED')
    return handleLogout(req, res)
  }
  if (pathname === '/api/session') {
    if (req.method !== 'GET') return sendFail(res, 'METHOD_NOT_ALLOWED')
    return handleSession(req, res)
  }

  if (!requireSession(req, res)) return

  const name = pathname.replace(/^\/api\//, '').split('/')[0]
  const modulePath = FUNCTION_FILES[name]
  if (!modulePath) return sendFail(res, 'UNKNOWN_ROUTE')

  if (['prompt-picture', 'photo-booth', 'superhero-portrait'].includes(name) && req.method === 'POST') {
    if (!allowGenerate(clientIp(req))) {
      return sendFail(res, 'RATE_LIMITED')
    }
  }

  const handler = require(modulePath).handler
  const body = req.method === 'GET' || req.method === 'OPTIONS' ? '' : await readBody(req)
  const queryStringParameters = Object.fromEntries(searchParams.entries())
  const result = await handler({
    httpMethod: req.method,
    headers: req.headers,
    body,
    queryStringParameters,
    path: pathname,
  })

  const status = result.statusCode || 200
  const headers = { ...(result.headers || {}) }
  res.writeHead(status, headers)
  res.end(result.body || '')
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
    const pathname = url.pathname

    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, pathname, url.searchParams)
    }

    if (pathname.startsWith('/media/generated/')) {
      if (!requireSession(req, res)) return
      const filePath = safeJoin(getMediaDir(), pathname.replace('/media/generated/', ''))
      if (!filePath) return sendFail(res, 'MEDIA_PATH_INVALID')
      if (sendFile(res, filePath)) return
      return sendFail(res, 'MEDIA_NOT_FOUND')
    }

    const publicFile = safeJoin(PUBLIC_DIR, pathname)
    if (pathname !== '/' && sendFile(res, publicFile)) return

    const distFile = safeJoin(DIST_DIR, pathname === '/' ? 'index.html' : pathname)
    if (sendFile(res, distFile)) return

    const spa = path.join(DIST_DIR, 'index.html')
    if (fs.existsSync(spa)) {
      return sendFile(res, spa)
    }

    send(res, 404, 'Not found')
  } catch (error) {
    console.error('server error', error)
    const result = failFromError(error)
    send(res, result.statusCode, JSON.parse(result.body))
  }
})

server.listen(PORT, HOST, () => {
  console.log(`Open House server listening on http://${HOST}:${PORT}`)
})
