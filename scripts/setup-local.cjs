const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { Client } = require('pg')
const { hashPassword } = require('../functions/auth')

require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

const randomPassword = () => crypto.randomBytes(9).toString('base64url')

const upsertEnv = (updates) => {
  const envPath = path.join(__dirname, '..', '.env')
  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : ''
  const lines = existing.split(/\r?\n/)
  const keys = new Set(Object.keys(updates))
  const next = lines.filter((line) => {
    const key = line.split('=')[0]
    return line && !keys.has(key)
  })

  Object.entries(updates).forEach(([key, value]) => {
    next.push(`${key}=${value}`)
  })
  fs.writeFileSync(envPath, `${next.join('\n')}\n`)
}

const connectAdmin = async () => {
  const candidates = [
    process.env.DATABASE_ADMIN_URL,
    process.env.DATABASE_URL ? process.env.DATABASE_URL.replace(/\/[^/]+$/, '/postgres') : null,
    process.env.PGPASSWORD ? `postgres://postgres:${encodeURIComponent(process.env.PGPASSWORD)}@127.0.0.1:5432/postgres` : null,
    'postgres://postgres@127.0.0.1:5432/postgres',
    'postgres://postgres:postgres@127.0.0.1:5432/postgres',
    'postgres://postgres:admin@127.0.0.1:5432/postgres',
  ].filter(Boolean)

  let lastError
  for (const connectionString of candidates) {
    const client = new Client({ connectionString })
    try {
      await client.connect()
      return { client, connectionString }
    } catch (error) {
      lastError = error
      try {
        await client.end()
      } catch {
        // ignore
      }
    }
  }
  throw lastError || new Error('Could not connect to PostgreSQL. Set DATABASE_ADMIN_URL or PGPASSWORD.')
}

const main = async () => {
  const { client: admin, connectionString } = await connectAdmin()
  const dbName = 'open_house'
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])
  if (!exists.rowCount) {
    await admin.query(`CREATE DATABASE ${dbName}`)
  }
  await admin.end()

  const parsed = new URL(connectionString)
  parsed.pathname = `/${dbName}`
  const databaseUrl = parsed.toString()

  const db = new Client({ connectionString: databaseUrl })
  await db.connect()
  const schema = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8')
  await db.query(schema)

  const kiosk1 = process.env.KIOSK1_PASSWORD || randomPassword()
  const kiosk2 = process.env.KIOSK2_PASSWORD || randomPassword()
  const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')

  for (const [username, passwordValue] of [
    ['user1', kiosk1],
    ['user2', kiosk2],
  ]) {
    const hash = await hashPassword(passwordValue)
    await db.query(
      `INSERT INTO kiosk_users (username, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
      [username, hash],
    )
  }
  await db.query(`DELETE FROM kiosk_users WHERE username = ANY($1::text[])`, [['kiosk-1', 'kiosk-2']])
  await db.end()

  upsertEnv({
    DATABASE_URL: databaseUrl,
    SESSION_SECRET: sessionSecret,
    KIOSK1_PASSWORD: kiosk1,
    KIOSK2_PASSWORD: kiosk2,
    MEDIA_DIR: process.env.MEDIA_DIR || path.join(__dirname, '..', 'data', 'generated').replace(/\\/g, '/'),
    PORT: process.env.PORT || '8787',
    VITE_API_BASE: '/api',
  })

  const credPath = path.join(__dirname, '..', '.kiosk-credentials.local')
  fs.writeFileSync(credPath, [`user1 ${kiosk1}`, `user2 ${kiosk2}`, ''].join('\n'))
  console.log('Local database, schema, and kiosk accounts are ready.')
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
