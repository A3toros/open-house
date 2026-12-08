#!/usr/bin/env bash
# Merge Open House Caddy site into /etc/caddy/Caddyfile and reload.
# Run as root. Do not run as deploy (no passwordless sudo).
# Never replaces the whole Caddyfile.
set -euo pipefail

REPO="${OPEN_HOUSE_ROOT:-/home/deploy/open-house}"
MARKER="mws.tutorcat.online"
CADDY="/etc/caddy/Caddyfile"
SNIP_SRC="$REPO/ops/contabo/Caddyfile.snippet"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Must run as root. Use the VPS root terminal or:" >&2
  echo "  ssh -i ~/.ssh/id_ed25519 -o IdentitiesOnly=yes root@62.146.236.84" >&2
  exit 1
fi

if [[ ! -f "$SNIP_SRC" ]]; then
  echo "Missing snippet: $SNIP_SRC" >&2
  exit 1
fi

cp "$CADDY" "$CADDY.bak.open-house.$(date +%Y%m%d%H%M%S)"

export CADDY_PATH="$CADDY"
export SNIP_SRC="$SNIP_SRC"
export MARKER="$MARKER"

python3 - <<'PY'
from pathlib import Path
import os

caddy_path = Path(os.environ["CADDY_PATH"])
snip_src = Path(os.environ["SNIP_SRC"])
marker = os.environ["MARKER"]

text = caddy_path.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\r", "\n")
snip = snip_src.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\r", "\n").strip() + "\n"

if marker in text:
    print(f"{marker} block already present — leaving Caddyfile unchanged")
else:
    if not text.endswith("\n"):
        text += "\n"
    text += "\n" + snip
    caddy_path.write_text(text, encoding="utf-8")
    print(f"Appended {marker} block")
PY

caddy validate --config "$CADDY"
systemctl reload caddy
echo "Caddy reloaded OK"
grep -n "mws.tutorcat.online\|8788" "$CADDY" || true
