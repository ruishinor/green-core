# Volume 12 — Canonical Development Programme

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · diagram: `registers/milestone-dependency-diagram.md` · traceability: `registers/requirements-traceability-matrix.csv`, `registers/requirements-acceptance-matrix.csv`

> **ELI18.** This is the one ordered list of work. It runs from an empty repository to a mature coordination tool. Each milestone is useful on its own, so the project can stop at any milestone and still have something worth having. Each work package (WP) says what must already exist, which files to touch, the exact steps, how to test, what "done" means, and how to undo it. There are no dates. Progress is measured by evidence, not by the calendar.

## 1. Status vocabulary (use exactly these words)

| Status | Meaning |
|---|---|
| **planned** | Described here; nobody has started |
| **in progress** | Someone is working on it; a branch exists |
| **implemented** | Code exists; it compiles |
| **tested** | Its stated tests ran and passed; output recorded |
| **accepted** | Its acceptance criteria were checked at the required evidence level (Volume 10 §4.1) and the owner agreed |
| **deferred** | Deliberately postponed, with a reason |
| **blocked** | Cannot proceed; the blocker is named |

"Done" without one of these words is not a status. An AI agent must never mark a WP *tested* or *accepted* without the recorded command output (Volume 13).

## 2. Milestones

| Milestone | Purpose | Exit criteria (all required) | Current status |
|---|---|---|---|
| **M0 Prototype** | Settle the risky architecture questions with running code | Reference slice: typecheck 0 errors; Vitest all pass with real PostgreSQL; benchmark E2E passes in Chromium desktop, Android emulation and WebKit; findings recorded | **tested** (2026-12-01, E3/E4). Not *accepted*: the owner has not reviewed it |
| **M1 Personal workspace** | One person can use Green Core as their own offline preparedness map, daily | All M1 WPs accepted; benchmark passes at **E5** on the reference Android device (WP-1.1) and one iPhone; offline start passes on both; contrast and keyboard checks pass; one week of real personal use by the owner without data loss | planned |
| **M2 Community pilot** | One trusted group (≤ 30 people) shares a workspace and sees official warnings | All M2 WPs accepted; server deployed with backups and a passing restore test; F-S1, F-S2 and F-S3 closed; F-W12 closed and conflict UI built (WP-2.5); F-W13 remainder closed (WP-1.5); MET + NVE notices; privacy notice; a pilot agreement (Volume 08 §6); four weeks of pilot use with a written retrospective | planned |
| **M3 Resilient shared** | The pilot can rely on it when networks are poor | Region packs with resumable download; sync detail page; poller health visible; recovery playbook rehearsed (restore + re-push) | planned |
| **M4 Mature coordination** | Tasks, check-ins, coordinator board, handover export | M4 WPs accepted; one exercise run with the pilot group using tasks and check-ins; retrospective | planned |
| **M5 Conditional** | Only if a real need is shown: native shells, Meshtastic bridge, Entur/Vegvesen layers, multi-community, open-source release, commercial options | Each M5 item needs a written trigger (who asked, why), then its own mini-plan | deferred by design |

**Order rationale.** Personal before shared, because the single-user loop (draw, style, note, offline) is the product's core and must feel right before anyone else depends on it [J]. Shared before resilient, because real sync failures can only be designed against with real use [J]. Would this order change if the owner preferred a community-first launch? Only partly. M1 could shrink to the benchmark plus import/export. Its exit criterion of real-device E5 evidence would stay, because a pilot on an unverified phone experience risks the community's trust [J].

## 3. Work-package template

```
### WP-x.y Title
Status · Milestone · Requirements (GC-Rnn) · Prerequisites (WPs)
Files: paths to create/modify
Steps: numbered, concrete
Tests: commands + what they assert (+ negative control where data loss/concurrency is involved)
Acceptance: observable criteria + evidence level
Rollback: how to undo safely
```

## 4. M0 — Prototype (reference slice)

