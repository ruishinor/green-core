# Volume 11 — Deployment, Operations and Maintenance Manual

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · **Nothing in this volume has been deployed or executed.** Docker and Podman were not available in the research sandbox, so every file here is a draft to be run and corrected in WP-2.1 [U].

> **ELI18.** For a pilot of a few dozen people, Green Core needs one small rented server in the EU, four containers (web server, app, database, backup job), and a habit of checking backups. Bigger architectures cost more and break in more ways, and they do not make a small community safer.

## 1. Target topology (M2–M3)

```
Internet ──443──▶ Caddy (TLS via Let's Encrypt, static files, /api → app)
                     │
                     ├──▶ app (Node 24/26 LTS, Hono; connects as gc_app)
                     │        └──▶ PostgreSQL 18 + PostGIS 3.6 (volume pgdata)
                     └── /basemap/*.pmtiles served as static files with Range support
backup (cron container): pg_dump → age-encrypt → off-site object storage (different provider)
```

| Choice | Reason | Alternative if it fails |
|---|---|---|
| One VM, 2 vCPU / 4 GB RAM / 80 GB disk [J] | The pilot load is tiny; PMTiles packs need disk | Managed PostgreSQL if operating the database becomes a burden |
| EU provider | Data stays in the EU/EEA; simpler privacy story [J] | Any EEA provider; Norwegian providers exist [I] |
| Docker Compose | One file describes everything; easy to reproduce on a laptop | Podman with `podman compose`; or systemd units without containers |
| Caddy | Automatic HTTPS, simple config [D] | nginx + certbot |

