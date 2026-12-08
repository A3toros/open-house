const { Pool } = require('pg')

let pool

const getPool = () => {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is required')
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 8,
    })
  }
  return pool
}

const query = (text, params = []) => getPool().query(text, params)

const logEvent = async () => {
  return
}

module.exports = {
  getPool,
  query,
  logEvent,
}