### WP-0.1 Reference slice
**tested** · M0 · GC-R01–R13 (partial) · none
Files: `reference-slice/**` (see its README).
Result [O]: typecheck 0 errors; Vitest 34/34; Playwright 12/12 (3 profiles; re-run after the F-W13 fix); WebKit benchmark 10/10 repeats; 124 permissive production dependencies; 0 audit vulnerabilities. Findings F-W1…F-W13 and F-S1…F-S3 in `evidence/research-log.md` and Volumes 04–10.
Rollback: n/a (reference only).

### WP-0.2 Product repository bootstrap
**planned** · M0→M1 · engineering (no GC-R) · WP-0.1
Decision first: **grow the slice into the product** (recommended [R]) or start clean and port module by module. Growing keeps the tests that already caught real bugs. A clean start removes prototype shortcuts (`skipWaiting`, the synthetic Enter key, the bundled small basemap). Recommendation: grow it, and record each prototype shortcut as a WP below.
Files: new private Git repository; copy `reference-slice/` to the root; add `docs/` with links to this handbook; `.github/workflows/ci.yml`.
Steps:
1. Create the private repository (`gh repo create green-core --private`). Copy the slice; `npm ci`; run all checks; commit "Import reference slice (research 2026-12-01)".
2. Add CI: Node 26, a PostgreSQL 18 + PostGIS service container, `npm ci`, the database setup script, `npm run typecheck`, `npm test`, `npx playwright install --with-deps chromium webkit`, `npm run e2e`, `npm audit --omit=dev`. Upload `e2e-artifacts/` as a build artifact.
3. Replace `sudo -u postgres psql` in `tests/global-setup.ts` with a connection using `PGADMIN_URL` (see WP-0.3), so CI and Windows work.
4. Branch protection: CI must pass before merge.
Tests: CI green on the first PR.
Acceptance: a fresh clone passes CI without manual steps (E3/E4).
Rollback: delete the repository; nothing depends on it yet.

### WP-0.3 Cross-platform test database setup (Windows/PowerShell)
**planned** · M0→M1 · engineering (no GC-R) · WP-0.2
Problem [O]: `tests/global-setup.ts` shells out to `sudo -u postgres psql`, which does not exist on Windows or in most CI services.
Files: `tests/global-setup.ts`, `.env.example`, `README.md`.
Steps:
1. Add env `GC_PG_ADMIN_URL` (default `postgres://postgres@localhost:5432/postgres`).
2. Rewrite setup with the `pg` client: connect to the admin URL; `drop database if exists greencore_test with (force)`; `create database greencore_test owner gc_owner`; connect to `greencore_test` as admin and `create extension postgis`; then run `migrate()` as now.
3. Keep role creation in `scripts/dev-db-setup.sql` (run once per machine).
4. Document in README, PowerShell: `$env:GC_PG_ADMIN_URL="postgres://postgres:<pw>@localhost:5432/postgres"; npm test`.
5. On a Windows machine: install Node 26 LTS and PostgreSQL 18 + PostGIS (Stack Builder), run the README PowerShell block, record output in `docs/ops-log.md`.
Tests: `npm test` passes on Linux (CI) **and** on Windows (manual, recorded).
Acceptance: E3 on both OSes; README's "NOT EXECUTED" label removed only after the Windows run.
Rollback: revert the file; the sudo variant still works on Linux.

## 5. M1 — Personal workspace

### WP-1.1 Choose and instrument the reference low-end device
**planned** · M1 · GC-R03, P-2 (performance gate, Volume 04 §7) · WP-0.2
Steps:
1. Choose one low-end Android phone that pilot members actually own (ask 5 prospective members for their phone models; pick the oldest/cheapest one still receiving Chrome updates). Also borrow one iPhone that is at least 3 years old.
2. Record model, OS version, Chrome/Safari version and RAM in `docs/devices.md`.
3. Connect the Android phone with USB debugging; use `chrome://inspect` for remote DevTools; record a Performance trace while panning with 0 and 2,000 areas (`?seed=2000` dev flag, to add).
4. Run the benchmark by hand on both devices; time "Ferdig → sheet visible" with the DevTools trace.
5. Measure cold start to an interactive map (online and offline). If it exceeds 3 s on the reference Android [J], code-split MapLibre and Terra Draw out of the first bundle (1,861 kB minified / 523 kB gzip in the last research build [O]).
Tests: manual protocol in `docs/device-test-protocol.md` (to write; template in `registers/requirements-acceptance-matrix.csv` rows AT-01…AT-06).
Acceptance: pan p95 ≤ 50 ms with 2,000 areas; Ferdig→sheet ≤ 150 ms; offline start works, installed and not installed (E5). If not met, ADR-004 review (EXP-03).
Rollback: n/a.

