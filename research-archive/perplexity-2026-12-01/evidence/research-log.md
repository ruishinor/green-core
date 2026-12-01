# Working checkpoint (scratch, not deliverable)
- Inputs: only "CoRe Awareness — Independent Deep Research.md" (Discovery report) available. Assessment/Greenfield strategy, illustrations, owner reflections NOT FOUND in project files, memory or sessions. Session 62c73f20 concerns existing CoRe app -> deliberately not read.
- Env: Ubuntu 26.04, Node 26.14 at /opt/node26/bin, PG18+PostGIS 3.6 installing (apt), Playwright 1.65 chromium cached.
- Done: npm_meta.txt, gh_meta.tsv (PocketBase archived 2026-10-26).
- Next: probe data sources -> evidence/api-samples; doc verification; reference slice experiments; write volumes.

## Checkpoint 2026-12-01 ~18:30 (web client + E2E)
Executed, all passing:
- `npx vitest run` → 31/31 (added: keystroke-burst coalescing + edit-while-push-in-flight test).
- `npx tsc -p tsconfig.json` (root: packages + server) and `apps/web` → 0 errors, TypeScript 7.0.2.
- `npx vite build` (apps/web) OK: index JS 1,855 kB (gzip 521 kB), maplibre worker 557 kB, CSS 74 kB; precache 7 entries 2,435 KiB.
- `npx playwright test` → 4/4 (desktop-chromium 1280×800 + mobile-chromium Pixel 7 emulation): benchmark draw→style→note→keep using map→export via Mer→reload→offline start (basemap features decoded offline: desktop 1192, mobile 757); list+keyboard path.
Findings:
- F-W1 MapLibre 6.20: no default export → `import { Map, ... } from "maplibre-gl"`.
- F-W2 MapLibre 6.20 loads worker from `./maplibre-gl-worker.mjs` relative to its module URL; after bundling → 404 "Worker failed to load". Fix: `import u from "maplibre-gl/dist/maplibre-gl-worker.mjs?url"; setWorkerUrl(u)`; add mjs to precache globs.
- F-W3 `cache.addAll()` of 4.6 MB PMTiles inside SW install → "Cache.addAll() encountered a network error" (CDP ServiceWorker.workerErrorReported) → SW redundant → no offline shell at all. Fix: page-driven `ensureOfflineBasemap()` (fetch no-store, verify content-length, cache.put) with visible state + retry. Root cause of network error NOT determined.
- F-W4 Controlled TextField bound to stored item dropped keystrokes ("Samlingspunkt)") — found by keyboard E2E; fix DraftField (local draft, 400 ms debounce, flush on blur/unmount/visibilitychange/pagehide).
- F-W5 Latent race (code review, not reproduced by test): syncOnce read outbox then bulkPut attempts+1 non-atomically → merged edit could be lost. Fixed: single rw transaction. Test covers edit-after-mark, not the race window itself.
- F-W6 Patch coalescing: consecutive unsent patches same item+baseVersion merged.
- F-W7 Visual review mobile: header wrapped to ~4 lines + Export on 2nd row; sheet actions off-screen; attribution overlapped note; FAB overlapped attribution; desktop sheet covered zoom control → redesigned (status chip + details popover, "Mer" menu, sticky sheet head, z-index). E2E now asserts Lukk/Slett in viewport.
- F-W8 Intermittent blank rectangles on canvas in 2/6 headless screenshots after programmatic zoom; not reproduced on fresh load; unexplained → verify on real devices.
- F-W9 Perf (headless, SwiftShader, 2 vCPU Xeon 2.9GHz; NOT representative): pan frame p50/p95 desktop N=0 138/165 ms, N=2000 161/199 ms; Pixel7-emu N=0 205/228, N=2000 225/269; setItems→idle 297 ms / 567 ms. Basemap dominates. Low-end gate remains OPEN.
- Commit-to-sheet 450–780 ms measured with Playwright poll granularity (upper bound, not latency).
- Attribution changed to "© OpenStreetMap-bidragsytere · Protomaps"; favicon added.
Next: copy slice to project `reference-slice/`, write handbook volumes + registers + CONTINUATION.md.
- Flake fix: rendered-feature check after zoom → expect.poll. Re-run benchmark.spec.ts --repeat-each=5 → 20/20 passed. Full suite before fix: 7/8 (1 flake). __gc test hook now gated by VITE_E2E=1 (verified absent from normal build). scripts/dev-db-setup.sql verified on fresh DB (+ idempotent rerun), migrate idempotent.

