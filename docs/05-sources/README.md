# Source qualification

The existing bundled basemap is qualified for bounded reference-fixture use, including the documented web reference deployment. No new live external-source integration or operational publication is approved by this index.

- [GC-SRC-001: bundled Protomaps basemap](GC-SRC-001-protomaps-basemap.md) — bounded reference-fixture source record.
- [GC-SRC-002: MET MetAlerts](GC-SRC-002-metalerts.md) — fixture, rights and live-feed boundary.
- [GC-SRC-003: NVE flood CAP](GC-SRC-003-nve-flood-cap.md) — fixture and lifecycle boundary.
- [GC-SRC-004: DSB public shelter WFS](GC-SRC-004-dsb-public-shelter-fixture.md) — sample and unresolved distribution terms.
- [GC-SRC-005: Kartverket online topographic background](GC-SRC-005-kartverket-online-basemap.md) — documented display-use candidate, no bulk/offline rights or live sample clearance.

- [GC-SRC-006: Kartverket address and place lookup](GC-SRC-006-kartverket-place-address.md) — documented interactive search candidate; live sample and browser acceptance outstanding.

- [GC-SRC-007: manual contextual source directory](GC-SRC-007-manual-contextual-directory.md) — bounded links, independent feed gates; no live ingestion.

- [Source readback contract](source-readback-contract.md) — freshness and retrieval states.
- [Polling policy and snapshot guard](poll-contract-guard.md) — reference policy and synthetic session; no live polling.

Candidate research: Kartverket/Geonorge, MET, NVE/Varsom, DSB, Vegvesen, Entur, municipalities and appropriately licensed map data. These are candidates, not verified live integrations.

Each source record should state ID, publisher, canonical documentation/endpoint, access method, sample evidence, schema, CRS, geographic meaning, coverage, licence/attribution, caching and redistribution conditions, rate limits, updates/cancellation, freshness, failure behaviour, transformations, test cases and decision. Public availability is not sufficient permission. Store acquisition scripts and checksums rather than unnecessary large datasets.

The bounded offline test basemap is identified by the existing fixture
manifest. Runtime download and readiness checks verify the complete byte
length and SHA-256 before reporting a cached map ready. The page and service
worker share a content-versioned cache name; network tile responses do not
populate that cache. A matching legacy download can be adopted without a
network request, while older cache generations are preserved. An invalid
current entry is removed and the download can be retried. This does not
qualify source rights, live network tiles, concurrent worker transitions,
cache corruption after startup or physical-device offline behaviour.

The missing-current-generation browser exercise uses a synthetic previous
cache name with the same fixture bytes. It checks explicit offline failure,
continued local Plan access, retention of the previous cache and online
repair. This is not a two-build service worker transition or a physical
device exercise.


### Worker update boundary

The application worker uses normal waiting activation rather than immediate takeover; installed updates are disclosed through the storage status without automatic reload. Save work and close all controlled tabs before reopening. The lifecycle exercise serves the actual emitted worker and shell through an isolated origin, varying the HTML marker and injected precache manifest to simulate a missing B resource and subsequent complete B. It checks A offline continuity, waiting activation, B offline startup and retained local task. This is a synthetic deployment transition with the same map fixture and application JS, not two independently built deployments or a physical-device result. Chromium only for this exercise; the existing wider browser suite remains intact.

The retained CAP adapter is intentionally limited to polygonal Alert, Update and Cancel messages with complete identities and reference triplets. Invalid XML, declarations that define entities, malformed coordinate tokens and unsupported message types are refused. Identifiers remain strings. This is input-boundary validation for the existing fixtures, not CAP schema certification, provider coverage, topology validation or approval of live ingestion.

The extended qualification exercise uses two independent builds from the same source and map fixture. A test-only marker changes the real application bundle and its precache manifest; the exercise withholds the actual B entry script, then publishes it and verifies A/B execution. Integrated [run 46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed across desktop/mobile Chromium and emulated WebKit. An earlier WebKit run failed B offline readiness; the passing run observed an empty B cache before switching offline. That run did not qualify continuous retained cache without online repair; the later #62 exercise below addresses that specific test boundary. This is not a production deployment or physical-device qualification.

The mobile Chromium transition harness now closes each unsuccessful navigation probe rather than repeatedly reloading a potentially A-controlled client, allowing normal waiting-worker activation. This is a test-lifecycle correction; no forced activation or automatic application reload. See the checkpoint for recurrent failure and positive evidence.

The stricter worker lifecycle test merged in [#62](https://github.com/ruishinor/green-core/pull/62) uses a fresh, disposable persistent browser profile for each emulated device. This matches the durable-storage PWA exercise, not private browsing. Playwright's [upstream issue #41618](https://github.com/microsoft/playwright/issues/41618) and [merged #41701](https://github.com/microsoft/playwright/pull/41701) distinguish ephemeral WebKit cache loss from persistent-profile disk persistence. They support a test-environment hypothesis, not proof of the cause in Green Core. After A is ready the isolated server denies every map request; after B is ready it denies the whole origin. The expected pinned cache bytes and local task must survive without network repair. Private browsing, browser eviction and device storage limits remain best-effort; no guaranteed retention claim or physical-device qualification. Existing corruption/missing-cache disclosure and recovery exercises remain unchanged. [Candidate CI 46852102104](https://github.com/ruishinor/green-core/actions/runs/46852102104) and [post-merge CI 46857127518](https://github.com/ruishinor/green-core/actions/runs/46857127518) passed. This is bounded evidence for the persistent-profile emulated transition, not an assurance of arbitrary future cache retention.