### WP-1.2 Production-grade service worker update flow
**planned** · M1 · GC-R10, P-5 · WP-0.2
Files: `apps/web/src/sw.ts`, `apps/web/src/update-prompt.tsx`, `apps/web/src/local-db.ts`.
Steps:
1. Remove `self.skipWaiting()`; listen for `message {type: "SKIP_WAITING"}`.
2. In the page, use `vite-plugin-pwa`'s `registerSW({ onNeedRefresh })` (documented [D]) to show "Ny versjon tilgjengelig – Last inn på nytt".
3. Handle Dexie `versionchange`: close the DB and show "Lukk andre faner med Green Core".
4. E2E: build v1, load, build v2 with a changed string, reload → prompt appears; accept → new string; data intact.
Tests: new `e2e/update.spec.ts` (Chromium + WebKit).
Acceptance: E4 + manual E5 on both reference phones.
Rollback: restore `skipWaiting()` (the prototype behaviour).

### WP-1.3 Drawing robustness
**planned** · M1 · GC-R03 · WP-0.2
Steps:
1. Check whether Terra Draw 1.40 exposes a public way to finish the current polygon/line. If it does, replace the synthetic `keyup Enter` in `map-core.finishDrawing()`; if not, keep it and add a comment with the checked version.
2. Test: draw a bow-tie (self-intersecting) polygon → "Ferdig" is refused with the message "Området kan ikke krysse seg selv"; the 4 points stay editable.
3. Test: "Angre punkt" removes the last point; the counter decreases.
4. Test: Esc cancels drawing; nothing is stored.
Tests: `e2e/drawing.spec.ts` × 3 profiles.
Acceptance: E4; E5 for closing-point tap on both phones (target 9/10 first-tap success).
Rollback: revert; the benchmark still covers the main path.

### WP-1.4 Edit geometry of an existing item
**planned** · M1 · GC-R04 · WP-1.3
Files: `map-core.ts` (`startEditing(item)`, `commitEditing()`, `cancelEditing()`), `App.tsx` (sheet button "Endre form", bar "Lagre form / Avbryt"), `i18n.ts`.
Steps (Volume 04 §3.4):
1. `startEditing`: hide the item from `gc-items` (filter by id), `draw.addFeatures([feature])` in select mode with `draggable: true`, `coordinates: { midpoints: true, draggable: true, deletable: true }`.
2. `commitEditing`: read the feature from the snapshot; validate not self-intersecting; `patchItem(id, { geometry })`; clear; unhide.
3. `cancelEditing`: clear; unhide; no write.
4. Vertex handle size ≥ 44 px on touch (Terra Draw select-mode styles).
Tests: E2E drags one vertex and asserts the stored ring changed and still has the same number of positions; adds a midpoint → +1 position; cancel → unchanged. Unit: an edit while offline produces one `patch` op containing only `geometry`.
Acceptance: E4 in 3 profiles; EXP-04 on two phones (≥ 9/10 vertex grabs). If it fails, build custom MapLibre circle handles.
Rollback: hide the "Endre form" button (feature flag `editGeometry`).

