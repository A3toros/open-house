/** PM2: Open House site + API. Caddy is managed separately (root). */
const path = require('path')

const root = process.env.OPEN_HOUSE_ROOT || path.join(__dirname, '..', '..')

module.exports = {
  apps: [
    {
      name: 'open-house',
      cwd: root,
      script: 'server/index.cjs',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: 8788,
      },
      max_memory_restart: '800M',
      time: true,
    },
  ],
}
