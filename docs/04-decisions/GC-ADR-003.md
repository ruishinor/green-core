# GC-ADR-003 — Runtime guards and host-neutral web hosting

Status: accepted for the reference slice (architecture and infrastructure phase, 4 December 2026). Extends, does not supersede, GC-ADR-001 and GC-ADR-002. Does not lift the server's production refusal or loopback binding.

## Context

The owner opened a phase limited to architecture, infrastructure, persistence, synchronisation, security, reliability, recoverability and portability, with no change to the user-facing application. The reference server and web app worked, but had gaps that matter before any qualified host (WP-2.1) or shared sync (WP-2.5):

- Numeric settings were read without validation; a typo became `NaN`.
- Database pools had no connect, statement or idle-in-transaction limit and no idle-error listener. A dropped idle connection could crash the process; a stuck query could hold the per-workspace writer lock.
- `/healthz` returned a generic 500 when the database was down; there was no separate liveness check.
- The process had no signal handling: a stop or redeploy cut in-flight requests and left pools open.
- Request bodies were unbounded (500 ops, unbounded geometry per op).
- API responses carried no defensive headers.
- The web app's header and cache policy existed only as Vercel defaults. Moving to another static host could cache `sw.js` or `index.html` too long and stall updates.

## Decision

Server (`reference-slice/apps/server`):

1. `config.ts` validates every numeric setting with bounds and stops startup on an invalid value. New settings, all optional, with defaults: `GC_MAX_BODY_BYTES` (8 MiB), `GC_DB_CONNECT_TIMEOUT_MS` (10 s), `GC_DB_STATEMENT_TIMEOUT_MS` (30 s), `GC_DB_IDLE_TX_TIMEOUT_MS` (60 s), `GC_DB_READINESS_TIMEOUT_MS` (2 s), `GC_SHUTDOWN_TIMEOUT_MS` (10 s).
2. `db.ts` builds every runtime pool through `createPool`, applying those limits and logging idle-client errors instead of crashing. Migrations keep their own owner connection without a statement timeout.
3. `/livez` answers without touching the database; `/healthz` is readiness: `{ok:true}` 200 or `{ok:false}` 503 within the readiness budget, with no connection details. Both are `no-store`.
4. `main.ts` handles SIGTERM and SIGINT: stop accepting, finish in-flight requests, close both pools, exit 0; exit 1 after the shutdown budget. A request cut off at the budget rolls back in PostgreSQL and is retried idempotently from the client outbox.
5. `/api/*` refuses bodies over `GC_MAX_BODY_BYTES` with 413 before authentication or JSON parsing, for declared and streamed lengths.
6. Every server response carries `nosniff`, `no-referrer`, `X-Frame-Options: DENY` and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (the API returns data only).

Sync client (`apps/web/src/sync-client.ts`): a push batch is the longest prefix of the ordered outbox within 200 operations and 2 MiB of encoded JSON, and always contains the first entry. This keeps normal batches far below the server limit without reordering or stalling behind a single large edit.

Web hosting: `apps/web/hosting-headers.json` is the one header and cache policy. `vercel.json` carries an identical copy (test-enforced; Git deployments stay disabled), the Vite preview server applies it so the browser suite runs with it, and `scripts/hosting-headers.mjs netlify|nginx` prints it for other hosts. The policy sets `nosniff`, a strict referrer policy, frame denial, `object-src 'none'`, `base-uri 'self'`, a Permissions-Policy that leaves the clipboard alone and turns off camera, microphone, payment and USB (none are used) and allows geolocation for this site only (`geolocation=(self)`, since 4 December 2026 for "Din posisjon" in directions; the browser still asks the person), `no-cache` for `/`, `index.html`, `sw.js` and the manifest, and long immutable caching for hashed `/assets/*`. Offline packs are left to the host so HTTP Range keeps working.

No user-facing text, control, layout or behaviour changes.

## Alternatives

- Full `Content-Security-Policy` with `script-src`/`connect-src`: deferred. It needs an inventory of every map, search and source endpoint and a report-only period on a preview; a wrong entry silently breaks maps or search.
- Hono `secureHeaders` defaults: adds headers (COEP/COOP/CORP) that are irrelevant to a JSON API or could affect cross-origin development; four explicit headers are easier to reason about.
- Rejecting oversized batches only on the client: does not protect the server from other callers.
- Making the bind address configurable for containers: changes the documented loopback boundary; left for the WP-2.1 host decision.
- Separate per-host header files kept by hand: drift risk; one manifest plus a consistency test is simpler.

## Consequences

- A container or process supervisor can use `/livez` and `/healthz` and stop the server cleanly.
- A statement running longer than 30 s, including a lock wait, now fails and is retried by the client. Raise `GC_DB_STATEMENT_TIMEOUT_MS` if a measured workload needs it.
- The next Vercel deployment will serve the header policy; this is a behaviour change on the host and must be checked by the production readback before promotion. No deployment is made by this decision.
- Evidence: `tests/server-runtime.test.ts`, `tests/hosting-headers.test.ts`, push-batch tests in `tests/sync-overlap.test.ts`, and the unchanged browser suite running behind the policy. See the checkpoint for the exact revision and runs.