### WP-1.5 Delete with undo, tested
**in progress** (partial fix in the slice) · M1 · GC-R05 · WP-0.2
Finding F-W13 [O, 2026-12-01]: the slice's original undo called `patchItem(…, {})` and only flipped `deleted` locally. A probe test showed that this left an empty `patch` op **and** the `delete` op in the outbox. `PushRequest.safeParse` rejects that batch ("empty patch"). The server rejects the whole batch with HTTP 400, and the client throws on non-OK responses [O]. So every later push would carry the same invalid op and fail [I, from code reading; a full sync loop with this state was not run]. Meanwhile, the delete would have reached the server if it had been pushed alone, so the restored item would come back as deleted later.
Fixed in the slice: `patchItem` treats an empty patch as a no-op. New `undeleteItem` removes an **unsent** delete op and restores the item. If the delete was already sent, undo is refused with "Kan ikke angre: slettingen er allerede sendt". Two regression tests in `tests/client.test.ts`; negative control (guard removed) made both fail [O].
Remaining steps:
1. Protocol: add an `undelete` op (server sets `deleted = false`, bumps version, records op) so undo also works after sync. Until then the toast honestly refuses.
2. Server robustness: validate ops **individually** and return `rejected` per op, instead of HTTP 400 for the whole batch. One bad op must never block the outbox (P-5, P-9).
3. Client robustness: if a push returns 400, quarantine the offending ops (mark the item `conflict`, keep the op for export) instead of retrying forever.
4. "Nylig slettet" list (recently deleted, 30 days) with restore.
5. E2E: delete → Angre → item back with same id/title/style; outbox has no net ops.
Tests: existing F-W13 tests; server test for `undelete` after a synced delete; server test that one invalid op among valid ones yields `rejected` for that op only.
Acceptance: E3/E4.
Rollback: hide "Angre" (the refusal path is already safe).

### WP-1.6 Item classification, provenance and annotations
**planned** · M1 · GC-R06, GC-R07 (source type, times, author), GC-R02 (annotations), P-4 · WP-0.2
Steps: (1) add `kind` values note/observation/resource/hazard/plan_step/task and `sourceType` own/relayed/official/imported (Volume 06 §2), non-breaking additions with defaults (Dexie v3 upgrade + server migration `002`); (2) sheet shows "Lagt inn av … · for 5 min siden · Egen observasjon"; (3) text annotation = point with `labelOnly` style rendered as a symbol layer (needs WP-1.7 glyphs).
Tests: Dexie v2→v3 migration test keeps all data (pattern: existing v1→v2 test); server accepts old clients' ops without the new fields; unknown `kind` survives a round-trip.
Acceptance: E3/E4.
Rollback: fields are additive; hide the UI.

### WP-1.7 Basemap: labels offline and optional Kartverket layer
**planned** · M1 · GC-R10, GC-R22 (Kartverket topo, pulled forward from M2 because it needs no server) · WP-0.2
Steps: (1) self-host the glyph PBFs (font ranges) and sprites from the Protomaps basemaps assets, record their licence, add them to the precache, and stop filtering symbol layers; (2) add a "Kartverket topografisk" online-only raster option using the WMTS template read from the capabilities document; never cache it (Volume 03 DS-07); attribution "© Kartverket".
Tests: offline E2E asserts that at least one symbol layer renders text features (`querySourceFeatures` with `place` layer); Kartverket layer is not in Cache Storage after use.
Acceptance: E4; visual review of labels at z12–z16.
Rollback: re-enable the symbol filter.

### WP-1.8 Non-pointer creation paths
**planned** · M1 · GC-R31, P-6 · WP-0.2
Steps: "Punkt her" (crosshair at map centre; keyboard: arrow keys pan, Enter creates); "Område rundt punkt" (selected point → `@turf/circle` radius 50/100/250 m → polygon; `@turf/circle` is a new dependency, so check its licence first per Volume 13 rule 7). "Område rundt adresse" follows in M2 once search exists (WP-2.10).
Tests: keyboard-only E2E creates a point and an area without pointer events.
Acceptance: E4 + manual screen-reader smoke test (VoiceOver or TalkBack) recorded.
Rollback: hide the entries.

