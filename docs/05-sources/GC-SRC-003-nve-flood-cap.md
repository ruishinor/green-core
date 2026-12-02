# GC-SRC-003 — NVE flood warning CAP

Reviewed 2 December 2026 against the retained sample; no new warning acquisition.

## Identity and rights

The Norwegian Water Resources and Energy Directorate publishes [flood warning API documentation](https://api.nve.no/doc/flomvarsling/), listing production v1.0.10, dated 17 June 2025, and RSS discovery of CAP messages by identifier. The [retained fixture](../../reference-slice/tests/fixtures/nve_flood_cap_item.xml), recorded as acquired 1 December 2026, has Git blob identity c81d587f69e3facc602f7cc74952fe30773d7d16. Readback contains CAP 1.2, Actual/Public Alert and two information blocks. The exact acquired response headers and full upstream history were not independently retained here.

The provider identifies NLOD with CC BY 3.0 Norway compatibility and asks users to link back to the service. Its documentation expressly disclaims completeness and currency. Preserve NVE attribution and the source reference; do not treat the warning as authoritative evidence that a particular place is affected. This is not a legal certification.

## Semantics and implementation boundary

The adapter reads the retained polygonal CAP subset, converts latitude/longitude to GeoJSON longitude/latitude, retains full sender/identifier/sent reference identity and handles explicit updates and cancellations in the same provider/status/scope namespace. The [tests](../../reference-slice/tests/sources.test.ts) include a real flood fixture and synthetic update/cancel and temporal cases. Geocode-only messages are not supported by the current adapter; other NVE warning APIs and profiles are separate candidates.

## Decision and next gates

Retain the existing bounded fixture; no live acquisition, feed polling or operational display. Before adopting a live feed, verify exact endpoint and version, response and cache policy, provider update and cancellation semantics, late arrival, retention and complete coverage across required geography, source availability and failure presentation. Preserve stale or unavailable state rather than imply no warnings. Qualify alternate languages and geometry types separately. No quantitative rate limit or complete feed guarantee established.