**Node.js version.** Node 24 is in maintenance LTS until 2028-04-30, and Node 26 became Active LTS on 2026-10-28 with end-of-life 2029-04-30 [V]([Node.js release schedule](https://github.com/nodejs/Release)). The slice was developed on Node 26.14 [O]. Use Node 26 LTS in production [R].

## 2. Files (drafts, not executed)

### 2.1 `deploy/compose.yaml`

```yaml
services:
  db:
    image: postgis/postgis:18-3.6        # verify the tag exists before use [U]
    restart: unless-stopped
    environment:
      POSTGRES_USER: gc_owner
      POSTGRES_PASSWORD_FILE: /run/secrets/pg_owner_password
      POSTGRES_DB: greencore
    volumes: [pgdata:/var/lib/postgresql/data, ./initdb:/docker-entrypoint-initdb.d:ro]
    secrets: [pg_owner_password]
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U gc_owner -d greencore"], interval: 10s, retries: 10 }
  app:
    image: ghcr.io/OWNER/green-core:${GC_VERSION}   # immutable tag per release
    restart: unless-stopped
    env_file: ./app.env                             # 0600; never committed
    depends_on: { db: { condition: service_healthy } }
    command: ["sh", "-c", "node apps/server/src/migrate.ts && node apps/server/src/main.ts"]   # Node runs .ts directly (type stripping), as in the slice [O]
  caddy:
    image: caddy:2
    restart: unless-stopped
    ports: ["80:80", "443:443"]
    volumes: [./Caddyfile:/etc/caddy/Caddyfile:ro, ./web:/srv/web:ro, ./basemap:/srv/basemap:ro, caddy_data:/data]
  backup:
    image: ghcr.io/OWNER/green-core-backup:${GC_VERSION}
    env_file: ./backup.env
    depends_on: [db]
volumes: { pgdata: {}, caddy_data: {} }
secrets: { pg_owner_password: { file: ./secrets/pg_owner_password } }
```

Notes:

- **Migrations and the owner role.** `migrate.ts` must run as `gc_owner` and the app as `gc_app`. The draft above runs both in the app container. In WP-2.1, split them: a one-shot `migrate` service with owner credentials, and `app` with only `GC_APP_DATABASE_URL`, so the running app never holds owner credentials (ADR-012) [R].
- `initdb/01-roles.sql` = the existing `reference-slice/scripts/dev-db-setup.sql` with production passwords taken from secrets. That script was verified on a fresh database and is idempotent [O].

### 2.2 `deploy/Caddyfile`

```
greencore.example.no {
  encode zstd gzip
  header {
    Strict-Transport-Security "max-age=31536000"
    Content-Security-Policy "default-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'"
    Referrer-Policy "no-referrer"
    Permissions-Policy "geolocation=(self), camera=(), microphone=()"
  }
  handle /api/* { reverse_proxy app:8787 }
  handle /basemap/* { root * /srv; file_server }        # Caddy serves Range requests for static files [D]
  handle { root * /srv/web; try_files {path} /index.html; file_server }
  @sw path /sw.js
  header @sw Cache-Control "no-cache"
}
```

The CSP must be tested against the built app. MapLibre uses `blob:` workers, and React Aria may need inline styles [I]. Adding Kartverket WMTS requires adding its host to `img-src`/`connect-src`.

### 2.3 `app.env` (template; real values never in Git)

```
NODE_ENV=production
GC_BASE_URL=https://greencore.example.no
GC_APP_DATABASE_URL=postgres://gc_app:...@db:5432/greencore
GC_OWNER_DATABASE_URL=postgres://gc_owner:...@db:5432/greencore   # only in the migrate service once split (see note)
GC_ENABLE_FAULTS=0                                                  # test-only fault injection; must be 0
BETTER_AUTH_SECRET=<openssl rand -base64 32>
PORT=8787
GC_SOURCE_CONTACT=greencore-drift@example.no
# GC_BOOTSTRAP_OWNER_EMAIL=...   set for the first sign-up only, then remove (F-S1)
```

The slice's `.env.example` holds the development equivalents [O]. `config.ts` refuses to start in production when a required variable is missing; there are no production defaults for secrets [O].

## 3. Server provisioning checklist (WP-2.1)

1. Create the VM (Debian or Ubuntu LTS). Add an SSH key, disable password login and root login.
2. Turn on automatic security updates (`unattended-upgrades`).
3. Firewall: allow 22 (preferably restricted to known addresses), 80 and 443 only.
4. Install Docker Engine + Compose plugin from Docker's repository.
5. Create a `greencore` user that owns `/srv/greencore`; put `deploy/` files there; `chmod 600` env files and secrets.
6. Point DNS at the VM, then `docker compose up -d`. Check `https://…/api/healthz` (endpoint exists in the slice [O]).
7. Sign up as the bootstrap owner; remove `GC_BOOTSTRAP_OWNER_EMAIL`; restart the app.
8. Run the backup once by hand, and **restore it into a scratch database** to prove it works (§5).
9. Record every command and its output in `docs/ops-log.md`.

Windows developers can do steps 4–6 locally with Docker Desktop or Podman Desktop. Untested [U].

## 4. Monitoring (proportionate)

| Signal | Tool | Alert when |
|---|---|---|
| Site up | External HTTP check on `/api/healthz` every 5 min (any uptime service) | 2 consecutive failures |
| Disk | Cron script `df` → email | > 80 % |
| Backups | Backup job writes a success marker; a check reads its age | Older than 26 h |
| Source health | `/api/healthz` includes per-source `lastSuccessAt` | Stale for > 1 h (MET) |
| Errors | Structured JSON logs to journald; weekly manual review in M2 | — |

Do not add Prometheus/Grafana for the pilot [J]. Revisit at M4.

## 5. Backups and restore

```bash
# backup container, nightly 02:30
pg_dump --format=custom --no-owner "$GC_OWNER_DATABASE_URL" \
  | age -r "$BACKUP_AGE_RECIPIENT" > /tmp/gc-$(date +%F).dump.age
rclone copy /tmp/gc-$(date +%F).dump.age offsite:greencore-backups/   # different provider than the VM
# keep 14 daily, 8 weekly, 6 monthly
```

**Monthly restore test** (the only proof that backups work):

```bash
age -d -i backup-key.txt gc-2026-12-01.dump.age > gc.dump
createdb gc_restore_test && pg_restore --no-owner -d gc_restore_test gc.dump
psql gc_restore_test -c "select count(*) from items; select max(seq) from ops;"
```

**After a restore:** clients that pushed ops after the backup still hold no copy of those ops, because their outboxes were cleared on acknowledgement. Recovery procedure [R]: (1) tell members that changes after HH:MM may be missing; (2) since devices still hold the items locally, provide an admin "re-push my local items" action that sends any local item whose `version` is greater than the server's as a fresh patch (WP-3.5). This gap is inherent to server-authoritative sync with acknowledged deletion [I].

## 6. Releases and rollback

1. `main` is always releasable; CI runs typecheck, Vitest (with PostgreSQL service), Playwright (Chromium + WebKit) and `npm audit --omit=dev`.
2. A tag `vYYYY.MM.N` builds one container image with that tag. The web build is inside the image and copied to the Caddy volume at deploy.
3. Deploy = set `GC_VERSION`, `docker compose pull && docker compose up -d`.
4. **Migrations are forward-only and expand-then-contract**: release N adds columns/tables without breaking release N-1; release N+1 removes old ones. This makes rollback = set the previous `GC_VERSION` [R].
5. The service worker prompts users to reload when a new version is available (Volume 07 §2). Never break the push/pull API for one release back, because phones update late.

## 7. Maintenance calendar

| Cadence | Task |
|---|---|
| Weekly | Read error logs; check the source-health page; apply `npm audit` fixes if any |
| Monthly | Restore test; rebuild PMTiles packs from the latest Protomaps build; dependency updates (one PR, full test run, benchmark screenshots reviewed) |
| Quarterly | Re-read data-source terms pages (Volume 03); review access (members, coordinators); review retention prompts |
| Yearly | Node LTS move (for example Node 26 → 28 when it becomes LTS); PostgreSQL major upgrade with `pg_upgrade` rehearsed on a restore copy |

## 8. Cost and effort

No cost estimates are given. Prices were not researched, and the brief forbids manufactured precision. The topology above is chosen to be the cheapest that still has an off-site backup [J].