### WP-1.9 Quality gates: strings, contrast, unknown enum values
**planned** · M1 · GC-R31, P-7 (wording) · WP-0.2
Steps:
1. **String lint:** an ESLint rule (or a small script) that fails on JSX text literals and on `aria-label="…"` literals outside `i18n.ts`.
2. **Contrast fix F-W11:** introduce `--control-border` with ≥ 3:1 against white (compute it; candidates around `#6e7781`), use it on inputs and outlined buttons; keep `--line` for dividers.
3. **Automated accessibility check:** add `@axe-core/playwright` (record its licence in the register first) to the benchmark at the sheet-open step; fail on serious/critical violations.
4. **Forward compatibility:** a unit test that parses an item whose `verification` is an unknown value and expects it to be kept and rendered as "annet".
Tests: as listed.
Acceptance: E4; contrast table in Volume 05 §6 recomputed with all passes.
Rollback: revert individual gates (each is a separate commit).

### WP-1.10 Import file
**planned** · M1 · GC-R13 · WP-0.2
Steps: "Mer → Importer fil" accepts `.geojson/.json/.kml/.gpx`; shows the `ImportReport` ("12 objekter importert, 2 hoppet over: ugyldig geometri") before committing; creates items in one transaction.
Tests: E2E with the three fixture formats.
Acceptance: E4.
Rollback: hide the menu entry.

### WP-1.11 Storage status and backup reminder
**planned** · M1 · GC-R10, P-5 · WP-0.2
Steps: show the `requestPersistence()` result in the status popover; if best-effort, show a weekly reminder to export; record EXP-02 data.
Acceptance: E5 on both phones (result recorded).

### WP-1.12 Location readback card
**planned** · M1 · GC-R30 · WP-0.2
Steps: sheet action "Posisjon" shows decimal degrees (6 dp), UTM 32N/33N (proj4 2.23.0 with EPSG:25832/25833 definitions, already a dependency of `packages/sources`) and a copy button; reverse-geocoded address added in M2 (DS-08 via proxy).
Tests: unit test against 3 known points (values computed independently with PostGIS `ST_Transform`, as done for DSB shelters).
Acceptance: E2/E4.

### WP-1.13 Shelter reference layer (static snapshot)
**planned** · M1 · GC-R22 · WP-0.2
Steps: convert the tested DSB parser output to a dated GeoJSON snapshot shipped with the app, with attribution "Kilde: DSB (NLOD), uttrekk <dato>" and a staleness note; no runtime fetch (so S-1 holds without a server).
Acceptance: E4; replacement source tracked in WP-2.4b.

## 6. M2 — Community pilot

### WP-2.1 Deploy
**planned** · M2 · enables GC-R15–R19 · WP-0.2, WP-2.2
Steps: Volume 11 §3 checklist; split `migrate` and `app` containers; CSP tested against the built app; restore test.
Acceptance: `https://…/api/healthz` OK; restore test recorded; backup age alert works (E5).
Rollback: DNS back to nothing; the server has no users yet.

### WP-2.2 Authentication hardening (F-S1, F-S2, F-S3)
**planned** · M2 · GC-R15, GC-R16 · WP-0.2
Steps: invitation tokens (hashed, single-use, expiring); acceptance step for existing users; `trustedOrigins` from config only; verify better-auth's rate-limit configuration and enable it for sign-in and sign-up; choose an SMTP provider (open question) or launch with link-only invitations + tokens.
Tests: Volume 10 §4.3 list.
Acceptance: E3 tests + manual walkthrough on a phone.
Rollback: none; do not invite anyone before this is accepted.

### WP-2.3 Roles, field permissions, membership management, audit
**planned** · M2 · GC-R16, GC-R19, GC-R21 (audit part) · WP-2.2
Steps: server rule "only owner/coordinator may change `verification`"; only owner invites coordinators; endpoints to change role and remove member; `audit_events` table for membership/role/session changes; session revocation.
Tests: one server test per rule; negative tests for viewer/member.
Acceptance: E3.

