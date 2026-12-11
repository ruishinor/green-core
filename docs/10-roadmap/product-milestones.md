# Consolidated Green Core development roadmap — P0–P4 and M0–M5

## Owner review continuation — 3 December 2026

See GC-UX-201–210 in [coordinated UX milestone](../07-design/coordinated-ux-milestone.md). Prioritize explicit form draft/commit and recovery, ordinary task interaction, consistent address-first capture, stable accessible task/list ordering, personal templates with content and identity semantics, nationwide municipality search, continuous offline map coverage, and actual rendered responsive acceptance. Preserve working capabilities and reconcile parallel #149 before merging map changes. Existing autosave and title-only templates are not accepted against these new criteria.

### Implementation update — 3 December 2026

PR #148 now contains candidate implementations for selected-region HTML map export, bounded address suggestions and collapsed coordinate navigation, separate overview statistics and contextual metadata. Staged Bergen remains test-only. Resolve current exact-head CI, inspect new rendered evidence, qualify positive/offline export and provider behavior; no acceptance or deployment inferred from source changes. See checkpoint and coordinated UX milestone.

## Latest owner UX direction — 3 December 2026

[Coordinated UX milestone](../07-design/coordinated-ux-milestone.md) owns the detailed acceptance criteria and [checkpoint](checkpoint.md) the revision-bound status. UX-03 now means title/function before note, overriding historical note-first descriptions. Primary UI actions are blue, not green. Routine status and obvious explanations are removed; actionable limitations, source rights and recovery remain. P1.3 now requires address-first location suggestions with a collapsed coordinate alternative, subject to bounded provider qualification, privacy, offline and error behavior. P1.4 and printable HTML map export must reconcile the selected qualified saved region rather than hardcode Lillestrøm; current fixture-only exporter is not nationwide. Menu, language, contextual provenance, compact exports and separate open/in-progress counts belong to the same coordinated milestone. Implementation is not acceptance; no new deployment clearance.

Owner direction accepted 2 December 2026: nationwide mapping is an
immediate core product milestone, not a later source experiment. The
P0–P4 priorities and UX-13–18 addenda remain additive. The Lillestrøm
fixture is a test/offline baseline, not the product's geographic extent.
The sequence below expresses priority and dependencies, not completed work.
This document is the canonical delivery and traceability entry point; the
checkpoint records chronological evidence, the qualification register owns
assurance dispositions, and live GitHub refs/checks determine implementation
status. Do not create another competing backlog. Preserve the archived research
unchanged; accepted decisions and current owner direction override obsolete
research recipes. The original P1.1–P1.5 identifiers remain stable.

## P0 — dependable interaction and persistence

- Reconcile #65–67; preserve commit-acknowledged Save, draft recovery,
  undo, all-mode first-tap drawing and accessible List/Plan work.
- Accept: one intended input creates one valid geometry, line progress
  and finish work, Save confirms only committed writes, negative write
  tests retain recoverable data. Inspect actual device interactions.
- Finish accessible title-first editing, invalid-shape feedback, deletion
  recovery and map control targets. Do not regress the working polygon.

## P1 — nationwide mapping (immediate, in parallel with P0 correction)

- P1.1 restore road/place labels offline, with real rendered names in
  every existing emulated browser profile; retain the existing fixture.
- P1.2 add full Norway online map coverage using documented provider
  endpoints, familiar topographic and conventional street-map choices,
  visible map-source selection, credit, coverage and network disclosure.
  Begin with Kartverket colour/grey topographic WMTS; grey is not a
  separate conventional street map. No map renderer rewrite. No automatic
  provider request from a private workspace without a clear user choice.
  Accept: navigate beyond Lillestrøm at relevant scales (Oslo, Bergen,
  Ålesund, Tromsø, rural district), meaningful roads/places/buildings/paths,
  source requests limited to current view, failure distinguished from
  geographic absence, user features and camera preserved when switching.
  Verify live capabilities, tile samples, CORS, attribution, actual
  browser visuals and rate/usage limits before release. No app-managed
  cache of restricted detailed WMTS imagery.
- P1.3 address/place search using independently qualified Kartverket
  address and SSR APIs; explicit submit, bounded results, no workspace
  note/geometry upload, clear provider/failure/empty state. No automatic
  search of private data. Accept exact and ambiguous locations, Norwegian
  characters, network failure, selection and offline alternatives.
