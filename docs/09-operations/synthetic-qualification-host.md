# Synthetic-account qualification host

A short-lived HTTPS environment where the owner can try messages, groups, push notifications and screen readers on real phones, with **synthetic accounts only**. This is a qualification setup, not a production deployment: the server still refuses `NODE_ENV=production`, messages are switched on only for reserved test domains (`GC_COMM=synthetic`), and no real person's data goes in. Decisions: [GC-ADR-005](../04-decisions/GC-ADR-005.md) (A6–A8). Procedure for the owner: [handbook §8](../06-handbook/communication.md#8-device-and-human-qualification).

No provider has been chosen, no account has been created and nothing has been deployed. Choosing one is the owner's decision.

## What is in the repository

All in `reference-slice/deploy/qualification/`. One script, `qual.sh`, does every step; the files below are what it uses.

| File | What it does |
| --- | --- |
| `qual.sh` | `setup` (secrets, push keys, images), `start` (this computer only), `start --tunnel` (temporary public https address), `start --host` (a server with its own DNS name), `seed`, `status`, `logs`, `stop`, `backup`, `restore`, `vapid`, `destroy [--all]`. Bash; runs on Linux and in WSL2 on Windows. Needs only Docker with Compose v2: Node.js, the web build and the push keys all run inside containers. |
| `compose.yaml` | PostgreSQL 18 with PostGIS 3.6 (`db`), Caddy with the built web app (`web`) and the API with its worker (`api`). Caddy owns the network namespace; the API listens on 127.0.0.1 inside it, so Caddy is the only way in, and the API can be recreated without changing the tunnel's address. No port is published here. |
| `compose.local.yaml` | Publishes Caddy on `127.0.0.1:8080` only (never on the local network). Used for `start` and `start --tunnel`. |
| `compose.tunnel.yaml` | `cloudflare/cloudflared:2026.12.0` in Caddy's namespace, running `tunnel --url http://127.0.0.1:80`. It connects out; nothing is opened on the computer or the router. |
| `compose.host.yaml` | Publishes 80 and 443 for a server with a public DNS name; Caddy then gets and renews its own certificate. |
| `Dockerfile.web` | Builds the web app with messages on (`VITE_COMM=1`) and the header policy from `apps/web/hosting-headers.json`, into a Caddy 2.11 image. |
| `Dockerfile.api` | Node 24 running the server's TypeScript directly, as CI does; migrations first, then the server. Also carries `scripts/qual-seed.ts`. |
| `Caddyfile` | `/api/*` to the API, everything else from the web app with the header policy. Forwarded headers (visitor address, https) are trusted only from 127.0.0.1, which is the tunnel. |
| `db-init.sh` | Creates the `gc_owner` and `gc_app` roles and the database with PostGIS, using passwords from the environment. Runs once, on the first start. |
| `qualification.env.example` | Every setting, no secret. `setup` copies it to `qualification.env` (git-ignored, mode 600) and fills it in. |
| `scripts/qual-seed.ts` | Creates the owner, one group and N synthetic people at the owner's reserved domain. `qual.sh seed` runs it inside the API container and writes `accounts.local.txt` (mode 600, git-ignored). |

## Minimum requirements

- One Linux machine, or a Windows computer with Docker Desktop and WSL2 (x86-64 or ARM64), with Docker Compose v2, about 1 GB of memory and 5 GB of disk. The worker runs inside the API process, so the machine must stay on; a platform that stops idle services is not suitable.
- A public HTTPS origin: a DNS name pointing at the machine (Caddy obtains the certificate), or a tunnel that provides HTTPS (below).
- Outbound HTTPS from the API to the push services (Google, Mozilla, Apple) if push is tested.
- Nothing else: no paid add-ons, no e-mail service (accounts are created by the script), no external database.

## Options that cost nothing, checked 5 December 2026

None of these has been tried with Green Core; the facts below are from each provider's own page on that date. "Free" can change; check again before relying on it.

