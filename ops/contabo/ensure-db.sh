#!/usr/bin/env bash
# Own Postgres cluster for Open House only.
# Lives under /home/deploy/data/open-house and listens on 127.0.0.1:5436.
# Never connects to Mathayom/FitCat Postgres on :5433, system Postgres on :5432,
# or Crepe/Supabase on :5434/:5435. Never drops databases, tables, or rows.
set -euo pipefail

export PATH="/usr/lib/postgresql/17/bin:/usr/bin:${PATH}"

DATA_DIR="${OPEN_HOUSE_DATA_DIR:-/home/deploy/data/open-house}"
DATA_ROOT="${DATA_DIR}/pgsql"
PGDATA="${DATA_ROOT}/data"
SOCK_DIR="${DATA_ROOT}/run"
PG_PORT="${OPEN_HOUSE_PG_PORT:-5436}"
DB_NAME="${OPEN_HOUSE_DB_NAME:-open_house}"
DB_USER="${OPEN_HOUSE_DB_USER:-open_house}"
CREDS_FILE="${DATA_DIR}/db.env"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="${ROOT}/.env"

if [[ "$DATA_DIR" != /home/deploy/data/open-house ]]; then
  echo "Refusing unexpected data dir: $DATA_DIR" >&2
  exit 1
fi

mkdir -p "$DATA_DIR/generated" "$DATA_ROOT" "$SOCK_DIR"
chmod 700 "$DATA_DIR"

if ss -ltn | awk '{print $4}' | grep -Eq "(^|:)${PG_PORT}$"; then
  if ! pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then
    echo "Port ${PG_PORT} is already used by another service. Open House will not take it." >&2
    exit 1
  fi
fi

if [[ ! -f "$CREDS_FILE" ]]; then
  umask 077
  DB_PASSWORD="$(openssl rand -base64 32 | tr -d '/+=' | head -c 32)"
  cat >"$CREDS_FILE" <<EOF
PG_PORT=$PG_PORT
PG_DB_NAME=$DB_NAME
PG_DB_USER=$DB_USER
PG_DB_PASSWORD=$DB_PASSWORD
DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@127.0.0.1:${PG_PORT}/${DB_NAME}
EOF
  chmod 600 "$CREDS_FILE"
  echo "Wrote $CREDS_FILE"
fi

# shellcheck disable=SC1090
set -a
source "$CREDS_FILE"
set +a

if [[ ! -d "$PGDATA/base" ]]; then
  echo "Initializing Open House Postgres at $PGDATA"
  initdb -D "$PGDATA" --auth-local=trust --auth-host=scram-sha-256 --username="$USER" --encoding=UTF8 --locale=C.UTF-8
  cat >>"$PGDATA/postgresql.conf" <<EOF

# --- open-house user cluster ---
listen_addresses = '127.0.0.1'
port = $PG_PORT
unix_socket_directories = '$SOCK_DIR'
max_connections = 40
shared_buffers = 64MB
work_mem = 4MB
maintenance_work_mem = 64MB
wal_level = replica
checkpoint_completion_target = 0.9
EOF
  cat >"$PGDATA/pg_hba.conf" <<EOF
# TYPE  DATABASE        USER            ADDRESS                 METHOD
local   all             all                                     trust
host    all             all             127.0.0.1/32            scram-sha-256
host    all             all             ::1/128                 scram-sha-256
EOF
fi

if ! pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then
  echo "Starting Open House Postgres on 127.0.0.1:${PG_PORT}"
  pg_ctl -D "$PGDATA" -l "$DATA_ROOT/postgres.log" start
  for i in 1 2 3 4 5 6 7 8 9 10; do
    if pg_isready -h "$SOCK_DIR" -p "$PG_PORT" >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
fi

psql_admin() {
  psql -h "$SOCK_DIR" -p "$PG_PORT" -U deploy -d postgres -v ON_ERROR_STOP=1 "$@"
}

role_exists="$(psql_admin -Atc "SELECT 1 FROM pg_roles WHERE rolname = '${DB_USER}'")"
if [[ "$role_exists" != "1" ]]; then
  psql_admin -c "CREATE ROLE ${DB_USER} LOGIN PASSWORD '${PG_DB_PASSWORD}'"
  echo "Created role ${DB_USER}"
else
  echo "Role ${DB_USER} already exists; password left unchanged"
fi

db_exists="$(psql_admin -Atc "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'")"
if [[ "$db_exists" != "1" ]]; then
  createdb -h "$SOCK_DIR" -p "$PG_PORT" -U deploy -O "$DB_USER" "$DB_NAME"
  echo "Created database ${DB_NAME}"
else
  echo "Database ${DB_NAME} already exists; contents left unchanged"
fi

psql -h "$SOCK_DIR" -p "$PG_PORT" -U deploy -d "$DB_NAME" -v ON_ERROR_STOP=1 \
  -c "GRANT ALL ON SCHEMA public TO ${DB_USER}; ALTER SCHEMA public OWNER TO ${DB_USER};"

if [[ ! -f "$ENV_FILE" ]]; then
  umask 077
  SESSION_SECRET="$(openssl rand -hex 32)"
  KIOSK1_PASSWORD="$(openssl rand -base64 12 | tr -d '/+=' | head -c 12)"
  KIOSK2_PASSWORD="$(openssl rand -base64 12 | tr -d '/+=' | head -c 12)"
  cat >"$ENV_FILE" <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=8788
VITE_API_BASE=/api
DATABASE_URL=${DATABASE_URL}
SESSION_SECRET=${SESSION_SECRET}
KIOSK1_PASSWORD=${KIOSK1_PASSWORD}
KIOSK2_PASSWORD=${KIOSK2_PASSWORD}
MEDIA_DIR=${DATA_DIR}/generated
OPENAI_API_KEY=
OPENROUTER_API_KEY=
EOF
  chmod 600 "$ENV_FILE"
  umask 077
  cat >"${DATA_DIR}/kiosk-credentials" <<EOF
user1 ${KIOSK1_PASSWORD}
user2 ${KIOSK2_PASSWORD}
EOF
  chmod 600 "${DATA_DIR}/kiosk-credentials"
  echo "Created ${ENV_FILE} and ${DATA_DIR}/kiosk-credentials"
else
  echo "Keeping existing ${ENV_FILE}"
  if ! grep -q '^DATABASE_URL=' "$ENV_FILE"; then
    printf '\nDATABASE_URL=%s\n' "$DATABASE_URL" >>"$ENV_FILE"
  fi
  if ! grep -q '^MEDIA_DIR=' "$ENV_FILE"; then
    printf 'MEDIA_DIR=%s\n' "${DATA_DIR}/generated" >>"$ENV_FILE"
  fi
  if ! grep -q '^PORT=' "$ENV_FILE"; then
    printf 'PORT=8788\n' >>"$ENV_FILE"
  fi
  if ! grep -q '^HOST=' "$ENV_FILE"; then
    printf 'HOST=127.0.0.1\n' >>"$ENV_FILE"
  fi
fi
