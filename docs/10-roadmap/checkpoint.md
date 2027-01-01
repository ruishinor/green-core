# Current checkpoint — GC-M1 local integrity and engineering execution

## Partial image dates candidate – 1 January 2027

Based on the handover changes at `bbb342f`. A [Wayback image](../05-sources/GC-SRC-012-map-references.md#what-the-map-displays) can now retain both known and missing capture dates across a local save, a restart and transfer to a current reader. See the candidate PR for local checks and limitations. Hosted checks remain open. No release.

## Readable handovers candidate – 1 January 2027

Based on the compact interface at `e373912`. The export menu and the personal backup dialog flag unencrypted files at the point of download. The backup also calls out deleted items. Briefs only attribute an edit to the reader when the active account matches. A dense sketch falls back to the numbered list if its numbers cannot be placed clearly. See the candidate PR for local checks. No release.

## Compact field interface candidate – 1 January 2027

Based on [#208](https://github.com/ruishinor/green-core/pull/208) at `8f51c32`. Through `a59fbf1`, the [phone screen rules](../07-design/ui-contract.md#phone-screens-and-repeated-actions) cover the five views, point and coordinate controls, layer choices, saved areas and shared Copy and Save actions. A point move and its label are restored and undone together. Editing a route stop invalidates the old position. The point in a readable brief uses latitude first. Technical geometry stays in its defined order. Initial map choices no longer presume exercise data. Local review only. See the candidate PR for tested revisions, outcomes and open checks.

## Map controls and local recovery candidate – 1 January 2027

Based on [#206](https://github.com/ruishinor/green-core/pull/206) at `b6c4d37`. Through `614aedc`, map comparisons keep dates and warnings accessible during drawing. Selecting an exact saved building works with the keyboard. A private place opens on the local map. A failed library read offers a retry and deletion needs confirmation. See [personal map references](../05-sources/GC-SRC-012-map-references.md) and [design](../07-design/README.md). Focused emulated checks cover the individual changes. See the candidate PR for combined local results. Hosted checks and real phone acceptance remain open. No release.

## Norway map references candidate – 1 January 2027

Stacked on [#188](https://github.com/ruishinor/green-core/pull/188) at `afbc8de` with main at `910f0b6`. [Personal references](../05-sources/GC-SRC-012-map-references.md) add independent property, imagery and dated comparison layers. Real browser restarts with networking disabled opened saved photographs and selectable parcels in Trondheim and Lillestrøm. One Lillestrøm archive tile failed during a separate save and the existing library survived. The country is searchable and small areas can be saved on demand where data exists. No complete nationwide high-detail pack, county publication, merge or deployment. Read the candidate PR for exact validation. Hosted checks remain pending under the zero-spend constraint. Keep protections and the release hold in place.

The [photo catalogue increment](../05-sources/GC-SRC-012-map-references.md#finding-dated-aerial-photography) adds point-based project discovery and dated external links across the mainland, plus two independently sourced Oslo image choices. All 23 mainland sample centres returned dated orthophoto projects. Six had a finer grid in the newest year. The candidate offers that switch without another search and qualifies local photo dates where municipal and national sources can differ. Direct Norge i bilder exports remain unavailable in this workflow.

The [municipal file increment](../05-sources/GC-SRC-012-map-references.md#larger-parcel-areas-from-municipal-files) adds a local generator and offline import of larger parcel areas. A development browser reopened nine real files after a restart with networking disabled, including Trondheim, Lillestrøm, Karasjok and Longyearbyen. The browser rejected a truncated copy. Files remain private, outside Git and the published basemap catalogue. Coverage is bounded by the selected rectangle and municipality.

The [portable photo increment](../05-sources/GC-SRC-012-map-references.md#offline-aerial-photographs-from-files) adds private GeoTIFF conversion, verified file import and a dated pair at Kvithamar. A local browser reopened the real 2024 and 2025 photos offline. Changing date preserved the camera and cleared optional modern road and number labels. Source files and test packages stay outside Git. Hosted checks remain pending. No deployment.

[Numbers in the open area](../05-sources/GC-SRC-012-map-references.md#numbers-in-the-open-area) extends offline map search and inspection to both official address forms and optional building IDs. Regenerating the nine municipal samples retained the original 70,000 features and added 92 cadastral addresses. The files remain bounded, private and separate from the national overview. A Trondheim search exposed a number hidden by a neighbour at maximum zoom. The follow-up gives the chosen local record priority within the enabled layer.

The [local surveys](../05-sources/GC-SRC-012-map-references.md#local-aerial-surveys) add eight regional projects including the 2023 Hans flights, 1962–2026 in Øygarden and two 2025 Bodø surveys. Each reopened offline in development. A transparent Lillestrøm centre and a missing Øygarden tile prevented a save. Present-day roads and numbers can be enabled over a saved older photograph from an overlapping parcel area.

[Close-ups and regional context](../05-sources/GC-SRC-012-map-references.md#close-ups-and-regional-context) add optional z18 archive crops and separate 10 m satellite views. Offline restarts reopened 2011 aerial and 2025 satellite close-ups in Lillestrøm, both summer mosaics there and the Jan Mayen scene. Missing centre tiles still prevent a save.

[Multiple file import and filtering](../05-sources/GC-SRC-012-map-references.md#adding-several-areas) support larger private libraries. The prepared set has example clips in each mainland county and Svalbard. It covers portions of municipalities. The public county catalogue stays unchanged.

An older imagery edition at Dombås contained a later scene than the newest edition. The [comparison controls](../05-sources/GC-SRC-012-map-references.md#local-packages-and-recovery) now separate edition years and recorded dates. A low-detail hint on saved archive crops leaves the original pixels available. The 23 prepared parcel centres each had dated metadata and a nonblank centre image in the December 2026 edition. The reported dates range from 2010 to 2026. Centre checks alone do not establish complete downloads.

[Carrying a downloaded image](../05-sources/GC-SRC-012-map-references.md#carrying-a-downloaded-image) allows one saved archive crop or local tiled survey to move as a private file. A local Chromium run saved and exported both Dombås dates and two Leirsund close-ups. An unavailable Holmestrand close-up showed the retry message. Choosing the standard width returned the 2011 aerial image. The parcel map supplies its own modern numbers on the receiving device. Keep external files for recovery.

The [address position check](../05-sources/GC-SRC-012-map-references.md#numbers-in-the-open-area) now survives municipal street export and appears on inspection and in offline search. A separate review found this field missing from the first files. A direct match of 348 street points in Lillestrøm, Trondheim and Bodø verified the flag mapping. Earlier files still open with this check marked unavailable.

[Municipality limits](../05-sources/GC-SRC-012-map-references.md#municipality-limits-in-an-area) keep guide lines and boundaries distinct. A local file for 3224 spans the Nitelva and Lillestrøm sample centres and can be selected alongside overlapping 3205 files. Differing road geometry and source dates rule out joining by ID alone. The first new 2.4 km clip contained 1,659 parcels, 1,524 street addresses, 2,037 building points and 34 coded limit segments. One file shows at a time.

The [bundled detail layer](../05-sources/GC-SRC-001-protomaps-basemap.md#house-numbers-on-local-detail) can show OpenStreetMap house numbers from already retained vector tiles at zoom 18. The personal map hides these labels under other references. No new tile data or change to brief numbering.

A [Barentsburg window](../05-sources/GC-SRC-012-map-references.md#larger-parcel-areas-from-municipal-files) adds dated polar imagery and permits parcel inspection even where a file has no boundary segments. Shoreline guides do not count as property boundaries. Local GeoTIFF conversion now retains a documented span of years. Source details name the four August 2023 survey dates for Hans by location.

The [additional archive choice](../05-sources/GC-SRC-012-map-references.md#historical-maps-and-gaps-between-imagery-editions) supplies dated satellite comparisons at three further centres. The private file workflow also supports N5 and M711 windows and retains their map years and sheet identities when available. Modern labels stay off these maps.

The [saved parcel lookup](../05-sources/GC-SRC-012-map-references.md#checking-a-point-in-a-saved-parcel-area) reads verified polygons even while the map draws. The previous centre inspection and a direct point-in-polygon check agreed at all 25 private sample centres after rendering. A separate edge check exposed changes from rounding the centre and tiling address points. Use the current camera position and the original saved number coordinates. Exact shared edges and overlaps ask for a more specific point. This candidate retains the live WMS and separates property information from authored records. The required hosted check and release remain outstanding.

## Kartverket background continuity candidate – 1 January 2027

Base main `910f0b6` (#186). The [WMTS check and cutover steps](../05-sources/GC-SRC-005-kartverket-online-basemap.md) supersede the earlier inability to test the live provider here. Existing map choices and addresses still work in the sample. The announced replacement remains to be verified when published. No service switch, offline data refresh, merge or deployment in this step.

## M1 personal workspace completion – 11 December 2026

Owner assignment "Complete the dependable personal workspace (M1)". Base main `e2410d8` (#184). Self-review only; no independent reviewer.

**Integrated.** [#181](https://github.com/ruishinor/green-core/pull/181) (GC-PROD-12 and issue #165): brought to current main by update-branch (merge), head `d2f25b7`; full CI [48696008471](https://github.com/ruishinor/green-core/actions/runs/48696008471) passed all nine jobs on that head; merged as `577cf9e`. Diff re-read: production changes limited to post-save row focus, the phone Settings popover and the 320 px top bar. Local rendered check of `d2f25b7` at 320 px (100 % and 200 % root text) and 390 px (200 %), light and dark: document width equals viewport, Settings inside the viewport. Hosted capture artifacts could not be downloaded here (artifact storage host refused by this environment's proxy). Issue #165 closed by the merge. Post-merge main run [48698354946](https://github.com/ruishinor/green-core/actions/runs/48698354946) on `577cf9e` passed all nine jobs.

**Candidate [#185](https://github.com/ruishinor/green-core/pull/185).** `e2e/m1-integrated.spec.ts` runs the roadmap's integrated M1 benchmark as one offline session in Tromsø with the downloaded Norway overview: point, line and semi-transparent area by ordinary tap/click, title and note, coordinate correction with stable identity, a note with source and observation time saved after a synthetic failed write, a resource, list search, a task linked to the area and marked done, text brief, deletion and Undo, offline restart at the chosen home view, backup and restore into an empty browser. A refused restore now names its reason (workspace already has content, or not a Green Core backup) and that nothing changed, instead of one four-cause message; Norwegian grammar of the empty-only help fixed. Local: `npm run preflight` passed (integration tests not run: no disposable database); 17/17 affected unit tests; archive, deleted-recovery, exercise-lifecycle and m1-integrated 10/10 in desktop and mobile Chromium. Axe (WCAG 2 A/AA, 2.2 AA rules) on all five views at 320 px, 390 px with 200 % text and 1280 px: no violations, no horizontal overflow (empty workspace). Hosted CI on #185 first head `966385f` ([48698794633](https://github.com/ruishinor/green-core/actions/runs/48698794633)): desktop and mobile Chromium and comm passed; mobile WebKit failed only the new journey, with 2 of 4 area corners registered. Classified as a test placement defect: on the shorter iPhone 15 viewport the top corners fell under the drawing bar. Reproduced locally with an iPhone 15-sized Chromium profile (new guard reports "Map is covered at 0.3,0.25"); corners moved into the visible map and every tap now checks that the map is actually under it. No product change.

**What the exercise showed.** Capture, editing, saving, search, planning, brief, offline restart, Undo and backup/restore all completed outside the fixture in emulated Chromium. Offline outside Lillestrøm only the Norway overview exists (max zoom 9): at street scale the map shows "Mindre detaljer her uten nett." County detail packages are implemented (GC-ADR-004, #153) but the production catalog is empty because hosting is an owner decision (R2 chosen, then postponed, 4 December). The map opens on Lillestrøm unless the person sets "Sett som hovedfokus"; that is the accepted design, and the owner checklist starts with it.

**M1 work list** (roadmap M1 exit gate and integrated benchmark, by stable ID):

| Requirement | Status 11 Dec | Next |
| --- | --- | --- |
| P0 saving, drafts, Undo, deletion recovery (WP-1.3–1.5, UX-02/10/14) | Implemented; emulated integrated run passes | Real-device check (owner checklist A, C) |
| P0 failed writes keep work (WP-1.11, GC-P01) | Implemented; failed save then retry in integrated run | — |
| P1.2/P1.3 online Norway map and address search (WP-1.7, WP-2.10) | Implemented; online Kartverket not reachable from this agent environment, not re-run here | Real-device check online |
| P1.4 regional offline map outside the fixture (WP-2.6, WP-3.6) | Overview only; county packages implemented, not published | **Owner decision: R2 hosting** |
| P1.5 coordinate entry and correction (WP-1.4, WP-1.8, WP-1.12) | Implemented; in integrated run | — |
| P2 notes/resources with source and time, search, filters (WP-1.6) | Implemented; in integrated run | — |
| P3 linked task, status, brief (WP-4.1, WP-3.10) | Implemented; in integrated run | Print/PDF on a device |
| Backup and restore into an empty workspace (WP-1.11, GC-P02) | Implemented; clearer refusal in #185 | Owner checklist C5 |
| Android/iPhone, native keyboard, larger text, screen reader, installed mode (WP-1.1, UX-11, GC-Q07) | Not done; needs devices | **Owner checklist A–D** |
| Week of personal use and owner acceptance (M1 exit gate) | Not started | **Owner checklist E** |
| WSL2 setup run (WP-0.3) | Not done | Optional for M1 personal use; §8 commands unchanged |
| A device-reachable build of the candidate | Released 14 Dec: main `3c64b6e` in production | — |

One owner procedure: [personal workspace on real phones](../06-handbook/personal-workspace.md). M1 is not complete: engineering slice delivered, final acceptance outstanding (devices, week of use, owner acceptance, county map hosting decision).

**Release, 14 December 2026.** On owner approval, main `3c64b6e` is live at [green-core-web.vercel.app](https://green-core-web.vercel.app) as `dpl_569twkFqhB6TYah7Jo1CkLcMDdtP`; rollback `dpl_E2mdYdUKzgapXtjUQuViP4BFwwUZ` (#157). Details and readback limits in [operations](../09-operations/README.md). Live readback [49368340339](https://github.com/ruishinor/green-core/actions/runs/49368340339) passed in desktop Chromium and emulated iPhone WebKit, including offline restart, after its outdated labels were corrected.

**Confidentiality.** The repository is public since 10 December (to restore free CI). Research under `research/`, `research-archive/`, `docs/02-research/` and open draft #183 is publicly readable. Raised privately with the owner; no visibility, history or branch change made. No research added in this work.

**Unchanged.** GC-PROD-11 stays closed. #183 (virtual-world research) not merged and out of scope. No deployment; production remains #157. Vercel read-only listing 11 December: latest READY production `dpl_E2mdYdUKzgapXtjUQuViP4BFwwUZ` at `da1371b`.


## Current state – open PRs resumed after CI restoration – 10 December 2026

Owner instruction, 10 December 2026: "resume any work that is still waiting, such as 178, merge when mergeable accordingly." Each PR was brought to current main with GitHub's update-branch (merge, no history rewrite) and merged only after the required `docs` check passed on that exact head.

- [#178](https://github.com/ruishinor/green-core/pull/178) TAKwerx research inventory: docs CI [48483131846](https://github.com/ruishinor/green-core/actions/runs/48483131846) passed on `85f3736`; merged as `125c890`. Research only; no roadmap, architecture or reuse commitment.
- [#171](https://github.com/ruishinor/green-core/pull/171) setup-node 7.2.0: docs CI [48483243566](https://github.com/ruishinor/green-core/actions/runs/48483243566), restore rehearsal [48483243493](https://github.com/ruishinor/green-core/actions/runs/48483243493), county-browser and county measurement [48483243498](https://github.com/ruishinor/green-core/actions/runs/48483243498) passed on `0e62adf`; merged as `da1d08c`. `regional-browser` failed (see below).
- [#170](https://github.com/ruishinor/green-core/pull/170) bound ownership withdrawal (GC-PROD-10, migration 012) and deletion-link contrast (GC-UX-05): diff and every consumer of `withdrawOwnership`/`gc_withdraw_ownership` reviewed on current base; marked ready; docs CI [48484829248](https://github.com/ruishinor/green-core/actions/runs/48484829248) attempt 2 passed all jobs including comm and three browser profiles on `9bb7a29`; restore rehearsal passed. Merged as `34e0ede`. Implemented and CI-validated, not physically or enlarged-text qualified.
- [#172](https://github.com/ruishinor/green-core/pull/172) upload-artifact 7.0.2: after #170 landed, docs CI [48489479907](https://github.com/ruishinor/green-core/actions/runs/48489479907) passed all jobs on `053bee4`, browser diagnostic and county measurement passed; merged as `d3cee1e`. `sample` (regional acquisition) fails for the source reason below.

Post-merge readback: full main CI [48489463022](https://github.com/ruishinor/green-core/actions/runs/48489463022) on #170 merge `34e0ede` passed all nine jobs (three browser profiles, comm, checks). Main at `d3cee1e` (#172) post-merge run [48490900403](https://github.com/ruishinor/green-core/actions/runs/48490900403) passed all nine jobs. No other open PRs remained when this record was written. No deployment; production remains #157.

**Pre-existing workflow input expiry (reproduced on main, not caused by the dependency PRs).** Dispatched on main `125c890`: regional acquisition [48483287969](https://github.com/ruishinor/green-core/actions/runs/48483287969) fails because Protomaps build `20261130.pmtiles` returns HTTP 404; staged regional runtime [48483285390](https://github.com/ruishinor/green-core/actions/runs/48483285390) `regional-browser` fails because pinned artifact `15615658379` returns 404 (expired retention). Requalify a current source build and re-stage the artifact before these workflows can qualify anything; no source change here.

**GC-PROD-12 (open): intermittent browser failures in unchanged specs.** Before their re-runs, the PR candidates failed once each in specs their diffs do not touch: mobile Chromium `offline-norway.spec.ts:7` (#170, [48483241806](https://github.com/ruishinor/green-core/actions/runs/48483241806)); desktop Chromium `workspace-ownership.spec.ts:26` focus (#170, 48484829248 attempt 1); desktop Chromium `journeys/drag-order.spec.ts:5` (#172, [48484832490](https://github.com/ruishinor/green-core/actions/runs/48484832490) attempt 1); mobile WebKit `archive.spec.ts:6` Add-menu not found (#172, twice: [48483249832](https://github.com/ruishinor/green-core/actions/runs/48483249832) and 48484832490 attempt 1). A full dispatched run on main `da1d08c` ([48486213028](https://github.com/ruishinor/green-core/actions/runs/48486213028)) passed, and the one permitted re-run of each candidate passed. Same runner image (`ubuntu26 20261129.15.1`) as 8 December; desktop Chromium ran faster (312 s vs 382 s), consistent with different runner capacity now that the repository is public, but that is unverified. Not classified: no product defect, test oracle or environment cause established. Next: load-matched repetition of these four specs with the browser-diagnostic workflow, inspecting traces before any change; relates to issue #165 and the GC-Q07/Q11/Q15 family. Do not retry until green as evidence of correctness.

## Reconciliation – 10 December 2026

Assignment: full repository and project-state reconciliation under the [reconciliation template](../../agents/templates/reconciliation.md). Documentation only; no application, workflow, dependency, provider or deployment change.

**Repository state.** Default branch `main` at `574bbe0aed4337c192d5aec01429eb10244ec8c2` (PR #177). Since the previous reconciliation (#175 at `6fb727c`), only #176 (GC-PROD-11 test-oracle correction) and #177 (closure record) landed. #177's closure record is now integrated: post-merge Documentation CI [48177094681](https://github.com/ruishinor/green-core/actions/runs/48177094681) on exact `574bbe0` passed (docs, engineering tools, scope and aggregate; application checks correctly skipped as documentation-only). GC-PROD-11 remains closed as recorded below; no new failure evidence.

**New blocker: hosted CI cannot start (owner action).** From 9 December 04:49 UTC, every job of Documentation CI [48231329209](https://github.com/ruishinor/green-core/actions/runs/48231329209) and [48232266386](https://github.com/ruishinor/green-core/actions/runs/48232266386) (two attempts) failed in 1–3 s with zero steps. The check-run annotation on the required `docs` job reads: "The job was not started because recent account payments have failed or your spending limit needs to be increased." Classification: account billing/spending-limit allocation, not a product, test or documentation failure. The required status check `docs` (strict, ruleset "Holf foundation — default branch") therefore cannot pass for any pull request, so **no pull request, including this reconciliation, can be merged until the account owner resolves Actions billing**. Follow the existing [hosted-runner allocation recovery order](../06-handbook/disposable-validation.md#recovery-order); no budget, payment, plan, ruleset or check change is authorized by agents. After resolution, run one documentation-only candidate through the unchanged gate before any application work. **Owner resolution, 10 December 2026 ~05:50 UTC:** the owner made the repository public (now `public` by API readback), so private-repository Actions usage no longer applies. Recorded as a [lesson](../08-assurance/lessons-learned.md#hosted-ci-jobs-that-never-start-10-december-2026). Public visibility makes code, documentation and history readable by anyone; the existing rule against committing credentials, real member or operational data stays essential.

**Open work at readback (10 December).**
- [#178](https://github.com/ruishinor/green-core/pull/178), head `a7558ab860844aee232f5206c06ce47866860e06`, base `574bbe0` (current): documentation-only TAKwerx ecosystem capability research inventory (`docs/02-research/README.md` plus one new research record). Required check blocked by the billing allocation above; its own description's "BlobNotFound, unclassified" is now classified by the annotation. Research only: no roadmap, architecture or reuse commitment; live market, operational and reuse qualification outstanding. Eligible for normal review and merge only after a passing `docs` run on its current base; not merged here.
- [#170](https://github.com/ruishinor/green-core/pull/170) (draft, `96020a8`), [#171](https://github.com/ruishinor/green-core/pull/171) (`48255cf`) and [#172](https://github.com/ruishinor/green-core/pull/172) (`19f0bb5`): heads unchanged since the 8 December readback; all still based on #169 `51f3868`, now four main merges behind. Dispositions below are unchanged (#170 implementation candidate needing current-base qualification; #171/#172 separate dependency qualification; #172's regional source 404 still requires source requalification). None is mergeable while CI cannot start.
- [Issue #165](https://github.com/ruishinor/green-core/issues/165) (mobile WebKit resource-library search) remains open and unchanged.

**Product and release boundary unchanged.** No application code changed since the 8 December capability reconciliation below; that capability overview stands. Read-only Vercel deployment listing for project `green-core-web` again shows latest READY production deployment `dpl_E2mdYdUKzgapXtjUQuViP4BFwwUZ` at `da1371b` (#157); no newer deployment exists. Production is older than main and is not operational qualification. All holds remain: no deployment, real participants, server activation, satellite imagery, tunnel or source publication.

**Next coherent milestone (unchanged in substance, now gated by CI).** (1) Confirm restored Actions allocation (owner made the repository public); one documentation candidate (this reconciliation or #178) proves the gate runs. (2) Rebase/requalify draft #170 on current main with full application CI and narrow-text/contrast evidence. (3) Diagnose #165 under load-matched mobile WebKit. (4) Visual/320 px/enlarged-text/focus acceptance and the M1 physical Android/iPhone and recovery exercises, then handbook §8 A–F with people. M1 and M2 exit gates remain open; P1–P4 source/rights work only within accepted scope.

Verification: `python3 tests/check_docs.py` passed locally on this candidate; GitHub API reads of refs, PRs, issues, runs, jobs, annotations and ruleset; Vercel read-only deployment listing. Not run: `npm run preflight`, consumer sweep (no code touched), hosted CI (blocked by billing). Self-review only; not an independent review.

## Reconciliation – GC-PROD-11 closure – 8 December 2026

**GC-PROD-11 closed (automated deletion/Undo regression qualification).** [PR #176](https://github.com/ruishinor/green-core/pull/176) merged on 8 December at `936b84ace3c8522325d790a5304d2aeaa0a122f7`; clean head `a945e6a15dca6051a7434e30b13aa90156bcdcce`, tested virtual merge `bf6c8decb2045bc03320208d1c14d470a9859955`. The actual merged tree and tested virtual merge tree are identical: `e0cf10bc826ac8835ff309a404c5602277f9ae19`. Both clean required CI [48173039076](https://github.com/ruishinor/green-core/actions/runs/48173039076) and exact-main post-merge CI [48175117645](https://github.com/ruishinor/green-core/actions/runs/48175117645) completed all nine jobs successfully. Each passed 111 mobile Chromium (three workers), 120 desktop Chromium, 111 mobile WebKit, 33 communication, 378 unit/integration and 11 probes, with 24 normal browser skips and zero failures/flakes. All four deletion/Undo scenarios passed on every normal browser profile. Post-merge mobile Chromium job 147863050171, artifact 16226305587. Focused diagnostic [48117631239](https://github.com/ruishinor/green-core/actions/runs/48117631239) passed 48/48 (24 per scenario, three workers); downloaded artifact 16193362587, SHA-256 `f976b407b32567ee80ae500aab394fc53a3657089586e5e9a59c1ac90388c5ed`, JSON independently checked: all 48 first attempts passed, no retries/flakes/skips, exact revision `b373d1d730a633c1d535f643e6b2788cc7c479e3`. The corrected test blob is identical across diagnostic, clean candidate and main.

Disposition: invalid elapsed-time test oracle under runner scheduling; no demonstrated production defect. Earlier failures remain recorded. Exact timer origin in every historical failure is unknown; focus survival past the original deadline and unpaused expiry/recovery are verified, not an unlimited hold or an exact millisecond boundary. No production code, 10 s timer, hover/focus implementation, shared-deletion hold, retry, timeout, worker count or protection changed; all temporary diagnostic configuration removed. Adversarial self-review, not independent reviewer approval; no deliberate mutation run. Local checkout/preflight unavailable; hosted checks and clean-candidate consumer sweep succeeded. This closes only GC-PROD-11, not GC-Q07/Q11/Q15 in full, physical-device/assistive-tech, M1/M2, operational, privacy or release gates. No deployment requested or performed.

Next coherent milestone: current-base review and qualification of separate draft #170 (withdrawal binding and contrast), independent issue #165 (resource-library search), current visual/narrow-text/focus acceptance and M1 physical Android/iPhone and recovery exercises. #170/#171/#172 remain separate open PRs at readback; no authorization to merge them in this assignment. Other P0–P4 source/rights, operational and M1/M2 holds remain. See [qualification register](../08-assurance/qualification-register.md), [test execution](../08-assurance/test-execution.md) and [roadmap](product-milestones.md). This is a documentation-only closure record; require normal protected docs validation and readback before treating this record as integrated.


## GC-PROD-11 corrective candidate – 8 December 2026 (historical candidate evidence)

Base `6fb727c7c5b15e215e47eb1eaacca5f0b4ae4718` (PR #175); [PR #176](https://github.com/ruishinor/green-core/pull/176). **At candidate readback: qualification successful; integration and post-merge verification then outstanding (superseded by closure above).** This supersedes the unresolved causal classification in the historical reconciliation below. All three archived failed traces contained the actual Undo notice and passed focus transfer/announcement. Diagnostic repetition 6 sampled Undo at 93034.940 ms and began the visibility assertion at 103194.285 ms, 10.159 s later, outside the accepted ten-second lifetime. The old oracle waited eight seconds after sequential asynchronous assertions rather than from notice creation. The other two traces are consistent with this mechanism, not conclusive timer-origin evidence. Classification: invalid elapsed-time test oracle under runner scheduling; no demonstrated production timing defect. Historical failures remain valid evidence of the old test failure, not proof of a product defect.

The exact candidate `244f66a35254dca6204204bc99eeb9a16734a86b`, virtual merge `b373d1d730a633c1d535f643e6b2788cc7c479e3` against `6fb727c7c5b15e215e47eb1eaacca5f0b4ae4718`, passed [48117631239](https://github.com/ruishinor/green-core/actions/runs/48117631239): 48/48 targeted mobile Chromium executions (24 each of real-pointer delete/focus/restore and controlled focus timing, three workers, no failures/flaky/skips; job 147659783623, artifact 16193362587), 111 mobile Chromium, 120 desktop Chromium, 111 mobile WebKit, 33 communication, 378 unit/integration and 11 probes. Normal browser skips: 11/2/11 respectively for mobile Chromium/desktop Chromium/mobile WebKit. Hosted typecheck, build, inventory, audits, consumer sweep (zero touched exports) and aggregate/docs passed.

The only durable executable change is `reference-slice/e2e/journeys/delete-focus.spec.ts` (blob `6edb91676e276f244e77e548177767d80c108d62`). Real pointer deletion, next-row/heading focus, announcements, keyboard Undo and ordering remain covered. Controlled browser time begins before deletion; pointer is outside the notice. Separate focus-pause and unpaused expiry/recovery checks passed across all three browser profiles. This complementary control rules out a perpetually frozen/suspended timer in the tested path; no deliberate mutant executed. No application, timer duration, synchronization, retry, timeout, worker or gate change. Adversarial self-review only; no independent reviewer available. The focused test observes survival past the original deadline, not an arbitrarily long hold; the unpaused test brackets the accepted duration, not exact timer-origin instrumentation. Hover handling remains unchanged and is not newly qualified.

Temporary diagnostic workflow restored byte-for-byte to base; normal clean-head required CI and post-merge verification must be observed before declaring closure. Local checkout/gh/DNS unavailable; local preflight and consumer sweep not run, hosted sweep passed. No deployment, physical-device, M1/M2 or operational qualification claim. Other PRs and independent issue #165 unchanged. Next action: complete clean candidate required CI, merge only eligible work, inspect exact main tree and post-merge run, then reconcile the final disposition. See [qualification register](../08-assurance/qualification-register.md) and [test execution](../08-assurance/test-execution.md).


## Reconciliation – 8 December 2026

Observed protected main `a09402516ca7156672f29cb7a0aef288bbe02671` (PR #174); #173 landed the partial virtual-world research intake at `b92d8f8`, #174 integrated the reconciliation template into Resume. Comparison from #169 merge `51f386891765ac080c0c8a84913edc36f81ab5bd` contains 13 documentation, agent-instruction and isolated research-archive paths only; no application, workflow, dependency or runtime changes. [48110004038](https://github.com/ruishinor/green-core/actions/runs/48110004038) passed on current main: docs, engineering tools, scope and aggregate passed; application checks, browser matrix and communication were skipped. This does not supersede the failed application baseline.

**GC-PROD-11 remains open.** Independently read job 146058572569 of [47642091609](https://github.com/ruishinor/green-core/actions/runs/47642091609) on #169 merge: mobile Chromium, three workers, 108 passed, one failed, 11 skipped; `e2e/journeys/delete-focus.spec.ts:19` could not find visible Angre after the eight-second wait. Desktop Chromium, mobile WebKit, communication and fast checks passed; required aggregate and docs failed. [47643533041](https://github.com/ruishinor/green-core/actions/runs/47643533041) reproduced two failures in 12 repetitions of the affected test (22/24 across both tests, three mobile-Chromium workers). [47649090721](https://github.com/ruishinor/green-core/actions/runs/47649090721), job 146080770226, actually ran **mobile WebKit, one worker**, 24/24 across both tests; it is not a load-matched Chromium correction or proof of timer behaviour. PR #170 reports a separate instrumented diagnostic; its underlying output was not independently verified here. Current App.tsx sets a toast timer conditional on pause and renders the notice separately; the existing test checks focus, announcement, visibility, pause and restore. Cause remains open (product timing/rendering, test timing or contention); inspect the failing traces and event/timer state before correction. Preserve accessibility and restore assertions. See [qualification register](../08-assurance/qualification-register.md).

Open work at readback:
- [#170](https://github.com/ruishinor/green-core/pull/170), draft, head `96020a8dc0947411a270d4b4992d594d5af9e4dc`, one unique commit, two behind main. Actual patch binds ownership withdrawal to the offer UUID (migration 012), rejects stale/missing/unauthorized withdrawal, reloads after stale response, changes deletion-link contrast and adds lifecycle tests. Current main still uses workspace-only withdrawal; do not treat GC-PROD-10 withdrawal or GC-UX-05 contrast as landed. [47648171887](https://github.com/ruishinor/green-core/actions/runs/47648171887) passed all application profiles and [47648171959](https://github.com/ruishinor/green-core/actions/runs/47648171959) passed restore rehearsal on that PR head. Draft, older base, GC-PROD-11 unresolved and narrow-text/device evidence outstanding; leave open, no authorization to merge implementation in this documentation assignment.
- [#171](https://github.com/ruishinor/green-core/pull/171), head `48255cf7211b0b2a8308a690c0346d9a03d6e151`, setup-node 6.5.0 to 7.2.0. [48079151745](https://github.com/ruishinor/green-core/actions/runs/48079151745) passed with app checks skipped; restore and staged regional runs passed, production readback skipped. Separate dependency qualification, not reconciliation merge.
- [#172](https://github.com/ruishinor/green-core/pull/172), head `19f0bb5eeab2462b389312455cb4d428df4e1774`, upload-artifact 4.6.2 to 7.0.2. [48079166310](https://github.com/ruishinor/green-core/actions/runs/48079166310) passed application matrix; [48079166336](https://github.com/ruishinor/green-core/actions/runs/48079166336) failed regional acquisition at job 147522177818: fixed Protomaps source `20261130.pmtiles` returned HTTP 404 during extraction, before artifact upload. This is a source availability failure, not evidence of an upload-artifact regression. Requalify a replacement source version and rights before changing acquisition inputs; no source acquisition or publication here. Both dependency PRs based on #169, require current-base and affected workflow qualification; do not merge here.
- [Issue #165](https://github.com/ruishinor/green-core/issues/165) remains open for intermittent mobile WebKit resource-library search. The old sharing preview/result row is reconciled to the accepted later UI contract in this documentation candidate; the browser finding remains independent and open.

**Product/qualification boundary.** Main contains personal geographic capture/editing, list/plan/brief, local archive/import/export, deleted-item recovery, offline overview and staged county-package machinery; live nationwide online maps, county publication and physical-device offline recovery are distinct. Reference group maps, membership generation, copy sharing, per-field conflict choice, messaging/help/check-ins, account deletion with bound arrangement consent and bound ownership answers are implemented, not operationally qualified or necessarily available in the production web build. Ownership withdrawal remains a candidate. Selected code and regression definitions directly inspected: App.tsx integrates local coordination overview, exercise activity templates, household places, graphical editor, location readback, route waypoints and archive/export surfaces; location-readback, county-package, brief-html, activity-templates, exercise-lifecycle, household-places, route-waypoints and xml-interchange specs establish intended coverage, not fresh execution. Production county catalog directly read as empty. No new virtual-world implementation: the recovered mapless scripts are research-only and not evidence of gameplay, interoperability or network isolation.

Read-only Vercel hostname lookup returned READY production deployment `dpl_E2mdYdUKzgapXtjUQuViP4BFwwUZ` for `da1371b87308b7e791faa9967e770725341bfeb7` (#157), alias green-core-web.vercel.app, not current main. Provider metadata only; no fresh live functional smoke. See [operations](../09-operations/README.md). No deployment, tunnel, real participants, server activation, satellite enablement or source publication in this assignment.

**Next coherent milestone:** P0 integrity/interaction and qualification, not expansion. Reproduce and classify GC-PROD-11 under the failing Chromium profile with matching load; preserve Undo/focus/restore semantics and verify the affected family and normal post-merge matrix. Reconcile #170's narrow withdrawal/contrast patch against current base and exact CI, without folding in unrelated changes. Revisit #165's independent resource search failure; verify current sharing visuals, 320 px/enlarged text and accessible focus. Then execute existing M1 personal-workspace physical Android/iPhone and recovery benchmark, and synthetic handbook §8 device/human exercises under the existing authorization boundaries. M1 and M2 exit gates remain open; P1–P4 independent source/rights work may proceed only within accepted scope. No new research or feature assignment authorized.

Reconciliation preflight: GitHub connector reads, exact comparison, relevant PR patches, job metadata/logs, selected implementation/test inspection and provider metadata; local checkout, authenticated gh and GitHub DNS unavailable. Local `npm run preflight`, consumer sweep and docs checker not run; use required hosted validation of the documentation candidate. Self-review only; not an independent review. No branch cleanup or changes to other PRs. Historical records below retain their dated evidence.

## Supplemental research intake – 8 December 2026

[GC-VW virtual-world research disposition](../02-research/virtual-world-intake-2026-12-08.md): the second-generation Perplexity assignment was interrupted before delivery. Recovered mapless test/launcher archived as research only; no app changes. Location labels require geometry; use ordinary title/note for mapless records. Six synthetic Chromium checks reported passing, raw output unavailable, persistent-launcher smoke result unknown. Actual WoW map, native addon and supported interoperability unresolved; targeted investigations recommended, no implementation or distribution authorized. Main at intake: PR #169, `51f386891765ac080c0c8a84913edc36f81ab5bd`; independently read [post-merge CI 47642091609](https://github.com/ruishinor/green-core/actions/runs/47642091609) failed mobile Chromium (job 146058572569); PR #170 and dependency PRs #171/#172 were open. This record does not supersede the corrective milestone below. All production, real participant, physical-device and M1 qualification holds remain. Local recovery hashes and script syntax checked; no local checkout to execute candidate preflight or full docs checker. Hosted validation required before merging this documentation-only intake.

## Final corrective milestone: WebKit drawing, GC-PROD-09/10, GC-UX-01/02 — 6 December 2026

Owner assignment "Final bounded corrective and qualification milestone" (option A). Branch `claude/project-thread-cs6mbx`, base main `d4599ea` (PR #168). Decisions: [GC-ADR-005 Amendment 6](../04-decisions/GC-ADR-005.md) (A39–A43); layout: [UI contract, compact composition](../07-design/ui-contract.md#compact-composition); reference record: [fifth round](../07-design/communication-reference-reconciliation-2026-12-05.md#fifth-round--corrective-milestone-6-december-2026).

Mobile WebKit `item-visibility.spec.ts:86` (job 145940550171): event traces in hosted WebKit (branch `claude/webkit-drawing-diagnostic`, failure rate on main 1/12, 0/24, 2/12) showed the tap's pointerdown opening the Add menu and its pointerup, about 1 ms later at the same point, landing on "Notat på kartet" in the new popover; React Aria treats a mouse release on an item as a press-drag-release selection and clicked it. Fix: while a mouse or pen press that opened a menu is held and has not moved more than 8 px, the menu's popover takes no pointer events (`menu-press.ts`); press-drag-release still selects. No retry, timeout or assertion change. Regression `e2e/add-menu-release.spec.ts` is red without the guard and green with it.

GC-PROD-09: ending arrangements with the account names the list reviewed (`reviewed`); a changed list or a material change returns 409 and shows the list again; the review, ending and deletion run in one transaction, so a refused deletion changes nothing; offered help not yet taken is withdrawn and unanswered check-in proposals end with every deletion. GC-PROD-10: an ownership offer has an identity (migration `011_bound_answers.sql`); an answer names it, and an answer to a withdrawn or replaced offer is refused (404/409) without touching the newer one; one owner always. Server tests: 7 of 9 red on `d4599ea`, 9 of 9 green after.

UI: short confirmations centred (GC-UX-01); deletion dialog regrouped and widened, detail behind "Hva blir ikke slettet?" (GC-UX-02); four-state share result proved by one real share journey; rem font sizes where px blocked enlargement; perspective tab labels break instead of being cut.

Local evidence (Node 26.14, PostgreSQL 18 + PostGIS in Docker, Playwright Chromium): `npm run preflight` all passed (77 files / 378 tests); `playwright.comm.config.ts` desktop and phone Chromium 17/17; add-menu-release, a11y and task-links passed. Hosted WebKit with the fix: item-visibility 24/24 ([47639962212](https://github.com/ruishinor/green-core/actions/runs/47639962212)), overlap-selection 24/24 ([47640350723](https://github.com/ruishinor/green-core/actions/runs/47640350723)); a green repeat run is not proof of absence, since main once passed 24/24. Captures: project files `green-core-corrective-2026-12-06`.

Open: handbook §8 A–F on real phones with people (including whether a real touch tap can select a menu item), a Windows WSL2 run of `qual.sh`, the M1 baseline on a device. Green Core is not operationally qualified. Holds unchanged: no production deploy, no real participants, satellite imagery off, no tunnel opened.

## Final bounded reconciliation: GC-PROD-04–07 and three owner decisions — 6 December 2026

Owner assignment "Final bounded product reconciliation and operational qualification" (findings GC-PROD-04 to 07; owner decisions on ownership handover, deletion with active help and check-ins, and copy origin, with revised compact illustrations). Branch `claude/project-thread-cs6mbx`, base main `9ebc034` (PR #167 accepted as baseline; reconciled: post-merge CI 47582540991 green, audit 0 findings). Decisions: [GC-ADR-005 Amendment 5](../04-decisions/GC-ADR-005.md) (A33–A38); layout rule: [UI contract, compact composition](../07-design/ui-contract.md#compact-composition), folded into the verify-ui and visual-parity procedures (no new skill or playbook).

Implemented: "Del kopi" confirms only the earlier-share state the preview showed, else refreshes with one line (GC-PROD-04, A36); the share result shows one line per outcome with names and a count, "Åpne G" and "Prøv igjen (N)" (GC-PROD-05, A37); deletion blockers name each arrangement and include an accepted check-in someone else set up (GC-PROD-06); deliberate ending with outcome `account_deleted`, notices, offered help withdrawn (A33, migration `010`); ownership offered to a coordinator and taken over only on acceptance, one owner always (A34); private, editable `copiedFrom` on copies to Mitt kart, never shared or exported, archive `personal-local@10` (A35); a second browser of a deleted account is refused, its offline change not applied, remembered offline access forgotten on the server's signed-out answer, Mitt kart kept, no remote erasure claimed (GC-PROD-07, A38). Compact composition: member rows "Ida [Koordinator ▾] Fjern", ownership offers beside invitations, priority and deadline on one line in Plan, confirmation answers centred on the last row. Found and fixed while capturing: confirmations opened from Settings (leave group, delete group, hand over) were drawn behind the Settings panel (React Aria popover layer); a share-retry button's accessible name did not contain its visible label.

Red on base, green after: two GC-PROD-04 unit tests (stale preview wrote and sent); GC-PROD-06 (an accepted subject could delete with 009's blocker). Local evidence at the PR head (Node 26.14, PostgreSQL 18 + PostGIS in Docker, Playwright Chromium; WebKit in CI only): `npm run preflight` all passed (typecheck, probes, 77 files / 377 tests, build, docs links); `playwright.comm.config.ts` desktop and phone Chromium 15/15 including the new journey (hand over, accept, end help with the account, second device after deletion; 320 px and 200 % text with long names); affected personal specs (task planning, offline P2–P3, form commit, provenance card, a11y structure, archive, GeoJSON and XML interchange, quick status, task links) 35 passed, 3 skipped. Captures at 390 and 1280 px, light and dark, plus 320 px and enlarged text: project files `green-core-final-reconciliation-2026-12-06`.

Open: handbook §8 A–F on real phones with people (now including E5–E7: handover, ending help with the account, second device), a Windows WSL2 run of `qual.sh`, the M1 baseline on a device. Holds unchanged: no production deploy, no real participants, satellite imagery off, no tunnel opened.

## Product completion: GC-PROD findings, account lifecycle, qualification procedure — 5 December 2026

Owner package "Green Core Product Completion v2" (independent findings GC-PROD-01, 01b, 02, 03; outstanding stage-5 and lifecycle scope; UI residuals UX-01–08; one owner qualification procedure). Branch `claude/project-thread-cs6mbx`, base main `67bc2aa`, merged with main after #166. Decisions: [GC-ADR-005 Amendment 4](../04-decisions/GC-ADR-005.md) (A29–A32).

Implemented: membership generation required (428 without, 412 stale or malformed; browser refuses to sync without one) (GC-PROD-02); a repeated share replaces an unsent copy or resends a possibly delivered one unchanged, said in preview and result, ids allocated in one IndexedDB transaction so two tabs make one copy (GC-PROD-01, 01b); preview shows colour, source, confirmation and times, read from the copy (GC-PROD-03); deleting one's own account (`009_account_deletion.sql`, password, inline confirmation, refused while owning a group or with open help); owner role control; Kopier til Mitt kart; group Plan overview checked; "Sikkerhetskopi" heading, Norwegian file picker, import notes behind (i), "element" wording, square dialog ×. Group export, recovery and withdrawal were verified again, not changed.

Red on base, green after: server accepted a push without generation (200); a second share kept the first values; two tabs made two copies. Local evidence (Node 26.14, PostgreSQL 18 + PostGIS 3.6 in Docker, Playwright Chromium; WebKit in CI only): `npm run preflight` all passed (typecheck, probes, 77 files / 368 tests, build, docs links); `playwright.comm.config.ts` shared-map and lifecycle journeys on desktop and phone Chromium; personal archive, import, exercise and planning specs on both; the server restore rehearsal; a third `qual.sh` rehearsal through Caddy (generation 428/412/200, role change, account deletion, backup, restore, stop, start, destroy; no tunnel).

CI on #167: desktop WebKit stopped responding right after account deletion (comm job; reproduced in [browser diagnostic 47579493605](https://github.com/ruishinor/green-core/actions/runs/47579493605)). The new code asked the push manager for a subscription without the notification-permission check the existing push paths had; one helper now checks first, and the same diagnostic passed ([47580010732](https://github.com/ruishinor/green-core/actions/runs/47580010732)). The lifecycle journey is not repeat-safe (`--repeat-each` reuses its accounts); use one run per diagnostic.

Open owner decisions: ownership handover, open help on account deletion, origin of items copied to Mitt kart (ADR Amendment 4). Open qualification: handbook §8 A–F on real phones, Windows WSL2 run of `qual.sh`, the M1 baseline on a device. Holds unchanged: no production deploy, no real participants, satellite imagery off, no tunnel opened.

## Mobile WebKit at 2 workers; failure snapshots in job summaries — 5 December 2026

Follow-up to #163 and #164 on branch `ccr-dc980c87-ium4h9`, PR #166. Since #164, mobile WebKit at 3 workers has failed 1 in 432 test runs. In the failure, a tap on an Add-menu item started a different kind of drawing. At 1 and 2 workers there was no failure in 216 runs each. Mobile WebKit now uses 2 workers; Chromium and the communication suite keep 3. Each failure's page snapshot is now written to the job summary. Evidence and limits: [worker comparison](../08-assurance/test-execution.md#mobile-webkit-worker-comparison-after-164). Main's red run at `67bc2aa` failed only because the npm advisory endpoint returned 403 Forbidden. The same audit passed on PR #166 shortly afterwards.

Open: whether that wrong-item choice also happens on a real touch device; this needs an owner device check. Deleting `claude/diag-webkit-route` was refused for this session (API and push), and its evidence is on main. The engineering-template transfer was reviewed: the owner's template PR #2 already carries the generic lessons.

## Engineering effectiveness: parallel CI, measured workers, preflight — 5 December 2026

Owner brief, 5 December 2026: consolidated engineering-effectiveness, testing and CI milestone from the PR #162 findings. Branch `ccr-dc980c87-ium4h9`, PR #163, base main `3cafd88`, merged with main `e91628c` (#162). No product behaviour, wording or deployment change.

Done: the application CI is split into parallel jobs, and the whole run drops from 27.8–36.6 to 6.9 min with the same coverage ([run 47557643967](https://github.com/ruishinor/green-core/actions/runs/47557643967)). The jobs are `checks`, one `e2e` job per browser profile, and `comm` with its own database. Playwright workers are measured at 3 (`GC_PW_WORKERS`); `workers: 1` had no recorded reason. Superseded PR runs are cancelled. e2e jobs skip for server-only changes. A parallel-run race on the journeys' owner account is fixed with a setup project. The new commands are `npm run preflight`, `npm run sweep` (unchanged users of touched exports) and `npm run probes`, which now load the real domain exports and check that routed specs block service workers. A dispatchable `browser-diagnostic` workflow, per-job failure summaries and annotations are added. Skills are amended only at the gaps PR #162 showed. Measurements, the test-family audit and the preserved `claude/diag-webkit-route` evidence: [test execution](../08-assurance/test-execution.md). Guidance classification: [lessons learned](../08-assurance/lessons-learned.md#engineering-effectiveness-milestone-5-december-2026). GC-Q01, Q02 and Q06 observations are recorded; none is closed.

#162 landed at `e91628c` and passed full post-merge CI. #163 landed at `46d9e1e`. Its [post-merge CI](https://github.com/ruishinor/green-core/actions/runs/47559482754) failed in mobile WebKit despite a matching green PR tree. The recovered trace supports a focus handoff race in the resource-library test. Focused local WebKit execution is available with host libraries supplied. [Exact-revision evidence, limits and follow-up](../08-assurance/test-execution.md#post-merge-readback-and-webkit-diagnosis). No production step.

Portable controls landed in [engineering-template #2](https://github.com/ruishinor/engineering-template/pull/2) at `9a3829b`. Fresh review observations for two tasks are in the [field pilot](../../agents/field-pilot.md#recurrence-prevention-pilot-5-december-2026). Verify the current main run and use the load-matched diagnostic if another browser failure surfaces.

## Shared-content audit reconciliation (SC-01–SC-08) — 5 December 2026

Owner brief, 5 December 2026 ("Shared-content audit reconciliation and engineering completion", eight binding illustrations): continue from #161 (merged as `3cafd88`). Branch `claude/project-thread-0d8a7s`, base main `3cafd88`. Decisions in [GC-ADR-005 amendment 3](../04-decisions/GC-ADR-005.md) (A20–A28); stages, findings and limits in the [shared-content milestone](shared-content-milestone.md); rules in the [UI contract](../07-design/ui-contract.md); explanation and owner procedure in [handbook §3b and §8 D](../06-handbook/communication.md). Actual scope before this work: stages 1–3 done, 4–5 partial; after it: stage 4 done for planning, stage 5 decided and partly built. The collaboration programme is not complete.

Implemented: an expandable full sharing preview with values that can be left out and "Deles ikke" once (SC-01); per-copy outcomes (delt, ikke bekreftet, venter, ikke delt) with "Prøv igjen med N elementer" and a fixed copy id so a retry, reload or second press never makes a duplicate (SC-02); the membership generation on every push and pull, 412 from the server, and the old membership's local data discarded with a count (SC-03); a remembered account can no longer replace a confirmed session offline, and sign-out or an account change in another tab ends this tab's group map (SC-04); role changes detected from the attention poll and from refused pushes (SC-05); "Velg endring" with Din versjon / Gruppens versjon per field, nothing preselected, "Behold valgt", and shapes compared in a small map frame with the distance (SC-06); the 11-second deletion hold inside `syncOnce` (SC-07); the last successful sync stored and shown, one connection state, "Sist oppdatert 13:18 · 2 endringer ikke sendt" only when offline or failing (SC-08). Planning on a group's map: deadline, priority, dependencies, a task's link, place name and stop names, checked by the server, links remapped to the share's own copies (A20). Map loading is one line, "Kartet lastes …", with Prøv igjen on failure. Forlat gruppen asks first when changes are not sent. `qual.sh status` reports a stopped or changed Quick Tunnel (A28). Mitt kart scope reviewed: no change needed.

Local evidence (Node 24, PostgreSQL 16 + PostGIS, Playwright's Chromium; WebKit runs in CI): typecheck; vitest 75 files, 358 tests; `playwright.comm.config.ts` desktop and phone Chromium 10/10 (the three messages journeys from #159–160 and two shared-map journeys); related existing browser specs (structure and axe, geographic task, quick status, route stop names, task links, task planning, status filter, offline P2–P3) desktop and phone Chromium 25 passed, 3 skipped; the rest of the existing suite runs in CI. Screenshots at 1280 and 390 px in light and dark (self-review against the eight illustrations; deviations in the UI contract). `qual.sh` change checked with `bash -n` only (no Docker here). Not done: account deletion, a group's item back to Mitt kart, a role control in Settings, opening a Quick Tunnel, HTTPS on a real host, real-phone push, sharing on two phones, screen readers, owner walkthrough and usability session (GC-Q15, [handbook §8](../06-handbook/communication.md#8-device-and-human-qualification)). No deployment; production and activation hold unchanged; ArcGIS satellite stays disabled; no real participants.

CI corrections on #162 (details and follow-ups in [lessons learned](../08-assurance/lessons-learned.md#pr-162-corrective-iterations-5-december-2026)): the component probe stub still named the old field list; in WebKit the app's service worker kept Playwright from routing the push, so the lost-answer journey never lost the answer (shown by a hosted diagnostic: route not called, one 200, three copies, "Delt med" was true); the journey now blocks service workers where it routes requests and checks that the route was reached. A review sweep found and fixed one product defect: "Din versjon" was refused for a disputed planning field on a group's task (`recovery-choice.ts`, red/green unit test).

## Sharing map content with a group, the map selector and qualification preparation — 5 December 2026

Owner brief, 5 December 2026 09:00 Oslo ("Shared workspace implementation and consolidated qualification preparation", four images): continue from #160 (merged as `0e74f7f`). Branch `claude/project-thread-kgul1w`, base main `0e74f7f`. Decisions in [GC-ADR-005 amendment 2](../04-decisions/GC-ADR-005.md) (A12–A19); explained in [handbook §3b](../06-handbook/communication.md); stages and limits in the [shared-content milestone](shared-content-milestone.md).

Implemented: *Del med gruppe* from the map card, List and the folder menu (group, items, preview with what stays behind, Avbryt sends nothing, feedback from the real sync outcome, copies refused by the server removed, queued copies sent later); a map selector under the header (Mitt kart and each group; switching reloads, never moves edits silently; personal use without an account unchanged); a group's map in the account database with create, edit, move, delete with Angre, export under the group's name, viewer read-only and personal-only tools hidden; sync state in the bar and a plain conflict chooser ("Endringer som trenger valg"); leaving, removal or a changed role deletes or reloads the group's local copy, queued changes and unsaved drawings. Dates: the readback line under date and time is always shown, with the weekday and full date for far dates (A18). Qualification: `deploy/qualification/qual.sh` (setup, start `--local`/`--tunnel`/`--host`, seed, status, stop, backup, restore, vapid, destroy) for Linux and Windows with WSL2; secrets generated URL-safe; local mode binds 127.0.0.1 only; tunnel mode needs a typed "yes", reads the Quick Tunnel hostname and sets the base URL, trusted origin and secure cookies from it; web, API and tunnel share one network so restarting the API keeps the hostname.

CI corrections on #161: the (i) hint in Kartlag at 320 px starts below the fold, and WebKit can reveal a focused element a frame after focus, so the first visibility report closed the hint (`item-visibility.spec.ts:143`, mobile WebKit, the same test as on #160); the hint now closes only after its button has been seen and then scrolls away, and the test checks that. The shared-map journey waited for the page being left instead of the new one after switching maps (desktop and mobile WebKit). CI green on `11d50f5` (all jobs, Chromium and WebKit).

Local evidence (Node 24, PostgreSQL 16 + PostGIS, Playwright's Chromium; WebKit runs in CI): typecheck; vitest 75 files, 345 tests; `playwright.comm.config.ts` desktop and phone Chromium 8/8 including `shared-map.spec.ts` (two groups, three accounts); the existing browser suite on desktop and phone Chromium 225 passed, 13 skipped, 0 failed; the Compose stack built and rehearsed with `qual.sh` in this container over HTTP (setup, start on loopback, seed, push key, sharing in the production build, backup, restore, stop and start, the tunnel configuration and cookie origin checked without opening a tunnel, destroy). Not done: opening a Quick Tunnel, HTTPS on a real host, real-phone push, sharing on two phones, screen readers, owner walkthrough and usability session (GC-Q15, [handbook §8](../06-handbook/communication.md#8-device-and-human-qualification)). No deployment; real participants stay off.

## Owner acceptance of messages and groups, ordinary unread, hosting preparation — 5 December 2026

Owner brief, 5 December 2026 01:27 Oslo ("Consolidated milestone acceptance and remaining corrections"): the owner accepts the visual direction, interaction order, optional groups and selective communication as built in #159 (merged as `a66f5ff`), and sets display-name visibility and retention as decisions. Branch `claude/project-thread-kgul1w`, base main `a66f5ff`. Decisions recorded in [GC-ADR-005, Owner decisions](../04-decisions/GC-ADR-005.md#owner-decisions) and A3, A7, A10, A11; corrections UX-12–UX-15 in the [audit record](../08-assurance/communication-audit-2026-12-04.md); second round in the [reconciliation record](../07-design/communication-reference-reconciliation-2026-12-05.md).

Post-merge CI on `a66f5ff`: Dependabot update for `minimatch` failed because the root override pinned 11.0.8 (GHSA-3924-r96c-gp9w, low); the override now pins 11.0.10 and `npm audit` reports 0.

Implemented: ordinary unread messages count in `/api/comm/attention` (`unread`, apart from what needs an answer, each item once) and in the envelope with three levels (red help, blue needs an answer, quiet unread; no sound for ordinary messages); opening the panel goes to the highest-level group; Settings → Grupper as compact rows opening a group page; drafts kept per account, group and form while the page is open, with a discard question on ×; date and time keep the native picker with a readback line when the device language differs (headless Chromium shows US form whatever `--lang` says, so the format comes from the browser, not the app); the messages journeys run in Chromium and WebKit at desktop and phone size with Norwegian locale and Oslo time. `shareableFields()` in `@gc/domain` with a partition test, as the first piece of the [shared-content milestone](shared-content-milestone.md). Hosting: `deploy/qualification/` (Compose: PostGIS 18-3.6, API with worker, Caddy with automatic HTTPS), `scripts/qual-seed.ts`, backup and restore scripts, Caddy header output; free options checked with sources in [synthetic qualification host](../09-operations/synthetic-qualification-host.md). No provider chosen, no account created, nothing deployed.

CI corrections on #160: after Godta or leaving a group the pressed button disappeared and focus fell to the page or, on slower machines, to Settings' × (reproduced locally under CPU load); focus now goes to the joined group or the first remaining row. The (i) hint opened on keyboard focus only when the browser reported `:focus-visible`, which WebKit does not for focus the app moves itself (`item-visibility.spec.ts:143`, mobile WebKit, failing on three consecutive heads and earlier intermittently); `HelpHint` now also opens when the last input was a key.

Local evidence (Node 24, PostgreSQL 16 + PostGIS, Playwright's Chromium): typecheck; vitest 74 files, 335 tests; `playwright.comm.config.ts` Chromium 6/6 (WebKit not installed here; runs in CI); the Compose stack rehearsed in a disposable container over HTTP (migrations, health, seed, sign-in, panel, backup, restore with sessions ended, teardown). Not done: HTTPS on a real host, real-phone push, screen readers, real-phone date pickers and keyboards, owner walkthrough and usability session (GC-Q15). No deployment; real participants stay off.

## Groups, attention across groups and the approved panel design — 5 December 2026

Owner brief, 5 December 2026 00:08 Oslo ("Autonomous Engineering Completion, Communication, Collaboration and UX Qualification", twelve reference images): continue from PR #159; private by default, collaborative by choice, selective when sharing. Same branch `claude/project-thread-kgul1w`, base main `da1371b` (unchanged). Decisions in [GC-ADR-005 amendment 1](../04-decisions/GC-ADR-005.md#amendment-1--groups-attention-across-groups-and-the-approved-visual-specification-5-december-2026); references against the build in the [reconciliation record](../07-design/communication-reference-reconciliation-2026-12-05.md); owner design findings UX-01–UX-11 in the [audit record](../08-assurance/communication-audit-2026-12-04.md).

Implemented: migration 008 (group icon, declined invitations, invitation answer, leave, delete); existing accounts join a group only after Godta; members see names and roles, never e-mail; `GET /api/comm/attention` (counts per group); `GC_COMM=off|synthetic` decides on the server whether messages work (`on` refused; synthetic only for reserved test domains); retention purge with configurable defaults (A7); VAPID key checks and renewal after rotation; content-free error logging; help never closed by time; "Sett" on help counts as an answer; seen only when opened or fully shown for a second. Web: Settings → Konto, Grupper, Varsler (`AccountSettings.tsx`); panel rebuilt to the references (help first, icons, compact rows, answer hierarchy, ⋯ menus, Velg alle / Fjern alle with "Synlig for …"); side panel on wide screens, near-full-width sheet on phones; every answer checked against its account and group scope (`comm-account.ts`).

Local evidence (Node 24, PostgreSQL 16 + PostGIS, Playwright's Chromium; not CI's PostgreSQL 18): typecheck; vitest 73 files, 332 tests; `playwright.comm.config.ts` 6/6 (three journeys × desktop 1280 and phone 390, axe, overflow and naming checks); screenshots in light and dark reviewed against all twelve references (self-review). CI on the previous head `827221f` is green after one re-run of a mobile-WebKit tooltip test (`item-visibility.spec.ts:143`) that this branch does not touch. Not done: real-device push, screen reader, owner walkthrough and usability session (GC-Q15), WebKit run of the messages journeys, sharing map content inside a group (no interface yet), recurring check-ins. No deployment; real participants stay off.

## Messages, help requests and check-ins (C00–C07) — 4 December 2026

Owner brief, 4 December 2026: reconcile the messaging research and its audit, resolve all twenty findings, and build selective messages, help requests, welfare checks, Web Push, agreed check-ins, place context and contact actions with real multi-user, RLS, push, scheduling and offline-recovery experiments. Branch `claude/project-thread-kgul1w`, base main `da1371b`. Decisions in [GC-ADR-005](../04-decisions/GC-ADR-005.md); authority is the [communication handbook](../06-handbook/communication.md); finding dispositions in the [audit record](../08-assurance/communication-audit-2026-12-04.md). PR #158 (research) is merged into the branch as history under `research/messaging-alarms-2026-12-04/`, marked superseded, with the later manual (`reconciliation/`) and the audit (`audit/`).

Implemented: migration 007 (membership generations, records/parties/events/receipts/jobs/push subscriptions, per-record RLS role, worker functions), `apps/server/src/comm.ts`, `comm-worker.ts`, `webpush.ts` (VAPID, empty body), routes under `/api/workspaces/:ws/comm` and `/api/push`, the shared contract in `packages/domain/src/comm.ts`, the client (`comm-client.ts` pending store, `CommPanel.tsx`, service-worker push handler), contact actions on private contacts. The envelope only appears in builds with `VITE_COMM=1`; production builds are unchanged until the owner decides.

Local evidence (Node 24.22.3, PostgreSQL 16 + PostGIS, Chromium 1.65 build; not CI's PostgreSQL 18): typecheck; vitest 72 files, 322 tests; `playwright.comm.config.ts` 4/4 (desktop and phone Chromium, three accounts, axe); existing browser suite on desktop and phone Chromium 224 passed, 13 skipped, 1 failed (`journeys/drag-order.spec.ts:5`, desktop; the same failure on unchanged main in this environment is recorded in the entry for 4 December 16:22). WebKit not installed locally. Not done: real-device push, screen reader, usability session, retention rule, measured load (GC-Q15). No deployment.

## Satellite map type — 4 December 2026

Owner, 4 December 17:52 Oslo: "Satellite view layer map?"; chose Esri World Imagery with a free ArcGIS key at 17:54. Kartlag → Karttype now offers Kart, Satellitt, Gråtone, Uten nett. Satellitt shows Esri World Imagery with Esri's place-name overlay and the Esri credit in the footer, and is remembered like the other map types. It appears only when the build has `VITE_ARCGIS_API_KEY`; until then nothing changes for users. Source, pricing and key handling in [GC-SRC-011](../05-sources/GC-SRC-011-satellite-imagery.md).

## Layers, route planning and menu look — 4 December 2026

Owner, 4 December 17:03 Oslo, with screenshots of Settings, the folder menu, "Mine maler" and the map sheet: menus must share the section look; "Detaljkart" becomes "Kart"; the map sheet is a mess, the map is online by default and needs no explanation; "Last ned kart" is the only offline action; layers belong on a layers button at the bottom left, as in Google Maps; add route planning like Google Maps with several stops, time and distance from open data. Changes: (1) Settings, folder menu and dialogs use the subdued heading band with the green accent; template import is a file button. (2) Top left on the map is one search bar with suggestions and typed coordinates plus a directions button; the separate "Kart" sheet button and the search popover are gone. (3) Bottom left "Kartlag" tile opens Karttype (Kart, Gråtone, Uten nett), "Last ned kart" and Vis i kartet; the Kartverket network notice and shelter source line moved into info buttons on the same row. "Last ned kart" downloads without switching the map; only an explicit "Uten nett" choice keeps the offline map when online (an earlier download no longer counts as an offline choice). The coverage pill's "Bruk nettkart" switches directly. (4) Directions: car, transit, walking, cycling; up to ten places with drag or arrow-key reordering, swap and remove; alternatives between two places; turn-by-turn details; transit times, lines and walking; leave now, depart at, arrive by; "Din posisjon", hovedfokus and "Velg på kartet" shortcuts; routes drawn with lettered stops. Sources in [GC-SRC-010](../05-sources/GC-SRC-010-route-planning.md). Tests: `tests/route-planning.test.ts`, `e2e/route-planning.spec.ts`; map specs updated to the new layout.

## Full map online, primary focus and product name — 4 December 2026

Owner, 4 December 16:22 Oslo, with screenshots of the offline Lillestrøm fixture showing only its tile rectangle: the map must show fully when online. Change: with a connection and no explicit offline choice, the app opens on Kartverket's online Norgeskart; an explicit map choice is remembered per device (`gc-map-mode-v1`); an earlier offline Norway or county choice counts as offline. Without a connection the verified offline map is used as before. Test builds (`VITE_E2E=1`) keep the offline map first so browser tests never reach Kartverket unintentionally. Settings gets "Sett som hovedfokus": Kartverket place search with suggestions, coordinates, or "Velg på kartet"; stored only on this device (`gc-home-focus-v1`); used by the Home button and the first view. Top left shows the product mark (docs/assets/brand/icon.svg) with "CoRe Awareness" and the owner's tagline "Kartlegge. Planlegge. Forberede. Handle." / "Map. Plan. Prepare. Act."; the workspace name and rename moved into Settings (rename opens in place). Local: typecheck, new unit tests, desktop-chromium full suite 113 passed, 2 skipped, 1 failed (`journeys/drag-order.spec.ts:5`, fails identically on unchanged main `871386f` in this environment); mobile-chromium 103 passed, 11 skipped, 2 failed (`archive.spec.ts`, `m1-browser-migration.spec.ts` download step; both fail identically on unchanged main here). WebKit not installed locally.

## Offline county detail maps (WP-R1) — 4 December 2026

Owner: "Still needs the offline map packages." [PR #153](https://github.com/ruishinor/green-core/pull/153), base main `903032b`. Measured all 15 counties at zoom 14 (2,698 MiB; table in [regional package measurement](../05-sources/regional-package-measurement.md)). Implemented [GC-ADR-004](../04-decisions/GC-ADR-004.md): parts of 32 MiB with per-part digests, resumable verified download, service-worker range slicing, overview export from parts, offline restart of the chosen county. Production catalog is empty until packages are published. Owner chose Cloudflare R2, then postponed hosting (4 December 2026, 14:42 Oslo): online maps (Kartverket) already show full detail when online, so the R2 `publish` job stays unused until the owner sets up the bucket. Local evidence: typecheck, 268 vitest, county browser test on desktop and mobile Chromium (WebKit not installed locally), offline-region/Norway/nationwide/brief/language specs on both Chromium projects, publication inventory check.

## Architecture and infrastructure phase — 4 December 2026

Owner scope restriction: architecture, infrastructure, persistence, sync, security, reliability, recoverability and portability only; no user-facing change. [PR #152](https://github.com/ruishinor/green-core/pull/152) (draft), base `c207440` (main, #151 merge), implements [GC-ADR-003](../04-decisions/GC-ADR-003.md): validated server settings, bounded DB pool timeouts and idle-error handling, `/livez` plus 503-capable `/healthz`, graceful SIGTERM/SIGINT stop, 413 body limit, API defensive headers, size-bounded push batches, and one host-neutral web header/cache policy mirrored in `vercel.json`.

Evidence: local (Node 26.14.0, PostgreSQL 16 + PostGIS 3, not CI's 18) at `5e68310`: typecheck, 255 vitest, 112 desktop and 103 mobile Chromium browser passes; WebKit not run locally. Hosted [47242444291](https://github.com/ruishinor/green-core/actions/runs/47242444291) at `5e68310` failed the component probes (sandbox has no `TextEncoder`); fixed at `349993d`. Hosted [47242836901](https://github.com/ruishinor/green-core/actions/runs/47242836901) at `349993d`: 9/9 probes, 256 vitest, 317 browser passed, 21 skipped, 1 failed: mobile-webkit `overlap-selection.spec.ts:5` timeout at line 30. The same test fails identically on main post-merge [47231228462](https://github.com/ruishinor/green-core/actions/runs/47231228462) at `c207440`; pre-existing, not caused by #152 (no UI change). Required docs gate therefore red on main and on #152 until that test is fixed against main. WebKit install and artifact download unavailable in this session. No deployment; the next Vercel deployment will serve the new headers and needs the production readback before promotion.

## Usability handbook programme, continued — 3 December 2026

PR #150 merged into main at `21e4208` (with #148). Branch `claude/project-thread-327mcn` restarted from that main.
This round: C-06 drag-and-drop Plan order (React Aria GridList, Move up/down kept), WP-D2 location in words on personal map items
(`locationLabel`, archive @9), WP-E3 one "Kart" button and sheet with register map names, WP-F3 notes-from-source count, and a check that
date and time fields are native `datetime-local` with the browser's calendar picker. Owner chose "move on Save": search and
"Velg på kartet" in the editor move a point together with Save. Still open: saved private places in forms (privacy), shared-mode ordering rule, nationwide municipality catalogue (network refused here), nationwide detail maps (WP-R1),
and the device, screen-reader and five-person sessions (need people; not run).

## Usability handbook programme (PR #150) — 3 December 2026

Branch `claude/project-thread-327mcn` contains #148 unchanged and runs the handbook milestones on top. Owner decisions O-1 to O-7 are final.
Landed on the branch: M1 (order, delete focus, status words, label in name, Overview tidy), M2 (Save-only editor, form drafts, More details),
M3 (status square O-1, manual order with `sortKey`, phone tab bar O-2, personal templates O-4 with archive @8 and device-only links),
M4 first parts (one location search box, preparedness place address, overview map under detail maps with a coverage pill, map chooser
groups, Resources private group), M5 first parts (municipality build script and local search, source-note flow, local-time editor fields).
Open and deferred, with reasons, in the PR: drag-and-drop ordering, shared-mode ordering rule, item `locationLabel` and the full
LocationPicker (pick on map, saved place), one combined map button, generated nationwide catalogue (network refused here),
"notes from this source" count, WebKit runs, and all device, screen-reader and usability sessions (prepared in
[ux-sessions-2026-12](../08-assurance/ux-sessions-2026-12.md), not run). No merge or deployment without the owner.

## GC-UX-214–215 — 3 December 2026

Owner supersedes pilot-facing copy and internal actor language. Ordinary local edit metadata uses Me/Meg with minute timestamp, optional manually authored reference distinct from actual actor identity. ReferenceName is optional local item content, never an authorization credential; domain/operation guard, personal archive v6 and exercise archive v3 preserve older formats. Reference commits through explicit Save; other form transaction redesign remains open. About uses the owner English text and Norwegian translation; remove pilot-participation draft from runtime settings, preserve actual data/privacy/recovery controls and technical release gates outside UI. Version 0.1.0 selected as initial product label (not maturity certification); one release.json plus generated UTC build date displayed in footer/About. Regional test labels removed from UI, staged publication restriction unchanged. No deployment or bypass of required checks. Verify exact candidate and cross-consumer tests before merge.

## Workspace ownership and resource access — 3 December 2026

Owner requirements GC-UX-211–213: editable personal workspace label propagated to ordinary TXT/HTML, GeoJSON, KML/GPX and full personal recovery archive; dedicated resource view over existing map items and separate private preparedness records; deliberate clipboard actions for contact method, complete contact details, resource text, editable title/note and returned nearby addresses. Candidate uses a validated 80-character local metadata key, named personal archive v5 with strict older readers retained, explicit Save (blank restores localized default), fixed exercise identity, a fifth Resources perspective, and one reusable copy button. No automatic sharing, clipboard reading, provider request or new contact storage. Existing private preparedness exclusions from ordinary export/backup remain intentional; user-defined name is not authentication or workspace ID. A nearby-address result is not a verified assigned address. Library record editing reuses existing form/selection contracts; richer typed phone/email fields, persistent address association and deliberate private contact export remain separate decisions. General item forms retain existing autosave until transactional redesign. Fresh browser validation, narrow-screen reflow and actual device clipboard qualification required. No provider deployment.

Superseded UX candidate `4c5bca5` integration run [47132392457](https://github.com/ruishinor/green-core/actions/runs/47132392457) reported four browser failures: all three task-planning profiles used an incorrectly nested locator, and WebKit preparedness search did not reach the expected mocked result. Correct relative task locator and isolate mocked provider from service-worker interception (as in location-search tests); preserve behavioral assertions. The fixture adjustment is a hypothesis pending fresh validation; no new runtime success is claimed.

## Owner clarification — municipality search, source dismissal and mainland maps

PR #149 merged at `cf0fb8aa810d17f25226a29b37bb3f1797677ec1` after required integrated 47100450800 and regional 47100450494 passed. The merged pack is the 9,208,660-byte mainland Kartverket overview (z3–9), not street-level or territorial coverage. DSB is the dated nationwide register of 555 public shelters. Reconcile both into #148, preserve opt-in download, attribution, exercise isolation, and cache verification. The integrated regional catalogue also retains sourceDate/credit for printable exports; raster export is newly adapted and requires validation. Source backdrop and native Escape dismiss to the underlying workspace; explicit Close returns to Settings; an active save cannot be dismissed. Municipality selection searches the separate local reviewed destination catalogue, blank/unmatched queries produce no suggestions, and selecting a result exposes only known links. Catalogue currently has three reviewed entries, not nationwide municipal information: no municipal directory exists in #149, and direct Brønnøysund retrieval failed DNS. Do not infer municipal sources from shelter addresses. The next audit must target the integrated verified revision, not the old preview.

## Second owner preview reconciliation — 3 December 2026

Preview `d86acc5500fc41509f591d90d14c36c13e53321c` READY; owner supplied new feedback after deployment. Exact baseline [CI 47017239236](https://github.com/ruishinor/green-core/actions/runs/47017239236) passed 200 integration, 238 browser, five skips, zero audit findings; regional 47017239284 and Kartverket 47017240892 passed. Main `b129085e2975bb003e3910babf8cc1eb3f75c47e` unchanged. PR #149 is a new parallel map/shelter candidate at `b860db6c3ef3adca0cc088a6872bf36e2e671d31`; App/i18n/map catalog overlap with #148. The [coordinated UX milestone](../07-design/coordinated-ux-milestone.md) now records GC-UX-201–210 from five screenshots and sampled two recordings. Candidate updates bc50390/f8d9012: task status cycle and cards, form spacing, preparedness address selection, return-to-settings and default task editor metadata; preserves advanced fields and four-state model. Actual form draft transaction redesign, personal reusable templates, persistent accessible ordering, nationwide municipal directory, remaining location forms and continuous offline cartography remain open. No local checkout/tests, no new provider deployment. Fresh exact-head validation and #149 reconciliation required.

## Integrated gate reconciliation — 3 December 2026

Observed main `b129085e2975bb003e3910babf8cc1eb3f75c47e`, PR [#148](https://github.com/ruishinor/green-core/pull/148) open at `8507ade72406c05adca6558809dac947516a79c9`, structurally mergeable but not yet eligible. [Earlier integrated run 47012815962](https://github.com/ruishinor/green-core/actions/runs/47012815962) at `5e9acec` completed with 228 browser passes, seven failures and five skips. Job 143934804858 logs identify three GeoJSON stale copy assertions (actual "Ingen elementer ble importert. Prøv igjen."), three obsolete six-item menu count assertions (now five), and one mobile Chromium save confirmation failure. Menu assertion and non-map editor anchoring were already changed in `31d6d48`; the present test-only correction aligns the GeoJSON assertion with the approved Norwegian wording and preserves zero writes on failure, retry, successful single import and reload assertions. Inspected adjacent import/export, archive, language, overview and persistence tests for the same stale terminology. No runtime or security contract change.

At `8507ade`, [regional 47015858057](https://github.com/ruishinor/green-core/actions/runs/47015858057) passed all three browser profiles, including positive offline Bergen HTML map/PNG decode, out-of-coverage fallback and record preservation. [Kartverket 47015857945](https://github.com/ruishinor/green-core/actions/runs/47015857945) passed; logs report ten prefix results, JSON, EPSG:4326 and CORS. This is a bounded live sample, not service capacity or full browser acceptance. [Integrated 47015857978](https://github.com/ruishinor/green-core/actions/runs/47015857978) had successful engineering, component, typecheck, integration, build and inventory steps; browser and audits had not concluded. Require fresh required validation after the test correction, inspect its rendered artifacts and reconcile any actual failures. Local execution unavailable; branch-protection detail endpoint returned 403, so no protection modification or bypass. No deployment authorized or requested.

## Continuation readback — 3 December 2026

Main remained `b129085e2975bb003e3910babf8cc1eb3f75c47e`; only #148 open. Head `5e9aceccbf673a5eb948209d49335c70c7ffd528` regional run [47012815969](https://github.com/ruishinor/green-core/actions/runs/47012815969) passed; integrated run [47012815962](https://github.com/ruishinor/green-core/actions/runs/47012815962) was in progress. Previous `ce60f49` integrated run [47011646387](https://github.com/ruishinor/green-core/actions/runs/47011646387) failed: 234 browser passed, five skipped, one mobile Chromium Save confirmation failure. Artifact 15675983628 downloaded and inspected: failed fields retained drafts; screenshot and trace show the click coordinates at the prior bottom-anchored editor header, and error content subsequently expanded the panel. Moving-target cancellation is a supported hypothesis, not independently reproduced; anchor the non-map editor at its top and retain failure/retry assertions. Captured 320px overview in both themes and mobile profiles showed the active Oversikt label breaking mid-word; adjust narrow navigation. The moved source entry leaves five personal menu items, so the six-item test oracle is stale.

Pushed `e10711d7ac79aebf76e3ab13cf76d29a0165f47f` for region-aware export: [regional runtime 47014791885](https://github.com/ruishinor/green-core/actions/runs/47014791885) passed the outside-coverage test; integrated [47014791896](https://github.com/ruishinor/green-core/actions/runs/47014791896) still running. Pushed `8ce882b321228f4c20f77e839a0d050dd8cbe268` for address-first suggestions, cancellation, coordinate alternative, source documentation and test definitions; [47015051083](https://github.com/ruishinor/green-core/actions/runs/47015051083) and [47015051079](https://github.com/ruishinor/green-core/actions/runs/47015051079) pending. Next candidate adds positive staged-region export with actual PNG decode, simpler contextual metadata, semantic statistics, narrow navigation, stable editor anchor and backup/layer affordances. Require fresh exact-head checks, new rendered review and verify post-merge. No local execution or Codex reconciliation: no mounted checkout and GitHub DNS still fails. No Vercel write.

## Latest live reconciliation — 3 December 2026

Observed protected main `b129085e2975bb003e3910babf8cc1eb3f75c47e`; #146 merged, #136 closed unmerged/superseded; sole open PR [#148](https://github.com/ruishinor/green-core/pull/148). Production remains `ea5b5ba5d1cc7e92da6c38535320c197ddd96fe8`, Vercel READY deployment `dpl_6h3hv9AvB4cosLQLmK7tCBNPt6x1`; provider metadata only, not a live functional smoke test. No deployment request.

Previous #148 head `8c248bcccbf71c582b993a550b42ade3513b6c88` passed [full hosted validation 46987484515](https://github.com/ruishinor/green-core/actions/runs/46987484515) and [regional runtime 46987484516](https://github.com/ruishinor/green-core/actions/runs/46987484516). Owner feedback required further changes. Atomic commit `ce60f49adabbfd2519ee667eceefc1771d9258fa` on the existing branch implements title-first editing, blue primary actions, compact routine storage control, rightmost settings, revised reset and zoom affordances, compact export row, separate task counts and removal of redundant visibility explanation. Readback confirmed branch head. [Regional runtime 47011646470](https://github.com/ruishinor/green-core/actions/runs/47011646470) succeeded; [application/docs 47011646387](https://github.com/ruishinor/green-core/actions/runs/47011646387) was running at observation, with typecheck, integration, build and inventory successful, browser tests running and audits not yet concluded. No local checkout or local execution in this session: requested Codex workspace unavailable and Git DNS failed. Earlier recorded local tests belong to their recorded revisions.

Remaining acceptance and decisions are recorded in [coordinated UX milestone](../07-design/coordinated-ux-milestone.md). Do not merge on partial CI or claim complete acceptance. Reconcile any parallel branch/local work; complete purpose-specific menu/source placement, bilingual terminology, address suggestions/coordinate alternative, region-aware HTML map export and contextual metadata; run exact-head checks and inspect actual rendered workflows before merge. Provider quota/release restrictions remain.

Observed 2026-12-02 (Norway local date). Verified canonical main before this documentation candidate: `d1b814e3b964192b81d42a8b71b93f34e5fc1d11`; PRs #28 and #29 merged. Reconcile live refs before resuming. This record does not claim to describe its own commit.

## Verified landed work

- Previous application-bearing main: `6d97563fc5c93deed05ff608f22845e7c1963d24`; post-merge [reference validation 46760505849](https://github.com/ruishinor/green-core/actions/runs/46760505849) succeeded.
- [PR #18](https://github.com/ruishinor/green-core/pull/18) merged at `caae45f9462b98ac698ec2ab6d4edb1e10f37275`; candidate [46766737033](https://github.com/ruishinor/green-core/actions/runs/46766737033) and post-merge [46766857117](https://github.com/ruishinor/green-core/actions/runs/46766857117) passed docs CI.
- [PR #19](https://github.com/ruishinor/green-core/pull/19) merged at `3ffd40c0ebd39d48020be911e815cd0d1fa84d46`; candidate [46767088761](https://github.com/ruishinor/green-core/actions/runs/46767088761) and post-merge [46767159164](https://github.com/ruishinor/green-core/actions/runs/46767159164) passed docs CI. These PRs changed engineering knowledge, tests and research, not application runtime.
- Twelve canonical skills, deterministic context planner, disabled runtime manifest and synthetic graph are present. Do not treat archive reports claiming PRs #21–24 merged as evidence.

## Candidate reconciliation

| PR | Candidate head | Observed validation / disposition |
| --- | --- | --- |
| [12](https://github.com/ruishinor/green-core/pull/12) | 135a5ae0319d8e4c7f5da0dc2f9d683acef836d3 | Merged 778a112e6e34f0c408687bc865c9a6e1cfe45df4; application 46768484853 (46 integration, 18 browser) and post-merge 46769411164 succeeded; docs 46769411170 succeeded. |
| [13](https://github.com/ruishinor/green-core/pull/13) | 1a0d2af0a2a67b6dacfeccb12bbc5ae798756a72 | Merged ab049c159849925007aaa51b773d2a2fead09cdf; equivalent candidate 46768792509 (47 integration, 21 browser) and final candidate 46769482998 succeeded; post-merge docs 46769799877 succeeded; application 46769800015 succeeded. |
| [14](https://github.com/ruishinor/green-core/pull/14) | de2e6e787e4594f1ad6550a56378c367c2143902 | Merged c3942f0cb6c850168478e9df9e2ca5fe368cc328; equivalent candidate 46768810740 (47 integration, 24 browser) and final candidate 46769860562 succeeded; post-merge docs 46769928808 succeeded; application 46769928844 succeeded. |
| [15](https://github.com/ruishinor/green-core/pull/15) | 8abc1c3f038aaedaf49d09fbab0a51d5b8cc9427 | Merged a043d35b87b5f7ca2e69535aa0062e7be356f0ec; integrated app 46769999592 passed; subsequent reconciliation changed only engineering docs/test files; fresh docs 46770894404 passed; post-merge docs 46770993725 passed; application 46770993785 succeeded. |
| [16](https://github.com/ruishinor/green-core/pull/16) | 1b54eaf3d7410049d018e13db39e9c00acb3e2b0 | Closed without merge; superseded by ordinary lock correction #26. Run 46768683633 failed moderate gate; experiment 46773646129 succeeded. |
| [17](https://github.com/ruishinor/green-core/pull/17) | 399ee17f4e551f45759eb952ecd1fefdda1d8061 | Merged da423e3fa16b1ae7c9f41a1b39d2230481084f24; combined app 46770078871 passed; subsequent reconciliation changed only engineering docs/test files; docs 46771034817 passed; post-merge application 46771099456 and docs 46771099530 succeeded. |

PRs 12–14 preserved feature patches and ancestry. For 13 and 14, verified identical trees to successful candidates before integration; exact final candidate application runs subsequently passed. Artifact 15552365325 matched SHA-256 `319787f2d07aea686c87829bd614c06fbe1393f418ddd5c21919569b055ff5a9`; actual tested virtual merge, earlier head and merged #14 share Git tree `47899b54f4852ac6125df28c7cde00189f99e0a8`. Four moderate development-tree audit entries remained. Mobile Chromium benchmark image shows a large white region obscuring the map editor; cause unqualified. This is a visual follow-up, not proof of a functional defect or physical-device acceptance. Dedicated Plan/Brief screenshots subsequently retrieved and inspected for PR #22; comprehensive visual acceptance remains open.

PR #20 merged at 88adef27f650b259cd14bec2b039622d7634444b; initial six deterministic tool tests passed in 46769146292; candidate docs 46770771276 and post-merge docs 46770825005 passed. All five original non-experimental app candidates are merged. PR #21 merged at `06cda8c4a77c20671a0bc4fc1805f45f18d9df3d` (checkpoint only); post-merge docs 46771276221 passed. The original experimental candidate #16 was later closed without merge; #26 is the normal dependency correction. New candidates below. Recheck live refs and exact outcomes before integrating. No operational release established.

## Current continuation candidates

- [PR #22](https://github.com/ruishinor/green-core/pull/22), head `c10259f89d1b0ff75f4fa56b98f5265af92463bd`: map inert outside Map view, focus exclusion/restoration browser assertions, Plan/editor/Brief screenshot capture. Application 46772511022 and docs 46772511066 passed. Artifact 15551194501 SHA-256 independently matched `7766e708e43c296a6c7002e7caea0556ad0da80129179dd6b56f6436ac00f654`; 24 browser tests passed. Merged `20978a0b68e70a60c309888a2db33b88b2c610b0`; tested virtual merge and canonical merge share tree `500a6fd9dba7238851ef225c1afb1c092ea6b96c`; post-merge docs 46773544496 passed. Nine perspective screenshots inspected; not physical-device acceptance.
- [PR #23](https://github.com/ruishinor/green-core/pull/23), original head `f8ad22d7abe8abb9bfc77d2cb8ded8fc43766859`: failed geometry creation retains finished payload in memory for retry/discard; blocks new drawing, perspective and archive actions while pending. Application 46772800134 and docs 46772800358 passed on original base. Reconciled with merged #22 at `84551814aba6e17b585abed78b26e5f04e55774c`, preserving both patches; combined application validation must succeed before merge. Not durable across reload. Reconciled again at `6e3176a19a0364d13d31aa171cacd2df9cf211da`; application 46783271915, docs 46783271971 and engineering 46783271911 succeeded. Merged at `0fddb5acdfdd5e72fa560635b0b3c9f1f161fb54`; merged tree matches tested candidate head. Post-merge application validation 46784079996, docs 46784079952 and engineering 46784079953 succeeded.
- PR #24 merged at `46c9bd88622b5290c57c3b06730f4e9a5d4dce27`; docs 46785256560 and engineering 46785256558 passed.
- Retrieved integrated artifact 15552517189 from run 46771099456. SHA-256 independently matched `6a1dc1237fb1735f73e36a21cc3c8b977f81e19c6f4c58e0439be3d66aaad44c`; revision file confirms `da423e3f`. Six integration test files, 50 tests passed; 24 browser tests passed across three profiles. Production audit zero entries; full-tree audit four moderate entries (glob, minimatch, workbox-build, vite-plugin-pwa). Inspect latest experiment separately.
- Inspected actual benchmark screenshots: mobile Chromium white obstruction persists when editor open; offline map not similarly obscured; WebKit editor does not show same white region. Root cause unknown. Need DOM/layout and focus/compositing evidence before a corrective CSS change. #22 adds perspective screenshots; no physical-device qualification.
- Archive recovery documentation updated on this candidate to distinguish the implemented interface from excluded browser-local drafts and unqualified shared/device recovery. Remaining product gates: identity/revocation and replica causality, offline/source rights and visibility, mobile visual and physical-device acceptance, integrated release qualification. Existing app is a reference slice, not an authorised pilot.

## Dependency experiment

[Failed run 46761537849](https://github.com/ruishinor/green-core/actions/runs/46761537849), job 143051125800: 15 browser tests passed, production audit zero findings, full-tree audit failed moderate gate. Downloaded artifact 15547988643 matched SHA-256 `70449d0f162198cb3698df8f1f567e3f517e2ea93e5d95801dcb693fc1e5db26`. Manifest requested glob 14.0.3/minimatch 11.0.8; lock retained glob 11.1.0/minimatch 10.2.6. Four moderate entries remained. Revised experimental workflow targets lock refresh and asserts intended versions before expensive testing; at that experimental stage no normal manifest/lock change had been made. Run 46768683633 completed: intended glob 14.0.3 and minimatch 11.0.8 actually resolved, 15 browser tests passed, production audit zero, full audit failed with three moderate entries from new glob advisory GHSA-qxr8-q827-836c. Artifact 15553667281 SHA-256 matched `ab38b63127f66c0aed36e447a89327268dece16b3bce8fb5e34361d789fc2692`. New isolated head `1b54eaf3d7410049d018e13db39e9c00acb3e2b0` qualifies glob 14.0.6 against integrated #22 base; run 46773646129 succeeded. The normal manifest and lock subsequently passed validation in PR #26.

## Governance and acceptance

Active ruleset [28481248](https://github.com/ruishinor/green-core/rules/28481248) requires PRs, strict up-to-date docs check, thread resolution and prohibits deletion/non-fast-forward on default branch. Application validation is not a required ruleset status; manually require actual successful application CI before app merges. Classic branch protection detail returned 403. No changes to protections. No operational data authorized; web deployment metadata is separate from operational acceptance. Physical-device, shared replica, identity/revocation, offline/source and release acceptance remain open.

## Engineering work packages

- E01 reconciliation: live refs and durable candidate snapshot; recheck after integration.
- E02 skill discovery: implemented; ordinary-task selection observed in this session, not independent agent evaluation.
- E03 upstream assets: selective prior adaptation retained; no new upstream imports.
- E04 pilot: resume-project, review-checklist and diagnose-bug applied to live branch reconciliation and artifact-backed dependency diagnosis; no comparative productivity claim.
- E05 fresh-agent evaluation: deterministic procedure in agents/README.md and CLI contract tests (six passed in 46769146292); independent agent test remains outstanding.
- E06 recurring errors: version assertion in experimental branch prevents testing the wrong dependency; revision-bound checkpoint distinguishes historical evidence from live status.
- E07 governance: ruleset retrieved; application check not enforced by ruleset; administrative change not performed.
- E08 synthetic graph: existing isolated SQLite experiment (five fictitious nodes, three edges; one-hop query) retained; no measured advantage over direct JSON/Markdown retrieval; no expansion justified.
- E09 runtime: manifest disabled; no independently qualified unattended runtime, host permissions, cost/privacy approval or operational AI.

## Earlier validated milestones (historical)

- GC-M0-R: [PR #7](https://github.com/ruishinor/green-core/pull/7) merged at a8bdb2b6; exact head d9b63b4 passed [reference intake](https://github.com/ruishinor/green-core/actions/runs/46744095280) and [docs CI](https://github.com/ruishinor/green-core/actions/runs/46744095366). Research reference slice is a development baseline, not a product release or acceptance of all research decisions.
- GC-M1: [PR #8](https://github.com/ruishinor/green-core/pull/8) merged at 376da79a; exact head fa05d458 passed [reference intake](https://github.com/ruishinor/green-core/actions/runs/46744799066) (7 probes, 41 integration tests, 12 browser tests, build and audit gates) and [docs CI](https://github.com/ruishinor/green-core/actions/runs/46744799070). Original tested base and merged #7 had zero file differences. Repeated local delete is idempotent, with undo regression coverage. This was an earlier checkpoint; see later revision-bound evidence above.
- Audit evidence: artifact 15538714340, SHA-256 197709d52e6fdea9ad05b047821b812447b55fbd76b01ff5ebc1357d2aa7e2bb independently matched; production audit 0 findings; full tree 4 moderate package entries, 0 high/critical. Dev-only vite-plugin-pwa -> workbox-build -> glob -> minimatch; three underlying advisories GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4. Do not force downgrade; qualify a compatible correction before external release.
- Research provenance and archived originals: [intake record](../02-research/intake-2026-12-01.md). Source fixture integrity established; external redistribution/attribution visibility and physical-device behaviour remain to qualify.

## Engineering reconciliation and outstanding qualification

PR #25 merged at `7d6c9db5849c6736a5b4322e4a5ad5c777b5c6df`.
[Engineering validation 46781838008](https://github.com/ruishinor/green-core/actions/runs/46781838008)
and [docs validation 46781837993](https://github.com/ruishinor/green-core/actions/runs/46781837993)
passed after merge. Twelve skills, 22 playbooks, synthetic CSV graph and
context router were verified present. The owner-supplied ProgressPal
lessons are adapted in the [transfer record](../08-assurance/lessons-learned.md).
See the [qualification register](../08-assurance/qualification-register.md)
for open acceptance and the [operations record](../09-operations/README.md)
for observed provider state. Do not infer operational readiness.

The isolated dependency qualification artifact 15554675054 was downloaded
and independently matched SHA-256
`c6852ba9177309a5dc5fe0d69e39e7d10076abedbeac51df1da0cbfb48de1b7b`.
The experimental manifest and lock Git blobs were reconstructed exactly
and proposed in [PR #26](https://github.com/ruishinor/green-core/pull/26).
The artifact reports 50 integration tests, 24 emulated browser tests,
and zero findings in production and full-tree audits for that experiment.
The combined candidate `3322627e5ee471ef7f4a846dc0f5f61fc87c88c6` passed application validation 46784147615 (50 integration and 27 browser tests, zero full-tree audit findings), documentation 46784147535 and engineering 46784147605. PR #26 merged at `7cfac4c35d5e84794a550463d3612f5160c33cdb`; the merged tree matches the tested head. The experimental workflow is superseded, not merged. Post-merge application validation 46785058490 passed; see the continuation evidence below.

## Latest continuation evidence

- The [post-merge application run 46785058490](https://github.com/ruishinor/green-core/actions/runs/46785058490)
  at `7cfac4c35d5e84794a550463d3612f5160c33cdb` passed.
  Downloaded artifact 15558687093 independently matched SHA-256
  `8b8b5bc7c037e2d1b225befc9ca0d72403c55f37d4c3c2bbfb172d17bfe53baf`.
  Seven component probes, 50 integration tests and 27 browser tests passed.
  Both dependency audit reports contained zero findings. The later main
  revision changed only engineering guidance and documentation; the
  application tree is unchanged. The ordinary audit severity threshold
  remains high; inspect actual reports rather than infer zero findings
  from a passing job. GC-Q13 is qualified at this revision, not forever.
- PR #16 is closed without merge; #26 superseded it. No experimental
  workflow is in main. The earlier engineering run 46783639059 failed
  document spelling validation, not the Python or Node checks. Current
  canonical engineering run 46785256558 passed all steps.
- Vercel alias `green-core-web.vercel.app` still points to READY
  production-target deployment `dpl_VSKZ5VrBd65vknYWmknUV5Kcdenp`,
  source `7d6c9db5849c6736a5b4322e4a5ad5c777b5c6df`.
  This is provider metadata, not a runtime smoke test. No promotion or
  protection change was performed. Do not create a share link or expose
  private data merely to establish a smoke test.

### Integrated and active candidates at observation

- [PR #27](https://github.com/ruishinor/green-core/pull/27)
  at `d0946ce37baaa65d73e330757239eddd49a96ae7` separates local data
  loading from map startup; gates capture and export on successful reads,
  preserves list and plan use without a map, and handles cache and
  persistence denial. Application 46785667568, docs 46785667699 and
  engineering 46785667734 passed. Independently checked artifact
  15560091619, SHA-256
  `392ebd8b98764bdc716cc75ec5f9cf90237d49bf1e71640420dc640b6b96d986`:
  50 integration and 33 browser tests, including six new failure
  scenarios; both audits zero. Merged `26600bbf5e965dd4f24aed01512dd12e8cb2e727`;
  tested virtual merge and canonical merge share tree
  `31f9d98f5eec990abfcdf01ec676853661d97669`. Post-merge docs 46786683183
  and engineering 46786683051 passed; application 46786682926 passed.
- [PR #28](https://github.com/ruishinor/green-core/pull/28)
  original `a93c89f2d946ca4ac6a1e573ff086e70f72b5bc8` validates
  operation results and full pull pages before applying them.
  Application 46785886825, docs 46785886809 and engineering 46785886798
  passed. Artifact 15559421661 digest independently matched
  `f8e76e1ee6317c2b62ad9e9ad10082c9cb8c1c1ee334d36327d8cee3c27b8936`:
  52 integration and 27 browser tests; both audits zero.
- [PR #29](https://github.com/ruishinor/green-core/pull/29)
  original `2c626244368b725068624aa8a7161aa518867a6d` adds focused and
  blurred editor screenshots, viewport, layout and hit-test evidence.
  Application 46786167332, docs 46786167254 and engineering 46786167255
  passed. Artifact 15559352541 digest independently matched
  `b2c69926cfc00ccc1242277162ec14543b60859ca39765dc862bad078f719f9a`.
  Mobile Chromium obstruction persists after blur; all three sampled
  upper map points hit the canvas, with unchanged viewport dimensions.
  No cause established. A non-interactive overlay or canvas rendering
  remains possible. No style correction attempted.
- Combined #28 with #29 and merged #27 at
  `a1915510b8804fdc66e208514aea91d979dec062`, preserving both original
  candidate commits and main ancestry. Added canvas capture, paint
  candidate inspection and editor-hidden comparison. Self-review
  corrected hidden editor restoration and bounded the optional canvas
  capture at `870846ab51944cfd2058cede2486ca330c7f4a45`. Combined application 46787168702 and
  engineering 46787168776 and docs 46787168768 passed.
  Both PRs merged at `d1b814e3b964192b81d42a8b71b93f34e5fc1d11`;
  GitHub confirms #29 merged without a separate merge. The candidate,
  virtual merge and canonical merge share tree
  `bbd72de10a88d7aa11ab090062aa419c5b3c6943`. Post-merge docs
  46788648419 and engineering 46788648366 passed; application
  46788648333 was running at observation. Combined artifact metadata
  lists 15558489723; its contents have not yet been inspected in this
  continuation.

PR #31 at `ba2d6a69e15691d96b5bcae2b270adef911788e3` passed application
46787380699, docs 46787380678 and engineering 46787380690 on its
original base. It adds a public build inventory, map digest gate,
source parser boundary tests and release policy. PR #30 at
`acb81fa3b7c574ad0f45cda2504a8111716f8dfe` passed docs 46787295711
and engineering 46787295974. Both candidates have disjoint changes
from each other and merged #28. Preserve their ancestry and require
fresh combined validation. Vercel status reported deployment rate
limiting; no provider build or promotion requested by this session.
Existing release and quota restrictions remain in effect.

Further work: inspect editor diagnostics; address other local mutation
failure paths (task creation acknowledgement, style, delete and undo);
qualify same-account replicas without losing ordered offline edits,
rejected-operation recovery, membership and revocation, offline update
and source integrity, and device acceptance. Existing actor-based
conflict detection does not distinguish devices using the same account.
Do not change that rule without qualifying ordered local edits and
concurrent replica behaviour together. Independent agent and host
qualification remain open; no operational release authorized.

## Consolidation baseline

On 2 December 2026, PR #31 merged at
`a66f68794d6b465fb8a178b37ce548de08f21dca`; its tree matches the
validated candidate `fd1b511a7413f634c4fa157bc6a8e66414af9170`.
Application 46788883281, engineering 46788883286 and docs 46788883231
passed. The integrated #28/#29 post-merge application 46788648333 passed.
PR #30's material documentation was incorporated into #31; live
reconciliation found no remaining open PR before this consolidation.

Owner approved a smaller active workflow and proportional testing:
ordinary Resume, Investigate, Implement, Verify and Ship entry points;
optional specialist tools, advisory editorial checks, targeted graph and
performance runs, scoped application validation and demonstrable revision
equivalence. No application runtime or data-store replacement. The
existing performance and diagnostic code remains available for explicit
runs. The mobile obstruction still needs a demonstrated correction.

The required `docs` status remains the merge control. It now depends on
both scope-aware reusable application and engineering workflows so moving
checks out of the documentation script does not silently drop prior
required coverage. Direct workflow dispatch remains available. The
application scope and gate shell branches were exercised against a
synthetic Git history and success, skip, failure and cancellation states.
Hosted workflow execution is a separate check. No ruleset change.

## Reconciled continuation — 2 December 2026

- PR #32 merged at `09547d029a516784ad06c8d0ddef678195f53fd1`.
  PR #33 closed without merge; its local mutation work was integrated by
  [PR #34](https://github.com/ruishinor/green-core/pull/34) at
  `00d1a4af5e05a3dc336d7cc203c69a6f5502197c`.
  Post-merge [46794215964](https://github.com/ruishinor/green-core/actions/runs/46794215964)
  passed. Artifact 15563052158 was digest-verified in the preceding
  continuation (54 integration, 33 browser tests, both audits zero).
  The prior white obstruction is absent in the sampled mobile browser
  screenshots; device acceptance remains open.
- [PR #35](https://github.com/ruishinor/green-core/pull/35) and
  [PR #36](https://github.com/ruishinor/green-core/pull/36) merged at
  `a28c20087d1c17e9a185087eea016f1d8e7f6d77`.
  [46796360935](https://github.com/ruishinor/green-core/actions/runs/46796360935)
  passed all five jobs; artifact 15564870314 was digest-verified in the
  preceding continuation (57 integration, 36 browser tests, both audits
  zero). Tested virtual merge and landed tree match exactly.
- [PR #37](https://github.com/ruishinor/green-core/pull/37) merged at
  `716c27a25fad3a4fbf2dd65c479b90fd19f84251`.
  [46797397594](https://github.com/ruishinor/green-core/actions/runs/46797397594)
  passed all five jobs. Tested virtual merge and landed tree match.
  The synthetic server test checks sequential role downgrade and removal
  with an existing authenticated session. No in-flight revocation or local
  cache erasure qualification. The non-required Vercel rate-limit status
  is separate from the successful required GitHub checks. Post-merge
  [46798225279](https://github.com/ruishinor/green-core/actions/runs/46798225279)
  was running at observation.
- Remaining: same-account replica causality (do not replace ordered-edit
  semantics without a compatible protocol), interrupted offline generation
  changes, source rights, physical-device acceptance and release review.
  No deployment requested; quota hold remains in force.


## Continuation reconciliation — 2 December 2026

- PR #38 was already merged at `7c52e75add67597b4973bf8ff63d0eca5ab964d7` when this continuation began; its post-merge [run 46799470803](https://github.com/ruishinor/green-core/actions/runs/46799470803) completed successfully.
- [PR #40](https://github.com/ruishinor/green-core/pull/40) passed all five GitHub jobs in [46800175133](https://github.com/ruishinor/green-core/actions/runs/46800175133) at `71bf933e0803f54b09889070b535dda69b474b35`; merged `e3e484a98714c94f06b0fbdf820bc4f33c12fc99`. Both commits point to tree `aebb7551ab3bd1dad94defb87cfd433a5b4fbe6b`. Provider status was quota-limited; no deployment requested. Post-merge run 46801181985 requires reconciliation.
- Candidates #39 (durable queue ordering and missing-cache generation), #41 (queued authorization), #42 (same-account replica and observed version) and #43 (320 CSS px task flow) are being combined preserving all candidate ancestry. The sole overlapping source README change consists of disjoint additions, both retained. See each PR for the original head, scope and test limitations. This integrated candidate requires fresh complete application and docs validation; it is not yet a merge or release claim.
- GC-Q10 negative evidence: [run 46800855763](https://github.com/ruishinor/green-core/actions/runs/46800855763) at `b1c6c289dc42abf8c6b490e9b552a6a251a29cc2` failed one of 62 integration tests (mixed-workspace archive error precedence). Its application aggregation and required docs job failed as designed. Current ruleset 28481248 requires strict up-to-date docs. The first failure was classified and corrected at `62e5e3cc2ed32224f80960c6709de96cea8da8c9` without weakening the archive rejection or test; no merge bypass attempted. Effective failure propagation observed; no separate intentionally failing merge request needed.
- Remaining: actual A-to-B worker deployment lifecycle, real device/native zoom, independent reviewer, source coverage and rights outside bounded fixture, account lifecycle/shared recovery, release qualification. Optional host/graph experiments remain conditional on demonstrated value. Do not equate synthetic tests or emulated browser success with operational acceptance.


## Further reconciliation — 2 December 2026

- Post-merge #40 [46801181985](https://github.com/ruishinor/green-core/actions/runs/46801181985) passed. #42, #41 and #43 merged at `5693660d2662897b1bb9772093105d4973270f8c`; #39 closed with its work retained by #42. Combined head `bdfe740cae50a1beb3c00a58495cdfcff321702c`, actual virtual merge `dd653863a98946c6b6ea8f1d16d3e8aab4ed4f20` and landed tree `66ffa06ceaf7438dca9ff0f3c0109cb988a14fe3` match. [46801391644](https://github.com/ruishinor/green-core/actions/runs/46801391644) and post-merge [46802437298](https://github.com/ruishinor/green-core/actions/runs/46802437298) passed (63 integration, 45 browser in each). GitHub artifact IDs 15566442680 and 15566697909; metadata/logs inspected, not independently downloaded. GC-Q10 current merge-gate failure propagation and recovery qualified; #42 initial failed application and required docs checks are negative evidence.
- [PR #45](https://github.com/ruishinor/green-core/pull/45) owner-only roster, role update and removal with RLS, column privilege and shared writer lock. [46802650519](https://github.com/ruishinor/green-core/actions/runs/46802650519) passed all five jobs, 64 integration and 45 browser. Virtual merge `42b068abcff3f502d6d755d34857515591f16588`, candidate `84756b594900022bcfc0e4e6a54f8169192bd816` and landed `577798c6c94a7826c54f91a0b0b6fb4fb5cc36b4` share tree `1b51c9058bc5f09962417a53ec07ed4e440c96f3`. Post-merge 46803435650 pending at this observation. Owner transfer/removal, verified account identity, cache erasure and real sharing not qualified.
- [PR #44](https://github.com/ruishinor/green-core/pull/44) initial [46801848617](https://github.com/ruishinor/green-core/actions/runs/46801848617) passed 63 integration, 47 browser and one deliberately skipped WebKit worker transition. Virtual merge `723d9e2c79a728ce9201b56f212604c61b517eef` and original candidate share tree `f0f74fd7845e07be72b498f37105d6fcdab434f4`. Reconciled head `f619cb399ea13e5221600feb71a3d6904d256bb3` retains the identical tree; subsequent run 46802890763 was pending before consolidation. Worker transition uses actual emitted shell/worker and synthetic B manifest with same JS/map, not two production builds.
- [PR #46](https://github.com/ruishinor/green-core/pull/46), `c769b676dec7f11712aa8bf27f10c06307de542a`, guards personal workspace network boundary and rehydrates authoritative rows behind the cursor on terminal outcomes. [PR #47](https://github.com/ruishinor/green-core/pull/47), `1c808b20fc30e1cfe8335344b6b8ed2f6fc2f349`, journals completed drawings with stable identity and retry. Standalone checks were pending at observation. Combined with #44 and landed #45; overlap is only disjoint archive documentation additions. Self-review corrected recovery scanning so one inaccessible journal cannot hide other records, and permits discard of memory-only geometry. Fresh integrated validation required. No unfinished-shape, cross-device, or browser-eviction recovery claim.
- Provider alias read back as READY production-target `dpl_56wbCC8wjBCHAegYm3Mbz6Hqve7y`, source `d1b814e3b964192b81d42a8b71b93f34e5fc1d11`. No provider write, promotion or runtime smoke; existing quota hold persists. Do not relabel the reference slice as an operational release.

## Integrated recovery and offline evidence — 2 December 2026

- PRs #44, #46 and #47 merged at `fce52fef3b7d169aaf956da6f4cfd7de01f92235`. [Combined run 46803736313](https://github.com/ruishinor/green-core/actions/runs/46803736313) passed all five jobs (67 integration tests, 47 browser tests, one deliberate WebKit worker skip). Actual virtual merge `5b8810b8ee109717a0f153aafb9812c6ffb331f0` and landed commit share tree `df67ee4cddc88720a8ab2ed2e36ef6a4f4974771`. Artifact 15567981744 reported SHA-256 `9058e7875ba53aac5a37e5bb14608d0b56385dd0e0eaaf135eaa0f11527e578b`; logs and metadata inspected, artifact not independently downloaded. [Post-merge run 46805475090](https://github.com/ruishinor/green-core/actions/runs/46805475090) was still running at observation. Earlier #45 post-merge run 46803435650 passed.
- New candidates: #48 CAP input boundary, #49 partial journal read recovery, #50 private HTTP cache boundary. Their original commits are all ancestors of the integrated #50 head `05d26db6b1ef8d22636e2650cdbc89c70d3a1e19`; [combined run 46806158990](https://github.com/ruishinor/green-core/actions/runs/46806158990) passed typecheck, integration and build steps but browser/audit and required aggregate checks remained incomplete at observation. #51 tests independently built A/B offline generations with a test-only marker; corrected head `72584fae5a1d704319cf7a4aa311c1c3fa260c3a` requires fresh validation. Concurrent #52 proposes disabling automatic Git deployments in the versioned Vercel configuration; provider effectiveness not observed. Reconcile live heads and preserve ancestry before integration.
- Remaining boundaries: account identity and lifecycle, shared recovery UX and cache isolation, independent review, device and WebKit acceptance, source rights/coverage outside the fixture, and operational release. No provider deployment requested or promotion performed by this continuation. Quota hold and release constraints remain.


## Integrated access, offline and source continuation — 2 December 2026

- Main `fabbec719e52e29f7c83871fec9ba8a8c99c4b63`: PRs #48, #49, #50, #51, #52, #54 and #55 are merged per live GitHub readback. [46807772831](https://github.com/ruishinor/green-core/actions/runs/46807772831) passed all five jobs; 74 integration, 47 browser, one deliberate WebKit worker skip, both audit steps passed. Actual checkout `0fcb6c510da607a1eee2975e41ceb9404e830811` and landed main share tree `670addc31e45fe396d516dac7f713bb17b602461`. Post-merge [46846729260](https://github.com/ruishinor/green-core/actions/runs/46846729260) was still running at observation.
- #56: [46808386587](https://github.com/ruishinor/green-core/actions/runs/46808386587) passed 74 integration and 48 browser tests, including the independently built worker-generation lifecycle in desktop/mobile Chromium and emulated WebKit. Actual tested tree `c48fd1d7e95e32925a9a663043ac319d3442f828` is unchanged at reconciled head `a0fdea279609a288b6e0e9150d8beec5e0419253`; refreshed required run 46846817324 was in progress. No real-device acceptance.
- #57 and #58 address malformed request errors, stale session replay after sign-out, and invitation case collisions. The forward-only migration intentionally fails rather than choosing among legacy conflicting rows. Combined head `6132d1ef44802db05213c8f2b3bfe8fd8e187698` retains both original commits; [46847355152](https://github.com/ruishinor/green-core/actions/runs/46847355152) passed integration/build steps, browser and aggregate outcomes pending at observation. #59 (`9ca5a42b18a483b0cacaf517c1e066d8a7a29924`) records matching DSB service-level NLOD 1.0 evidence; layer-specific terms and publication remain deferred. No new data acquired.
- These candidates are being consolidated with all ancestry preserved. Fresh complete hosted validation and exact current-base merge eligibility are required. No local execution or independent reviewer claimed. Remaining: account identity proof, shared recovery UI and local account partition/erasure, physical-device and assistive technology acceptance, source coverage/rights beyond fixtures, independent review and operational release. No provider build requested; quota hold persists.

## Integrated milestone readback — 2 December 2026

- PRs #56, #57, #58 and #59 merged at `ae4045499211008f27f8210773478e8ff92c6bc0`; all four closed as merged in GitHub readback. Candidate `fcf5de1b4dbb8f1cb65668db5733c889a2b8d108`, tested virtual merge `e9f9d7ef7df1c117dfe0cbb301d66652ed7624ae` and landed main share tree `1f9dc19944d45e318f15b6cfc734b7f725407375`. [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed all five jobs, 77 integration and 48 browser tests, both audit steps passed. Artifact 15588810285 metadata reports SHA-256 `c0efdc9cba30a9e00142f4ab6c1f93c13f3330fd72d3dc4fccd10dda1cacf821`; logs and metadata read, not independently downloaded. [Post-merge 46850528847](https://github.com/ruishinor/green-core/actions/runs/46850528847) was in progress at observation.
- The earlier [46846817324](https://github.com/ruishinor/green-core/actions/runs/46846817324) failed WebKit B offline basemap readiness. The integrated run passed the final assertion, but its WebKit B-before-offline diagnostic showed an empty basemap cache and downloading status; B-offline subsequently showed the expected digest. The passing test cannot establish uninterrupted retained cache or exclude an in-flight online repair. Next: tighten the isolated origin to deny basemap network access after A is ready and verify cache/worker state and retained task without repair. Do not attribute the cause to WebKit or application code without reproduction.
- Bounded invitation renewal, case-insensitive identity, malformed request handling and stale signed-out session rejection are validated on the synthetic reference server. Legacy case collisions intentionally block the migration; verified identity, live accounts, shared recovery and local account isolation remain unqualified. DSB service-level licence evidence is not layer-specific publication clearance. No provider deployment requested; hold and release gates remain.

## Focused mobile Chromium worker-transition reconciliation — 2 December 2026

- Original [46806158990](https://github.com/ruishinor/green-core/actions/runs/46806158990) and later main [46846729260](https://github.com/ruishinor/green-core/actions/runs/46846729260) failed the mobile Chromium A-to-B assertion after reopening a client: B expected, A observed. The earlier harness repeatedly reloaded a potentially A-controlled page. That can keep the old worker's client set nonempty and prevent normal waiting activation. This is a supported test-lifecycle hypothesis, not a proven browser-internal root cause. The merged harness closes each unsuccessful probe, then opens a fresh probe; the A-before-close, B-offline, basemap readiness and retained-task assertions remain. No forced skipWaiting, automatic application reload or production runtime change was introduced for this correction.
- [46846817324](https://github.com/ruishinor/green-core/actions/runs/46846817324) passed mobile Chromium but failed emulated WebKit at the separate offline basemap readiness assertion. Do not conflate this with A remaining active. The later integrated [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed all five jobs, 77 integration tests and 48 browser tests with no skipped worker exercise. Worker transition durations: desktop Chromium 10.5 s, mobile Chromium 11.9 s, mobile WebKit 8.8 s. Chromium snapshots show the unchanged expected 4,623,647-byte map and matching SHA-256 before and after the transition, B active and B offline ready. WebKit's B-before-offline snapshot showed an empty map cache and downloading state, but B-offline showed matching bytes and readiness. This positive run does not establish that the intermittent WebKit cache failure has been eliminated.
- Actual tested virtual merge `e9f9d7ef7df1c117dfe0cbb301d66652ed7624ae`, combined head `fcf5de1b4dbb8f1cb65668db5733c889a2b8d108` and canonical main `ae4045499211008f27f8210773478e8ff92c6bc0` share tree `1f9dc19944d45e318f15b6cfc734b7f725407375`. Artifact 15588810285 reported SHA-256 `c0efdc9cba30a9e00142f4ab6c1f93c13f3330fd72d3dc4fccd10dda1cacf821`; logs and Git trees inspected, artifact not independently downloaded. Post-merge [46850528847](https://github.com/ruishinor/green-core/actions/runs/46850528847) status at observation: in_progress. PR #56 merged through the combined candidate. The prior Chromium failure is addressed at the test harness boundary with positive exact-tree evidence; no claim of universal repeatability or physical-device qualification. No new runtime change or deployment requested in this focused continuation.

## Immediate core product milestone — 2 December 2026

Owner requires nationwide mapping and P0–P4 execution now. Canonical
priority and acceptance plan: [product milestones](product-milestones.md).
- #62 merged c1f0f96666f48c95fd9ff4a9a5e53829b6afdbc2; 46852102104
  passed all five jobs, 48 browser tests; 46857127518 post-merge passed.
- #64 merged 0d69f52d4b69e1bef47edcdd2fd763d2bc210279; 46857191025
  passed all five jobs, 48 browser tests; post-merge 46858842829 passed.
- #65 integrated #66 and #67 at 1e85beedee07c9fb3feee5e21484e5e951da364c.
  Tested head 2f6b0304206372870ac66deb5c6813a44c8ec8eb and virtual merge
  9a9475289d3b389db7bf46810bd51fa50db3cc4f have identical tree
  07a4eaeaf1639a837aa82528da2de535e5708b53. Run 46858957857 passed all five
  jobs; post-merge 46869490006 pending at observation.
- #69 initial typecheck corrected; 46860155676 passed at
  3dd22bb3e72bcf6f8a613279ebee7315ab098c1c/tree 05f69042fbc769583d99b7d0fca50dd0444fa9d8.
  Reconciled head 47422fc98f0bcb01b34dee7cd0a67f9a755f0a01 retains exact
  tree and current main ancestry; 46869622727 pending. Require fresh checks.
- #68 run 46858752605 failed three geographic workflow exercises at
  exact accessible name Type on the filter select; 69 browser tests passed.
  Inspect and correct the label association; keep the filter assertion.
- Kartverket WMTS documentation and display-use terms reviewed in
  GC-SRC-005; live service sample retrieval blocked by environment.
  No copied tiles or new dataset; no production release authorization.


## Personal workflow and documentation reconciliation — 2 December 2026

Evidence cut: main `8738b45e91ffba87b5b3e41cab9125573ea81ce2`. Live GitHub readback confirms the following merges. Earlier candidate and pending statements remain historical observations.

- [#83](https://github.com/ruishinor/green-core/pull/83) merged at `8bd7d99f3116b732f6a78b68fe704e0f753fb710`; [46879369067](https://github.com/ruishinor/green-core/actions/runs/46879369067) passed the required docs and engineering checks with application intake correctly skipped for documentation scope.
- [#79](https://github.com/ruishinor/green-core/pull/79) and [#82](https://github.com/ruishinor/green-core/pull/82) merged at `48d5674a991ca0aead09fc7ddc2f78e69085ce4e`. [46879696618](https://github.com/ruishinor/green-core/actions/runs/46879696618) passed all five jobs on #82 head `bb52e739afc17b37d845140e01ae9fa6c54ff4cd`; runner checkout `9ece5f2bfe0dcacda260aad7fb3ab0efbd7ba19c`, 87 integration and 90 browser passes. Personal task relationships, priority, deadlines and acyclic prerequisites landed; shared contract remains separately gated.
- [#80](https://github.com/ruishinor/green-core/pull/80) and [#81](https://github.com/ruishinor/green-core/pull/81) merged at the evidence-cut revision. [46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128) passed all five jobs on #80 head `8189ff29bab7e0ee1e3e3b39c17bd8d7fc21384a`; runner checkout `e1cb4ede8eb5749317a1c2e2cca467b2ce556221`, 91 integration and 96 browser passes, both audit steps successful. GeoJSON preview and atomic import, settings, FAQ and UI appearance landed. Full language parity, basemap palette, remaining interchange formats and physical-device workflow are not accepted.
- #62 post-merge [46857127518](https://github.com/ruishinor/green-core/actions/runs/46857127518) success confirmed; the qualification register now distinguishes the bounded network-denied emulated A/B exercise from unresolved real-device and regional retention.
- Read job metadata and selected logs directly. No independent artifact download, tested-tree equality assertion, fresh application execution or post-merge run for #80 established by this documentation continuation. Pending PRs are not accepted. Continue current-head integration, actual device and owner acceptance, and shared privacy/recovery qualification under the existing roadmap. Production alias has not been independently reread here; no deployment or promotion requested.

### Exact-tree verification and parallel-candidate disposition

The preceding reconciliation did not independently establish tree equality.
Subsequent GitHub readback confirmed the actual runner checkouts:
- #82: `9ece5f2bfe0dcacda260aad7fb3ab0efbd7ba19c` and landed
  `48d5674a991ca0aead09fc7ddc2f78e69085ce4e` share tree
  `13bf70367e6e688918e3e32ab97f93cbdcf1f081`; post-merge
  [46881541854](https://github.com/ruishinor/green-core/actions/runs/46881541854) passed.
- #80: `e1cb4ede8eb5749317a1c2e2cca467b2ce556221` and landed
  `8738b45e91ffba87b5b3e41cab9125573ea81ce2` share tree
  `54b3c7351a9495524a826b20225ac56519e826f7`. Full dependency audit
  reports zero findings. Artifact digest reported by CI: SHA-256
  `85a4f8a82c4fb5d0f2f0105914bc2b8a31d8b0cb612eeffb7b5699554163e1cb`.
  Logs and trees inspected; artifact not independently downloaded.
  Post-merge [46884106630](https://github.com/ruishinor/green-core/actions/runs/46884106630)
  was in progress at observation.
- Parallel candidates overlap: #102/#104 waypoints, #105/#107 activity
  templates and household checklist, #95/#109 map palette, #72/#76/#87/#96/#100
  information/visibility, #85/#86/#90/#93/#99/#101/#103 interaction/recovery.
  Compare exact paths and contracts before integration; do not count duplicate
  implementations as multiple deliverables. #89 native migration exercise
  [46882813609](https://github.com/ruishinor/green-core/actions/runs/46882813609)
  passed on an earlier base; its branch subsequently advanced. #108 live
  production readback candidate 46884483397 failed at observation. Inspect
  the first failure before retry; no live smoke claim. P4 #94/#97/#113,
  storage #112, location #110, M2 #98/#106/#111/#115 and M4 #114 are candidates,
  not landed evidence. Reconcile live state rather than treating this list
  as a competing backlog.
- Concurrent documentation PR #116 landed at
  `b958331378718def7bcb6ab3a3393c2ad4362b4c`. Retain its orientation,
  handbook, roadmap and Q12 updates. The overlapping #117 candidate is
  reconciled to retain only additional evidence and archive-format corrections.
  No release, physical-device acceptance, new source or provider write.


## Release reconciliation — 2 December 2026, 14:52 CET evidence cut

- Live main `363d67b180a98913c58bcb15ea653bc5fe219341`; #121 directly confirmed merged. Its candidate [46885769759](https://github.com/ruishinor/green-core/actions/runs/46885769759) passed docs, scope, engineering and application aggregate; reference intake correctly skipped. This does not establish fresh full application validation. Post-merge application run [46884106630](https://github.com/ruishinor/green-core/actions/runs/46884106630) for earlier #80 completed with scope, engineering and reference-intake success, application and docs failure. Application job 143477935209 has no recorded steps; log retrieval returned 404 BlobNotFound. The connector's commit-run query filters PR events; no current-main post-merge result established.
- Provider readback: `green-core-web.vercel.app` still maps to READY production deployment `dpl_HbrXPT9rZddAqWj7n9R72exyZrpX`, Git SHA `ae4045499211008f27f8210773478e8ff92c6bc0`. Main is 74 commits ahead, zero behind, 66 changed files reported by GitHub compare. Live HTTP/browser smoke not established; local DNS cannot resolve github.com. No provider write; quota hold and release policy retained.
- Open PR inventory: 58 at observation, including overlapping/stacked candidates; 22 selected current heads inspected for workflow status (not full diff/CI review of every PR). All 22 have failed Documentation CI. #75 separately has successful Kartverket source qualification, not a passed aggregate gate. #106 has a prior observed browser failure; do not conflate it with jobs lacking execution records.
- Representative exact current heads and failed runs:

| PR | Head | Run / disposition |
| --- | --- | --- |
| [#127](https://github.com/ruishinor/green-core/pull/127) | c89015ef882583ff376f7e6f3f2ac185a3ececd3 | 46892257718; private workspace integration, blocked |
| [#141](https://github.com/ruishinor/green-core/pull/141) | a5f578ba530d1e5df6c5dfde31c12407ce61b25b | 46894477725; geometry/coordination, blocked |
| [#138](https://github.com/ruishinor/green-core/pull/138) | 0594180d6a8414e057c5d9bedcc86b8911e4d03b | 46894868894; stacked visibility/readback, draft |
| [#137](https://github.com/ruishinor/green-core/pull/137) | c3c882d14f2715a8a75efbb8d90f3ef1e35bbac5 | 46895486338 and 46895486505 failed; no acquired package evidence |
| [#139](https://github.com/ruishinor/green-core/pull/139) | 558ca0bff80444f5841d7416ba9748e60a2e83c5 | 46891647467; recovery chooser, blocked |
| [#126](https://github.com/ruishinor/green-core/pull/126) | 424c9ee35d5d143d5e49c5606ffaef396b6fc814 | 46891186952; external awareness, blocked |
| [#140](https://github.com/ruishinor/green-core/pull/140) | f4f8c2bb34661891ca55cb168a8432a7299763ca | 46892128747; worker diagnostic, blocked |
| [#122](https://github.com/ruishinor/green-core/pull/122) | bdd15e53b7b9ca71b60f3a771c1582fa71bec825 | 46892802367; independent docs, blocked |

- Targeted reruns requested and completed for #122 and #141 without changing candidate revisions. Both again have four failed jobs and skipped reference-intake; #122 scope job 143512173093 returned zero steps; #141 scope job 143512193842 log returned 404 BlobNotFound. Earlier #141 scope job 143507046826 also had zero steps and missing log; regional sample job 143510599980 log missing. Evidence supports a common execution/evidence-availability blocker, not a proven runner allocation, billing or GitHub service root cause. No speculative workflow changes, bypass, merge or production promotion.
- Next: restore a working qualified execution path (inspect Actions settings, runner entitlement and provider incident evidence with authorized owner access if necessary; or use isolated approved checkout and existing runbook without substituting local results for required CI). Stop repetitive identical retries until conditions change. Reconcile the overlapping #127/#136/#138/#141 geometry and personal stacks; #124/#137 regional source acquisition; #106/#125/#139 pilot recovery and authority; #126 P4; #88/#92/#84 portable brief, interchange and localization; #140 worker test and #108 production readback. Preserve independent branches, check exact current heads and base, then run actual gates and read back post-merge before releasing a coherent significant milestone. Physical-device, source rights, shared pilot and live release acceptance remain open. No claim of full review of all 58 PRs or complete milestone clearance.


## Execution recovery after owner visibility change — 2 December 2026

Owner reports GitHub Actions usage exhaustion and changed repository visibility. GitHub repository metadata independently confirms public visibility. Subsequent reruns executed normally; the prior no-step failure pattern is no longer observed on these runs. Billing ledger itself not inspected. Keep credentials, real data and protected logs out of all refs and public artifacts. Earlier secret scan is stale; public access is not equivalent to an open-source licence or permission to redistribute third-party material.

- #122 merged at `1a7031a1c99b358dccab739d5b7f6df4840bfb09` after [46892802367](https://github.com/ruishinor/green-core/actions/runs/46892802367) passed scope, engineering, application aggregate and docs with reference intake correctly skipped. Actual docs log confirms link check and both success predicates; compare against tested head bdd15e53b7b9ca71b60f3a771c1582fa71bec825 reports no file difference. Handbook procedure not independently executed on Windows or local Linux. #142 original 46896373113 also passed after rerun; new current-base documentation candidate requires fresh checks.
- [46895486505](https://github.com/ruishinor/green-core/actions/runs/46895486505) succeeded on #137 head c3c882d14f2715a8a75efbb8d90f3ef1e35bbac5. Source cutouts: mainland overview 52,728,043 bytes z0–8; Svalbard overview 1,052,223 bytes z0–8; Jan Mayen overview 226,947 bytes z0–8; Bergen detail 3,721,423 bytes z0–14. Artifact [15615658379](https://github.com/ruishinor/green-core/actions/runs/46895486505/artifacts/15615658379), 57,735,427 bytes; reported ZIP SHA-256 311d6dabde4ebf409cd081fd9ef83e435e037f020395f8f87f041799480c811a. Logs and artifact metadata inspected, actual ZIP not independently downloaded. Acquisition is now demonstrated in hosted staging; source rights, actual renderer/coverage and physical-device readiness, runtime installation and release remain unqualified. No map package added to public application.
- #141 original rerun 46894477725 failed at typecheck: apps/web/src/main.tsx(42,53) TS2339 persisted on Event. Corrected candidate 5cc36249abe24e5a390edc28a078c0f41520172e uses WindowEventMap via window.addEventListener, retains bfcache reload and lease release. Require new hosted validation, no test bypass. #127 latest head 18513167ff54f4a93b2495162b81c2b2e68b0c19, #140, #126, #124 were running browser suites at observation. Local git DNS still fails. Preserve other candidates, reconcile current base and avoid counting overlapping work twice.
- Production policy unchanged: GitHub visibility/usage recovery does not lift separate Vercel quota hold or qualify production. No deployment requested.

## Validated offline and community reference milestones — 2 December 2026

- Offline integrity: #137 merged at `02ad5646443432769acc409cc1131eaaef5e6243` with #124 and #140; exact tested virtual merge and landed tree `4b95487640adaf931387217f2236715f9d8988f2`. [46901589860](https://github.com/ruishinor/green-core/actions/runs/46901589860) passed 96 integration and 96 browser tests; post-merge [46904702556](https://github.com/ruishinor/green-core/actions/runs/46904702556) passed all five jobs. [46901589762](https://github.com/ruishinor/green-core/actions/runs/46901589762) passed public metadata-only acquisition. No selectable regional map installation or coverage qualification.
- Community reference: #106 landed `d63a4087e30c3619ab5b0466ea132fa0c46330d8`; #125/#139/#128/#132/#111/#115/#98/#120 independently confirmed merged. Exact tested virtual merge c8b3a4645f1a7b12ba63054a30230edc5edaf3c1 and landed tree `8df288a6ff522a219da36404a7c8f27e8894b88f`. [46905838612](https://github.com/ruishinor/green-core/actions/runs/46905838612) passed 114 integration and 99 browser tests; [46905838678](https://github.com/ruishinor/green-core/actions/runs/46905838678) disposable restore passed. Post-merge 46908081566 pending at observation. No real pilot, retention policy, physical-device or production server clearance.
- #127 failed 8 browser assertions on 46895995186 (106 integration, 140 browser passed). Native-select values disambiguated; artifact 15616432391 independently SHA-256 verified, mobile traces support MapLibre double-tap timing collision. Separate deliberate touches without disabling zoom. Current #141 contains exact #127 corrected ancestry; integrated application gate still pending.
- P4 #126 original 46891186952 passed 115 integration/102 browser. Reconciled 46904883858 passed 120 integration/101 browser with one failed explicit-save navigation. Artifact 15618796033 independently SHA-256 matched `3c9c8392b62f0b823764f1a72ba97e2b6a8307a08f8a51c88adcb24b6dd8660d`; screenshots and trace show map-ready insertion displacing Plan action while pressed. Corrective 01407260dcb929a5c99d6f689428850bcddcdeca keeps map button mounted, disabled until ready; adds delayed-basemap position and navigation regression. Reconcile with new M2 main before merge; no test result claimed for correction yet.
- Vercel hold unchanged; no provider mutation or release. Preserve parallel branches, don't count ancestry alone as feature equivalence without reviewing conflict resolutions.

### Combined personal and civilian acceptance candidate

Reconciled the current #127 branch with #141 and the offline milestone at
`02ad5646443432769acc409cc1131eaaef5e6243`. The combined editor keeps one
staged drag/tap flow with keyboard selection, undo, cancellation and explicit
atomic save. Point coordinates use their labelled latitude and longitude form,
and lines and areas share the shape form. Cross-tab draft discovery and
exercise-scoped recovery coexist. Named waypoints, versioned archives, private
preparedness and isolated exercise planning remain in scope. Shared assignments,
actual participant data and operational use remain gated.

The remaining combined personal candidate includes #127 and #126 ancestry.
It keeps the manual source directory available in the personal workspace, with
explicit local note creation in both languages and generic scheduler and cache
contracts exercised using fixtures. Live source polling remains unwired.
[Restored geometry CI](https://github.com/ruishinor/green-core/actions/runs/46900366757)
and [restored P4 CI](https://github.com/ruishinor/green-core/actions/runs/46904883858)
exposed overlapping test selectors, repeated map taps recognized as zoom,
duplicate accessible field names and an empty-list button that moved when the
map became ready. The tests continue to check geometry identity and writes,
the actual zoom control, offline recovery, and the disabled transfer controls
in exercise mode. Record final hosted and release outcomes on the PR.

### Integrated personal workspace and external awareness

#141, including the current #127 and #126 heads, landed at
`f0d52ad4bc5ef4285e6bdcff0ab8d45a4536cfbe`. GitHub records all three PRs
as merged. The candidate head `bd868cb536f683ffa00cf8858c182931d92669f9`,
the [hosted runner checkout](https://github.com/ruishinor/green-core/actions/runs/46908648825)
`1b9af5d83b6219d884e8c75ec6f7cf6299368e6c`, and the landed commit share
tree `67ec8654606e68ce21bc9cca25f542b5746ac0a3`. The candidate passed
188 integration and 214 browser tests, with two intentional mobile skips
of the desktop-mouse polygon test. Both dependency audits succeeded,
with zero findings in the full-tree report. The publication inventory
contains the pinned offline fixture. The separate
[main validation](https://github.com/ruishinor/green-core/actions/runs/46913081110)
was running at this evidence cut. These checks support the emulated and
disposable-reference workflows. Real-device acceptance, live source feeds
and authorization to operate the shared pilot remain separate.

The [public readback](https://github.com/ruishinor/green-core/actions/runs/46907125404)
passed against the currently deployed revision `ae4045499211008f27f8210773478e8ff92c6bc0`.
Its public task and offline restart passed in both browser profiles.
The established Vercel hold remains in force.


## Current-main and release reconciliation — 2 December 2026

Evidence cut: canonical main `d87181faef00d2f9450a84866241fba96b9d9c34`; GitHub reports public repository visibility. Owner identifies Actions usage exhaustion as prior blocker; billing ledger not inspected. Restored execution directly observed.

- #137, #106, #141 and #108 independently confirmed merged at 02ad564, d63a408, f0d52ad and d87181f respectively. Offline [46904702556](https://github.com/ruishinor/green-core/actions/runs/46904702556), community [46908081566](https://github.com/ruishinor/green-core/actions/runs/46908081566) and integrated [46913081110](https://github.com/ruishinor/green-core/actions/runs/46913081110) post-merge workflows all five jobs successful. Disposable [restore 46905838678](https://github.com/ruishinor/green-core/actions/runs/46905838678) and prior production [readback 46907125404](https://github.com/ruishinor/green-core/actions/runs/46907125404) jobs successful. Test counts and exact tree identities above are recorded candidate evidence, not newly recounted. The comparison f0d52ad..d87181f lists only .github/workflows/production-readback.yml, docs/09-operations/README.md and this checkpoint; application inputs unchanged. Current main [46913709586](https://github.com/ruishinor/green-core/actions/runs/46913709586) passed scope, engineering, application aggregate and docs; reference intake skipped by scope.
- Closed #129, #130, #131 and #134 as stale stacked PRs after exact-head comparison against d87181f reported zero ahead and no unique files, with explanatory PR body updates. Head identities respectively 1f40a8afbfd2b295cb95e12662dd764ead3a5c48, 4ce684dd697f12761ba5adf1d45691d2fea6be89, 171c0287e65803509934973f65e95039b72c65fe, 2b3bfb6e10c8e58bc8bd59440da388109271e898. This is ancestry reconciliation, not a new merge or proof of acceptance; branches retained.
- Nine remaining implementation PRs at observation: #138, #136, #135, #95, #88, #76, #75, #72, #71. All diverged from main; avoid wholesale integration of old overlapping implementations. #135 has a six-file original shelter staging/source/engineering delta, old failed run [46890807377](https://github.com/ruishinor/green-core/actions/runs/46890807377) with no recorded steps. Requested failed-job rerun after public visibility recovery; engineering and scope succeeded, reference intake running at observation. Require exact current-base candidate and required gates before merge. No live shelter acquisition or publication.
- Provider alias directly resolved to READY dpl_HbrXPT9rZddAqWj7n9R72exyZrpX, Git SHA ae4045499211008f27f8210773478e8ff92c6bc0. Main is 263 commits ahead and zero behind (209 changed files in GitHub compare). No new provider write: active quota hold, consumed one-time exception and release policy remain in force. No fresh browser execution in this reconciliation; use recorded hosted readback only for the deployed revision.
- Next: reconcile unique deltas of the nine branches against current implementation (especially #135/#138 source and consent, #136 geometry, #95 palette, #88 brief, #71/#72/#75/#76 map and information). Do not treat ancestry alone as behavioural equivalence. Physical-device acceptance, qualified runtime regional package selection/retention, live source polling and actual shared pilot authorization remain separate. Public visibility does not imply credential clearance or redistribution rights. Verify provider eligibility and significant-release gates after hold; never bypass quota or publish unqualified data.


## Remaining branch reconciliation — 2 December 2026

Base `ad3948e91350acf92e23c50b8044619e2c6ce080` includes merged #144 (required [46922589288](https://github.com/ruishinor/green-core/actions/runs/46922589288) passed, intake skipped for docs). Latest separately authorized production `98175969` is recorded in operations README; no provider writes in this workstream. Fresh live acceptance remains separate.

- #135 six-path shelter staging delta was tested at `8f3051f5d09ee1d95c56aeb197aac4356dd0cd9d`: [46921484547](https://github.com/ruishinor/green-core/actions/runs/46921484547) passed all five jobs. After #144 GitHub rejected merge (required `docs` expected); refreshed base at `e60d6cc895cefccd40dcce36f6d6edd3ced955f1` preserves six blobs. No shelter data publication. Do not reuse the old gate as the new merge check.
- #88 `ce05f44d3f5b74d06d37a2434aa7ca0116bf4c30`: separate optional verified local-map print export, retains diagram, committed data and personal-only transfer rules. #138 `a5969d410c6d491468867c5a533e2704e210d93b`: stored WGS84/UTM readback, explicit nearby-address query and independently gated shelter layer, preserves existing editing and visibility. #75 `997dd75b1fafb104103488823cbb70134aab2c8a` retains #71 ancestry, explicit online display and address/place search, fixed local default, source-specific attribution, no exercise network lookup. Transferred #136 offline-region focus/recheck, cache-loss test, mock route isolation and additional bounded source probes. Actual regional runtime acquisition beyond the pinned Lillestrøm fixture remains open.
- #72 and #76 closed as superseded, not merged: current main contains the original local-information, geographic-task, brief-download and brief-export tests and equivalent authored visibility test, with additional geographic information/provenance coverage. Branches preserved; inherited map/search delta is tracked in #75. #136 newer staged graphical editor and coordinate guard on main retain point/line/area edits, drag, undo, cancellation, atomic rejection/retry and offline durability; remaining offline-region and provider test/probe delta explicitly transferred. Retain #136 until consolidated acceptance, not ancestry alone. #71 retained until integrated #75 accepted.
- To prevent serial base invalidation and repeated whole-suite tests, consolidated the four refreshed heads into commit `9ab01e535802e8c336e0ad5e66a1b0d813af7c15`, with exact 39-file scope. All nonoverlapping files copied by blob identity, five overlapping files merged from their base-relative hunks. The two App conflicts explicitly preserve both coverage and shelter status/attribution; source and design appendices retained. A subsequent probe commit `53234a80e4f985f0c257450a5c2d930f6c8ad1bd` adds one fixed public nearby query with the exact candidate filter, CORS, response bounds and distance schema; no raw records retained. Existing provider probe workflow runs on relevant PR changes. Prior sample run 46871393137 covered four city tiles and text search, not this point-search endpoint. Require successful fresh source probe and full hosted application/engineering/docs gates before merging. Earlier WebKit synthetic routing failures are not presumed resolved by harness isolation; keep worker lifecycle/offline-region tests active. Fresh local checkout unavailable (DNS failure); static reconciliation is not executed validation. Physical print, actual devices, broader map coverage, shelter publication/rights and shared-pilot authorization remain separate. No Vercel release request.


### Source and test reconciliation — 2 December 2026

- [Main CI 46924440278](https://github.com/ruishinor/green-core/actions/runs/46924440278) passed on `ad3948e9` (application aggregate, scope, engineering and docs; intake correctly skipped for documentation-only changes). #88 [46925126861](https://github.com/ruishinor/green-core/actions/runs/46925126861) passed all five jobs on `ce05f44d`; do not independently merge an overlapping branch and invalidate #145.
- #138 [46925944043](https://github.com/ruishinor/green-core/actions/runs/46925944043) passed 195 integration tests; browser result 216 passed, one failed, two skipped. Downloaded exact evidence artifact 15634035716 and inspected WebKit trace/error context: the stored-point test received the actual Geonorge HTTP 200 response (16-byte empty address result) rather than the mocked response. The UI correctly displayed no nearby addresses; UTM/copy assertions had passed. The same test blob was present on #145. Apply established provider-test isolation (`serviceWorkers: "block"`, context-level route and exact path assertions) to that test, assert interception count before result, and retain separate real worker/cache suites. This is an evidence-supported harness correction; not a claim of repaired runtime or successful new CI.
- [Kartverket probe 46927010504](https://github.com/ruishinor/green-core/actions/runs/46927010504) passed on actual virtual merge `94cffcf0` of head `d34ebe32` and main `ad3948e9`: bounded Norway/rural/city map samples, text search and fixed-point address query/CORS. Source inputs unchanged by the test correction; fresh applicable gates required. [Integrated CI 46927010668](https://github.com/ruishinor/green-core/actions/runs/46927010668) was still running browser tests when the sibling trace was inspected; no final outcome claimed.
- Independently downloaded and verified actual four-pack staging archive, decoded directories and seven sample tiles; see [regional package measurement](../05-sources/regional-package-measurement.md). No regional runtime installation or new publication. Physical-device, accessibility, source coverage and actual owner acceptance remain separate. No Vercel write. Owner requests one consolidated release once eligible and one integrated acceptance session. Do not claim acceptance before real observations.

- Integrated [46927010668](https://github.com/ruishinor/green-core/actions/runs/46927010668) on virtual merge `94cffcf0`: 199 integration passed; 224 browser passed, two failed, two intentional skips. Downloaded artifact 15631722857. The WebKit address fixture failure shares the observed real-request escape diagnosed in #138 (isolated in `1bab8b33`). The other WebKit failure occurred after cancelling a graphical point edit and immediately reopening it: trace timestamps 701672.730 and 702140.555 ms, identical (165.06,514.75) touchscreen taps 467.825 ms apart; first staged, second did not enable undo. Screenshot shows the editor and uncovered destination. Double-tap recognition is plausible, not established as the cause. The revised browser case uses two distinct destinations, verifies actual canvas hit and committed coordinates, retains undo/staging/cancel/save/reload and unchanged local row checks. No runtime interaction change; passing the new case does not establish same-position rapid re-entry behavior on real WebKit devices. Fresh required CI pending; no merge or release until actual gates pass. Separate regional runtime draft #146 is gated test-only, not public map installation.


### Owner mobile feedback correction candidate

Production screenshots supplied by owner show the deletion notice overlaying the work panel, persisting across Map/List/Plan, and missing convenient reset. Candidate consolidates explicit map focus after perspective activation, card-aware camera fitting, row shortcuts, local reference-view reset, and a compact deletion acknowledgement stacked above the panel with 1000 ms expiry. Persistent Deleted Items recovery retained; failed writes remain visible. No screenshot/real record copied to Git. No runtime or device pass claimed. Branch #145 was at `a04928f7275ddbcd0fcf85735afd912199525109` before correction; stacked regional #146 requires reconciliation after this change. Fresh current-head CI required. Existing Vercel hold and integrated release gate remain.


### Separate regional runtime qualification candidate

After #145 correction, prepare a separate stacked draft against its exact
head `1bab8b338ea07e4c45756c9b9662260d4f038fc2`. The previously acquired
Bergen detail map is used in a dedicated test-only build, not distributed or
enabled in the public registry. Generalize trusted local coverage and switch
the vector source in place, verify whole package before independent cache
write, block Range network fallback for the optional region, preserve the
fixture and workspace, and exercise actual offline restart, wrong bytes and
missing cache. The qualification job is bounded to the recorded artifact,
no raw package/trace uploads, and may fail after the artifact expires. See
[regional measurement](../05-sources/regional-package-measurement.md).
Existing Lillestrøm behavior and publication allowlist remain; no claim
that the candidate passes, no owner approval of live regional publication.
Local checkout unavailable. Do not merge before #145, current required CI
and actual staged regional browser qualification pass; reassess the final
public region registry and device lifecycle separately.

Reconciled stacked candidate with #145 owner-feedback head `2771d05e853e9063a5616d956c39ee44e1c1ee50`. Preserved regional acquisition test and nonoverlapping blobs, retained new map navigation and notice behavior; reset/focus uses selected regional center and clears stale camera padding. Test-only staging, no data publication. Fresh required and regional-specific validation needed.


Regional qualification preflight: reconciled the two-line direct-navigation type correction from #145 head `022817c2c2a80ab3af76f927970015bda6827dcd` without changing regional selection behavior. The dedicated regional workflow omitted reconstruction of the pinned Lillestrøm fixture (the generated PMTiles is gitignored); now runs the existing deterministic assembly script before the frozen install/browser exercise. The staged test now creates a committed point and outbox entry before acquisition, checks unchanged rows and verifies reset to Bergen's active center. Static review only; local GitHub DNS unavailable. Fresh hosted required CI and regional browser evidence remain mandatory. No public source bytes, provider write or release.


### Independent map/search merge and consolidation readback — 2 December 2026

#75 and its #71 ancestor now directly confirmed merged at `0cfeeccd1c66af1a17b637d56e011bb0acd2fb4f`. Required [46929547114](https://github.com/ruishinor/green-core/actions/runs/46929547114) and source [46929546787](https://github.com/ruishinor/green-core/actions/runs/46929546787) succeeded on virtual merge `7ee77b717f3d91c9d879dafae2de86b85627826e` (191 integration, 223 browser passed, two skips, both audits passed). Actual landed tree `afd8addb01de686e603b398d5b6990f5ca03e904` matches the tested virtual merge; #75 head to landed comparison has no file changes. Post-merge workflow not yet observed. Since #145 already included exact #75 head, this is an independent validated merge rather than a second implementation; retain #145 application tree and reconcile ancestry. Earlier #145 run 46927010668 failed WebKit point editing and nearby-address fixture; subsequent changes and owner feedback are unvalidated at their latest head, with no registered run/check on `022817c2c2a80ab3af76f927970015bda6827dcd` at readback. Require new exact-head gates. Existing production alias remains READY `dpl_7z1J5UcswnwuXeEt5rgmCJLpuJaq` at `98175969ee54b2df17f72caf6b3b76cc74a6902b`; no provider writes. No physical-device or regional publication clearance.


### Direct preparedness navigation and CI recovery — 2 December 2026

Main `0cfeeccd1c66af1a17b637d56e011bb0acd2fb4f` post-merge [46934629225](https://github.com/ruishinor/green-core/actions/runs/46934629225) subsequently passed all five jobs, 191 integration and 223 browser passes, two skips, zero full-tree audit findings. #145 head `4648e9e54d1b4b0ce425e96f3a3072510bd81432` still had no Actions runs/checks after controlled reopen. A single immutable-head alternate PR [#147](https://github.com/ruishinor/green-core/pull/147) was opened against the same main to test normal PR-open trigger; no run yet observed. Do not merge duplicate implementations. Static inspection confirmed preparedness-place records had only a global overlay toggle and no direct row action. Implemented explicit Map shortcut through the existing workspace-specific read-only overlay, disabled for unfinished edits, and extended personal/exercise regression to verify camera target, rendered projection, no contact shortcut and unchanged item/outbox storage. No source or storage schema change. Local checkout remains blocked by DNS; tests not executed here. Reconcile #146 with this application delta and preserve gates. No Vercel request.


### Coordinated visual hierarchy and usability — 2 December 2026

Main and production read back at ea5b5ba5d1cc7e92da6c38535320c197ddd96fe8; candidate run 46938555867 completed all five jobs successfully. The owner authorized the [coordinated UX milestone](../07-design/coordinated-ux-milestone.md). Dedicated branch ux/coordinated-workspace-refinement: record findings and acceptance first; implement evidence-supported presentation changes without modifying persistence, format semantics, geometry, or source authorization. Local checkout DNS failed; fresh runtime and physical device acceptance not performed. Require hosted exact-candidate application CI; reconcile with #136/#146. No Vercel build requested. Further geometry/editor qualification, broader system-status separation, integrated testing and consolidated release remain open.


### Second-stage owner UX feedback — 2 December 2026

Preview 5b898e9b (Vercel READY dpl_FPWK7wzzbZU972M23LX3pgvZ7nJs) had required [46957186813](https://github.com/ruishinor/green-core/actions/runs/46957186813) success, 199 integration and 229 browser passes, two skipped, virtual merge 323eb1bd. Owner recording sampled every 5 seconds across 276 seconds; findings GC-UX-119–127 and five self-review passes recorded in [coordinated UX milestone](../07-design/coordinated-ux-milestone.md). Strict owner decision: everyday Norwegian and English in user-facing copy; no clinical/audit/documentation wording; preserve actual safety/privacy and source limitations. PR #148 adds language, plan ordering/count layout, coordinate disclosure, map visibility footer, non-map editor height, storage detail and pilot-language changes with updated regression assertions. Local checkout DNS still fails; new hosted gate pending. No new Vercel write. Main ea5b5ba5 remains canonical; #136 stale/conflicted, #146 separate test-only regional draft. Next: inspect exact-head CI first failure if any, capture current UI, test full device workflow, qualify local-time input and map-based preparedness-place creation separately, reconcile overlapping changes before any merge.


### Owner clarification and PR reconciliation — 2 December 2026

#146 merged at `b129085e2975bb003e3910babf8cc1eb3f75c47e` after matching current-main tree to the previously tested parent and matching virtual merge tree `e720672738dfbb924d6243f5d8b85d012af4944d`. Required [46938262996](https://github.com/ruishinor/green-core/actions/runs/46938262996) and staged regional [46938263164](https://github.com/ruishinor/green-core/actions/runs/46938263164) passed. Ordinary builds still exclude staged regional assets. Post-merge [46969207061](https://github.com/ruishinor/green-core/actions/runs/46969207061) in progress at readback. #136 closed as superseded, not merged: 29-path comparison against main/common ancestor, newer geometry/draft/search/offline/brief implementations retained, duplicate-vertex test carried to UX candidate; historical branch remains. #148 reconciled merged main at `b499359d70980c478ff6acf90e260ffbf649dc73`. Prior #148 run [46964641251](https://github.com/ruishinor/green-core/actions/runs/46964641251) passed on prior candidate only. New owner direction and exact cross-project research references in [coordinated UX milestone](../07-design/coordinated-ux-milestone.md) and AGENTS.md. Deleted patronizing narration; short contextual help, map placement without selection, explicit edit/hide/delete, preserved visibility/data boundaries, actual undated organization citation formatting; browser assertions updated, including second-region test compatibility. Current candidate requires fresh exact-revision CI; no local checkout due to DNS (Git installed; github.com resolution failed), no physical-device acceptance, no Vercel request. Further UI sweep and real-device review needed before claiming full language/tooltip or visual milestone acceptance. Historical #136 qualification records remain accessible in its closed PR and branch.