### WP-2.4 Official notices layer (MET + NVE flood)
**planned** · M2 · GC-R11, GC-R12, P-7, P-9 · WP-3.1 (poller) — note: WP-3.1 is pulled forward into M2
Steps: `gc-notices` source and layers below items; notice detail sheet; relationship wording (Volume 09 §3); attribution; staleness chip; wording snapshot test.
Acceptance: E4 + E5 with live data on a day with active warnings.

### WP-2.4b Shelters after the DSB WFS shutdown
**planned** · M2 · GC-R22 · none
Steps: after 2027-01-01, locate DSB's replacement API (Geonorge alert, Volume 03 DS-06); fetch a fixture; adapt the parser; meanwhile ship a dated NLOD snapshot with attribution.
Acceptance: E2 parser test on the new format.

### WP-2.5 Conflict resolution UI and F-W12
**planned** · M2 · GC-R17, GC-R18 · WP-2.2
Steps: (1) write the failing test for F-W12 (Volume 07 §5.4); (2) return the server item in `conflict` results, store it locally plus a local `conflicts` table; (3) banner + chooser UI; resolution becomes a normal patch with the current base version; (4) wire `syncOnce` into the app (start, online, debounced after edits, every 60 s visible); (5) multi-tab test and `navigator.locks` guard.
Tests: F-W12 test + negative control; E2E with two browser contexts as two users.
Acceptance: E4.

### WP-2.6 Region pack sizes per municipality
**planned** · M2 · GC-R10 · none
Steps: script `scripts/build-packs.sh` that extracts one pack per municipality in the pilot county (bounds from Kartverket), records sizes in `docs/packs.md`.
Acceptance: table of measured sizes (E3).

### WP-2.7 Account rights (access, erasure)
**planned** · M2 · privacy (Volume 10 §2) · WP-2.3
Acceptance: E3 tests for export content and erasure effects.

### WP-2.8 Workspace export and retention prompts
**planned** · M2 · privacy/retention (Volume 06 §6) · WP-2.3
Acceptance: E3/E4.

### WP-2.9 Privacy notice and pilot agreement
**planned** · M2 · privacy (Volume 10 §2) · none
Steps: one-page plain-language notice; DPIA-style analysis on paper (Volume 10 §2.2); pilot agreement (Volume 08 §6). Ask a qualified person to review if any open legal question would change the design.
Acceptance: owner sign-off (documented).

### WP-2.10 Search (address and place names) via server proxy
**planned** · M2 · GC-R08 · WP-2.1
Files: `apps/server/src/search.ts` (proxy with cache + per-user rate limit), `apps/web/src/SearchBox.tsx`.
Steps: debounced (300 ms) query; server calls Kartverket address `sok` and place names `navn` (DS-08, DS-09) and returns the top 5 of each; selecting one flies to it and offers "Legg punkt her" / "Område rundt adresse". Searching own items works offline from Dexie.
Tests: unit tests on saved fixtures (`kartverket_adresse.json`, `stedsnavn.json`); E2E with a mocked server route; proxy rate-limit test.
Acceptance: E4; manual E5 search for 5 local addresses.
Rollback: hide the search box.

## 7. M3 — Resilient shared

