# Core product milestones — P0–P4

Owner direction accepted 2 December 2026: nationwide mapping is an
immediate core product milestone, not a later source experiment. The
P0–P4 priorities and UX-13–18 addenda remain additive. The Lillestrøm
fixture is a test/offline baseline, not the product's geographic extent.
The sequence below expresses priority and dependencies, not completed work.

## P0 — dependable interaction and persistence

- Reconcile #65–67; preserve commit-acknowledged Save, draft recovery,
  undo, all-mode first-tap drawing and accessible List/Plan work.
- Accept: one intended input creates one valid geometry, line progress
  and finish work, Save confirms only committed writes, negative write
  tests retain recoverable data. Inspect actual device interactions.
- Finish accessible note-first editing, invalid-shape feedback, deletion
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
