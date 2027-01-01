# Source qualification

The existing Protomaps basemap is qualified for bounded reference-fixture use, including the documented web reference deployment. The [offline mainland map and public shelters](GC-SRC-008-offline-norway.md) use two dated, licensed sources. Operational publication follows the [release policy](../09-operations/release-policy.md).

- [GC-SRC-001: bundled Protomaps basemap](GC-SRC-001-protomaps-basemap.md) — bounded reference-fixture source record.
- [GC-SRC-002: MET MetAlerts](GC-SRC-002-metalerts.md) — fixture, rights and live-feed boundary.
- [GC-SRC-003: NVE flood CAP](GC-SRC-003-nve-flood-cap.md) — fixture and lifecycle boundary.
- [GC-SRC-004: DSB public shelter WFS](GC-SRC-004-dsb-public-shelter-fixture.md) — sample and unresolved distribution terms.
- [GC-SRC-005: Kartverket online topographic background](GC-SRC-005-kartverket-online-basemap.md) — live display samples and WMTS transition check. Offline overview tracked separately.

- [GC-SRC-009: Nationwide municipality catalogue](GC-SRC-009-municipality-catalogue.md) — draft; build script ready, not generated (network blocked)
- [GC-SRC-006: Kartverket address and place lookup](GC-SRC-006-kartverket-place-address.md) — documented interactive search candidate; live sample and browser acceptance outstanding.

- [GC-SRC-007: manual contextual source directory](GC-SRC-007-manual-contextual-directory.md) — bounded links, independent feed gates; no live ingestion.

- [GC-SRC-008: offline mainland map and public shelters](GC-SRC-008-offline-norway.md) — Kartverket overview pack and DSB public-register snapshot.

- [GC-SRC-010: route planning](GC-SRC-010-route-planning.md) — OpenStreetMap router (FOSSGIS) and Entur Journey Planner; development candidate.
- [GC-SRC-011: satellite imagery](GC-SRC-011-satellite-imagery.md) — Esri World Imagery as the Satellitt map type; needs an ArcGIS key; development candidate.

- [GC-SRC-012 — Personal map references](GC-SRC-012-map-references.md) — optional cadastre, imagery, comparison, local storage and recovery. Development candidate.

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

## Regional offline package preparation — WP-1.7 / WP-2.6 / WP-3.6

Source comparison, reviewed 2 December 2026: [Protomaps downloads](https://docs.protomaps.com/basemaps/downloads) documents ODbL Produced Work, regional PMTiles extraction, zoom limits and self-hosting rather than hotlinking. It fits the existing renderer and bounded cartographic use in [GC-SRC-001](GC-SRC-001-protomaps-basemap.md); verify a pinned build/extract, exact rights and notices before making any new region available. The existing fixture is the only verified extract. [Kartverket N50 metadata](https://kartkatalog.geonorge.no/metadata/uuid/ea192681-d039-42ec-b1bc-f3ce04c189ac) and [national distribution catalogue](https://data.norge.no/nb/datasets/59771edf-0c13-3ae0-8527-2c8f70c20af7/n50-kartdata) identify CC BY 4.0 for listed N50 downloads; [product register](https://register.geonorge.no/register/versjoner/produktark/kartverket/n50-kartdata) describes 1:25,000–1:100,000 intended scales. N50 would need separately checked conversion, layer semantics, styling, attribution and coverage. Neither catalogue licence applies automatically to the detailed WMTS display service. Prefer measuring one Protomaps regional extract first because the current renderer already supports its schema; no new dataset acquired, source rights for a new artefact and size/performance remain unqualified.

A shared whole-pack byte validator now bounds the existing fixture read to the trusted manifest length and digest before writing the cache; unknown-length responses are stopped on overrun, partial or mismatched responses are refused. The 64 MiB whole-buffer limit is a provisional prototype implementation cap, not a measured device capacity or permanent package requirement. No arbitrary source URL, new provider, cache namespace change, automatic regional selection, resumable transfer or new data publication. The existing worker and historical cache identities remain unchanged. Larger packages require measured memory/storage and a streaming or chunked integrity design; the next regional step is to acquire and measure an authorised exact extract and verify render/readiness, not extrapolate the fixture size.