## Checkpoint 2026-12-01 (EXP-01 partial: Playwright WebKit)
- Installed Playwright WebKit (build webkit-2388) + `npx playwright install-deps webkit` on Ubuntu; added project `mobile-webkit` (devices["iPhone 15"]). This is WebKit-on-Linux, NOT iOS Safari; no installed-PWA, no iOS storage policy.
- First run: benchmark failed 1/1, then 1 of 3 (repeat). Diagnosis by adding stored-style assertions: in failing runs the opacity tap persisted but the colour reverted to the default orange (screenshot). F-W10 LOST UPDATE (real bug, not WebKit-specific): each style control sent a FULL style object spread from the React `selected` copy; a second tap issued before re-render overwrote the first. Chromium timing hid it.
- Fix: `patchItem` accepts `ItemPatch` with partial `style`, merged against the stored row inside the rw transaction; UI sends only the changed property; lastStyle taken from the merged result.
- Regression test "two rapid partial style patches issued without awaiting both survive, locally and in the outbox" — passes; NEGATIVE CONTROL (merge disabled) fails as expected ("expected { fillOpacity: 0.15 } to match …"). Fix restored.
- Results after fix: typecheck 0 errors; vitest 32/32; WebKit benchmark --repeat-each=5 → 10/10; full suite 3 projects → 12/12.
- WebKit offline restart passed (757 basemap features decoded offline). Perf (indicative, different raster path, not comparable to Chromium): N=0 p50/p95 81/104 ms; N=2000 90/111 ms; setItems→idle 398 ms. Chromium same run: desktop N=2000 158/208; Pixel7 N=2000 229/258.

## 2026-12-01 (late) — F-W13 undo-after-delete poisons outbox [O]
- Probe test: deleteItem then original undo (`patchItem(db,id,actor,{})` + local deleted=false) left outbox ops [{patch, fields:{}}, {delete}]; `PushRequest.safeParse` → false. Server returns 400 for whole batch (app.ts L74-75); client throws on !res.ok (sync-client.ts L25) → outbox blocked [I: full loop not run].
- Fix: patchItem empty patch = no-op; new `undeleteItem` removes unsent delete op (attempts===0), else returns false and UI shows "Kan ikke angre: slettingen er allerede sendt".
- Tests: 2 new in tests/client.test.ts. Negative control (guard removed) → both fail. Restored → pass.
- Full re-run: typecheck 0 errors; vitest 34/34; build OK (precache 8 entries, 2,441.79 KiB); playwright 12/12 (1.8 min). commit-to-sheet 526/567/320 ms (upper bounds). Perf desktop N=0 p50/p95 134.8/158.5, N=2000 156.6/203.2; Pixel7 201.4/225.5, 223/267.2; WebKit N=0 80/104.
- Remaining (WP-1.5): `undelete` op, per-op server validation, client quarantine of 400 batches.
- Vol 01 revision: GC-R08/R11/R12 moved M1→M2 (S-1 needs server). Vol 01 pilot latency aligned to ≤150 ms [J].

## 2026-12-01 — findings recorded in handbook volumes (summary for the log)
- F-W11 [O, computed]: `--line` #d0d7de on white = 1.45:1, used for control borders → fails WCAG 2.2 SC 1.4.11 (needs 3:1). Fix in WP-1.9 (Volume 05 §6).
- F-W12 [H, code reading, not reproduced]: pull skips items with pending local ops but the cursor advances; if the pending op later returns `conflict`, the device never receives the server's value and keeps the losing one. Fix: include server item in conflict result; test-first in WP-2.5 (Volume 07 §5.4).
- F-S1 [O, code reading]: invitation is matched by e-mail address at sign-up; no token, no e-mail verification → anyone who registers the invited address gets the role (Volume 08/10; WP-2.2).
- F-S2 [O, code reading]: inviting an existing user adds them to the workspace without acceptance (WP-2.2).
- F-S3 [O, code reading]: `auth.ts` trustedOrigins always includes http://localhost:5173 and :4173, also in production (WP-2.2).
- DSB [V]: public shelters dataset licence NLOD (Geonorge Kartkatalog; data.norge.no NLOD 1.0); Geonorge alert: Tilfluktsrom WFS discontinued effective 2027-01-01 (DSB Kart shut down; data via DSB APIs). Reverses an earlier draft that said licence unknown (Volume 03 §DS-06). WP-1.13 snapshot, WP-2.4b replacement.
