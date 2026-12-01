# Volume 00 — Start Here

Green Core Development Handbook · research edition 2026-12-01 · status: research-complete for Milestones M0–M2, design-level for M3–M5

> **ELI18 summary.** Green Core is a map-first notebook for a community that wants to prepare for, notice and coordinate around everyday disruptions (floods, storms, power or transport outages, missing-person searches, volunteer events). You draw areas and points on a map, attach notes, see official warnings next to your own observations, share a workspace with people you trust, and keep working when the network drops. It is **not** an emergency service, not an official warning channel and not a replacement for 112/110/113.
> This handbook tells you, step by step, how to build it from an empty repository, what to reuse, where to get data, and how to prove each part works.

## 1. How to read this handbook

| If you are… | Read in this order |
|---|---|
| A software student starting the build | 00 → 12 (the programme) → the volume each work package points to |
| An AI coding agent | 13 (operating rules) → 12 (find the next work package) → the referenced volume sections → `reference-slice/` code |
| The owner making decisions | `registers/executive-decision-summary.md` → `registers/open-questions-and-experiments.md` |
| Someone checking a claim | `registers/source-and-evidence-register.md` |

### Evidence labels used everywhere

Every consequential statement carries one of these labels. They are not decoration: an agent must not treat an `[A]` as if it were a `[V]`.

| Label | Meaning | Example |
|---|---|---|
| **[V] Verified fact** | Checked against a primary source (URL cited) during this research | MET requires an identifying User-Agent |
| **[O] Direct observation** | Something we ran or looked at ourselves; the command and output are recorded | 34/34 Vitest tests passed on 2026-12-01 |
| **[D] Documented capability** | The vendor's documentation says it works; we did not test it | Workbox Background Sync replays queued requests |
| **[I] Reasonable inference** | Follows from [V]/[O] facts, not tested directly | Safari will need the same worker-URL fix as Chromium |
| **[A] Assumption** | Taken as true to proceed; must be revisited | The pilot community has fewer than 200 active members |
| **[H] Hypothesis** | A claim to be tested by an experiment in the register | MapLibre stays fluid on a low-end Android with 2,000 areas |
| **[J] Professional judgement** | An opinion grounded in experience; argued, not proven | Avoid CRDTs for the core item model |
| **[R] Recommendation** | What we advise doing | Use PostgreSQL + PostGIS |
| **[U] Unknown** | We could not find out; listed in the open-questions register | Whether Uutilsynet considers a private closed community service in scope |

### What was actually executed during this research

This research did not only read documentation. A **reference slice** (`reference-slice/`) was built and run in a Linux sandbox on 2026-12-01 [O]:

