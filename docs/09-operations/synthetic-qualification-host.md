# Synthetic-account qualification host

A short-lived HTTPS environment where the owner can try messages, groups, push notifications and screen readers on real phones, with **synthetic accounts only**. This is a qualification setup, not a production deployment: the server still refuses `NODE_ENV=production`, messages are switched on only for reserved test domains (`GC_COMM=synthetic`), and no real person's data goes in. Decisions: [GC-ADR-005](../04-decisions/GC-ADR-005.md) (A6–A8). Procedure for the owner: [handbook §8](../06-handbook/communication.md#8-device-and-human-qualification).

No provider has been chosen, no account has been created and nothing has been deployed. Choosing one is the owner's decision.

## What is in the repository

All in `reference-slice/deploy/qualification/`:

| File | What it does |
| --- | --- |
| `compose.yaml` | Three containers: PostgreSQL 18 with PostGIS 3.6 (`db`), the API with its worker (`api`), and Caddy serving the web app and forwarding `/api` on one origin (`web`). The API listens on 127.0.0.1 only; Caddy shares its network namespace and is the only way in. Health checks on the database and the API. |
| `Dockerfile.api` | Node 24 running the server's TypeScript directly, as CI does. Runs the migrations, then the server. |
| `Caddyfile` | One site: `/api/*` to the API, everything else from the built web app with the header policy from `apps/web/hosting-headers.json` (`node scripts/hosting-headers.mjs caddy > headers.caddy`). With a host name Caddy gets and renews its own certificate. |
| `db-init.sh` | Creates the `gc_owner` and `gc_app` roles and the database with PostGIS, using passwords from the environment. Runs once, on the first start. |
| `qualification.env.example` | Every setting, with no secret in it. Copy to `qualification.env` (git-ignored) and fill in. |
| `backup.sh`, `restore.sh` | Logical backup into `backups/` (git-ignored); restore with the API stopped and every session ended afterwards. |
| `scripts/qual-seed.ts` | Creates the owner account, one group and N synthetic people at the owner's reserved domain; passwords go to `accounts.local.txt` (readable by the owner only, git-ignored). |

## Minimum requirements

- One Linux machine (x86-64 or ARM64) with Docker Compose, about 1 GB of memory and 5 GB of disk. The worker runs inside the API process, so the machine must stay on; a platform that stops idle services is not suitable.
- A public HTTPS origin: a DNS name pointing at the machine (Caddy obtains the certificate), or a tunnel that provides HTTPS (below).
- Outbound HTTPS from the API to the push services (Google, Mozilla, Apple) if push is tested.
- Nothing else: no paid add-ons, no e-mail service (accounts are created by the script), no external database.

## Options that cost nothing, checked 5 December 2026

None of these has been tried with Green Core; the facts below are from each provider's own page on that date. "Free" can change; check again before relying on it.

| Option | What is free | Limits that matter here | Fit |
| --- | --- | --- | --- |
| The owner's own computer with a Cloudflare Quick Tunnel (`cloudflared tunnel --url http://localhost:80`) | No account or domain needed ([Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)) | No uptime guarantee; a new random `trycloudflare.com` name every start, so `GC_BASE_URL` must be updated and phones must sign in and turn notifications on again; 200 requests in flight; meant for testing | Best for one walkthrough session. Data stays on the owner's computer. |
| Oracle Cloud "Always Free" Ampere VM | 2 OCPU and 12 GB memory in total, 200 GB block storage, in the account's home region ([Oracle](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm)); reduced from 4 OCPU / 24 GB on 15 June 2026 ([InfoQ](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)) | Idle instances (below 20 % CPU, network and memory over 7 days) may be reclaimed; sign-up conditions not checked here | Good for a host that stays up for weeks |
| Google Cloud e2-micro | One small VM in us-west1, us-central1 or us-east1, 30 GB disk, 1 GB outbound per month ([Google](https://docs.cloud.google.com/free)) | Needs a billing account with a payment method; US regions only; usage beyond the limits is billed | Possible, but a card is on file and data sits in the US |
| Render free tier | Free web services and a free PostgreSQL ([Render](https://render.com/docs/free)) | Web services stop after 15 minutes without traffic (the worker would stop with them); background workers are not free; the free database expires after 30 days, 1 GB, no backups; PostGIS not mentioned | Not suitable |

## Steps (any Linux machine)

1. Install Docker with Compose and Node 24. Clone the repository; `cd reference-slice && npm ci --ignore-scripts`.
2. `cd deploy/qualification && cp qualification.env.example qualification.env && chmod 600 qualification.env`. Fill in four secrets with `openssl rand -base64 32` each, `GC_BASE_URL` and `GC_SITE`. Behind a tunnel: `GC_SITE=:80` and `GC_BASE_URL` set to the tunnel's address.
3. Push keys for this environment only (optional): from `reference-slice`, `node -e "import('./apps/server/src/webpush.ts').then(m=>console.log(m.generateVapidKeys()))"`, then paste both into `qualification.env`. Do not paste them anywhere else.
4. `node ../../scripts/hosting-headers.mjs caddy > headers.caddy` and, from `reference-slice`, `VITE_COMM=1 npm run build -w @gc/web`.
5. `docker compose --env-file qualification.env up -d --build`. Wait until `docker compose ps` shows `api` and `db` as healthy.
6. `node ../../scripts/qual-seed.ts "$GC_BASE_URL" 3` creates the owner, the group "Øvelse" and person1–person3 at `example.test`. Hand each tester their line from `accounts.local.txt` in person, not by chat or e-mail.
7. Follow the [owner qualification procedure](../06-handbook/communication.md#8-device-and-human-qualification).

## Secrets

- The filled `qualification.env`, `accounts.local.txt` and `backups/` never leave the machine and are git-ignored.
- Database passwords, the session secret and the VAPID private key are generated for this environment and used nowhere else.
- When finished: `docker compose down -v` deletes the database; delete the three files above. Generated keys and passwords are then gone with them.

## Recovery

- `./backup.sh` writes `backups/greencore-<time>.dump` (logical backup of the whole database).
- `./restore.sh backups/<file>.dump` stops the API and Caddy, recreates the database from the backup, deletes all sessions (a restored session table may predate a sign-out or removal), and starts them again. Everyone signs in again; push subscriptions in the backup still work if the keys did not change.
- The disposable rehearsal in CI ([server restore rehearsal](server-restore-rehearsal.md)) covers the same logical restore with RLS and session checks.

## What was rehearsed, and what was not

Rehearsed on 5 December 2026 in a disposable Linux container with Docker 29 and Compose 5.7: build, start, migrations 001–008, both health checks healthy, header policy served by Caddy, `/api/comm-status` off until signed in and on for a synthetic account, `qual-seed.ts` creating three accounts and a group, sign-in from the app in a browser, the panel showing the group, `backup.sh`, then `restore.sh` (old session refused, new sign-in works, data intact), and `down -v`. The API image was built with that container's own proxy certificate added for `npm ci`; that change was not committed.

Not rehearsed: HTTPS with a real certificate (needs a public DNS name or a tunnel), push to real phones, any of the providers above, and running for more than a few minutes.
