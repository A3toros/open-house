#!/usr/bin/env bash
# Run once on Contabo as deploy user (from the open-house checkout).
# Installs ~/bin/pull-deploy-open-house.sh → this repo's ops script.
set -euo pipefail

OPEN_HOUSE_ROOT="${OPEN_HOUSE_ROOT:-/home/deploy/open-house}"
SRC="$OPEN_HOUSE_ROOT/ops/contabo/pull-deploy-open-house.sh"
DEST="${HOME}/bin/pull-deploy-open-house.sh"

if [[ ! -f "$SRC" ]]; then
  echo "Missing $SRC — clone the repo to $OPEN_HOUSE_ROOT first." >&2
  exit 1
fi

mkdir -p "${HOME}/bin"
chmod +x "$SRC" \
  "$OPEN_HOUSE_ROOT/ops/contabo/deploy.sh" \
  "$OPEN_HOUSE_ROOT/ops/contabo/ensure-db.sh" \
  "$OPEN_HOUSE_ROOT/ops/contabo/install-pull-deploy-open-house.sh" || true
ln -sfn "$SRC" "$DEST"
chmod +x "$DEST"

echo "Installed: $DEST -> $SRC"
echo "Deploy with: ssh deploy@62.146.236.84 ~/bin/pull-deploy-open-house.sh"
