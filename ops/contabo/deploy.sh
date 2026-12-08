#!/usr/bin/env bash
# Build the site, apply additive DB schema, and reload PM2.
# Never deletes generated pictures, .env, or existing database rows.
# Never reloads Caddy.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  echo "Missing $ROOT/.env — run ops/contabo/ensure-db.sh first." >&2
  exit 1
fi

bash "$ROOT/ops/contabo/ensure-db.sh"

echo "==> Install packages"
if ! npm ci --include=dev; then
  echo "npm ci failed — falling back to npm install"
  npm install --include=dev
fi

echo "==> Apply additive database schema"
npm run db:migrate

echo "==> Build site"
npm run build

chmod 755 "$ROOT/dist" || true

echo "==> PM2 reload open-house only"
if pm2 describe open-house >/dev/null 2>&1; then
  pm2 reload open-house --update-env
else
  pm2 start ops/contabo/ecosystem.config.cjs --only open-house
fi
pm2 save

echo "==> Health"
sleep 1
curl -fsS "http://127.0.0.1:8788/" | head -c 200 || true
echo
echo "Deploy complete. Pictures and database rows were kept."
