# Volume 02 — Reference Technical Architecture and Decision Register

Labels as in Volume 00 §1. Version numbers are those resolved from the npm registry and GitHub on 2026-12-01 (`evidence/npm_meta.txt`, `evidence/gh_meta.tsv`) and those actually installed in `reference-slice/package-lock.json`.

## 1. The architecture in one picture

```mermaid
flowchart LR
  subgraph Device["Phone / laptop browser (PWA)"]
    UI["React 19 + React Aria Components<br/>App shell, sheets, lists"]
    MC["map-core.ts<br/>MapLibre GL JS 6 + Terra Draw"]
    REPO["repo.ts<br/>item + outbox in one transaction"]
    IDB[("IndexedDB via Dexie 4<br/>items · outbox · meta")]
    SW["Service worker (Workbox 7)<br/>app shell precache · PMTiles range cache"]
    SYNC["sync-client.ts<br/>push ops / pull since cursor"]
    UI --> MC
    UI --> REPO --> IDB
    SYNC --> IDB
  end
  subgraph Server["EU VM (Docker Compose)"]
    CADDY["Caddy<br/>TLS, static files"]
    API["Hono 4 on Node.js LTS<br/>/api/auth · /api/workspaces/:id/push|pull"]
    AUTH["better-auth 1.7<br/>invite-only"]
    ADP["Source adapters<br/>MET · NVE · DSB · Entur · Kartverket"]
    PG[("PostgreSQL 18 + PostGIS 3.6<br/>RLS on every workspace table")]
    CADDY --> API --> PG
    API --> AUTH --> PG
    ADP --> PG
  end
  SYNC -- HTTPS JSON --> CADDY
  SW -- HTTPS --> CADDY
  ADP -- HTTPS, identified User-Agent --> EXT["api.met.no · api01.nve.no · ogc.dsb.no<br/>api.entur.io · ws.geonorge.no"]
```

**ELI18.** The phone keeps its own copy of everything it needs and writes there first. A small list ("outbox") remembers which changes have not reached the server. When there is a network, the phone sends the outbox and asks "what changed since number N?". The server is the referee: it decides the order of changes, refuses changes from people without permission, and records conflicts instead of guessing.

## 2. Foundational versus reversible choices

A **foundational** choice is expensive to change after real users have data (it shapes data formats, security boundaries or the sync protocol). A **reversible** choice can be swapped with bounded work behind an interface.

| Foundational (decide carefully, now) | Reversible (decide quickly, revisit with evidence) |
|---|---|
| ADR-002 Web-first PWA | ADR-003 UI library |
| ADR-008 Sync protocol (operation log, IDs, versions) | ADR-004 Map renderer (behind `map-core.ts`) |
| ADR-010 PostgreSQL + PostGIS as the system of record | ADR-005 Drawing library |
| ADR-012 Authorisation model (workspace roles + RLS) | ADR-006 Basemap provider |
| ADR-013 Geometry encoding (GeoJSON, WGS 84, RFC 7946 ring order not enforced) | ADR-009 HTTP framework |
| ADR-017 Shared schemas as the contract | ADR-011 Auth library (data stays in PostgreSQL) |
| | ADR-015 Hosting |

## 3. Decision register

Format for each ADR: **Decision · Status · Context · Alternatives considered · Evidence · Consequences · Reversal conditions · Opposite-preference check.** The full ADR text is the template an agent copies into `docs/adr/NNN-title.md` in the product repository (Volume 12 WP-0.2; change rules in Volume 13 §1, rule 12).

### ADR-001 TypeScript on Node.js LTS everywhere