| WP | Title | Key steps | Acceptance |
|---|---|---|---|
| WP-3.1 | Source poller framework (pulled into M2 for MET/NVE) | Shared fetch wrapper (User-Agent from `GC_SOURCE_CONTACT`, `If-Modified-Since`, back-off on 429/5xx, health record); `002_external.sql`; MET every 5 min; NVE flood every 15 min | E3 with fake HTTP server (200/304/429/500/malformed) |
| WP-3.2 | Contract-drift CI job | Weekly live fetch + parse per source; opens an issue on failure | Job runs once successfully (E3) |
| WP-3.3 | MET CAP fixture; NVE RSS listing parser | Add MET CAP document fixture; parse NVE `CAP/Feed/1` RSS into item links | E2 |
| WP-3.4 | NVE landslide (and avalanche regions) | Landslide via CAP; avalanche needs region polygons, so research the source first | E2 + live check |
| WP-3.5 | Admin "re-push local items" after a restore | Volume 11 §5 | E3 with a simulated restore |
| WP-3.6 | Resumable region-pack download (GC-R10) | Chunked range download with resume; storage quota checks; pack manager UI | EXP-05 over real 4G (E5) |
| WP-3.7 | Sync detail page | Queued ops, last success, last error, retry | E4 |
| WP-3.8 | Recovery rehearsal | Restore + re-push + member communication, run once with the pilot | Written report |
| WP-3.9 | Changes since last visit; per-item history (GC-R20, GC-R21) | Per-user `last_seen_seq`; history view from the append-only ops log, with author and time | E3/E4 |
| WP-3.10 | Portable brief (GC-R14) | Print stylesheet + static PNG map snapshot (`map.getCanvas().toBlob()` with `preserveDrawingBuffer` only during export); "gyldig per" time and all attributions | E4; manual print check |
| WP-3.11 | Public-service disruption items (GC-R32) | `kind=disruption` with service type power/water/mobile; always `sourceType` shown; no external source (DS-17 unknown) | E4 |
| WP-3.12 | Transport disruptions layer (GC-R23) | Entur SIRI-SX via the poller (DS-12, `ET-Client-Name`); Vegvesen only after account and terms review (DS-13) | E2 parser + live check |
| WP-3.13 | Verification states and accessibility audit (GC-R07 verification, GC-R31 audit) | Coordinator-only verification (WP-2.3 rule) shown on items; full WCAG 2.2 AA audit with assistive technology users | Audit report |

## 8. M4 — Mature coordination

| WP | Title | Notes |
|---|---|---|
| WP-4.1 | Geographic tasks: `assignee`, `links`, claim/review lifecycle (GC-R25) | Volume 08 §5.1; non-breaking schema additions |
| WP-4.2 | Volunteer join by link/QR as guest; check-ins; pause presence (GC-R26) | Coarse place, 24 h expiry, member-controlled visibility; guest role is read + own items only |
| WP-4.3 | Coordinator board | Offline, read-mostly |
| WP-4.4 | Activity templates: cleanup, search, event, shelter check (GC-R27) | Template = workspace seed (layers, task list, checklist) |
| WP-4.5 | Handover and summaries with acknowledgement (GC-R28) | Volume 09 §6 handover export; "what / so what / next" brief |
| WP-4.6 | Exercise workspaces (GC-R29) | "ØVELSE" banner everywhere; separate workspace kind; auto-retention |
| WP-4.7 | Household preparedness: my places, checklist, preparedness friends (GC-R24) | Volume 01 §6.2 |
| WP-4.8 | Routes: ordered lines with waypoints (GC-R02 routes) | Line + ordered waypoint list; no routing engine (GC-A04 is M5) |
| WP-4.9 | Opt-in assignment notifications | Only after pilot feedback; iOS needs Home Screen install [D] |

## 9. M5 — Conditional (each needs a written trigger)

| Item | Trigger that justifies starting it |
|---|---|
| GC-A01 Native shell (Capacitor) | EXP-01/EXP-02 show iOS storage eviction or missing background capability is blocking real users |
| GC-A02 Location sharing with expiry | Pilot coordinators ask for it in ≥ 2 exercises, and the privacy analysis is updated |
| GC-A03 Track recording | A search-type activity needs it and battery tests pass on the reference phones |
| GC-A04 Routing | A concrete use case; licence of the routing engine and data reviewed |
| GC-A05 Meshtastic / TAK bridge | Repeated no-network field use; GPL-3.0 code kept in a separate program |
| GC-A06 Institutional interoperability | A named municipality or organisation asks for a specific format |
| Multi-community hosting | A second community asks; tenancy and support model written |
| Open-source release | Owner decision; licence choice per Volume 10 §3.1 |
| Commercial options | Owner decision; must not reshape M1–M4 (brief) |

## 10. First development session

See `registers/first-session-runbook.md` (in the registers folder). It walks from an empty machine to a green WP-0.2.