- `npm run typecheck` → 0 errors (TypeScript 7.0.2).
- `npm test` → **34/34 Vitest tests passed** (after the F-W13 fix; 32/32 before it) against a real PostgreSQL 18.6 + PostGIS 3.6.2.
- `npx playwright test` → **12/12 passed** in three browser profiles: desktop Chromium 1280×800, Pixel 7 emulation (Chromium) and iPhone 15 emulation (**Playwright WebKit on Linux**, an approximation of Safari's engine, not iOS Safari). Each profile runs the drawing benchmark, a keyboard/list path and two indicative performance runs. The WebKit benchmark was then repeated five times (10/10).
- Running in WebKit exposed a **real lost-update bug** (F-W10). Two quick style taps (colour, then opacity) each saved a whole style object built from a stale copy, so the second tap silently reverted the first. It is now fixed in the repository layer, covered by a regression test, and confirmed by a negative control: the test fails when the fix is removed. See `evidence/research-log.md`.
- Writing Volume 12 exposed a second defect (F-W13): **undo after delete** left an empty patch in the outbox, which the server's schema rejects, so the whole sync batch is refused. The partial fix (no-op empty patches; undo removes an unsent delete) has two regression tests and a negative control. The full fix (an `undelete` operation, per-op server validation) is WP-1.5.
- Live HTTP calls to MET, NVE, Kartverket/Geonorge, DSB, Entur, Krisinformation and Statens vegvesen; responses saved in `evidence/api-samples/`.

**Not executed:** anything on a physical phone, on real iOS Safari (installed or not) or Firefox, on Windows/PowerShell, in Docker, or in any deployed environment. Every place that matters says so.

## 2. The ten-line architecture

1. **Web-first installable app (PWA)** in **TypeScript**, one codebase for phone and desktop. Native apps are a later, conditional option (Volume 02, ADR-002).
2. **React 19 + React Aria Components** for the user interface; accessibility behaviour comes from the library, not from hand-written ARIA.
3. **MapLibre GL JS 6** renders the map; **Terra Draw** is used only while a shape is being drawn or edited; finished items are drawn by MapLibre layers.
4. **Regional PMTiles** files (OpenStreetMap data via Protomaps) give an offline basemap; Kartverket map tiles are used online only.
5. **IndexedDB through Dexie** is the on-device database; every edit is saved there first, together with a queued operation (the "outbox").
6. **A server-authoritative operation log** synchronises devices: clients push operations with idempotency keys and pull changes after a cursor; conflicts are detected per field and shown to people.
7. **Hono on Node.js LTS** is the API server; **PostgreSQL + PostGIS** stores workspaces, items, operations and geography.
8. **better-auth** with invitation-only sign-up handles accounts; **PostgreSQL row-level security** enforces workspace isolation a second time.
9. **External awareness** (MET warnings, NVE flood/landslide/avalanche, Entur disruptions, DSB shelters, Kartverket search) arrives through small, separately tested adapters with explicit licence and "what the geometry means" metadata.
10. **One small EU-hosted virtual machine** with Docker Compose (Caddy, app, PostgreSQL, off-site backups) is enough for the pilot.

Volume 02 justifies each choice, lists rejected alternatives and states what would make us change our mind.

## 3. The canonical development sequence (overview)

```
M0 Executable prototype ─► M1 Useful personal workspace ─► M2 Controlled community pilot
        (map + draw)          (offline, import/export,         (accounts, invites, shared
                               warnings, list/brief)            workspace, sync, roles)
                                                    ─► M3 Resilient shared workspace ─► M4 Mature coordination ─► M5 Conditional expansion
                                                       (conflicts UI, recovery,          (tasks, volunteers,         (native shell, location
                                                        backups, monitoring)              handover, exercises)        sharing, routing, …)
```

Each milestone is independently useful and has entry and exit criteria (Volume 12). No dates are prescribed.

## 4. First development session runbook

Goal of the first session: a fresh machine reaches "I can draw an area on a map of Lillestrøm, give it a colour and a note, reload, and it is still there" — using the reference slice — and every automated check passes.
Expected duration: unknown; depends on download speed and familiarity. Do not hurry the verification steps.

### 4.1 Linux or macOS (bash) — these steps were executed in the research sandbox [O]

```bash
# 0. Tools
node --version            # must print v24.11+ or v26.x
psql --version            # PostgreSQL 16+; verified with 18.6
# PostGIS must be installed for your PostgreSQL version (Debian/Ubuntu: postgresql-18-postgis-3)

# 1. Get the code (from the Project files checkout or your own Git repository)
cd reference-slice
npm ci                    # installs exactly the versions in package-lock.json

# 2. Database (one time). Needs a PostgreSQL superuser.
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore      -f scripts/dev-db-setup.sql
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore_test -f scripts/dev-db-setup.sql
cp .env.example .env      # edit GC_BOOTSTRAP_OWNER_EMAIL to your e-mail
node --env-file=.env apps/server/src/migrate.ts    # expect: "applied 001_core.sql" then "migrations complete"

# 3. Checks
npm run typecheck         # expect no output after the two tsc commands
npm test                  # expect "Tests 31 passed (31)"
npx playwright install chromium
npm run e2e               # expect "8 passed"

# 4. Use it
npm run dev -w @gc/web    # open http://localhost:5173
```

In the browser: press **Legg til → Område**, tap four corners, press **Ferdig**. A sheet titled with the item type opens. Pick **Blå** and **Svak**, type a title and a note, pan the map with the sheet still open, then reload. The area, colour and note must still be there. Press **Liste** to see the same item without the map.

### 4.2 Windows (PowerShell) — written for parity, NOT executed [I]

```powershell
node --version
winget install OpenJS.NodeJS.LTS            # if missing; then open a new terminal
winget install PostgreSQL.PostgreSQL.18     # then run "Application Stack Builder" → Spatial Extensions → PostGIS
$env:Path += ";C:\Program Files\PostgreSQL\18\bin"
Set-Location reference-slice
npm ci
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore      -f scripts\dev-db-setup.sql
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore_test -f scripts\dev-db-setup.sql
Copy-Item .env.example .env
node --env-file=.env apps\server\src\migrate.ts
npm run typecheck
npm run dev -w @gc/web
```

Known Windows gap: `tests/global-setup.ts` calls `sudo -u postgres psql`. On Windows, change it to call `psql -U postgres` (with `PGPASSWORD` set) before running `npm test`. This is work package WP-0.3 in Volume 12.

### 4.3 What "done" looks like for session 1

- [ ] `npm run typecheck` prints no errors.
- [ ] `npm test` shows 31 passed.
- [ ] `npm run e2e` shows all tests passed (Chromium).
- [ ] The manual benchmark above works on your own phone over the local network (`npm run dev -w @gc/web -- --host`, then open `http://<your-PC-IP>:5173`). Write down what was awkward; that note is input to WP-1.2.
- [ ] You have read Volume 12 §1 (definitions of implemented/tested/accepted) and Volume 13 §3 before writing new code.

## 5. Inputs and their status

| Input named in the assignment | Status in this research |
|---|---|
| Discovery report ("CoRe Awareness — Independent Deep Research.md") | **Used.** Treated as design input; its IDs (J01–J15, WF-01…WF-19, CAP-01…CAP-30, OP-01…OP-14) are kept for traceability |
| Executive summary | Found as the closing summary of the discovery session; used |
| "Independent Research Assessment and Greenfield Product Strategy" | **Not found** in the Project files or accessible history. Not used; nothing in this handbook claims to follow it |
| Conceptual illustrations | **Not found.** UI decisions here rest on the discovery report's workflows and on our own visual review of the slice |
| Owner reflections | **Not found** |
| Existing CoRe Awareness implementation | Deliberately **not inspected**, as instructed |

If the missing documents exist, add them to the Project files; Volume 13 §5 describes how an agent should reconcile them with this handbook without silently overwriting decisions.

## 6. Folder map of the Project files

```
README.md                              entry point
handbook/00 … 13-*.md                  the fourteen volumes
registers/                             executive summary, evidence, OSS, compatibility, licences,
                                       data sources (md + json), traceability (csv), acceptance (csv),
                                       milestone diagram, open questions & experiments
reference-slice/                       runnable code that backs the handbook's claims
evidence/                              raw API samples, package metadata, screenshots, research log
CONTINUATION.md                        where research and development stand; what to do next
CoRe Awareness — Independent Deep Research.md   original discovery report (unchanged)
```
