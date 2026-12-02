# Cross-project transfer assessment

Inspected 2 December 2026. Green Core base
[46c9bd8](https://github.com/ruishinor/green-core/commit/46c9bd88622b5290c57c3b06730f4e9a5d4dce27),
CoRe Awareness
[0f9c13a](https://github.com/ruishinor/CoRe-Awareness/commit/0f9c13a9282480a4dd856a012c3dd29525bd442c)
and Samvev
[0a7671f](https://github.com/ruishinor/samvev/commit/0a7671f4f445310801bcb8e73e85dfeab8a488d8).
Use the renamed Samvev repository rather than relying on the old name.
This is a targeted source inspection, not an exhaustive audit of every
file or an independent test of sibling deployments.

## Criteria

Prioritize an identified Green Core gap, practical benefit, compatible
data meaning, rights, low integration cost and observable acceptance.
Retain the existing approach where it already solves the problem. Avoid
transferring complexity or a sibling project's product scope.

| Source pattern | Green Core finding and disposition |
| --- | --- |
| CoRe Awareness offline package trust | Fixed release digest distinguishes a known package from a structurally valid import. Green Core already verifies assembly but the browser downloader accepts any HTTP 200 body with a matching reported length. Adopt build-output digest verification now; qualify runtime cache trust separately with GC-Q12. |
| CoRe Awareness service directory | Manual source links and transcriptions are not live feeds; provider publication time and user entry time differ. Retain Green Core's separate source and item contracts. Candidate: source directory only if user tasks demonstrate demand, with no automatic provider calls or inferred availability. |
| CoRe Awareness release assurance | Candidate tests, live alias, browser smoke and physical-device acceptance differ. Adopt release checklist; do not import historical findings as current defects. |
| CoRe Awareness HTTP headers | Narrow framing, MIME and referrer controls are relevant. Defer changes until actual deployed headers and required embedding, map, worker and geolocation behavior are checked. Do not copy a restrictive policy without testing. |
| Samvev data contracts | Explicit coordinate reference, units, null values, source version and transformations are useful. Adapt these into source qualification; do not use Samvev's hex grid as Green Core's geographic model. |
| Samvev publication rules | An off-by-default layer does not protect public assets. Implement a positive inventory for the current built web slice; record hashes and reject unexpected files. |
| Samvev production browser acceptance | Reuse revision-bound journeys where feasible, but Green Core tests currently depend on an E2E-only hook. Candidate: safe live smoke without that hook, isolated synthetic session, no shared mutations. |
| Samvev instruction bridge and plain language | Add a small host discovery bridge; retain Green Core's canonical skills. Keep precise source limitations and plain user-facing copy. |
| Samvev world simulation and terrain | Different purposes, projection, performance and geographic detail. Do not import engine, simulation, data packets, hex IDs or derived infrastructure locations. Consider official source metadata only after independent source qualification. |

## Source references and rights

CoRe Awareness: [offline scope](https://github.com/ruishinor/CoRe-Awareness/blob/0f9c13a9282480a4dd856a012c3dd29525bd442c/docs/CA-A05-offline.md),
[trust anchor](https://github.com/ruishinor/CoRe-Awareness/blob/0f9c13a9282480a4dd856a012c3dd29525bd442c/src/domain/pilotTrust.ts),
[source governance](https://github.com/ruishinor/CoRe-Awareness/blob/0f9c13a9282480a4dd856a012c3dd29525bd442c/docs/CA-A09-source-governance.md),
[release assurance](https://github.com/ruishinor/CoRe-Awareness/blob/0f9c13a9282480a4dd856a012c3dd29525bd442c/docs/CA-A07-release-assurance.md),
[configuration](https://github.com/ruishinor/CoRe-Awareness/blob/0f9c13a9282480a4dd856a012c3dd29525bd442c/vercel.json)
and [rights notice](https://github.com/ruishinor/CoRe-Awareness/blob/0f9c13a9282480a4dd856a012c3dd29525bd442c/LICENSE).
The notice reserves first-party rights; public visibility is not an open
source grant. No code or assets are copied.

Samvev: [instructions](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/AGENTS.md),
[data contracts](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/docs/DATA_CONTRACTS.md),
[geographic continuity](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/docs/d10/GEOGRAPHICAL_CONTINUITY.md),
[production browser workflow](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/.github/workflows/production-browser-acceptance.yml)
and [licence](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/LICENSE).
MIT applies to code, not all data; upstream notices and separate data
terms remain relevant. No code, geographic data or brand assets are
imported in this change.

## Verification and limitations

The new public-build check is an original Node.js implementation. It
checks expected paths, refuses unknown file types and verifies the
assembled map's size and digest against the existing manifest. It does
not scan all content for secrets, establish source rights, verify live
HTTP behavior or prove that a browser's cache is intact. A valid
release digest does not certify geographic accuracy. The existing
assembly script independently pins the expected fixture digest.
New asset families require a deliberate allowlist update.

The host discovery and release controls are documented and routed
through the existing engineering system. No separate skill or graph
node is justified for each source. Use the qualification register for
runtime map trust, live smoke, device acceptance and host enforcement.

## Specific source-contract follow-up

Samvev's [shelter acquisition](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/pipeline/sources/shelters.py)
requests the Geonorge WFS in EPSG:4258, with latitude before longitude.
Its sample contains feature rows despite a zero returned-count attribute;
the independent hits response provides the expected count.
Its [snapshot tests](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/tests/test_shelter_snapshot_reconciliation.py)
distinguish identity updates from substantive data changes.

Green Core uses a different DSB MapServer response, EPSG:32633, with
unknown total count, a returned page count and a continuation link.
Previously its parser assumed the projection and returned an empty array
for unrelated XML. The original Green Core correction validates the
declared coordinate reference, point, identity, capacity and page counts;
keeps unknown capacity and total count distinct from zero; and exposes
continuation without following untrusted URLs. Existing valid fixture
and array-returning API remain supported. Synthetic negative cases
exercise malformed data. This does not establish full acquisition,
provider availability, current shelter capacity or source equivalence.
Do not apply the current returned-count rule to the other WFS without
qualifying that service's different contract. No new data is acquired.

## Nationwide mapping follow-up — 2 December 2026

At Samvev revision 0a7671f4f445310801bcb8e73e85dfeab8a488d8,
[transport tiles](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/web/js/render/transport-tiles.js)
use a 3.84 km tile span, bounded requests/cache, source-specific roles,
coverage and projection checks. Oslo–Lillestrøm's recorded N50 window is
30.72 by 23.04 km; [Bergen manifest](https://github.com/ruishinor/samvev/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/data/prepared/bergen/source-manifest.json)
records Kartverket N50, CC BY 4.0, exact archive digest, clipping,
projection, attribution and feature-count validation. Transfer the
source/coverage manifest and bounded retrieval pattern when selecting
Green Core offline packages. Do not transfer LAEA coordinates, custom
Canvas/hex renderer, unqualified derived assets or simulation. Samvev
has broad Nordic overview and selected detail, not full street-level
coverage. MapLibre/PMTiles remain better suited to conventional WGS84
field capture. Kartverket's documented online WMTS provides a simpler
initial nationwide viewing path, independently qualified for display
rather than copied from Samvev. See GC-SRC-005 and P1 roadmap.

## Follow-up: personal workspace, nationwide offline coverage and public shelters

Observed 2 December 2026, Green Core main `363d67b180a98913c58bcb15ea653bc5fe219341`. The following are inspected repository records, not independent source acquisition or sibling runtime tests.

| Source and exact revision | Transfer decision |
| --- | --- |
| [Beredskap101](https://github.com/ruishinor/Beredskap101/tree/b5d861c70376077249943858043a2e522a28a74e), [map package manifest](https://github.com/ruishinor/Beredskap101/blob/b5d861c70376077249943858043a2e522a28a74e/public/maps/pmtiles-manifest.json), [generator](https://github.com/ruishinor/Beredskap101/blob/b5d861c70376077249943858043a2e522a28a74e/scripts/build-bundled-norway-pmtiles.py) | Adapt the explicit fallback/provider/freshness pattern, not the 27,214-byte orientation-only archive (hand-drawn geography, zoom 0–3). HEAD content-length checks are insufficient for integrity. No root licence located; no code or assets copied. |
| [SAMVEV](https://github.com/ruishinor/SAMVEV/tree/0a7671f4f445310801bcb8e73e85dfeab8a488d8), [shelter source](https://github.com/ruishinor/SAMVEV/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/pipeline/sources/shelters.py), [reconciliation](https://github.com/ruishinor/SAMVEV/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/tools/reconcile_shelter_snapshot.py) | Adapt the separate GetFeature/hits reconciliation, namespace-aware identity, raw coordinate reference and unknown capacity semantics. Its retained fixture has unknown/0 feature counts despite member records; corroborate with positive hits rather than accepting arbitrary count discrepancies. MIT code licence excludes datasets, which retain separate terms. No code or real shelter rows copied. |
| [SAMVEV N50 measurements](https://github.com/ruishinor/SAMVEV/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/data/prepared/w02/n50/offline-validation.json) and [Bergen source manifest](https://github.com/ruishinor/SAMVEV/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/data/prepared/bergen/source-manifest.json) | Useful source-selection evidence: sibling records 15 archives totaling 96,850,418 bytes and Oslo/Lillestrøm selected gzip outputs totaling 17,991,376 bytes; these are not Green Core PMTiles package sizes. Municipal source bounds are not complete coverage of an arbitrary viewport. Retain source/licence/CRS/attribution and validate layers independently. |
| [CoRe Awareness](https://github.com/ruishinor/CoRe-Awareness/blob/0f9c13a9282480a4dd856a012c3dd29525bd442c/docs/CA-A05-offline.md) | Adapt pinned release digest, bounded source/package size, cancellation and retaining the old package. Do not reuse pilot-only OSM line package, assume that it includes labels, or copy first-party code under its reserved-rights notice. |
| [B101 GeoDesk](https://github.com/ruishinor/B101-GeoDesk/tree/b5ca31e4af627468427129df38da25e9b26cfdfa) | MIT-licensed server spatial validation foundation; its README says the OpenLayers workspace and Polygon Studio are not implemented. No demonstrated transferable editing UI; do not introduce Django/PostGIS for this personal offline workflow. |

### National offline delivery (P1.4, WP-1.7/2.6/3.6)

Prefer a deliberately downloaded national orientation basemap and separate selectable detailed regions, all derived from one pinned licensed Protomaps build, rather than embedding an all-zoom national archive in the app shell. The [Protomaps download documentation](https://docs.protomaps.com/basemaps/downloads) documents PMTiles extraction and ODbL Produced Work with OpenStreetMap attribution. A Green Core extraction must retain source date/version, bounds, zoom range, byte count and SHA-256, attribution and schema/style compatibility. The source boundary for [Kartverket N50](https://kartverket.no/api-og-data/kartgrunnlag-fastlands-norge) is separate; use explicitly licensed downloads, not tile scraping. N50 requires a new conversion/style qualification, potentially a later topo option. [Geofabrik Norway](https://download.geofabrik.de/europe/norway/) listed raw OSM PBF at about 1.3 GB and Shortbread MBTiles at 5.3 GB in the consulted catalogue; these are indicative distribution sizes, not browser-ready PMTiles or device measurements. Raw extracts enable self-produced tiles but increase pipeline, style and licensing work; defer unless useful compared with the existing renderer-compatible route.

A proposed test sequence: extract one mainland national low-zoom overview (explicit scope excludes Svalbard/Jan Mayen unless separately covered), then a fixed detailed region, e.g. Oslo/Lillestrøm, using an explicitly pinned input. Measure actual bytes and verification memory, test named roads/places at the advertised zoom range, selected coverage outside the fixture, transitions without losing the camera or authored data, interrupted downloads, storage denial/eviction and offline restart. Only advertise nationwide offline availability after that overview actually works; distinguish it from detailed regional readiness, including gaps and outside coverage. The current whole-buffer package candidate #124 has a provisional 64 MiB cap, not a phone capacity measurement; do not assume a full national high-detail package fits. Use separate identity-scoped cache entries, explicit select/download/remove, independent basemap/reference-layer toggles, and a safe fallback. Never cache detailed Kartverket WMTS tiles as an offline product or prefetch public OSM tile servers. No new archive acquired, transformed or redistributed in this assessment; data acquisition, runtime integration and actual device tests remain open.
