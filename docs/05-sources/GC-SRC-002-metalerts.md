# GC-SRC-002 — MET MetAlerts 2.0

Reviewed 2 December 2026; existing research fixture only. No new feed polling.

## Identity and rights

The Norwegian Meteorological Institute publishes [MetAlerts 2.0](https://api.met.no/weatherapi/metalerts/2.0/documentation). The retained [fixture](../../reference-slice/tests/fixtures/metalerts_current.json), recorded as acquired 1 December 2026 from the current GeoJSON endpoint, has Git blob identity 01def99ac80be7f7575f4f877b398f1995f3c0f2. Readback at the reviewed base contains 37 Polygon or MultiPolygon features, none with an explicit scope property. This verifies the retained sample shape, not upstream authenticity or current warnings.

The [provider licence](https://api.met.no/doc/License) identifies NLOD 2.0 and CC BY 4.0 unless otherwise specified; credit MET Norway and link to the source. The [terms](https://api.met.no/doc/TermsOfService) require HTTPS, identification, respecting response cache headers, conditional retrieval where available, and traffic discipline. Aggregate traffic above 20 requests per second requires agreement. Prefer a controlled caching proxy; the current reference app has no authorized live backend. No new source redistribution is authorized by this record.

Rechecked 2 December against the [revised terms](https://docs.api.met.no/doc/TermsOfService.html) and [FAQ](https://api.met.no/doc/FAQ): a human in authority must read, understand and accept the legally binding terms; that cannot be delegated to an AI. Browser/mobile applications should use a controlled caching backend rather than directly contacting the API. Owner acceptance and a qualified host are outstanding. Manual navigation remains independent of API access; no API calls made in this review.

## Semantics and implementation boundary

The provider describes its GeoJSON representation as beta and unsuitable for high-volume production. Prefer the documented RSS plus immutable CAP messages for a future qualified integration; do not repeatedly retrieve the same CAP message. Current versus all endpoints have different temporal coverage. The retained JSON is a snapshot, not a CAP event log. Treat coordinates in the GeoJSON convention, distinguish provider-defined warning extent from impact, and retain status, explicit scope, validity and retrieval time separately.

The existing adapter and [tests](../../reference-slice/tests/sources.test.ts) check fixture parsing, invalid-feature isolation and attribution. The missing scope is not silently promoted to Public. Existing temporal eligibility deliberately excludes unknown scope, unknown status and invalid time ranges. No warning data is user-facing.

## Decision and next gates

Retain the fixture for bounded tests. Before live integration: qualify the exact source/profile, scope and cancellation semantics, geographic coverage, successful complete-snapshot replacement, stale/error presentation, conditional requests, throttling/backoff and retention. Test empty successful responses separately from failed or incomplete responses. Recheck terms, attribution and source visibility in the built product. No polling interval, publication, impact claim or operational acceptance is established.
