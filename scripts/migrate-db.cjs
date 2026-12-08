const fs = require('fs')
const path = require('path')
const { Client } = require('pg')
const { hashPassword } = require('../functions/auth')

require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

const countImages = async (db) => {
  const result = await db.query('SELECT COUNT(*)::int AS n FROM generated_images')
  return result.rows[0]?.n ?? 0
}

const main = async () => {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required')
  }

  const db = new Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()

  const before = await db.query(
    `SELECT to_regclass('public.generated_images') AS images, to_regclass('public.kiosk_users') AS users`,
  )
  const imagesBefore = before.rows[0].images ? await countImages(db) : 0

  const schema = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8')
  await db.query(schema)

  const existing = await db.query('SELECT username FROM kiosk_users')
  const have = new Set(existing.rows.map((row) => row.username))
  const seeds = [
    ['user1', process.env.KIOSK1_PASSWORD],
    ['user2', process.env.KIOSK2_PASSWORD],
  ]

  for (const [username, password] of seeds) {
    if (have.has(username)) continue
    if (!password) {
      throw new Error(`Missing kiosk user ${username}. Set KIOSK1_PASSWORD and KIOSK2_PASSWORD in .env before the first migrate.`)
    }
    const hash = await hashPassword(password)
    await db.query(
      `INSERT INTO kiosk_users (username, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (username) DO NOTHING`,
      [username, hash],
    )
  }

  const imagesAfter = await countImages(db)
  if (imagesAfter < imagesBefore) {
    throw new Error(`Refusing migrate result: generated_images dropped from ${imagesBefore} to ${imagesAfter}`)
  }

  await db.end()
  console.log(`Database ready. generated_images=${imagesAfter} (was ${imagesBefore}). Existing rows were kept.`)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
