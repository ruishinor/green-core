# Technology-transfer opportunity register (deliverable G)

Research record, 10 December 2026. Identifiers `TAKW-001`… are new; the 9 December finding IDs (TW-M/C/I/E/P/F) are cross-referenced where they overlap. A disposition here is a research recommendation, **not** an approved roadmap item or accepted decision. Evidence labels: see [portfolio assessment §1](portfolio-assessment.md#1-method-and-access-limits).

Green Core baseline for every entry: `main` at `6bfc86db554167c28785e8acc055d153b2ea82f7`. Effort ranges assume one developer familiar with the reference slice, including tests and docs, excluding review wait and physical-device sessions.

## Summary

| ID | Opportunity | Mechanism | Benefit | Confidence | Disposition | Sequence |
| --- | --- | --- | --- | --- | --- | --- |
| TAKW-001 | Accept KML/GPX that omits namespace declarations | Independent adaptation | Medium | High (EX) | **Independently adapt** | Next import/export touch; small and independent |
| TAKW-002 | Test migrations against a populated previous schema | Engineering practice | Medium–high (before real data) | High (EX) | **Adopt as engineering practice** | Before M2 server activation |
| TAKW-003 | Back up before applying pending migrations on a server | Knowledge → small script change | High at M2, nil before | High (SV) | **Adopt conditionally** (with M2 activation) | With TAKW-002 |
| TAKW-004 | Progress, bounded retry and failure reason for county downloads | Implementation pattern | Medium (only once packages are published) | Medium (SV; device UNK) | **Prototype and evaluate** | With county publication / M1 offline exercise |
| TAKW-005 | Never lose a post-merge CI run on `main` | Engineering practice | Low–medium | Medium (DOC platform behaviour; occurrence UNK) | **Adopt as engineering practice** after one check | Any time; minutes of work |
| TAKW-006 | Source-adapter failure semantics for P4 | Knowledge | Medium (P4) | Medium (SV) | **Adopt as knowledge** | When the first P4 adapter becomes user-facing |
| TAKW-007 | Signed, serial-monotonic catalogue | Architectural pattern | Nil now | High (EX mechanism) | **Defer** | Only if a catalogue is fetched independently of the app build |
| TAKW-008 | Synthetic/exercise data hygiene | Knowledge | Low | High (SV both sides) | **Retain existing implementation** | — |
| TAKW-009 | Server monitoring and self-recovery patterns | Knowledge | Medium at M2 | Medium (DOC) | **Defer** | M2 operation, minimal form |
| TAKW-010 | Exclusive claims, reopen with reason | Conceptual | Low–medium (M4) | Medium (DOC) | **Defer** | M4 assigned/claimed tasks |
| TAKW-011 | Origin namespace and no onward re-share for external records | Conceptual | Low now | Medium (DOC) | **Adopt as knowledge** | Any future GC-A06 interoperability |
| TAKW-012 | TAK interoperability through files, not CoT | Interoperability (existing) | Low–medium | Medium (DOC on the TAK side) | **Retain existing implementation** | — |
| TAKW-013 | Hash-pinned dependency installation | Engineering practice | Nil (already equivalent) | High (SV) | **Retain existing implementation** | — |
| TAKW-014 | Incident-named regression tests | Engineering practice | Nil (already practised) | High (SV) | **Retain existing implementation** | — |
| TAKW-015 | Change-scoped test tier picker | Engineering practice | Nil (consumer sweep exists) | High (SV) | **Retain existing implementation** | — |
| TAKW-016 | CI memory watchdog for frozen runners | Engineering practice | Low | Medium | **Reject** for now | Reconsider if jobs hang without logs |

Relationships: TAKW-002 and TAKW-003 are complementary (test the upgrade; protect the real one). TAKW-007 is the only route by which TAKW-004 would ever need signatures. TAKW-011 and TAKW-012 together describe the whole recommended interoperability position. No two entries are mutually exclusive.

---

## TAKW-001 — Accept KML/GPX that omits namespace declarations

| Field | Content |
| --- | --- |
| Source repository and revision | `takwerx/CloudTAK` fork `6362fa1ff0fb8813dbc0c87448bfed112fec89aa`; technique originates upstream in dfpc-coe CloudTAK (SV: commit `0ae528c0` "Lenient KML Parsing", 2026-07-07; present in dfpc-coe HEAD `5f09628`) |
| Source references | `tasks/events/src/togeojson/index.ts` lines 1–11 (port of `@tmcw/togeojson` 7.1.2 to `@tak-ps/xml-js` trees "because … DOM parsers reject them as malformed"); `tasks/events/test/togeojson-namespace.test.ts` lines 9–16 and 18–35 |
| Original capability | Replaces DOM parsing with a prefix-agnostic XML tree so KML with undeclared prefixes converts |
| Receiving-side problem | **Verified defect (EX, E1).** `import-preview.ts` lines 13–19 parse with `DOMParser("application/xml")` and refuse the file on `parsererror`. Chromium raises `parsererror` for an undeclared `xsi:` attribute, an undeclared element prefix and undeclared `gx:`. The whole file is refused, not just the offending feature. |
| Affected functionality | P2 import (`ImportDialog.tsx` → `previewMapXML`), KML and GPX |
| Current implementation | Strict browser parsing, DOCTYPE/ENTITY refusal, root-namespace check, 2 MiB limit; `@tmcw/togeojson` 7.1.4 |
| Proposed mechanism | Independent adaptation: on a namespace-only parse failure, declare the missing prefixes on the root element with inert URNs and parse once more. Do **not** port the xml-js parser or replace `togeojson`. |
| Expected improvement | Files from producers that omit declarations import instead of failing completely. Malformed XML is still refused (EX, F6). |
| Beneficiaries | People importing places or routes prepared in desktop GIS or other apps |
| Evidence | E1 results; CloudTAK test rationale (DOC) |
| Alternatives | (a) Retain: users must repair files by hand; failure message gives no hint. (b) Port xml-js-based converter: larger dependency surface, diverges from maintained `togeojson`. (c) Lenient HTML parsing (`text/html`): loses namespace semantics and case. (d) Upstream fix in `togeojson`: the library expects a DOM `Document`; the failure happens before it. Chosen: declaration repair as the smallest change. |
| Feasibility / adaptation | Directly implementable in `import-preview.ts`; no new dependency |
| Architectural implications | None; stays inside the import preview |
| Dependencies | None new |
| Complexity / effort | Low; 0.5–1 day including unit and browser tests |
| Infrastructure / economics | None |
| Security and privacy | Text is still bounded (2 MiB) and DOCTYPE/ENTITY remain refused before parsing. The repair only adds `xmlns:p="urn:green-core:undeclared:p"` attributes; it cannot enable entity expansion or external fetches. Unknown-namespace elements are ignored by `togeojson` as today. |
| Offline | Unaffected; import is local |
| Maintenance | One small function with tests; no upstream coupling |
| Failure modes | Prefix detection false positives add harmless extra declarations. A prefix used only inside CDATA would also be declared (harmless). If a file is malformed for other reasons it is still refused (correct). |
| Validation | Unit tests with the E1 fixtures; browser test on desktop Chromium, mobile Chromium and mobile WebKit; one real export from a Norwegian GIS source if one is available (UNK prevalence) |
| Acceptance criteria | F2/F3/F5 import with correct counts; F1/F4 unchanged; F6 refused; DOCTYPE still refused; no change to GeoJSON import; existing `xml-interchange.spec.ts` and `geojson-import.spec.ts` pass |
| Outstanding uncertainties | How often Norwegian users receive such files; WebKit/Firefox parser messages (behaviour expected to match: namespace well-formedness is part of XML Namespaces 1.0) |
| Evidence strength | Defect EX (Chromium); prevalence DOC/UNK |
| Disposition | **Independently adapt** |
| Sequence | Independent, low-risk; schedule with the next import/export work or as a standalone small PR after current corrective items. Does not displace M1 gates. |

## TAKW-002 — Test migrations against a populated previous schema

| Field | Content |
| --- | --- |
| Source | `takwerx/cloudtak-dispatcher-plugin` `504425c`: `.github/ci/tests/upgrade-db.test.mjs`, `upgrade-db-1.4.test.mjs` (lines 1–10: "loads fixtures/v1.4.0-db.sql (the v1.4.0 tables with data), then runs the schema bootstrap cut out of the real server … so it tests the statements that ship"), `fixtures/v1.3.0-db.sql`, `fixtures/v1.4.0-db.sql` |
| Original capability | Each release keeps a fixture of the previous schema with realistic rows; CI loads it and applies the current schema, then checks old rows still work |
| Receiving-side problem | **Verified gap (SV).** `tests/global-setup.ts` lines 27–28 and `scripts/restore-rehearsal.ts` migrate an **empty** database to head. No test applies migration N to a database populated at N−1. The upgrade path differs from the fresh path: on an upgraded server Better Auth tables already exist before SQL migrations run (comments in migrations 008 and 009), and pre-existing rows receive column defaults (011 adds `ownership_offers.id`). |
| Affected functionality | `apps/server/migrations/*`, `migrate.ts`, every future migration (e.g. 013+) |
| Current implementation | Forward-only, one transaction per file, SHA-256 ledger refusing edited migrations; fresh-database tests and restore rehearsal |
| Proposed mechanism | Engineering practice: add a CI test that (1) applies migrations up to a recorded level, (2) loads a synthetic fixture written the way that level's code wrote rows, (3) applies the remaining migrations through the real `migrate()` runner, (4) asserts row survival and key function behaviour |
| Expected improvement | Upgrade-only failures (NOT NULL on existing rows, renamed functions, RLS on old rows) are caught before they reach a server with real data |
| Beneficiaries | Pilot participants (data safety), maintainers |
| Evidence | E3: prototype applies 011 and 012 to a populated 010 database in 550 ms and exercises the changed function |
| Alternatives | (a) Retain: rely on fresh-database tests and manual care. Acceptable while no server holds real data. (b) Restore a real production dump in CI: forbidden by data rules. (c) Generate fixtures by running old commits' code: heavier, needs old dependency trees. Chosen: SQL fixtures at selected levels. |
| Feasibility | High; CI already has a PostgreSQL/PostGIS service |
| Architecture | Test-only |
| Dependencies | None new |
| Effort | 1–2 days for the harness and first fixture (level 010 or the level deployed at M2); about an hour per later migration that changes existing tables |
| Security/privacy | Synthetic identities only (`example.invalid`) |
| Maintenance | One fixture per supported upgrade origin; retire fixtures older than any server that could still exist |
| Failure modes | Fixture drifts from what old code really wrote (mitigate: write fixtures through the old migration level's functions where possible) |
| Validation | Run in the existing `docs`/server job; negative control: a deliberately broken migration (adds NOT NULL without default) must fail the test |
| Acceptance criteria | Test applies remaining migrations to a populated fixture via `migrate()`; asserts counts, RLS visibility as `gc_app`, and at least one changed function; fails on the negative control |
| Outstanding uncertainties | Which schema level the first real server will start from (depends on M2 timing) |
| Evidence strength | Gap SV; feasibility EX |
| Disposition | **Adopt as engineering practice** |
| Sequence | Before the first server holding real participant data (M2). Not urgent while only synthetic hosts exist. |

## TAKW-003 — Back up before applying pending migrations on a server

| Field | Content |
| --- | --- |
| Source | `takwerx/infra-TAK` `7ee72d9` `docs/RECOVERY.md` lines 55–60: after a database-changing upgrade, "Putting the old image back does not undo that. The way back is the database dump the Update button took **before** the move", stored with a `premove.json` naming the writing version |
| Receiving-side problem | **Verified (SV).** `deploy/qualification/Dockerfile.api` lines 15–16 run `migrate.ts` on every API start. A new image with a new migration changes the database before anyone has taken a backup; `qual.sh backup` is manual. Migrations are forward-only, so rolling back the image does not roll back the schema. |
| Affected functionality | `deploy/qualification/qual.sh`, server upgrade procedure |
| Proposed mechanism | Knowledge transfer → small script change: `qual.sh start`/upgrade compares the image's migration files with `schema_migrations`; if any are pending, it takes a `backup` first and writes the ledger and image revision next to it |
| Expected improvement | A failed or regretted upgrade can be undone by restoring the pre-upgrade dump with the matching image |
| Alternatives | (a) Retain plus written procedure "back up before upgrading": relies on memory. (b) Down-migrations: large ongoing cost, conflicts with forward-only rule. (c) Provider snapshots: host-specific. Chosen: automatic dump only when migrations are pending. |
| Effort | 0.5–1 day, including a rehearsal in the existing restore workflow |
| Security/privacy | Dump stays on the host, mode 600, like existing backups; retention must follow the pilot's data rules |
| Failure modes | Disk full during dump (then refuse to start and say why); long dumps on large databases (not expected at ≤30 participants) |
| Validation | Rehearse: start image N, seed, start image N+1, confirm dump exists with ledger N, restore with image N works |
| Acceptance criteria | Upgrade with pending migrations always leaves a dump plus metadata; start without pending migrations takes none; failure to dump prevents migration |
| Uncertainties | Final M2 hosting model (owner decision pending); may run outside `qual.sh` |
| Evidence strength | SV |
| Disposition | **Adopt conditionally**: implement when a server with real data is authorized (M2) |
| Sequence | Together with TAKW-002 |

## TAKW-004 — Progress, bounded retry and failure reason for county downloads

| Field | Content |
| --- | --- |
| Source | `takwerx/map-depot` `204126a`: `RegionInstaller.java` lines 49–66 (4 attempts per cell, 1.5 s linear backoff, 15 % free-space headroom), 282–288 (refuse before starting when space is short, with both numbers), 332–375 (fetch, verify digest and size, retry with a resumed range, delete wrong bytes rather than resume towards them); `PackageInstaller.java` lines 54, 320–375, 400 (stale-catalogue message on digest mismatch, backoff 5/15/40 s) |
| Receiving-side problem | **Verified (SV)** in `offline-basemap.ts` lines 86–105: (1) the state is only `checking/downloading/ready/failed` with no progress, while county packages are 17–402 MiB (13 parts of 32 MiB for the largest; [measurement](../../docs/05-sources/regional-package-measurement.md)); (2) the first failed or mismatching part ends the whole job as `failed` with no reason; (3) the space check compares origin quota minus usage with the exact need, no headroom. Strength to keep: verified parts are kept and a retry fetches only missing parts. |
| Counterfactual | Production county catalogue is empty (`county-packages.json`); hosting is postponed by the owner. Until packages are published, nobody meets this gap. When they are, a person on a weak mobile connection sees an unexplained "failed" after an unknown amount of a 400 MiB download. |
| Proposed mechanism | Independent adaptation inside `ensurePartedPack`: report `{partsDone, partsTotal, bytesDone, bytesTotal}`; retry a part up to 3 times with growing delay on network errors only; on digest mismatch, discard the part and report "package changed on the server"; report "not enough space" before starting with a small headroom; keep the single-job model |
| Alternatives | (a) Retain: correct and resumable, but opaque. (b) Background Fetch API: not available in Safari/iOS; would split behaviour by platform. (c) Service-worker-driven download: survives tab close on some platforms, adds lifecycle complexity. Chosen: small in-page changes first. |
| Effort | 1–2 days plus physical-device check |
| Offline | Improves the path to offline readiness; no change to offline serving |
| Security | Unchanged: per-part SHA-256 against build-time digests |
| Failure modes | Retrying on a persistent server error delays the failure message (bounded to ~3 attempts) |
| Validation | Unit tests with a fake `fetch` (transient failure, mismatch, quota); browser test with a route that fails one part once; Android/iPhone exercise under the M1 offline benchmark |
| Acceptance criteria | Visible progress; one transient failure does not end the job; mismatch and lack of space produce distinct plain messages; already-verified parts never refetched |
| Evidence strength | Gap SV; user impact INF; device behaviour UNK |
| Disposition | **Prototype and evaluate** |
| Sequence | When county publication is approved or the M1 physical offline exercise uses a county pack. Not before. |

## TAKW-005 — Never lose a post-merge CI run on `main`

| Field | Content |
| --- | --- |
| Source | `takwerx/infra-TAK` `7ee72d9` `.github/workflows/pr-checks.yml` lines 18–25: push runs get one concurrency group per commit because "GitHub still cancels a run that is waiting in the group when a newer one arrives, so three quick merges to dev would lose the middle run" |
| Receiving-side problem | **Plausible, occurrence UNK.** `docs.yml` lines 9–12 use group `docs-ci-${{ github.event.pull_request.number \|\| github.ref }}` with `cancel-in-progress` false on push. Several merges in quick succession (as on 10 December: #178, #171, #170, #172) can leave a pending `main` run cancelled, so a merge commit gets no post-merge evidence. Green Core treats post-merge readback as evidence, so a silently cancelled run matters. |
| Proposed mechanism | Engineering practice: make the push-event group include `github.sha` (keep per-PR cancellation) |
| Alternatives | Retain and dispatch manually when a run is missing (current practice on 10 December) |
| Effort | Under an hour; one workflow line and a note in test-execution docs |
| Cost | More parallel runs on bursts of merges (public repository; hosted minutes not billed for public repos per the 10 December checkpoint) |
| Validation | Before changing: look at Actions history for a cancelled `push` run on `main`. After: two merges in quick succession both produce completed runs. |
| Evidence strength | Platform behaviour DOC; Green Core occurrence UNK (API unavailable here) |
| Disposition | **Adopt as engineering practice** after the one-look check |
| Sequence | Any time |

## TAKW-006 — Source-adapter failure semantics for P4

| Field | Content |
| --- | --- |
| Source | `takwerx/ipaws-alerts` `7628cf9` `AlertManager.java` lines 56–60 (bounded zone-fetch rounds; "a dead network … is deliberately never cached as a miss") and 408–416 ("unknown is kept, not scoped away": an alert whose geometry is not yet known is not filtered out by area); `takwerx/sit-rep` `3b455ba` README line 44 ("Not published here" instead of an empty section) |
| Receiving-side problem | No current defect. `packages/sources/src/source-state.ts` already separates retrieval, freshness and presentation and refuses to infer availability. The lessons apply when P4 adds user-facing area filtering and absence reporting. |
| Transferable knowledge | (1) Cache "known absent" separately from "could not reach"; never store a network failure as absence. (2) When geographic relevance cannot be computed, show the item rather than hide it, marked as unplaced. (3) Distinguish "source does not cover this area" from "nothing reported". (4) Bound retries within one refresh. |
| Disposition | **Adopt as knowledge**; add to P4 source-adapter acceptance when the first adapter becomes user-facing |
| Evidence strength | SV (source), INF (fit) |

## TAKW-007 — Signed, serial-monotonic catalogue

| Field | Content |
| --- | --- |
| Source | `infratak-etl-catalog` `2479f27` README; `infra-TAK` `7ee72d9` `modules/etlrunner/__init__.py` lines 283–420 |
| Mechanism | Ed25519 over exact bytes, serial floor (rollback refused), keep last good, bundled fallback; EX in E2 |
| Receiving-side problem | None today. `region-catalog.ts` imports `county-packages.json` and `norge-topo.json` at build time; their digests travel with the application code, so a separate signature adds no protection (INF). |
| Reconsider when | A catalogue or source directory is fetched at run time from a host other than the application origin, or updated between releases |
| Disposition | **Defer** |

## TAKW-008 — Synthetic and exercise data hygiene

Source: infra-TAK `docs/SIMULATOR.md` lines 23–45 (dedicated channel, `EX-` prefix and "EXERCISE" remarks, deletes for every emitted object on stop, short stale time so a crash clears within a minute). Green Core already keeps exercises in a separate local-only database (`workspace-mode.ts`, `sync-client.ts` refuses network sync for exercise databases) and limits synthetic messaging to reserved test domains (`GC_COMM=synthetic`). Self-expiry adds nothing to a local-only store. **Retain existing implementation.**

## TAKW-009 — Server monitoring and self-recovery patterns

Source: infra-TAK `docs/GUARDDOG.md` lines 1–60 (consecutive-failure thresholds, boot skip, cooldowns, a single restart lock, a daily restart cap, alert-only for network checks); `scripts/guarddog/tak-db-watch.sh` lines 20–30 (re-check after 8 s before alerting) and lines 37–70 (alert text names the machine to fix and says nothing was restarted); `modules/hands_off.py` lines 17–27 (operator switch that stops automatic action but keeps monitoring). Green Core has `/livez` and `/healthz` and no alerting; no server with real users runs. At M2 the smallest useful form is an external check of `/healthz` with confirmed-failure and duplicate-alert suppression, plus a disk-space warning before backups fail. Automatic restarts should stay with the container runtime's restart policy. **Defer** to M2; do not reproduce Guard Dog.

## TAKW-010 — Exclusive claims and reopening with a reason

Source: `cloudtak-dispatcher-plugin` README lines 40–47 (a unit is on one incident at a time; the server refuses a second assignment with a message naming where it is) and 59–70 (disposition on close, reason on reopen). Green Core tasks have `workStatus` and server field-level conflicts, but no claims (M4 scope: "assigned/claimed/reviewed tasks"). When M4 is reached, a server-checked exclusive claim with a plain refusal message is the relevant pattern; dispatch, callers and unit status are not. **Defer** to M4.

## TAKW-011 — Origin namespace and no onward re-share for external records

Source: CrossTAK README lines 37–47 (linked features get `crosstak:<server>:<uid>` ids, are never "authored", never pushed onward; connections exist only while the owner is present); infra-TAK `modules/clientfeed.py` lines 30–45 (a gate keeps ingested records from being published back to their source). Green Core imports never restore identities (`io.ts` `fromGeoJSON`), and `copiedFrom` stays on the device. If GC-A06 interoperability is ever authorized, external records need an origin namespace and must not be re-shared automatically. **Adopt as knowledge.**

## TAKW-012 — TAK interoperability through files, not CoT

Green Core already exports KML and GPX (`io.ts` `toKML`, `toGPX`; `ExportXmlDialog.tsx`) and imports KML/GPX/GeoJSON. TAK clients import KML/KMZ (DOC: Map Depot README line 245, FOBS README line 38; CloudTAK's event task converts KML/GPX). Archived Green Core research already advises avoiding CoT until a partner requires it (handbook 09, line 60) and lists a Meshtastic/TAK bridge only as M5 condition GC-A05. Nothing found here changes that. **Retain existing implementation.** Open validation: import a Green Core KML into a TAK client once someone has one (UNK).

## TAKW-013 to TAKW-016 — Engineering practices already covered or not fitting

| ID | TAKwerx practice | Green Core equivalent | Disposition |
| --- | --- | --- | --- |
| TAKW-013 | `pip install --require-hashes` from one lock (`infra-TAK/requirements.txt` header) | `npm ci` against `package-lock.json`, which records `integrity` hashes; SHA-pinned actions | Retain |
| TAKW-014 | Regression tests named after the incident (`test_*_ops1647.py`) | Candidate preflight, lessons-learned register, recurrence-prevention rules in AGENTS.md | Retain |
| TAKW-015 | `tools/pick-tests.py` informational tier picker | `scripts/consumer-sweep.mjs`, scoped execution in test-execution docs | Retain |
| TAKW-016 | `tests/ci_guard.py` memory watcher for frozen runners | GC-PROD-12 failures are assertion failures with logs, not frozen jobs | Reject now; reconsider if a job hangs without logs |
