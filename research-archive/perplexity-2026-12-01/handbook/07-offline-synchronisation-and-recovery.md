# Volume 07 — Offline Operation, Synchronisation and Recovery Manual

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · code: `reference-slice/apps/web/src/sw.ts`, `offline-basemap.ts`, `sync-client.ts`, `repo.ts`, `apps/server/src/sync.ts`

> **ELI18.** "Works offline" means four different things, and each fails differently: (1) the **app itself** opens without a network; (2) the **map** still shows streets; (3) **your edits** are kept and sent later; (4) **other people's edits** arrive when you reconnect, without anyone's work being silently overwritten. Green Core handles each one separately, tells you which of them is currently true, and has a test for each.

## 1. The four offline capabilities

| # | Capability | Mechanism | Evidence | Remaining risk |
|---|---|---|---|---|
| O-1 | App shell starts offline | Workbox precache of the built JS/CSS/HTML (7 entries, about 2.4 MB) through `vite-plugin-pwa` injectManifest; `NavigationRoute` serves `index.html` | Offline reload passes in Chromium desktop, Pixel 7 emulation and Playwright WebKit [O] | Real iOS Safari, installed and not installed (EXP-01 step 2) [U] |
| O-2 | Basemap offline | Page-driven download of a regional `.pmtiles` file into Cache Storage; the service worker answers range requests from it | More than 100 basemap features decoded offline in all three profiles (observed 1192 / 757 / 757) [O] | Large packs over mobile networks (EXP-05); eviction (§3) |
| O-3 | Own edits survive | Item + outbox op in one IndexedDB transaction | Reload test; interrupted-push test [O] | Storage eviction on iOS when not persisted [V]([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)) |
| O-4 | Others' edits merge safely | Server-authoritative op log with per-field conflict detection | 16 server tests + 2 client sync tests [O] | Conflict resolution UI not built; F-W12 (§5.4) |

## 2. Service worker design

```ts
precacheAndRoute(self.__WB_MANIFEST);                // app shell, hashed filenames
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html")));
registerRoute(({ url }) => url.pathname.endsWith(".pmtiles"),
  new CacheFirst({ cacheName: "gc-basemaps-v1", plugins: [new RangeRequestsPlugin()], matchOptions: { ignoreVary: true } }));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.skipWaiting();
```

**Decisions and why [O unless marked]:**

