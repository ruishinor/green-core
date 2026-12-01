# First Development Session Runbook

Goal: go from an empty machine to a private product repository whose CI is green (WP-0.2). Linux/macOS commands were executed in this research's sandbox (Linux) [O]. **PowerShell commands were not executed** [U]; run them, then record the result in `docs/ops-log.md`.

## 0. Before you start (10 minutes of reading)

1. Volume 00 (start here), Volume 12 §1–4, Volume 13 §1–2.
2. Decide O-03: grow the reference slice (recommended) or start clean.

## 1. Install tools

| Tool | Linux/macOS | Windows (PowerShell, untested) | Check |
|---|---|---|---|
| Node.js 26 LTS (or 24 ≥ 24.11) | nvm or the distro package | `winget install OpenJS.NodeJS.LTS` | `node -v` |
| PostgreSQL 18 + PostGIS 3.6 | distro packages (`postgresql-18`, `postgresql-18-postgis-3`) | `winget install PostgreSQL.PostgreSQL.18`, then PostGIS via Stack Builder | `psql -U postgres -c "select postgis_full_version()"` (after `create extension postgis` in a test DB) |
| Git + GitHub CLI | package manager | `winget install Git.Git GitHub.cli` | `git --version`, `gh --version` |
| Browsers for tests | `npx playwright install chromium webkit` (+ `sudo npx playwright install-deps webkit` on Linux) | `npx playwright install chromium webkit` | `npx playwright --version` |

## 2. Create the repository

```bash
gh repo create green-core --private --clone
cd green-core
cp -r <handbook>/reference-slice/. .
git add -A && git commit -m "Import reference slice (research 2026-12-01)"
```

```powershell
gh repo create green-core --private --clone
Set-Location green-core
Copy-Item -Recurse <handbook>\reference-slice\* .
git add -A; git commit -m "Import reference slice (research 2026-12-01)"
```

(These Git commands are for **your product repository**, not for the Perplexity Project Files checkout that holds the handbook.)

## 3. Database bootstrap (once per machine)

```bash
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore      -f scripts/dev-db-setup.sql
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore_test -f scripts/dev-db-setup.sql
cp .env.example .env     # set GC_BOOTSTRAP_OWNER_EMAIL; generate BETTER_AUTH_SECRET
```

```powershell
$psql = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
& $psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore      -f scripts\dev-db-setup.sql
& $psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore_test -f scripts\dev-db-setup.sql
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"   # paste into BETTER_AUTH_SECRET
```

## 4. Establish the baseline (do not change code yet)

```bash
npm ci
npm run migrate
npm run typecheck        # expect 0 errors
npm test                 # expect 34 passed (Linux; on Windows first do WP-0.3)
npm run e2e              # expect 12 passed (3 profiles × 4 tests)
```

`npm run migrate` does **not** read `.env`; it uses the development defaults in `apps/server/src/config.ts`, which match `scripts/dev-db-setup.sql` [O, from reading the code]. If you changed the database passwords, run `node --env-file=.env apps/server/src/migrate.ts` instead.

Expected numbers come from the research run on 2026-12-01 [O]. If anything differs, **stop**. Record the difference as the first finding (Volume 13 §2).

Known Windows blocker: `tests/global-setup.ts` calls `sudo -u postgres psql`. On Windows, `npm test` fails until WP-0.3 replaces it [O, from reading the file].

## 5. Look at it

```bash
npm run dev -w @gc/web                          # http://localhost:5173
node --env-file=.env apps/server/src/main.ts    # API on http://localhost:8787 (separate terminal)
```

Do the benchmark by hand: Område → tap 4 points → Ferdig → change colour and transparency → type a note → pan the map with the sheet open → reload. Everything should still be there.

## 6. Add CI (WP-0.2 step 2)

Create `.github/workflows/ci.yml` with: Node 26 (and 24 in a matrix, closing E-06), a `postgis/postgis` service container, `npm ci`, the database setup script against the service, `npm run typecheck`, `npm test`, `npx playwright install --with-deps chromium webkit`, `npm run e2e`, `npm audit --omit=dev`. Upload `e2e-artifacts/`. Check the container image's tag and licence before use. This file was **not written or run** in this research.

## 7. Close the session

Write a session report (Volume 13 template). Update `CONTINUATION.md`. Mark WP-0.2 **implemented** when CI exists, and **tested** when it ran green.
