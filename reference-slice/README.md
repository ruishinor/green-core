# Green Core — reference slice

A small but real implementation of the riskiest parts of Green Core, built to settle architecture questions with evidence. It is **not** the product. Volume 12 of the handbook says how to grow it into the product (or start a clean repository using it as the reference).

## Intake candidate — not a release

This is the modified GC-M0-R candidate. Perplexity reported passing tests for the original research slice; those results do not qualify this modified revision. The seven dependency-light intake probes were run against the original and the candidate, with original failures and candidate passes. Full dependency installation, typecheck, PostgreSQL/PostGIS tests, build, browser tests and physical-device acceptance remain outstanding. The server is restricted to loopback and rejects production startup. The authentication and same-account replica protocol are not qualified. Do not use actual member data or expose this app to a community.

The following table describes the original research coverage, not proof that this candidate passes the full suite:

| Capability | Where | Test |
|---|---|---|
| Draw an area on a vector map, finish, get an auto-saved semi-transparent style, add a note, keep panning/zooming with the sheet open | `apps/web/src/map-core.ts`, `App.tsx` | `e2e/benchmark.spec.ts` (desktop Chromium, Pixel 7 emulation, iPhone 15 emulation in Playwright WebKit) |
| Edits survive reload (IndexedDB via Dexie, versioned schema) | `apps/web/src/local-db.ts`, `repo.ts` | `e2e/benchmark.spec.ts`, `tests/client.test.ts` |
| Offline start: app shell + regional PMTiles basemap from Cache Storage with HTTP Range | `apps/web/src/sw.ts`, `offline-basemap.ts` | `e2e/benchmark.spec.ts` step 8 |
| Keyboard/list alternative to map interaction | `App.tsx` list view, `DraftField.tsx` | `e2e/benchmark.spec.ts` second test |
| GeoJSON item-field exchange (not a workspace backup), KML/GPX (lossy) round-trips | `apps/web/src/io.ts` | `tests/client.test.ts` |
| Invite-only accounts (better-auth), workspaces, roles | `apps/server/src/auth.ts`, `app.ts` | `tests/server.test.ts` |
| Server-authoritative operation log: idempotent push, cursor pull, field-level actor-aware conflicts | `apps/server/src/sync.ts`, `apps/web/src/sync-client.ts` | `tests/server.test.ts`, `tests/client.test.ts` |
| Interrupted sync (response lost after commit): idempotent application under the tested original scenario | same | "dropped-response" tests |
| Workspace isolation enforced twice: API checks + PostgreSQL row-level security | `migrations/001_core.sql`, `db.ts` | "RLS raw-SQL isolation" test |
| MET MetAlerts + NVE CAP parsing, Update/Cancel reconciliation, "overlaps warning area" relation | `packages/sources/src/index.ts` | `tests/sources.test.ts` |
| Turf (client) and PostGIS (server) agree on intersection for real MET polygons | — | `tests/server.test.ts` (222 pairs, 0 disagreements) |
| DSB public shelters (GML, EPSG:32633 → WGS 84) | `packages/sources` | `tests/sources.test.ts` |

## Requirements

- Node.js 24 LTS (≥ 24.11) or 26 LTS. Verified with Node 26.14.0 on Linux.
- PostgreSQL 18 with PostGIS 3.6 (verified 18.6 + 3.6.2). PostgreSQL 16/17 with PostGIS 3.4+ is expected to work but was **not tested**.
- For E2E: Playwright's Chromium and WebKit (`npx playwright install chromium webkit`; on Linux also `sudo npx playwright install-deps webkit`). Playwright WebKit on Linux approximates Safari's engine; it is **not** iOS Safari. Firefox was **not tested**.

## Validate this candidate

Use the repository intake CI (isolated PostgreSQL/PostGIS service, Node 26). Inspect the dependency lockfile before installation. The local component probes run with `npm run probes` after dependencies are installed (it fetches the pinned TypeScript 5.8 compiler once; `GC_TYPESCRIPT_PATH` can point at an existing one). `npm run preflight` runs the fast hosted checks together. The probe results are not a typecheck or a real database test.

