# Experimental evidence package (deliverable J)

Three isolated experiments, run 10 December 2026 in a disposable Linux cloud container. None touches production code, a provider, a real account or real data. All inputs are synthetic civilian fixtures, except E2, which reads TAKwerx's published catalogue and public key as data. Each experiment was chosen because its outcome could change a disposition. Experiments that would only add apparent activity were not run (see "Not performed").

Green Core base for every experiment: `main` at `6bfc86db554167c28785e8acc055d153b2ea82f7`.

## E1 — KML import with undeclared namespace prefixes (TAKW-001)

| Field | Record |
| --- | --- |
| Question | Does Green Core's KML import reject files that use a namespace prefix without declaring it, as the dfpc-coe CloudTAK test says desktop-GIS exports do? |
| Hypothesis | The browser's XML parser reports a namespace error, `previewMapXML` sees `parsererror` and refuses the whole file. |
| Source | CloudTAK fork `6362fa1`, `tasks/events/test/togeojson-namespace.test.ts` lines 9–16 (rationale) and `tasks/events/src/togeojson/index.ts` lines 1–11. Green Core `reference-slice/apps/web/src/import-preview.ts` lines 13–23. |
| Environment | Playwright Chromium 158.0.8127.88 (headless), Node v22.23.5, `@tmcw/togeojson` 7.1.4 and `@xmldom/xmldom` 0.9.12 (the versions Green Core pins), installed in a scratch directory. |
| Inputs | Six synthetic KML documents in [`e1-kml-namespace/fixtures.mjs`](e1-kml-namespace/fixtures.mjs): well-formed baseline; undeclared `xsi:` on an attribute; undeclared prefix on an element; declared `gx:`; undeclared `gx:`; genuinely malformed XML. |
| Procedure | `run.mjs` reproduces `previewMapXML`'s parse and refusal check in a Chromium page with the pinned `togeojson` UMD build, for each fixture as-is and after a candidate repair (`declareUndeclaredPrefixes`, independent implementation). It also parses each with `@xmldom/xmldom`, Green Core's unit-test parser. `perf.mjs` times the repair on a 2,096,897-byte KML (14,638 placemarks, at Green Core's 2 MiB import limit). |
| Expected | F2, F3 and F5 refused as-is; accepted after repair; F6 still refused. |
| Actual | As expected. Chromium: F2 "Attribute xsi:schemaLocation … namespace … not defined"; F3, F5 element prefix errors; all three accepted after repair with the correct feature count (2, 1, 1). F1 and F4 unchanged. F6 refused before and after repair. `@xmldom/xmldom` reports errors for the same three fixtures, so the existing unit-test parser would not reveal a different outcome. See [`results.json`](e1-kml-namespace/results.json). |
| Measurements | Repair on 2 MiB: median 6.88 ms, maximum 9.13 ms over 20 runs ([`perf.json`](e1-kml-namespace/perf.json)). |
| Limitations | Chromium only (WebKit/Safari and Firefox not available here). The prevalence of such files among Norwegian sources is **unknown**: the claim that ArcGIS "Layer To KML" exports omit `xmlns:xsi` is DOC (CloudTAK test comment), not verified against a real export. The repair was tested on the parse step and `togeojson`; it was not run through Green Core's full import dialog. |
| Reproduce | `npm install @tmcw/togeojson@7.1.4 @xmldom/xmldom@0.9.12` in an empty scratch directory, then `node run.mjs <scratch>/node_modules > results.json` and `node perf.mjs`. Requires a global Playwright with Chromium. |
| Interpretation | EX: Green Core refuses the entire file today. EX: a narrow, declaration-only repair makes those files importable without accepting malformed XML. INF: the defect is real for any producer that omits declarations; how often Norwegian users meet it is UNK. |

## E2 — Signed, serial-monotonic catalogue (TAKW-007)

| Field | Record |
| --- | --- |
| Question | Does the published catalogue verify as its README describes, and do tampering, re-serialisation and rollback fail closed? |
| Source | `takwerx/infratak-etl-catalog` `2479f27` (data), public key `takwerx/infra-TAK` `7ee72d9` `modules/etlrunner/catalog_signing.pub`; reference logic `modules/etlrunner/__init__.py` lines 283–420 (read, not executed). |
| Environment | Python 3.13, `cryptography` 50.0.1. Independent verifier [`e2-signed-catalogue/verify.py`](e2-signed-catalogue/verify.py), run with `python3 -I`. |
| Actual | All three signed files verify. One flipped bit, the same JSON re-serialised, a signature belonging to another file and a floor above the serial are all refused. The catalogue bundled in infra-TAK is byte-identical to the repository's (SHA-256 `3518c729…412a4d`, serial 202611240417, 42 entries). See [`results.json`](e2-signed-catalogue/results.json). |
| Limitations | Verifies the published artefacts and the mechanism only. Says nothing about key custody, the review process behind `reviewed`, or the safety of any listed integration. |
| Interpretation | EX: the mechanism works as documented. It does not by itself create a Green Core need: Green Core's catalogues are compiled into the application build, so their integrity already rests on the same channel as the code (INF). |

## E3 — Upgrade from a populated earlier schema (TAKW-002, TAKW-003)

| Field | Record |
| --- | --- |
| Question | Can Green Core cheaply test that a migration applies to a database that already holds rows written by the previous schema, the way the dispatcher plugin tests its upgrades? |
| Source | `cloudtak-dispatcher-plugin` `504425c` `.github/ci/tests/upgrade-db-1.4.test.mjs` lines 1–10 and `fixtures/v1.4.0-db.sql`. Green Core `apps/server/src/migrate.ts`, migrations 010–012. |
| Environment | Disposable PostgreSQL 16.16 cluster with PostGIS 3.4.2 on 127.0.0.1:55439 (trust authentication, deleted afterwards). Green Core CI uses PostgreSQL 18 with PostGIS 3.6. |
| Procedure | [`run.sh`](e3-upgrade-from-populated-schema/run.sh): run `scripts/dev-db-setup.sql`; apply 001–010 one file per transaction with the same ledger rule as `migrate.ts`; insert synthetic rows as 010-era code wrote them (two users, one shared workspace, owner and coordinator, one ownership offer without an `id`); apply 011 and 012; exercise `gc_withdraw_ownership`. |
| Actual | Ledger 001–012 complete. The offer written at 010 received an `id` from 011's column default. The one-argument withdrawal function is gone. Withdrawal with a wrong offer id returns `stale`; with the upgraded id it returns `withdrawn`. Memberships intact. Migrate-and-populate time 550 ms. See [`results.json`](e3-upgrade-from-populated-schema/results.json). |
| Limitations | Better Auth tables are a minimal stand-in (ASM: only columns the migrations read). Calls ran as `gc_owner`, not `gc_app`, so RLS was not exercised. Different PostgreSQL/PostGIS versions from CI. One scenario only. No defect was found; this demonstrates feasibility and cost, not that every past migration upgrades correctly. |
| Interpretation | EX: the technique runs in well under a second on Green Core's real migration files and can catch upgrade-only behaviour (rows created before a column existed, auth tables present before SQL migrations). |

## Not performed, and the claims they leave open

| Candidate | Why not run | Claims left at SV/DOC level |
| --- | --- | --- |
| Interrupted county-package download in a browser | Behaviour is clear from source (`offline-basemap.ts` lines 86–105): a failed part ends the job as `failed`, verified parts are kept, the retry resumes. A browser run would confirm, not change, the disposition. | TAKW-004 gap is SV. Physical-device behaviour remains UNK. |
| CoT export prototype | No receiving-side need identified; KML/GPX export already exists and TAK clients document KML import. Building it would be activity without a decision. | Whether a TAK client imports Green Core's KML cleanly is UNK (no TAK environment available). |
| Running Guard Dog, simulator or any installer | Privileged host changes; no decision depends on it. | Guard Dog behaviour is DOC. |
| GitHub run history for TAKW-005 | GitHub API refused in this session. | Whether a main post-merge run was ever cancelled in Green Core is UNK. GitHub's pending-run cancellation is DOC (infra-TAK comment and GitHub concurrency documentation). |
