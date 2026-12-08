# Contabo deploy

This site runs as one Node process on the shared Contabo VPS. That machine already hosts Mathayomwatsing, TutorCat, FitCat, Crepe, Last Stand, and other apps. Open House gets its own directory, PM2 process, picture folder, and Postgres cluster so those projects stay untouched.

Do not deploy until the files below are committed and pushed to `origin/master`. The VPS pull only sees GitHub.

## What to put in the git repo

Commit and push these deploy files with the rest of the site:

- `ops/contabo/pull-deploy-open-house.sh`
- `ops/contabo/install-pull-deploy-open-house.sh`
- `ops/contabo/deploy.sh`
- `ops/contabo/ensure-db.sh`
- `ops/contabo/ecosystem.config.cjs`
- `ops/contabo/env.example`
- `ops/contabo/Caddyfile.snippet`
- `ops/contabo/README.md`
- `scripts/migrate-db.cjs`
- `database/schema.sql`
- `server/index.cjs`
- `package.json`

Keep `.env`, picture folders, and credentials out of git.

## Deploy command

After that push:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes deploy@62.146.236.84 "~/bin/pull-deploy-open-house.sh"
```

On the first run the VPS has no Open House checkout and no `~/bin/pull-deploy-open-house.sh` yet. Paste this once, then use the command above after later pushes:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes deploy@62.146.236.84 "git clone https://github.com/A3toros/open-house.git /home/deploy/open-house; bash /home/deploy/open-house/ops/contabo/install-pull-deploy-open-house.sh; bash /home/deploy/open-house/ops/contabo/pull-deploy-open-house.sh"
```

## What a deploy does

- clones `/home/deploy/open-house` only if it is missing
- `git fetch` + `git reset --hard origin/master` inside that directory only
- starts a dedicated Postgres 17 cluster at `/home/deploy/data/open-house/pgsql` on `127.0.0.1:5436` if it is not already running
- creates role/database `open_house` only when missing
- applies `database/schema.sql` with `CREATE TABLE IF NOT EXISTS`
- inserts `user1` / `user2` only when those usernames are missing
- `npm ci`, `npm run build`, PM2 reload of `open-house` on `127.0.0.1:8788`

## What a deploy keeps

- Mathayomwatsing, TutorCat, FitCat, Crepe, Last Stand, and every other PM2 app
- Mathayom/FitCat Postgres on `:5433`, system Postgres on `:5432`, Crepe/Supabase on `:5434`/`:5435`
- existing Open House database rows and kiosk password hashes
- generated pictures in `/home/deploy/data/open-house/generated`
- `/home/deploy/open-house/.env`
- the live multi-site `/etc/caddy/Caddyfile`

No `DROP`, `TRUNCATE`, `git clean`, `pm2 restart all`, or `npm run setup` on Contabo. `npm run setup` is local-only.

## After the first deploy

1. Put `OPENAI_API_KEY` in `/home/deploy/open-house/.env` and re-run the deploy command.
2. Read kiosk logins from `/home/deploy/data/open-house/kiosk-credentials`.
3. Point `mws.tutorcat.online` at this VPS, then as root run `bash /home/deploy/open-house/ops/contabo/install-open-house-caddy.sh`. Do not replace the whole Caddyfile.

## Public address

`https://mws.tutorcat.online`

Cloudflare DNS for zone `tutorcat.online`:

- Type `A`
- Name `mws`
- Content `62.146.236.84`
- Proxy status: DNS only until Caddy has issued the certificate

That hostname is unused today. `tutorcat.online` itself stays on TutorCat.

Pictures and the Open House Postgres cluster stay on the VPS. Keep `/home/deploy/data/open-house` in backups.