- **Small install.** The install step only precaches the app shell. Putting the 4.6 MB basemap into `cache.addAll()` during install failed with "Cache.addAll() encountered a network error". Because install waited on it, the whole service worker became *redundant* and the app did not start offline at all (F-W3). It was diagnosed through the Chrome DevTools Protocol event `ServiceWorker.workerErrorReported`. Root cause **unknown** (EXP-07).
- **`skipWaiting` + `clients.claim`.** Fine for a prototype. **For M2 and later, replace it with a "Ny versjon – last inn på nytt" prompt** [R]. A silent mid-session swap can pair new JS with an old IndexedDB schema in another tab. Dexie upgrades block until other tabs close; handle the `versionchange`/`blocked` events [D]([Dexie.version()](https://dexie.org/docs/Dexie/Dexie.version())).
- **Range requests.** PMTiles reads byte ranges. Cache Storage stores whole responses, and `workbox-range-requests` slices a cached 200 response into 206 responses [V]([Workbox range requests](https://developer.chrome.com/docs/workbox/modules/workbox-range-requests)). `workbox-range-requests` must be a runtime dependency, not a dev dependency (fixed in the slice) [O].
- **The `__gc` test hook** is only compiled in when `VITE_E2E=1`; verified absent from the normal build [O].

## 3. Storage persistence and eviction

`requestPersistence()` calls `navigator.storage.persist()` and returns `persisted | best-effort | unsupported`; the status popover shows the result [O]. WebKit grants persistence heuristically (including for Home Screen web apps) and evicts non-persistent origins least-recently-used under storage pressure. Browser-app origins may use up to 60 % of the disk and other origins 15 % [V]([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)).

What Green Core does about it [R]:

1. Show the result honestly ("Nettleseren kan slette lokale data ved plassmangel").
2. When best-effort and there are unsynced or personal-only items, remind the user to export weekly (Mer → Eksporter). Personal workspaces have **no server copy** in M1.
3. In M2, offer optional "sikkerhetskopi til server" for personal workspaces (a private shared workspace with one member).
4. EXP-02 measures how often persistence is granted on five pilot devices.

## 4. Offline basemap packs

| Aspect | M1 behaviour (implemented) [O] | M3 target [R] |
|---|---|---|
| Which area | One small bundled region file (Lillestrøm, 4.6 MB) | User picks a municipality or county pack; size shown before download |
| Download | `fetch(url, {cache: "no-store"})`, whole body as Blob, `content-length` check, `cache.put`, chip states checking / downloading / ready / failed / unsupported, retry button | Chunked download in tile-range pieces (≤ 25 MB each) with resume, so a dropped 4G connection does not restart 178 MB (EXP-05) |
| Update | Never (file name is the version) | Monthly pack builds named by date (`akershus-20261201.pmtiles`); prompt to update; delete the old file after switching |
| Memory | The whole file is held as a Blob during download | Streaming write to OPFS or chunked cache entries; to be designed after EXP-05 |
| Licence | Attribution shown | Same; pack metadata includes the OSM data date |

Pack build recipe (developer machine or server, executed for the sizes in Volume 04 §5) [O]:

```bash
pmtiles extract https://build.protomaps.com/20261130.pmtiles akershus-oslo-20261130.pmtiles \
  --bbox=9.9,59.4,11.95,60.4 --maxzoom=15
pmtiles show akershus-oslo-20261130.pmtiles   # confirm bounds, zooms, size
```

(The bounding box above is illustrative; take real municipality bounds from Kartverket's administrative units [I].)

## 5. Synchronisation protocol

### 5.1 Push

`POST /api/workspaces/:ws/push` with `{ ops: Op[] }` (1–500). The client sends up to 200 at a time, oldest first [O].

Server, per op, in one transaction [O]:

1. `pg_advisory_xact_lock` for the workspace (ordering guarantee, Volume 06 §4.1).
2. If `opId` already exists, return the stored result (`duplicate`). This makes retries safe.
3. Check role (viewer → `rejected`).
4. `create`: insert at version 1. `patch`/`delete`: lock the item row, compute `conflictingFields`, apply or record a conflict.
5. Append the op row once, with its final result. Return `applied` (version, seq), `duplicate`, `conflict` (conflictId, fields, serverVersion) or `rejected` (reason).

Client: marks the batch (`attempts + 1`) in the same IndexedDB transaction as reading it. This closes a latent race in which an edit merged between read and mark would be lost (F-W5, found by code review; the test covers an edit made after marking, not the race window itself) [O]. Each answered op is removed from the outbox. Applied ops update the local `version`. Conflicts and rejections set `syncState: "conflict"`.

### 5.2 Pull

`GET /api/workspaces/:ws/pull?since=<seq>` returns items whose `last_seq > since`, a new `cursor` and `more` [O]. The client skips items that still have pending local ops ("next pull will reconcile") and stores the cursor in the same transaction as the items [O].

### 5.3 Verified behaviours

| Scenario | Test | Result |
|---|---|---|
| Edits made offline are queued, survive an interrupted push and arrive exactly once | `client.test.ts` | Pass [O] |
| A retried batch after a dropped response applies exactly once | `server.test.ts` | Pass [O] |
| A puller polling during 40 parallel writers never misses a change | `server.test.ts` | Pass with the lock; negative control missed changes in 3 of 5 runs [O] |
| Keystroke bursts become one op; an edit made during an in-flight push is not lost | `client.test.ts` | Pass [O] |
| Two people edit different fields | `server.test.ts` | Both survive [O] |
| Two people edit the same field | `server.test.ts` | Conflict recorded; nothing silently overwritten [O] |
| Viewer tries to write | `server.test.ts` | Rejected [O] |

### 5.4 Known gap F-W12 (code review, **not reproduced**) [H]

Sequence: (1) a push is in flight; (2) Anna edits item X locally, so X has a pending op; (3) the same sync's pull receives Bjørn's newer version of X but **skips** it because X is pending, and the cursor advances past it; (4) next sync, Anna's op is a **conflict**, the server keeps Bjørn's value, the outbox entry is removed; (5) X's `last_seq` is now behind the cursor, so no pull returns Bjørn's value. **Anna's device keeps showing her losing value**, marked `conflict`, until something else changes X.

Plan (WP-2.5, test first) [R]:

1. Write a client test that reproduces the sequence with a gated push, like the existing in-flight test. Expect it to fail.
2. Fix: include the server's current item in the `conflict` result (the server already has it inside the transaction), and have the client store it while keeping the proposal in a local `conflicts` table for the resolution UI. An alternative is to fetch the item by ID after any conflict. Choose the first; it avoids an extra round trip.
3. The test passes; keep the negative control.

### 5.5 When to sync

- On app start, when coming online (`online` event), after each local change (debounced 2 s), and every 60 s while visible [R]. The slice's sync client is tested; it is **not yet wired into the UI**, because M1 is personal and local-only [O].
- No Background Sync. It is not available in Safari/iOS (discovery H.2) and is not needed for correctness, because the outbox simply waits [J].

## 6. Recovery playbook

| Failure | What the person sees | What happens | Recovery |
|---|---|---|---|
| Network drops mid-push | "Endringer venter (3)" | Outbox entries keep `attempts > 0`; retry sends the same `opId`s | Automatic; idempotent [O] |
| Server returns 5xx repeatedly | Chip amber after 3 failures; detail page shows the last error | Exponential back-off (2 s → 5 min) [R] | Automatic; ops wait |
| Browser evicts storage | App starts empty | Shared workspaces: full re-pull. Personal: lost unless exported | Import the last export; this is why the reminder exists |
| Phone lost | — | Server has shared data | Sign in on a new device; owner can revoke sessions (M2, WP-2.3) |
| Conflict | Banner on the item: "Anna endret tittelen … Velg" | Server kept the first-arriving value; proposal stored | Choose "behold" / "bruk min" / edit; resolution becomes a normal patch (WP-2.5) |
| Client schema older than server data | Item with an unknown enum value | Rendered as "annet"; never dropped | Update prompt |
| Server database corrupted | App works locally; sync fails | — | Restore nightly dump (Volume 11 §5); clients re-push un-acknowledged ops. Ops already acknowledged but lost in the restore window are **not** re-sent. Volume 11 explains the reconciliation step |
| A bad deploy | Errors after update | — | Roll back the container image tag; migrations are forward-only, so each release must tolerate the previous schema (Volume 11 §6) |

## 7. Multi-tab behaviour

Two tabs share IndexedDB. Dexie's live queries update both [D]. Two tabs may sync at the same time. Server idempotency makes double-sending harmless, and the read-and-mark transaction prevents one tab from overwriting the other's marks [I]. **Not tested**; add a Playwright test with two pages in one context (WP-2.5). A Web Locks API guard (`navigator.locks.request("gc-sync", …)`) is a cheap improvement [D].