For local tests, only use a disposable dedicated PostgreSQL instance on loopback port 5432. Never reuse a service containing real data. `scripts/dev-db-setup.sql` prepares the two development roles and a test database. The global test setup requires explicit `GC_TEST_ADMIN_URL=postgres://postgres:<local-test-password>@127.0.0.1:5432/postgres` and `GC_ALLOW_TEST_DB_RESET=1`; it recreates **greencore_test**. These commands are not independently exercised on Windows or against the actual database here. The GitHub workflow is the intended first full validation path. The bundled offline test map is stored as 12 exact binary parts under `test-assets/basemap/` because a single large blob exceeded the connector transfer limit. `node scripts/assemble-basemap.mjs` verifies each part and the complete original SHA-256 before reconstructing the ignored public fixture; the web build, dev and root `npm test` scripts also run this step. No download or regeneration is required. This is research fixture packaging, not the future region-download design. For UI-only development `npm run dev -w @gc/web` uses localhost and the bundled test region, without starting the API. No deployment is authorised.

## Evidence and open findings

Original research log, handbook, and registers are preserved separately under `research-archive/perplexity-2026-12-01/` in the integration package. Original source is preserved in the owner's SHA-256-identified archive. New isolated probes and the original-to-candidate patch are recorded under `research-archive/intake-2026-12-01/`. Pending: independent full validation, real-device tests, safe invitations, membership revocation, replica causality, conflicts UI and retention, recovery archive, source qualification, actual pilot. Source warnings are not user-facing features. No original external-data findings have been promoted to accepted product decisions.

## Licences

Source in this folder: written for Green Core (no third-party code copied). Dependencies: see the original dependency-licensing register in the research archive.
Basemap `apps/web/public/basemap/lillestrom.pmtiles`: © OpenStreetMap contributors (ODbL 1.0), produced with Protomaps; see `ATTRIBUTION.txt`.


### Synthetic membership lifecycle

Owner-only member roster, role change and removal routes share the workspace writer lock with pushes and invitations. Owners cannot be changed or removed; coordinator invitation authority is unchanged. The database role can update only the role column and RLS restricts role changes/removal to owners of the target workspace. Removal expires outstanding invitations for the existing account and does not erase local copies or historical authored records. No collaboration UI, ownership transfer, identity proof, real account use or operational release is authorized by this reference API.

Private reference API responses request HTTP no-store, and the sync client requests uncached push and pull responses. This is not account-specific IndexedDB isolation, cache erasure after revocation, verified account identity or authorization for shared use. The local shell and basemap service worker caching remain separate.

The synthetic workspace API rejects malformed JSON as an uncached client error before mutation. Session sign-out and replay of the previous session cookie are tested separately from workspace membership revocation. This is not proof of verified account identity, cross-device logout, credential rotation, or local cache erasure.


### Account-scoped local cache foundation

The shared-cache factory in `apps/web/src/account-db.ts` creates an
independent IndexedDB namespace for an opaque authenticated user ID;
the existing personal database is unchanged. Explicit erasure deletes the
selected account's items, outbox, metadata and recovery records. The
synthetic test exercises separate accounts in the same workspace and
preservation of another account and the personal database.

Scoped sync sends the account ID with every push and pull; the workspace API
checks it against the authenticated session before reading or mutating data.
The integration exercise switches to a different legitimate member of the same
workspace, checks push/pull refusal, and retries with the original session.
Legacy unscoped reference clients remain supported for synthetic testing.

This is a storage and request-binding foundation, not an authenticated shared-
workspace UI or an origin security boundary. Obtain the initial ID from the
current authenticated server session; stop sync and close handles in all tabs
before erasure. Binding is not email ownership verification.
No automatic migration of unscoped shared records, logout deletion,
server-side erasure, export/backups deletion or physical browser
qualification is implied. WP-2.7 and GC-Q11 remain open.

### Runtime guards (GC-ADR-003)

Optional server settings, validated at startup: `GC_MAX_BODY_BYTES` (default 8 MiB), `GC_DB_CONNECT_TIMEOUT_MS` (10 000), `GC_DB_STATEMENT_TIMEOUT_MS` (30 000), `GC_DB_IDLE_TX_TIMEOUT_MS` (60 000), `GC_DB_READINESS_TIMEOUT_MS` (2 000) and `GC_SHUTDOWN_TIMEOUT_MS` (10 000). `GET /livez` checks the process, `GET /healthz` checks database readiness. SIGTERM and SIGINT stop the server cleanly. The web header and cache policy is `apps/web/hosting-headers.json`; `scripts/hosting-headers.mjs` prints it for hosts other than Vercel. See `docs/04-decisions/GC-ADR-003.md`.