- P1.4 independently licensed regional offline map packages. Adopt
  Samvev's source-specific coverage and validation pattern, not its
  renderer/LAEA/hex geometry. Use self-hosted regional vector packages
  with explicit bounds, zoom, byte size, date, rights, integrity hash,
  download/retry/eviction, storage estimates and visible selected-region
  readiness. Preserve existing cache on failed download. No national
  offline claim from a small fixture or cache of third-party WMTS tiles.
  Compare Protomaps/OSM regional extraction and qualified Kartverket N50
  datasets; choose based on rights, accuracy, usability and resource cost.
- P1.5 explicit map focus/fit, geometry correction and accessible
  alternatives; keep geographic positions in WGS84. Extend to Nordic
  coverage only after Norway workflow and source contracts qualify.

## P2 — useful information management

- Search titles/notes/types locally, kind/status filters, distinguish
  item shapes without colour, contextual non-modal map cards, concise
  source/verification/time and map focus. Use one information model.
- Make note and resource creation useful; provenance and time editing,
  import/export and layer visibility. Distinguish unknown from empty.
- Settings gear, concise FAQ, complete Norwegian/English interface
  including native/accessibility strings; direct light/dark toggle and
  compatible basemap, persisted preference, system default. No loss of
  drawing, accessible focus or authored data. See [mobile audit](../07-design/mobile-recording-audit-2026-12-02.md).

## P3 — practical planning and brief

- Geographic tasks, quick status from Plan and map card, explicit
  geographic object linkage rather than duplicating data; priorities,
  deadlines and dependencies only where a complete workflow warrants.
- Accept: mark a restriction/meeting point/route, find it in Items,
  create or locate a task, change status directly, derive a useful
  brief with provenance/time/status, export a portable human-readable
  handover, reload and repeat offline with retained information.
- Shared operation remains separately gated by identity, access,
  recovery and actual privacy/physical-device qualification.

## P4 — contextual external awareness

- Start with explicit official-source directory and municipality
  navigation. Then separately qualify MET, NVE/Varsom and relevant
  service/disruption sources and adapters. Distinguish source extent,
  affected geometry, report freshness and user-authored observations.
- Accept: source/date/status visible, stale/unavailable not reported as
  normal, no silent import or transmission of authored workspace data,
  no inference that a warning proves impact. Offline last-known
  information remains explicitly dated. Do not enable unqualified feeds.

## Delivery and acceptance

Record exact source, implementation revision, CI run and acceptance
scope. Merge coherent validated slices preserving ancestry. When a
provider or physical-device gate blocks one slice, continue independent
work and revisit the blocker. No unqualified operational release, real
member data, provider quota bypass or production attempt is authorized
by this roadmap. Use the checkpoint and qualification register for
current dispositions, not a parallel status ledger.

## Reconciled baseline — 2 December 2026

