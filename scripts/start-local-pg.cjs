const { spawnSync } = require('child_process')
const path = require('path')

const pgCtl = 'C:\\Program Files\\PostgreSQL\\16\\bin\\pg_ctl.exe'
const dataDir = path.join(__dirname, '..', 'data', 'pg')
const logFile = path.join(__dirname, '..', 'data', 'pg.log')

const result = spawnSync(pgCtl, ['-D', dataDir, '-o', '-p 55432', '-l', logFile, 'start'], {
  stdio: 'inherit',
})

process.exit(result.status || 0)
