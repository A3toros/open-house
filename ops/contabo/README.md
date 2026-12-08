# Contabo ops (Open House — shared Singapore VPS)

**Default:** do not deploy unless asked. This folder never reloads Caddy and never deletes pictures or database rows.

This VPS already runs Mathayom (`api` `:3000`), TutorCat (`tutorcat-api` `:3001`), FitCat, Crepe (`:8787`), Last Stand, AASIST, Aetoros, and others. Open House stays in its own tree:

| Piece | Open House only |
|------|------------------|
| Code | `/home/deploy/open-house` |
| PM2 | `open-house` on `127.0.0.1:8788` |
| Pictures / creds | `/home/deploy/data/open-house` |
| Postgres | dedicated cluster on `127.0.0.1:5436` |

It does not use Mathayom/FitCat Postgres on `:5433`, system Postgres on `:5432`, or Crepe/Supabase on `:5434`/`:5435`.

## Deploy from git

After the deploy files are on `origin/master`:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes deploy@62.146.236.84 "~/bin/pull-deploy-open-house.sh"
```

That command clones `/home/deploy/open-house` if needed, pulls `origin/master`, starts the Open House Postgres cluster if needed, applies `database/schema.sql` (`IF NOT EXISTS`), rebuilds the site, and reloads PM2 app `open-house` only.

It keeps:

- `/home/deploy/open-house/.env`
- `/home/deploy/data/open-house/generated` pictures
- existing Open House Postgres rows, users, and passwords
- every other project, PM2 app, database, and Caddy host on this VPS

It does **not** run `git clean`, `DROP`, `TRUNCATE`, `pm2 restart all`, or `npm run setup`.

### First time on the VPS

The GitHub repo must already contain `ops/contabo/` and `scripts/migrate-db.cjs`. Then:

```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes deploy@62.146.236.84 "git clone https://github.com/A3toros/open-house.git /home/deploy/open-house; bash /home/deploy/open-house/ops/contabo/install-pull-deploy-open-house.sh; bash /home/deploy/open-house/ops/contabo/pull-deploy-open-house.sh"
```

Put the OpenAI key in `/home/deploy/open-house/.env` after the first deploy. Kiosk passwords are written once to `/home/deploy/data/open-house/kiosk-credentials`.

Public address: `https://mws.tutorcat.online`

DNS in Cloudflare zone `tutorcat.online`:

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| A | `mws` | `62.146.236.84` | DNS only (grey) until the cert works |

Then as root, merge Caddy without replacing the live file:

```bash
bash /home/deploy/open-house/ops/contabo/install-open-house-caddy.sh
```

Never replace `/etc/caddy/Caddyfile`.

| File | Purpose |
|------|---------|
| [pull-deploy-open-house.sh](./pull-deploy-open-house.sh) | Git pull + deploy, Open House dir only |
| [install-pull-deploy-open-house.sh](./install-pull-deploy-open-house.sh) | Symlink into `~/bin/` |
| [deploy.sh](./deploy.sh) | Own DB migrate + Vite build + PM2 `open-house` |
| [ensure-db.sh](./ensure-db.sh) | Start dedicated Postgres `:5436` if needed |
| [ecosystem.config.cjs](./ecosystem.config.cjs) | PM2 `open-house` on `:8788` |
| [Caddyfile.snippet](./Caddyfile.snippet) | Host block to merge later |