| Option | What is free | Limits that matter here | Fit |
| --- | --- | --- | --- |
| The owner's own computer with a Cloudflare Quick Tunnel (`./qual.sh start --tunnel`) | No account or domain needed ([Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)) | No uptime guarantee; a new random `trycloudflare.com` name every start (`qual.sh` sets `GC_BASE_URL` to it), so phones sign in and turn notifications on again; 200 requests in flight; meant for testing | **Preferred first option** (owner, 5 December 2026), subject to the owner opening it. Best for one walkthrough session. Data stays on the owner's computer. |
| Oracle Cloud "Always Free" Ampere VM | 2 OCPU and 12 GB memory in total, 200 GB block storage, in the account's home region ([Oracle](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm)); reduced from 4 OCPU / 24 GB on 15 June 2026 ([InfoQ](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)) | Idle instances (below 20 % CPU, network and memory over 7 days) may be reclaimed; sign-up conditions not checked here | Good for a host that stays up for weeks |
| Google Cloud e2-micro | One small VM in us-west1, us-central1 or us-east1, 30 GB disk, 1 GB outbound per month ([Google](https://docs.cloud.google.com/free)) | Needs a billing account with a payment method; US regions only; usage beyond the limits is billed | Possible, but a card is on file and data sits in the US |
| Render free tier | Free web services and a free PostgreSQL ([Render](https://render.com/docs/free)) | Web services stop after 15 minutes without traffic (the worker would stop with them); background workers are not free; the free database expires after 30 days, 1 GB, no backups; PostGIS not mentioned | Not suitable |

## Steps

**Windows:** install Docker Desktop with the WSL2 backend, install Ubuntu from the Microsoft Store, and in Docker Desktop turn on *Settings → Resources → WSL integration* for Ubuntu. Open the Ubuntu terminal and do everything below there, with the repository cloned inside Ubuntu (for example `~/green-core`), not under `/mnt/c`. **Linux:** Docker Engine with the Compose plugin.

```sh
git clone https://github.com/ruishinor/green-core.git && cd green-core/reference-slice/deploy/qualification
./qual.sh setup              # secrets, push keys, images: a few minutes the first time
./qual.sh start              # rehearsal on this computer only: http://localhost:8080
./qual.sh seed 3             # owner, group "Øvelse", person1–3; passwords in accounts.local.txt
./qual.sh start --tunnel     # asks first, then prints https://<random>.trycloudflare.com
./qual.sh stop               # ends the tunnel; the data stays
```

- `start --tunnel` starts the database, Caddy and the tunnel, reads the tunnel's address from its log, writes it to `runtime.env` as `GC_BASE_URL` and only then starts the API. Sign-in cookies (`__Secure-`, `Secure`, `SameSite=Lax`), trusted origins and push all follow that one address. Every new start gives a new address: sign in again on each phone and turn notifications on again.
- Hand each tester their line from `accounts.local.txt` in person, not by chat or e-mail.
- Then follow the [owner qualification procedure](../06-handbook/communication.md#8-device-and-human-qualification).

The tunnel makes the app reachable from the internet while it runs. Only the owner starts it, for synthetic accounts, and stops it after the session. Quick Tunnels have no uptime guarantee, allow 200 requests in flight, do not carry Server-Sent Events (the app does not use them) and are meant for testing ([Cloudflare, checked 5 December 2026](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)).

### Tunnel lifecycle (reviewed 5 December 2026, GC-ADR-005 A28)

- **One address per tunnel.** The address exists only while that tunnel container runs. `qual.sh stop`, a crash, sleep that drops the connection, or a restart of the computer ends it. The tunnel has `restart: "no"` on purpose (a silent new address would break sign-in), while the database, Caddy and the API restart with Docker. After a reboot the API therefore still expects the old address.
- **`./qual.sh status` says so:** "The tunnel is not running; … no longer works" or "The tunnel now has the address …, but the app expects …". Run `./qual.sh start --tunnel` again; it asks first, as before.
- **Trusted origins are only the current `GC_BASE_URL`.** Cookies are `__Secure-` and bound to that host. Nothing from an earlier address is accepted.
- **A new address is a new origin for every browser:** its storage (Mitt kart, remembered groups, queued changes) is empty there, a Home Screen app must be added again from the new address, and notifications must be turned on again. Push subscriptions made under the old address stay in the database until the push service reports them gone; their notices open the old, dead address. Data on the server (groups, messages, shared maps) is unchanged.
- **Plan a session as one tunnel.** Start it just before the walkthrough, keep the computer awake, stop it afterwards. Anything typed on Mitt kart under one address is not visible under the next; use a group's map for content that should survive.
- Not done here: no tunnel was opened (owner's decision). The status check was checked with `bash -n` only; Docker was not available in this environment.

## Secrets

- Secrets are 64 hexadecimal characters (`openssl rand -hex 32`, or `/dev/urandom` where OpenSSL is missing). They go into `postgres://` addresses, where base64's `+`, `/` and `=` would break or change the address; `qual.sh` refuses any other character, also in an older `qualification.env`.
- The filled `qualification.env`, `runtime.env`, `accounts.local.txt` and `backups/` never leave the computer, are git-ignored and excluded from Docker build contexts (`reference-slice/.dockerignore`).
- Database passwords, the session secret and the VAPID key pair are generated for this environment and used nowhere else. The VAPID pair is made inside the API image (`qual.sh vapid`); the server refuses half a pair or a malformed key at startup.
- When finished: `./qual.sh destroy` removes containers, database, images, `runtime.env` and `accounts.local.txt`; `destroy --all` also removes `qualification.env` and `backups/`.

## Recovery

- `./qual.sh backup` writes `backups/greencore-<time>.dump` (logical backup of the whole database, mode 600).
- `./qual.sh restore backups/<file>.dump` stops only the API (Caddy and the tunnel keep their address), recreates the database from the backup, deletes all sessions (a restored session table may predate a sign-out or removal) and starts the API again. Everyone signs in again; push subscriptions in the backup still work if the keys did not change.
- The disposable rehearsal in CI ([server restore rehearsal](server-restore-rehearsal.md)) covers the same logical restore with RLS and session checks.

## What was rehearsed, and what was not

**5 December 2026, third round (product completion, migration 009).** Same kind of disposable Linux container (Docker, prebuilt images with that container's proxy certificate, `QUAL_BUILD=0`; not committed). `setup`, `start`, `seed 3`, `status` ("Running on this computer only: http://localhost:8080"). Through Caddy, with synthetic accounts: a push without `x-gc-member-generation` answered 428, a stale generation 412, the current one 200 (GC-ADR-005 A29); the owner changed a member to *Bare lesing* and back (200), a member trying the same got 403 (A31); the owner's deletion check named the group they own; person3's deletion with a wrong password got 403, with the right one 200, after which person3's session got 401 and the group's people list no longer named them while the point they had added stayed (A30). Then `backup`, `restore` of that file (person3 still cannot sign in, the owner signs in, the point is there, `/api/comm-status` on with push for a signed-in account), `stop`, `start`, `status`, and `destroy --all` (nothing left but the host's own database). No tunnel was opened.

**5 December 2026, second round (this layout).** In a disposable Linux container with Docker 29.9: `qual.sh setup` (four 64-character hex secrets, push keys generated in the API image, file mode 600), `start` (Caddy published on `127.0.0.1:8080` only, database port not published), `seed 2` (owner, group, two people; `accounts.local.txt` mode 600), `/api/comm-status` on with push for a signed-in synthetic account, `/api/push/key` served, header policy from Caddy, a production web build in Chromium: sign in, add a note, *Del med gruppe*, open the group's map, the copy shown and *Oppdatert*. Then `backup`, a deleted row, `restore` (row back, sessions cleared, API serving), `stop`, `start`, and `destroy --all` (no container, volume or secret file left). For the tunnel path: the tunnel override validates, the API was recreated with a `trycloudflare.com` address while Caddy kept running, sign-in with that origin set a `__Secure-` cookie with `Secure` and another origin was refused (403), the address pattern matches cloudflared's log line, and `cloudflared 2026.12.0` accepts `tunnel --no-autoupdate --url`. Images were built with that container's own proxy certificate added for `npm ci` (`QUAL_BUILD=0` then uses the prebuilt images); that change is not committed.

**Not done:** no tunnel was opened (it would expose a public endpoint, which is the owner's decision), so no real HTTPS certificate, no push to a real phone, no physical device, no screen reader and no run longer than a few minutes. Docker Desktop on Windows with WSL2 was not available here; the script uses only Bash, Docker Compose v2 and coreutils, and `.gitattributes` keeps `*.sh` with Unix line endings so a Windows checkout does not break it.

**First round (5 December 2026, earlier layout):** build, migrations 001–008 (009 added in the third round), health checks, header policy, seeding, sign-in in a browser, backup and restore with old sessions refused. Superseded by the round above.