Evidence cut: [main 8941e3f](https://github.com/ruishinor/green-core/commit/8941e3fe24bd265cfc44d3ccab0656cc56aa83fc).
This is a dated planning snapshot, not a live status service. Reconcile
main, open PR heads and their required CI before acting.

- #62 tightened the A/B worker exercise to deny network repair; [46852102104](https://github.com/ruishinor/green-core/actions/runs/46852102104) passed, as did recorded post-merge 46857127518. This qualifies the bounded emulated exercise, not all devices.
- #65–67 merged at 1e85beed; [46858957857](https://github.com/ruishinor/green-core/actions/runs/46858957857) passed (checkpoint evidence). Save joins committed writes; List actions and first-tap tests improved. Actual phone interaction is not accepted.
- #68/#69 merged at 3612e33; [46872878890](https://github.com/ruishinor/green-core/actions/runs/46872878890) passed all five jobs on #68 head. Geographic tasks, map card, local retrieval, manual MET/NVE links and offline labels landed.
- #73 merged at 340269d; bounded Kartverket source probe, not live application acceptance.
- #74/#77/#78 merged at 8941e3f; [46876293215](https://github.com/ruishinor/green-core/actions/runs/46876293215) succeeded on #78 head b8c065e2. Local notes/resources, manual provenance, status filters, personal text brief and editable observation/validity times landed. #72/#76 remain open: reconcile actual ancestry/diffs, do not count the overlapping work twice.
- Open at observation: #71 nationwide map, #75 search (browser failure [46873084457](https://github.com/ruishinor/green-core/actions/runs/46873084457)), #72/#76 overlapping information/visibility, #79 personal task links, #80 GeoJSON import, #81 settings/FAQ/UI appearance. Reconcile current heads before integration; no automatic approval.
- Latest recorded public web revision ae404549, not current main; [operations record](../09-operations/README.md) owns provider evidence. No new release, server, real account or data authorization.

## Subsequent evidence cut — 2 December 2026

At [8738b45](https://github.com/ruishinor/green-core/commit/8738b45e91ffba87b5b3e41cab9125573ea81ce2), #79/#82 (personal task relationships and planning) and #80/#81 (GeoJSON import and appearance) are merged. The [checkpoint](checkpoint.md) records the observed CI and revisions. This supersedes their candidate status above, not the original acceptance requirements. Full language parity, cartographic palette, KML/GPX user workflow, geographic source coverage, physical-device testing, and integrated M1 acceptance remain open. Existing candidates #84/#87/#88/#89/#93/#99 and #101 must be reconciled at their live heads rather than assumed merged. No change to deployment clearance.

## Delivery register and requirement traceability

Use each original WP ID as a stable delivery unit; P0–P4 are priority lenses,
not extra backlog counts. The GC-R IDs below come from the archived
[requirements matrix](../../research-archive/perplexity-2026-12-01/registers/requirements-traceability-matrix.csv).
Where later owner requirements have expanded a WP, acceptance below is additive.
The [original programme](../../research-archive/perplexity-2026-12-01/handbook/12-canonical-development-programme.md)
retains detailed proposed recipes and evidence levels; do not execute old
implementation instructions blindly. A row with no GC-R ID is supporting
engineering/privacy work, not an omitted requirement. Status reflects the
baseline, not a permanent claim.

| WP | Delivery outcome | Priority / milestone | Original GC-R links | Baseline | Remaining acceptance / evidence |
| --- | --- | --- | --- | --- | --- |
| WP-0.1 | Reference slice | M0 | GC-R01, GC-R02, GC-R03, GC-R04, GC-R09, GC-R13, GC-R17, GC-R19 | Validated baseline | Reference intake #7; keep negative controls and synthetic-only scope; no product acceptance. |
| WP-0.2 | Repository bootstrap | M0 | — | Established | Canonical Git, hosted CI and protected merge path; fresh-clone reproduction remains separate. |
| WP-0.3 | Cross-platform database setup | M0 | — | Partial | Hosted tests exist; record Linux and Windows setup/real database test; no claim of Windows pass. |
| WP-1.1 | Reference devices and performance | P0 / M1 | GC-R03 | Open | Android and iPhone, installed and browser mode, native keyboard, cold/offline startup, 2,000-area pan and finish-to-editor latency; record devices and traces. Archive targets p95 pan ≤50 ms, finish ≤150 ms, cold start ≤3 s are proposed benchmarks, not measured results. |
| WP-1.2 | Service-worker updates and storage migration | P0/P1 | GC-R10 | Partial | Safe waiting worker, independently built A/B, interrupted install and retained cache without repair (#56/#62); actual phones, DB version-change/reload and retention still qualify. |
| WP-1.3 | Drawing robustness and interaction | P0 | GC-R03 | Partial | #65–67: first-tap all modes, line progress and finish, point/area, cancel and undo last vertex; invalid/self-intersecting shape feedback must retain editable input; inspect note-first layout, touch targets and overlap selection. Physical first-tap benchmark (archive 9/10) outstanding. |
| WP-1.4 | Edit existing geometry | P0/P1.5 | GC-R04 | Partial | Coordinate and graphical point/line/area editing and recovery landed in the consolidated personal workspace; #136 superseded. Validate atomic edit, cancel/retry, offline reload, touch and keyboard alternatives on actual devices. |
| WP-1.5 | Delete, undo and recovery | P0 | GC-R05 | Partial | Idempotent delete and retry, rejected/terminal operation retention and unsent undo landed. Recently deleted/restore, synced undelete and mixed-op rejection semantics need qualification; do not silently drop operations. |
| WP-1.6 | Classification, provenance and annotations | P2 | GC-R02, GC-R06, GC-R07 | Partial | One model, shape/icon/labels, local search/kind/status filters, non-modal cards and independent notes/resources, source/verification and editable times (#68/#77/#78). Complete kind/author/time distinctions, text-only geographic annotation, unknown values and parity; #76 superseded; authored visibility landed. |
| WP-1.7 | Offline labels and nationwide map | P1.1/P1.2 | GC-R10, GC-R22 | Partial | Local labels, online Kartverket and an explicit download for the [offline mainland overview](../05-sources/GC-SRC-008-offline-norway.md). Preserve the Lillestrøm detail fixture. Street-level coverage, islands outside the mainland pack and physical-device acceptance remain open. |
| WP-1.8 | Non-pointer geographic creation | P0/P1.5 | GC-R31 | Partial | Keyboard and accessible list work exist; explicit non-pointer point and area creation, radius and address alternatives, focus return and screen-reader smoke; do not mandate crosshair UI or unqualified dependency. |
| WP-1.9 | Language, contrast and compatibility | P2 | GC-R31 | Partial | Settings gear, FAQ and persisted system/light/dark choice #81 merged through #80; full Norwegian/English labels, errors, document language and accessibility names; map palette, focus and contrast, unknown enums. Wording lint advisory, not merge-blocking; accessibility remains substantive. |
| WP-1.10 | Import/export | P2 | GC-R13 | Partial | Reference format logic; #80 GeoJSON preview/atomic import merged. Explicit confirmation, valid/skipped report, fresh IDs, rollback/retry, lossless GeoJSON where supported; KML/GPX import/export and lossy warnings require UI acceptance. |
| WP-1.11 | Storage status and personal backup | P0/P1.4 | GC-R01, GC-R10 | Partial | Versioned committed workspace archive (v1/v2/v3 readers) and restore UI, draft journals (text/completed geometry). Distinguish committed archive from drafts, eviction or cross-device recovery; persistence status, storage estimates, reminder and recoverable restore on actual devices. |
| WP-1.12 | Location readback | P1.5 | GC-R30 | Partial | Stored WGS84 and UTM readback, explicit copy and nearby-address lookup implemented; location-readback.spec.ts covers read-only values, copy, fallback and request boundary. Device clipboard, transformation and live source qualification remain. |
| WP-1.13 | Shelter snapshot | P4 | GC-R22 | Implemented | The [dated nationwide DSB download](../05-sources/GC-SRC-008-offline-norway.md) supplies the read-only offline layer and address/room search. Release and physical-device acceptance are tracked separately. |
| WP-2.1 | Shared server deployment | M2 | — | Open | Qualified host, migrations, health, scoped secrets, headers, backup/restore and rollback; explicit release approval, no real users before clearance. |
| WP-2.2 | Identity and authentication | M2 | GC-R15, GC-R16 | Partial | Invitation/session hardening and case identity on reference server; verified identity, expiration/single-use, trusted origins, throttling, lifecycle and phone walkthrough; legacy collisions fail closed. |
| WP-2.3 | Roles, membership, permissions and audit | M2 | GC-R16, GC-R19, GC-R21 | Partial | Owner-only membership, RLS, downgrade/removal/revocation and lock-wait checks; field-level authority, role/session audit and real mixed-client/account exercises remain. |
| WP-2.4 | Official MET and NVE warnings | P4/M2 | GC-R11, GC-R12 | Open | Qualified poller (WP-3.1), source issuer/validity/link, visible extent and relation wording, freshness/unavailable states; synthetic parser evidence is not live layer acceptance. |
| WP-2.4b | Replacement DSB service | P4/M2 | GC-R22 | Conditional source dependency | Requalify replacement after documented service transition; parse fixture and confirm licence/coverage; do not infer a successor or redistribute without rights. |
| WP-2.5 | Synchronization and conflict resolution | M2 | GC-R17, GC-R18 | Partial | Ordered outbox, causal replica writes, terminal ledger, cursor and response validation landed. Group maps sync in the browser with a plain conflict chooser, refused-change closing and removal revocation (GC-ADR-005 A15–A16, 5 Dec 2026). Membership generation enforced on push and pull (412), per-field "Velg endring", deletion hold inside `syncOnce`, last successful sync shown, safe share retry without duplicates, one account per browser session across tabs (A21–A26, 5 Dec 2026). Authoritative recovery, multi-context mixed clients and local erasure on offline devices remain. |
| WP-2.6 | Measure regional packages | P1.4 | GC-R10 | Partial | All 15 county detail packages measured, #153 implements verified parted download under GC-ADR-004; production catalog empty and hosting postponed. See [measurement](../05-sources/regional-package-measurement.md); publication rights, physical-device retention and download acceptance remain. |
| WP-2.7 | Account rights and erasure | M2 | — | Partial | Leaving, removal and a new membership generation delete the group's browser copy at the next contact; leaving with unsent changes asks first; contributions stay with the group (GC-ADR-005 A27, 5 Dec 2026). Account deletion with password, reviewed arrangement consent and atomic ending/deletion is implemented (#167–169; GC-ADR-005 A33, A38–A41); owned groups block deletion, contributions remain, a later contacted signed-out browser is refused. Bound ownership answers landed; bound withdrawal is integrated and verified in #170. Real-device erasure, lifecycle and pilot governance qualification remain open. |
| WP-2.8 | Shared export and retention | M2 | — | Partial | A group's map exports its own items under the group's name (GeoJSON, XML, brief text; 5 Dec 2026). Explicit scoped export and retention prompts; separate personal archive, shared backup and human-readable brief. |
| WP-2.9 | Privacy and pilot agreement | M2 | — | Open | Plain-language notice, privacy risk assessment, retention and pilot agreement; owner approval and legal review where needed. |
| WP-2.10 | Address/place search | P1.3 | GC-R08 | Partial | #75 and ancestor #71 merged; online Kartverket search and later search/directions refinements landed. Qualify live source failure, bounded requests, privacy, offline alternatives and real-device focus. Issue #165 is a separate resource-library search regression, not proof of address search failure. |
| WP-3.1 | Source polling | P4/M2 | GC-R11 | Open | Qualified contact/terms, conditional fetch, backoff, timeout, health and malformed input; source-specific rate limits, no silent stale-as-normal. |
| WP-3.2 | Source contract drift | P4/M3 | — | Open | Bounded scheduled checks, actual failure signal and change review; no bulk fetch or automatic publication. |
| WP-3.3 | MET CAP and NVE RSS fixtures | P4 | GC-R11 | Partial | Reference parser boundaries; qualify issuer, update/cancel, expiry and NVE feed parsing with fixtures and live samples. |
| WP-3.4 | Landslide and avalanche | P4/M3 | — | Open | Qualify NVE/Varsom semantics, region geometry, source rights, freshness and live samples. |
| WP-3.5 | Re-push after restore | M3 | — | Open | Authorized recovery after simulated server restore; prevent duplicates or cross-account leakage. |
| WP-3.6 | Resumable region downloads | P1.4/M3 | GC-R10 | Partial | #153 adds verified parts, retry/resume and offline restart; county-package.spec.ts covers interrupted retrieval and missing cached parts with synthetic catalog. Production county catalog empty; live publication, storage/eviction and physical mobile-network acceptance remain. |
| WP-3.7 | Sync details | M3 | — | Open | Pending operations, last success/error, retry and retained conflicts; no false success. |
| WP-3.8 | Recovery rehearsal | M3 | — | Open | Restore, re-push and member communication in pilot; record actual outcomes. |
| WP-3.9 | Changes and item history | M3 | GC-R20, GC-R21 | Partial | Append-only operations foundation; per-user last-seen, visible author/time and history with permissions. |
| WP-3.10 | Portable brief | P3 | GC-R14 | Partial | Committed text and printable HTML with schematic diagram and optional verified personal offline map snapshot implemented; brief-html.spec.ts and county-package.spec.ts cover offline HTML and map export. Manual print/PDF, real-device map coverage, privacy and usability acceptance remain. |
| WP-3.11 | Service disruption information | P4/M3 | GC-R32 | Open | Manual disruption records first, service type and provenance. Electricity, mobile, water/wastewater, municipal sources projected; qualify each adapter before enabling, distinguish scope/affected area/freshness. |
| WP-3.12 | Transport disruptions | P4/M3 | GC-R23 | Conditional source qualification | Entur and road authority separately qualify access/rights, parser, live check and failure semantics; no automatic provider calls from private workspaces. |
| WP-3.13 | Verification and accessibility audit | P2/M3 | GC-R07, GC-R31 | Partial | Manual verification assessment #77; shared field permissions, WCAG 2.2 AA target, actual assistive technology and physical-device evidence. |
| WP-4.1 | Geographic tasks and relationships | P3/M4 | GC-R25 | Partial | Map task creation and quick status #68; stable personal task-to-object link #79 and priority/deadline/acyclic prerequisites #82 merged, with archive compatibility and unresolved-target handling. Tasks share with a group with deadline, priority, status, dependencies and link remapped to the shared copies, and are planned on the group's map; the server checks that planning fields fit and links stay in the group (GC-ADR-005 A20, 5 Dec 2026). Integrated offline workflow and shared claim/assignee/review remain open. |
| WP-4.2 | Volunteer onboarding and check-ins | M4 | GC-R26 | Open | Guest link/QR, own-item permissions, coarse optional presence, expiry and pause; privacy and pilot authorization first. |
| WP-4.3 | Coordinator board | M4 | — | Partial | Local scoped task-status overview rendered in Plan; shared read-mostly offline-capable coordination board remains open; no implied official authority. |
| WP-4.4 | Activity templates | M4 | GC-R27 | Partial | Exercise-only activity template UI, selected task creation and stable seed identity landed; activity-templates.spec.ts covers duplicate prevention and reload. Private template workflow is separate. Current-revision and human acceptance remain. |
| WP-4.5 | Handover and acknowledgement | P3/M4 | GC-R28 | Partial | Personal text and structured printable HTML with schematic geometry and named routes landed; optional attributed verified offline map is implemented. Shared handover acknowledgement, human and device/print qualification remain. |
| WP-4.6 | Exercise workspaces | M4 | GC-R29 | Partial | Local exercise isolation, exclusive browser session, separate archive, confirmed erase and recovery implemented; exercise-lifecycle.spec.ts exercises these boundaries. Ordinary transfer stays blocked; current runtime evidence, real-device and shared exercise acceptance remain. |
| WP-4.7 | Household preparedness | M4 | GC-R24 | Partial | Private starter checklist and link to existing private map points landed; household-places.spec.ts covers no duplicate location and retained association. Third-party contact collection and retention require privacy decision; human/device acceptance remains. |
| WP-4.8 | Routes and waypoints | P3/M4 | GC-R02 | Partial | Ordered waypoints and coordinate-anchored names landed; route-waypoints.spec.ts checks reordering, names and reload. Personal text, printable HTML, native GeoJSON and versioned backup retain names; XML interchange explicitly loses names. Live routing source and device acceptance remain separate. |
| WP-4.9 | Assignment notifications | M4 | — | Deferred | Opt-in only after pilot feedback, delivery/permission and platform qualification. |


### Additional P4 and cross-cutting acceptance

The manual source directory must include municipality navigation before
expanding to independently qualified adapters. A report's extent, validity,
publication time, retrieval time, affected area and user observation are
different. Source failure is not geographic absence or normal operation.
Any incorporation into authored data is explicit and preserves provenance;
cached last-known reports remain dated. No automatic workspace transmission.
Source directory, warning geometry/relevance, service disruption and offline
freshness map to WP-2.4, WP-3.1–3.4 and WP-3.11–3.12, GC-R11/12/22/23/32.
Regional readiness and offline fallback map to WP-1.7/1.11/2.6/3.6.
Nordic coverage is deferred until the Norwegian workflow and source rights qualify.

### Continuation aliases (not separate delivery tasks)

| Alias | Scope | Delivery links | Assurance links |
| --- | --- | --- | --- |
| GC-P01 | Local integrity | WP-1.3–1.5, WP-1.11 | GC-Q07/Q11 |
| GC-P02 | Workspace recovery | WP-1.11, WP-2.8, WP-3.5, WP-3.8 | GC-Q11/Q12 |
| GC-P03 | Durable drafts | WP-1.3, WP-1.11 | GC-Q11 |
| GC-P04 | Map–Items–Plan–Brief | WP-1.6, WP-3.10, WP-4.1, WP-4.5 | GC-Q07 |
| GC-P05 | Collaboration integrity | WP-2.2–2.3, WP-2.7–2.9 | GC-Q11 |
| GC-P06 | Synchronization | WP-2.5, WP-3.5, WP-3.7–3.9 | GC-Q11 |
| GC-P07 | Dependencies | WP-0.2, release gates | GC-Q13 |
| GC-P08 | Interface and accessibility | WP-1.1, WP-1.3–1.9, WP-3.13 | GC-Q07 |
| GC-P09 | Offline and sources | WP-1.2, WP-1.7, WP-1.11, WP-1.13, WP-2.4/2.4b, WP-2.6, WP-2.10, WP-3.1–3.4, WP-3.6, WP-3.11–3.12 | GC-Q12 |
| GC-P10 | Integrated acceptance | M1–M4 exit criteria | GC-Q07/Q10–Q14 |
| GC-P11 | Further product development | P0–P4 and M2–M5 | Applicable gates |


### UX findings and owner addenda

The [mobile audit](../07-design/mobile-recording-audit-2026-12-02.md) owns
the recording evidence and detailed UX requirements. The following crosswalk
preserves all 18 IDs without duplicating acceptance criteria.

| UX ID | Requirement | Delivery links | Baseline |
| --- | --- | --- | --- |
| UX-01 | Reachable List creation | WP-1.6 | Merged #65; parity still verify |
| UX-02 | Save confirmation | WP-1.3, WP-1.11 | Merged #65; negative writes |
| UX-03 | Title-first editor | WP-1.3 | Open |
| UX-04 | Map labels | WP-1.7 | Merged #69; national map separate |
| UX-05 | Perspective and explicit map focus | WP-1.6, WP-2.10 | Partial #65/#68 |
| UX-06 | Distinct Plan/Brief | WP-3.10, WP-4.1, WP-4.5 | Partial #77 |
| UX-07 | Drawing clarity and invalid feedback | WP-1.3 | Partial |
| UX-08 | Kind and touch selection | WP-1.3, WP-1.6 | Partial #67/#68 |
| UX-09 | Offline/storage/freshness | WP-1.11, WP-2.4, WP-3.6 | Partial |
| UX-10 | Recoverable delete | WP-1.5 | Partial |
| UX-11 | Physical keyboard, zoom, assistive technology | WP-1.1, WP-1.8, WP-3.13 | Open |
| UX-12 | Empty states and map controls | WP-1.3, WP-1.6 | Partial |
| UX-13 | Shape/icon recognition | WP-1.6 | Partial #67/#68 |
| UX-14 | Local-save acknowledgement | WP-1.3 | Merged #65 |
| UX-15 | Quick task status and map card | WP-4.1 | Merged #68; stable task links #79 merged |
| UX-16 | Settings, FAQ, localization | WP-1.9 | Merged #81 via #80; language parity open |
| UX-17 | Light/dark and compatible map | WP-1.9, WP-1.7 | Merged UI preference #81 via #80; map palette open |
| UX-18 | Recognition and progressive disclosure | WP-1.3, WP-1.6, WP-1.9 | Cross-cutting |


### Engineering and qualification links

Engineering is a parallel enabling track; use the existing
[engineering index](../../agents/README.md) and
[qualification register](../08-assurance/qualification-register.md).
Do not duplicate or silently close the latter's evidence rows.

| ID | Engineering work | Dispositions and qualification links |
| --- | --- | --- |
| GC-E01 | Live reconciliation | Recurring; GC-Q10, GC-Q14; exact refs, current PR/CI and release readback |
| GC-E02 | Skill discovery | Implemented portable skills/router; GC-Q01 optional host enforcement |
| GC-E03 | Upstream asset qualification | Selective adaptation; GC-Q08 optional; rights before adoption |
| GC-E04 | Engineering pilot | Observed application of skills, no comparative effect claim; GC-Q02 |
| GC-E05 | Fresh-agent evaluation | Open; GC-Q02, independent bounded evaluation, record errors/interventions |
| GC-E06 | Recurrence prevention | Preflight and scope checks; GC-Q09 minimum Python compatibility optional until needed, GC-Q10 merge gate |
| GC-E07 | Governance | GC-Q05 optional scaffold, GC-Q10 gate, GC-Q13 dependency qualification, GC-Q14 release |
| GC-E08 | Synthetic graph | GC-Q03/Q04 optional; no real data or unqualified persistence |
| GC-E09 | Runtime | GC-Q06 deferred; no unqualified autonomous host or operational AI |


GC-Q07 ties to WP-1.1/1.3/1.8/1.9/3.13; GC-Q11 to
WP-1.5/1.11/2.2–2.3/2.5/2.7–2.9/3.5/3.7–3.9;
GC-Q12 to WP-1.2/1.7/1.11/1.13/2.4/2.4b/2.6/2.10/3.1–3.4/3.6/3.11–3.12;
GC-Q13 and GC-Q14 remain revision-bound recurring security/release requirements.
Q10 qualified for recorded gate arrangement; Q13 historical four moderate
entries remediated by #26, not an evergreen zero-finding assertion.
Q01–Q06 and Q08–Q09 remain optional per the register, not universal release
gates. Portfolio credential incident/inventory coverage remains a separate
clearance track, not evidence of a Green Core credential leak. See
[operations](../09-operations/README.md), [release policy](../09-operations/release-policy.md)
and the owner oversight [security register](https://chatgpt.com/space/page_86aa405f58708191b8f46eb19c863336).

## Milestone order and exit decisions

| Milestone | Current boundary | Exit gate |
| --- | --- | --- |
| GC-M00 / M0 / GC-M0-R | Repository and controlled reference intake established | Hosted technical baseline; no claim of product acceptance |
| M1 Personal workspace | Partial, P0–P3 now immediate | Integrated useful Norwegian personal workflow, regional offline readiness, recovery, actual Android/iPhone interaction, keyboard/accessibility and owner acceptance; archive proposes one week of personal use without data loss |
| M2 Community pilot | Reference collaboration only | M1 accepted; qualified server/restore/identity/access/recovery/privacy, MET/NVE notices and pilot agreement; archive proposes ≤30 trusted participants and four weeks with retrospective, subject to owner authorization |
| M3 Resilient shared | Selected foundations | Region packs/resume, sync health, source polling, history, recovery rehearsal and scoped verification/accessibility |
| M4 Mature coordination | Early personal task/brief features | Assigned/claimed/reviewed tasks, check-ins, board, templates, handover, exercise separation, routes/household workflow and exercise retrospective |
| M5 Conditional | Deferred | Written trigger and separate acceptance/authorization |

P0 correction, P1 and P2/P3 proceed in parallel. P4 directory/source
qualification and safe shared-engineering corrections may proceed independently,
but do not displace the personal-workspace exit gate. Do not block independent
work on source access, provider quota or unavailable physical devices; revisit
the blocker when feasible. Merge coherent slices and record evidence rather
than treating PR throughput as a product metric.

Integrated M1 benchmark: select a Norwegian place outside the fixture; select
a licensed offline region; create a point, line and semi-transparent area with
ordinary input; annotate/style/save and correct geometry; create notes/resources
with source and observation/validity time; search/filter in Items; create and
link a task, change status and export a usable brief; restart offline and
repeat; exercise failed writes, accidental deletion and backup/restore.
Measure on actual Android/iPhone plus hosted regression profiles, native
keyboard and assistive technology; preserve local data and privacy.
Do not mislabel a partial review deployment as M1 acceptance.

M5 conditions (from archived programme, not automatic scope):
- GC-A01 native shell: demonstrated storage/background limitation.
- GC-A02 temporary location sharing: demonstrated pilot need and updated privacy analysis.
- GC-A03 track recording: justified field use and device battery tests.
- GC-A04 routing: concrete use case and engine/data licence.
- GC-A05 Meshtastic/TAK bridge: repeated disconnected need and qualified isolation/licence.
- GC-A06 institutional interoperability: named organization and defined exchange.
- Multi-community hosting: second community demand, tenancy and support model.
- Open-source release: explicit licensing/publication decision.
- Commercial options: explicit owner decision; do not reshape the core milestones.

## Retrospective and immediate next actions

There are no original calendar deadlines. This is a sequencing and acceptance
review, not a fabricated lateness metric. Technical integrity, automated
testing and reference collaboration advanced faster than useful geographic
coverage and everyday personal workflows. The small offline fixture served
legitimate deterministic testing but should not have defined product extent.
Missing geographic labels (WP-1.7) and narrow polygon-centric acceptance
(WP-1.3) were known early gaps; labels and broader emulated drawing tests are
now merged, not yet released/physically accepted. Save acknowledgement was a
later owner requirement, now merged; do not retroactively treat the archived
no-Save proposal as binding. Geometry editing, note-first interaction, non-pointer
capture, physical-device qualification, deletion restoration, storage status,
regional packages and useful end-to-end information/planning remain material
M1 gaps. Nationwide mapping and address search, portable brief and geographic
task relationships were accelerated by later direction; they are not missed
original dated commitments. The independent brief and information merge now
closes part of that gap. Later collaboration/security work is valuable and
must be preserved, but is not a substitute for product acceptance.

Next (11 December 2026): #181 landed (GC-PROD-12, #165 closed); #185 adds the integrated M1 journey outside the fixture and a clearer restore refusal. Remaining M1 conditions are owner-side: real Android/iPhone, keyboard, larger text and screen reader, a week of personal use and acceptance ([owner procedure](../06-handbook/personal-workspace.md)), a hosting decision for county offline maps (WP-2.6) and a release decision for a device-reachable build. See the [current checkpoint](checkpoint.md).

Next (10 December 2026): #178, #171, #170 and #172 landed after CI was restored (repository made public); GC-PROD-10 withdrawal and GC-UX-05 contrast are implemented, not device-qualified. Priorities: classify GC-PROD-12 intermittent browser failures and #165 under load-matched diagnostics, requalify the expired regional source/artifact inputs, then visual and physical-device acceptance and the integrated M1 exercise. See the [current checkpoint](checkpoint.md).

Earlier (8 December 2026): #71/#75 landed; #72/#76/#136 superseded, and #173/#174 are research/governance only. GC-PROD-11 deletion/Undo test-oracle regression is closed by #176 after clean and post-merge application qualification; see the qualification register. Prioritize current-base draft #170 qualification, separate #165 search issue, visual and physical-device acceptance, then the integrated M1 exercise. Preserve M2 synthetic-only and release boundaries; county publication remains postponed. Continue P4 source qualification independently where justified. See the [current checkpoint](checkpoint.md) and [qualification register](../08-assurance/qualification-register.md) for exact evidence and PR disposition. No provider request or operational sharing without existing release/identity/source gates.

Record implementation, actual validation, integration, owner acceptance and
release separately in the existing PR/checkpoint. Update this roadmap when scope,
dependencies or acceptance materially change; dated baselines may be superseded
by live evidence. Never mark a WP accepted solely from a merge.
