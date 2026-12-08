#!/usr/bin/env bash
# Contabo git deploy entrypoint.
#
# From your laptop (after push):
#   ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes deploy@62.146.236.84 "~/bin/pull-deploy-open-house.sh"
#
# Install once on the VPS:
#   bash ops/contabo/install-pull-deploy-open-house.sh
#
# Pulls origin/master, applies additive DB schema, rebuilds the site.
# Never deletes generated pictures, .env, or existing database rows.
# Never reloads Caddy.
set -euo pipefail
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

ROOT="${OPEN_HOUSE_ROOT:-/home/deploy/open-house}"
BRANCH="${OPEN_HOUSE_BRANCH:-master}"
REMOTE_URL="${OPEN_HOUSE_GIT_URL:-https://github.com/A3toros/open-house.git}"

if [[ "$ROOT" != "/home/deploy/open-house" ]]; then
  echo "Refusing to deploy outside /home/deploy/open-house" >&2
  exit 1
fi

if [[ ! -d "$ROOT/.git" ]]; then
  echo "Cloning $REMOTE_URL into $ROOT"
  git clone "$REMOTE_URL" "$ROOT"
fi

cd "$ROOT"
bash ops/contabo/install-pull-deploy-open-house.sh
git remote set-url origin "$REMOTE_URL" 2>/dev/null || git remote add origin "$REMOTE_URL"

git fetch origin "$BRANCH"
local_rev="$(git rev-parse HEAD)"
remote_rev="$(git rev-parse "origin/${BRANCH}")"
if [[ "$local_rev" == "$remote_rev" && -d dist && -f .env ]]; then
  echo "Already up to date ($(git rev-parse --short HEAD)). Re-running deploy without wiping data."
fi

echo "$(date -Is) deploying ${local_rev:0:7} -> ${remote_rev:0:7}"
git reset --hard "origin/${BRANCH}"
bash ops/contabo/deploy.sh
echo "$(date -Is) done $(git rev-parse --short HEAD)"