- **Decision [R].** TypeScript for client, server and shared packages. Server runs on **Node.js 26 LTS** (Node 24 LTS acceptable). Node runs `.ts` files directly through type stripping; no build step for the server.
- **Status.** Accepted for M0–M3.
- **Evidence.** Node 26 entered Active LTS on 2026-10-28 with end of life 2029-04-30; Node 24 is in maintenance until 2028-04-30 ([Node.js release schedule](https://github.com/nodejs/Release)) [V]. The slice server and all tests run `.ts` directly on Node 26.14.0 [O]. TypeScript 7.0.2 (the Go-based compiler) type-checks the slice with 0 errors [O]. Type stripping requires `erasableSyntaxOnly` (no `enum`, no parameter properties) — set in `tsconfig.json` [O].
- **Alternatives.** Go or Rust server (two languages for one developer; shared schema duplication); Deno or Bun (smaller ecosystem for PostGIS/auth; fewer LTS guarantees) [J].
- **Reversal conditions.** A server hot path measured > 50 % CPU on the pilot VM that cannot be fixed in SQL.
- **Opposite preference.** If the owner preferred Python: the shared validation schemas (zod) between client and server would be lost; recommendation unchanged [J].

### ADR-002 Web-first installable app (PWA); native shell later and only if needed

- **Decision [R].** One responsive web app, installable to the Home Screen. A Capacitor shell is a **conditional M5** step for features the web platform cannot provide.
- **Status.** Accepted (foundational).
- **Context.** Users are on mixed phones and laptops; distribution through app stores adds review cycles, accounts and cost; a closed community can be invited by link.
- **Evidence.** WebKit: browser-app origins may use up to 60 % of disk, other origins 15 %; `navigator.storage.persist()` is granted heuristically, including for Home Screen web apps; non-persistent data is evicted LRU under pressure ([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)) [V]. iOS has no Background Sync and no Web Bluetooth (discovery H.2, H.3) [V via discovery]. Therefore: no background upload on iOS (sync when the app is open), no Meshtastic over Bluetooth from the web app.
- **Consequences.** Sync runs when the app is in the foreground and on `online` events; the UI must show unsent changes honestly (P-5).
- **Reversal conditions.** Pilot evidence that background location, reliable push or Bluetooth are needed for a core job (not a wish). Then: Capacitor 9 (`@capacitor/core` 9.0.0, MIT [V npm]) wraps the same web build.
- **Opposite preference.** Native-first would cost two codebases (or React Native + a different map stack) before the product is validated [J]. Recommendation unchanged.

### ADR-003 React 19 + React Aria Components for the shell

- **Decision [R].** React 19.3 with `react-aria-components` 1.22 (Apache-2.0) for buttons, menus, radio groups, dialogs, popovers and text fields.
- **Status.** Accepted for M0–M2 (reversible).
- **Evidence.** The slice's menu, radio groups, dialog and fields are all React Aria; Playwright finds them by accessible role and name (`getByRole("radio", { name: "Blå" })`), which only works because roles/names are correct [O].
- **Alternatives.** Preact 11, Svelte 5, Solid 2, Vue 3.5 [V npm]. Radix primitives / vaul for sheets (vaul last released 2024-12 [V npm]; low maintenance signal). Smaller bundles are possible with Svelte/Preact, but the accessibility primitives are less complete [J].
- **Consequences.** The JS bundle is large: 1,855 kB minified / 521 kB gzip for the whole slice (MapLibre is most of it); 1,861 / 523 kB after the last changes on 2026-12-01 [O]. Mitigation in M1: code-split the map and drawing modules if the reference device's cold start is slow (Volume 12 WP-1.1 step 5).
- **Reversal conditions.** Bundle/perf budget fails on the reference low-end device (EXP-03) *and* the UI layer is shown to be the cause.

### ADR-004 MapLibre GL JS 6 behind a framework-agnostic `map-core`

- **Decision [R].** MapLibre GL JS 6.20 (BSD-3-Clause) renders the basemap and items. All map code lives in `map-core.ts`, which exposes a small API (`setItems`, `setSelected`, `startDrawing`, `finishDrawing`, events `drawn`, `select`, `drawingProgress`). React never touches MapLibre objects directly.
- **Status.** Accepted, **gated by EXP-03** (low-end Android performance).
- **Evidence (observed while building the slice).**
  - F-W1: MapLibre 6 is ESM-only with named exports; `import maplibregl from "maplibre-gl"` fails under Vite 8/rolldown with `MISSING_EXPORT "default"`. Use `import { Map, NavigationControl, addProtocol, setWorkerUrl } from "maplibre-gl"` [O].
  - F-W2: MapLibre 6 loads its worker from `maplibre-gl-worker.mjs` next to its own module URL; after bundling this returns HTTP 404 and the map never loads ("Worker failed to load"). Fix: `import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url"; setWorkerUrl(workerUrl);` and add `mjs` to the precache globs [O].
  - Indicative performance (headless Chromium, software WebGL, 2 vCPU; **not representative of phones**): pan frame p50 138 ms with 0 items vs 161 ms with 2,000 areas (desktop profile) — the basemap dominates [O].
- **Alternatives.** OpenLayers 10.11 (BSD-2; excellent projections incl. UTM; drawing built in; heavier API) [V npm]; Leaflet 1.9.4 (raster-first; vector tiles via plugins) [V npm].
- **Reversal conditions (EXP-03 decision rule).** On the reference low-end Android (to be chosen, Volume 12 WP-1.1): if panning with 2,000 areas has p95 frame time > 50 ms *and* removing the basemap's building layer does not bring it under 50 ms, prototype the same `map-core` API on OpenLayers for one week and compare.

### ADR-005 Terra Draw only while drawing or editing

- **Decision [R].** Terra Draw 1.40 (MIT) with `terra-draw-maplibre-gl-adapter` 1.5.0 (MIT) for polygon, line and point modes, undo of the last vertex and self-intersection validation. After `finish`, the feature is removed from Terra Draw and stored as an item; MapLibre layers (`gc-fill`, `gc-outline`, `gc-point`) render all items.
- **Status.** Accepted (reversible).
- **Evidence.** Terra Draw documents modes, styling (`fillColor`, `fillOpacity`, `outlineColor`, `outlineWidth`), and events `change`, `finish`, `select`, `deselect` ([modes](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/4.MODES.md), [styling](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/5.STYLING.md), [events](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/6.EVENTS.md)) [V]. The adapter's `peerDependencies` accept `maplibre-gl >=4`, while the README's compatibility table only lists MapLibre 4/5 ([Terra Draw README](https://github.com/JamesLMilner/terra-draw)) [V]; with MapLibre 6.20 the slice's draw → finish → render path passes in Chromium [O]. The adapter does not import `maplibre-gl` at runtime (it receives the map instance) [O], so F-W1/F-W2 do not affect it.
- **Alternatives.** `@geoman-io/maplibre-geoman-free` 0.10.10 (MIT; many features are in the paid Pro edition — licence trap, discovery F.3) [V npm]; `@mapbox/mapbox-gl-draw` 1.5.2 (ISC; designed for Mapbox GL; works with MapLibre with CSS class shims) [V npm]; writing our own (≥ 2 weeks for robust touch handling) [J].
- **Reversal conditions.** A Terra Draw release breaks the adapter with MapLibre 6 and no fix within one minor version; or geometry-editing requirements (M1 WP-1.4) cannot be met (e.g. vertex drag on touch fails EXP-04).

### ADR-006 Basemaps: regional PMTiles for offline; Kartverket online only

- **Decision [R].** The offline basemap is a **regional PMTiles extract** of the Protomaps OpenStreetMap build, served as a static file from our own server and cached on the device in full. Kartverket's WMTS topographic map is an **online-only** alternative layer. Public OSM tile servers are never used for offline or prefetch.
- **Status.** Accepted (reversible).
- **Evidence.**
  - Protomaps basemap tiles are an ODbL "Produced Work" and require OpenStreetMap attribution ([Protomaps downloads](https://docs.protomaps.com/basemaps/downloads)) [V]. Build `20261130.pmtiles` is 139.9 GB for the planet ([build list](https://build-metadata.protomaps.dev/builds.json)) [V].
  - `pmtiles extract` with `--bbox` and `--maxzoom` produced a Lillestrøm extract (bbox 10.98,59.93,11.12,59.99, z0–15) of 4.6 MB in 12.6 s; dry runs: Akershus+Oslo (10.0,59.5,11.9,60.6) z15 → 178 MB; mainland Norway bbox z12 → 1.3 GB, z14 → 4.2 GB ([PMTiles CLI](https://docs.protomaps.com/pmtiles/cli)) [O].
  - Kartverket's open data are CC BY 4.0, but cached tiles at zoom 12–20 contain Geovekst data and "separate permission from the rights holders is required if the data are to be copied" ([Kartverket terms](https://www.kartverket.no/api-og-data/vilkar-for-bruk)) [V]. Offline-prefetching those tiles is therefore copying without permission [I].
  - OSM's tile servers forbid offline use, bulk download and prefetching ([OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/)) [V].
- **Consequences.** Offline regions are prepared server-side (Volume 07 §3) and downloaded by the page, not by the service worker's install step (F-W3).
- **Reversal conditions.** Written permission from Kartverket/Geovekst for offline caching, or a requirement for official topographic detail offline.

### ADR-007 IndexedDB through Dexie 4

- **Decision [R].** Dexie 4.4 (Apache-2.0) with explicit, numbered schema versions and `upgrade()` functions.
- **Status.** Accepted (reversible behind `local-db.ts` + `repo.ts`).
- **Evidence.** Dexie's versioning model ([Dexie.version()](https://dexie.org/docs/Dexie/Dexie.version())) [V]; the slice upgrades v1 → v2 (adds `syncState` and a compound index) and a test opens a v1 database with data and checks it after upgrade [O].
- **Alternatives.** `idb` 8 (thin; we would write the migration layer); RxDB 17 (some features premium — licence trap); PouchDB 9 (CouchDB replication model, does not fit server authority); SQLite-WASM/OPFS and PGlite 0.6 (powerful, larger, OPFS behaviour on iOS needs separate testing) [V npm, J].
- **Reversal conditions.** Need for relational queries on-device that Dexie indexes cannot serve within 100 ms for 10,000 items (EXP-06).

### ADR-008 Server-authoritative operation log (not CRDTs) for the core item model

- **Decision [R].** Clients send **operations** (`create`, `patch`, `delete`) each with a client-generated `opId` (UUID, idempotency key) and the `baseVersion` they edited. The server applies them in a single order per workspace, assigns a global sequence number, and clients pull "everything after sequence N". Conflict = another actor changed the same field after the client's base version; the server records it and keeps both values available.
- **Status.** Accepted (foundational).
- **Evidence (observed).** Tests in `tests/server.test.ts` and `tests/client.test.ts` cover: idempotent retry after a lost response, two-device convergence, same-actor sequential offline edits not producing false conflicts, viewer writes rejected, stale delete conflict, and a puller that never misses a change while 40 writers run concurrently [O]. Without the per-workspace advisory lock, the concurrent puller missed a change in 3 of 5 runs; with the lock it passed every run (negative control) [O].
- **Alternatives considered.** Yjs 13 / Automerge 3 CRDTs (MIT) — excellent for rich text and offline merge, but they make server-side permission checks per change, audit trails and "show me the conflict" harder, and they merge silently, which contradicts G.2 "disputes are first-class" [J]. PowerSync, ElectricSQL, Zero (Apache-2.0) — sync engines with their own operational components; reasonable later, too much infrastructure for M2 [J].
- **Reversal conditions.** Real-time co-editing of long text becomes a core job (then use Yjs *inside* the note field only).

### ADR-009 Hono 4 HTTP server

- **Decision [R].** Hono 4.13 (MIT, zero dependencies) on `@hono/node-server`.
- **Evidence.** The slice's API, auth mount (`/api/auth/*`), push/pull and fault injection are written in ~200 lines of Hono [O]. PocketBase was considered and **rejected**: its GitHub repository was archived (last push 2026-10-26) [V `evidence/gh_meta.tsv`].
- **Alternatives.** Fastify 5.12 (MIT; more plugins, more structure). Either is fine [J].
- **Reversal conditions.** None expected; swapping is a few days of work.

### ADR-010 PostgreSQL 18 + PostGIS 3.6, plain SQL migrations, `pg` driver

- **Decision [R].** PostgreSQL is the system of record. Schema changes are numbered SQL files applied by a ~60-line runner that stores a SHA-256 of each file and refuses to run if an applied file changed. Driver: `pg` 8.23.
- **Evidence.** `migrations/001_core.sql` creates workspaces, memberships, invitations, items (with a generated PostGIS `geom` column and GiST index), an append-only `ops` table and `conflicts`, all with RLS [O]. Turf `booleanIntersects` and PostGIS `ST_Intersects` agreed on all 222 pairs of 37 real MET polygons × 6 probe geometries [O].
- **Consequential reversal (justified).** An earlier draft of this research proposed `postgres` (postgres.js). It was reversed to `pg` because better-auth's PostgreSQL support takes a `pg` `Pool`, and one driver means one pool, one set of connection settings and one place to set `app.user_id` for RLS [O, J].
- **Alternatives.** SQLite + SpatiaLite (simpler hosting; weaker concurrency and RLS absent); Drizzle/Kysely (typed queries; another abstraction to learn; reasonable later) [J].

### ADR-011 better-auth with invitation-only sign-up

- **Decision [R].** better-auth 1.7 (MIT), e-mail + password (minimum 12 characters), sessions in PostgreSQL. Sign-up is refused unless the e-mail has a pending invitation or equals `GC_BOOTSTRAP_OWNER_EMAIL`.
- **Evidence.** Test "invite-only sign-up" [O]. better-auth's database migrations are applied from `better-auth/db/migration` inside our migration runner [O].
- **Alternatives.** Keycloak (Apache-2.0; heavy JVM service), Zitadel (AGPL-3.0 — licence review needed), Logto (MPL-2.0), Ory Kratos (Apache-2.0), Auth.js [V gh_meta]. For a closed pilot, an embedded library is simpler [J].
- **Open items.** Passkeys, e-mail verification and password reset need an SMTP provider (Volume 12 WP-2.2; open question E-04) [U: provider not chosen].

### ADR-012 Authorisation: workspace roles checked twice

- **Decision [R].** Roles `owner`, `coordinator`, `member`, `viewer` per workspace. The API checks the role; PostgreSQL RLS policies check membership again using `app.user_id` set per transaction (`set_config('app.user_id', …, true)`). The app connects as `gc_app` (no superuser, no BYPASSRLS); migrations run as `gc_owner`.
- **Evidence.** Test "RLS raw-SQL isolation": a raw `select` as `gc_app` with another user's id returns 0 rows [O]. Bug found while building: RLS silently turned `UPDATE ops` into a no-op (no UPDATE policy), returning empty results; fixed by writing op rows once with their final result [O].

### ADR-013 Geometry: GeoJSON in WGS 84; UTM only for display and import

- **Decision [R].** Store RFC 7946 GeoJSON geometries in EPSG:4326 (lon, lat). Convert UTM (EPSG:25832/25833/32633) on import and for the location readback card with proj4 2.23. Client geometry ops: modular `@turf/*` 7.4 packages; server: PostGIS.
- **Evidence.** DSB shelters arrive in EPSG:32633 and convert correctly in the parser test [O]. CAP polygons use "lat,lon" pairs; the parser swaps to [lon, lat] and closes rings [O].

### ADR-014 Testing: Vitest + Playwright + a real database

- **Decision [R].** Unit/integration with Vitest 5 against a real PostgreSQL/PostGIS (no mocks for SQL); browser tests with Playwright 1.65 against the production build (`vite preview`).
- **Evidence.** Bugs that only real infrastructure exposed: RLS no-op update, missing advisory lock, worker 404 in production bundle, service worker install failure, dropped keystrokes [O]. Mocks would have hidden all five [I].

### ADR-015 Hosting: one EU virtual machine with Docker Compose

- **Decision [R].** One VM (2 vCPU / 4 GB is a starting assumption [A]) in an EU/EEA region; Compose services `caddy`, `app`, `db` (PostGIS image); nightly encrypted off-site backups; restore tested monthly. Details: Volume 11.
- **Status.** Proposed — **not executed** (no Docker in the research sandbox).
- **Alternatives.** Managed PostgreSQL + container platform (less operations work, more vendors and data-processing agreements); Vercel/Netlify for the static client (possible; the API still needs a server near the database) [J].

### ADR-016 Norwegian bokmål first; all strings in one module

- **Decision [R].** `i18n.ts` holds every user-facing string; nb is the default; nn/en later. No string literals in components (lint rule in WP-1.9).

### ADR-017 Shared zod schemas are the contract

- **Decision [R].** `packages/domain` defines `Item`, `ItemFields`, `Op`, `PushRequest`, `OpResult`, roles and the conflict rule with zod 4.6; client and server import the same module. Any change to these is a protocol change (Volume 13 §1, rule 14).

### ADR-018 npm workspaces monorepo, no extra build orchestration

- **Decision [R].** `apps/web`, `apps/server`, `packages/domain`, `packages/sources` (+ later `packages/map-core`). Exact versions pinned; `package-lock.json` committed; `npm ci` in CI.

### ADR-019 Vite 8 + vite-plugin-pwa (injectManifest)

- **Decision [R].** Vite 8.4 builds the client; `vite-plugin-pwa` 2.0 with `injectManifest` compiles our own `sw.ts` (Workbox 7.4 modules) and injects the precache list.
- **Evidence.** Build succeeds; precache 7 entries (2,435 KiB), 8 entries (2,441.79 KiB) in the last build of 2026-12-01 [O]. `vite-plugin-pwa` pulls a deprecated `glob@11` through `workbox-build` — build-time only; `npm audit --omit=dev` reports 0 vulnerabilities [O].
- **F-W3 (important).** Do **not** fetch large files in the service worker's `install` event: a 4.6 MB `cache.addAll()` failed with "Cache.addAll() encountered a network error", the worker became `redundant`, and the whole app lost offline support. Large region downloads are page-driven jobs with visible progress and retry (Volume 07 §3) [O]. Root cause of the network error was not determined [U].

## 4. Product repository layout (target for M1)

```
green-core/
├── AGENTS.md                         operating rules for AI agents (Volume 13)
├── docs/adr/                         ADR-001 … (copied from this volume, then maintained)
├── docs/work-packages/               WP specs (Volume 12)
├── apps/
│   ├── web/                          PWA (React shell, map-core, local db, sync client, service worker)
│   └── server/                       Hono API, auth, sync, adapters scheduler, migrations/
├── packages/
│   ├── domain/                       zod schemas, roles, conflict rule (the contract)
│   ├── sources/                      pure parsers for MET, NVE, DSB, Entur, Kartverket (no I/O)
│   └── map-core/                     (M1) extracted from apps/web/src/map-core.ts
├── tests/  e2e/  scripts/  ops/      unit+integration, Playwright, dev scripts, compose + backup
└── package.json  package-lock.json  tsconfig.json  vitest.config.ts  playwright.config.ts
```

## 5. Bounded experiments that can change decisions

| ID | Question | Decision it gates | Method | Decision rule |
|---|---|---|---|---|
| EXP-01 | Does the slice behave the same in iOS Safari (installed and not installed)? | ADR-002, ADR-006, ADR-019 | **Step 1 done [O]:** Playwright WebKit (Linux, iPhone 15 profile) benchmark 10/10 after fixing lost-update bug F-W10, offline restart passed. **Step 2 open:** manual test on a real iPhone, installed and not installed | Any failure in offline start or persistence → fix before M1 exit |
| EXP-02 | Is `navigator.storage.persist()` granted on target devices? | Volume 07 storage messaging | Log result on 5 pilot devices | If denied on > 1 of 5, add explicit "export backup" reminder |
| EXP-03 | Low-end Android map performance with 2,000 areas | ADR-004 | Chrome remote profiling on reference device | Rule in ADR-004 |
| EXP-04 | Vertex dragging / reshaping on touch with Terra Draw select mode | ADR-005 | Prototype WP-1.4 on two phones | If vertex hit rate < 9/10 with 44 px targets → custom handles |
| EXP-05 | Region download of 50–200 MB on mobile networks | ADR-006 | Download Akershus+Oslo z15 (178 MB) over 4G; interrupt and resume | If resume impossible → split into ≤ 25 MB tile-range chunks |
| EXP-06 | Local query speed for 10,000 items | ADR-007 | Synthetic data in Dexie on reference device | p95 > 100 ms → add indexes or move to SQLite-WASM |
| EXP-07 | Root cause of SW `addAll` network error (F-W3) | ADR-019 | Reproduce with smaller files, different servers | Informational; design already avoids it |

All experiments are also listed in `registers/open-questions-and-experiments.md` with status.
