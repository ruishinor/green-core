# Source qualification

No source is approved for production integration yet.

- [GC-SRC-001: bundled Protomaps basemap](GC-SRC-001-protomaps-basemap.md) — bounded reference-fixture source record.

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
