# GC-SRC-006 — explicit place and address lookup

Kartverket developer guidance updated 14 July 2026 and OpenAPI address
1.2.0 at [address schema](https://ws.geonorge.no/adresser/v1/openapi.json)
document indexed address query `/adresser/v1/sok`. Address page is
zero-based; `sok` accepts a normal search string; `treffPerSide` bounds
the page; `utkoordsys` specifies coordinate reference. Results are
`adresser[]`, with `adressetekst`, municipality/post place and
`representasjonspunkt.{epsg,lat,lon}`. Do not return dwelling unit
numbers or use address lookup as a person directory.

[SSR OpenAPI 1.1](https://ws.geonorge.no/stedsnavn/v1/openapi.json)
documents `/navn`, first page 1, `sok`, `treffPerSide`, `utkoordsys`,
`navn[]`, `skrivemåte`, municipality/type and
`representasjonspunkt.{koordsys,nord,øst}`. Its documented canonical
server is `https://api.kartverket.no/stedsnavn/v1`; the older ws.geonorge
host is a proxy. A representation point is not a parcel, building
entrance, exact route, or evidence of current access. Preserve name
variants and distinguishing context rather than merging names by string.

[Provider terms](https://kartverket.no/api-og-data/vilkar-for-bruk):
free products CC BY 4.0 with attribution; systematic SSR extraction
requires SSR credit. Use bounded interactive lookups only with visible
Kartverket credit. No bulk acquisition or redistribution; no login/key.
Explicit query submit, no geolocation or workspace content transmitted
automatically. Only entered search phrase leaves device; provider sees
IP. No search history, telemetry or caching by application, and no
result is automatically added to the workspace. Ask for EPSG:4326 and
validate returned CRS and coordinate bounds. Timeout, cancellation,
malformed and empty response remain distinct. Limit to first 10 results,
indicate that further matches may exist; no automatic paging.

Reviewed 2 December 2026. OpenAPI documents obtained; live query bodies
inaccessible in web tool. Candidate independent bounded hosted probe
uses fixed public city names/address, two results, no retained bodies.
Check CORS and actual schemas at the intended browser origin. Browser
tests use synthetic fixtures only. Do not declare live service
qualification until actual results and browser smoke are observed.


[Run 46871393137](https://github.com/ruishinor/green-core/actions/runs/46871393137), sample job 143426199935: bounded fixed-public query logs report one result each, JSON, EPSG:4326 and CORS for address and place. Bodies not retained; no real user query. This qualifies the sampled HTTP contract only; actual browser, ambiguity, broader coverage and failure acceptance remain separate.


### Stored point address readback (WP-1.12)

[Current Kartverket developer guide](https://proxy.kartverket.no/api-og-data/eiendomsdata/brukarrettleiing-adresse-api), updated 2 November 2026, documents geographic `/punktsok` with `lat`, `lon`, `radius`, `treffPerSide` and `side`; the [official API](https://api.kartverket.no/adresser/v1/) identifies the same point-search operation. This is a separate disclosure/consent boundary from text search because it transmits a stored personal point. Candidate acceptance: explicit user action after explaining that the selected coordinates and IP leave the device, bounded radius and result limit, request only necessary address fields, no automatic lookup on selection/pan/open/reload, timeout/cancel and result bound, distinguish nearby registered address from the actual stored position (no implied entrance or access), no address history or automatic geometry/provenance mutation. If offline or denied, preserve local coordinate readback. Qualify live response schema, endpoint and CORS using fixed synthetic/public test inputs before enabling; reuse the existing explicit search candidate's proven mechanics where compatible. No live request or address result stored in this review.

### Owner-directed interactive suggestions — 3 December 2026

The owner's newer direction supersedes explicit-submit-only interaction. [Kartverket's developer guide](https://proxy.kartverket.no/api-og-data/eiendomsdata/brukarrettleiing-adresse-api) (displayed update 14 July 2026 at review) documents public browser-based indexed search, partial wildcard queries, and page size control. The candidate defaults to addresses; a 650 ms trailing debounce and minimum three characters limit suggestions, a single current request is cancelled on edit/close/offline, and explicit submit/retry remains available from two characters. Only the typed phrase is sent; no workspace fields or location history. Address suggestions append a wildcard to a letter ending within the existing 100-character limit. Existing response bounds, timeout, attribution and endpoint allowlist remain. Coordinates are a collapsed local camera action with no lookup request or automatic provider switch. The provider guide does not establish a numerical rate limit or live autocomplete performance; require actual bounded provider verification and browser privacy/error checks before release. Do not infer service-wide capacity from the client debounce.

The bounded hosted probe now includes one fixed public address prefix with the same ten-result limit as the candidate, validates MIME, size, CRS and map-compatible latitude, and records only counts/status rather than bodies. A separate mocked browser exercise holds the first suggestion response, changes the query and verifies that a late result cannot replace the newer result. Actual hosted results remain required; this is not a load test or a rate-limit guarantee.

Observed [hosted source probe 47015857945](https://github.com/ruishinor/green-core/actions/runs/47015857945), job 143945046010, PR head `8507ade72406c05adca6558809dac947516a79c9`: passed. The public prefix sample returned ten address results, JSON, EPSG:4326 and CORS. Exact address and place samples each returned one result; nearby lookup returned five. This verifies that sampled HTTP contract only; the browser regression, broader provider behavior and service capacity remain separate. No response bodies retained.

## Change: one search box (handbook C-07, December 2026)

- The app now sends each search to both services at once: the address search (`ws.geonorge.no/adresser/v1/sok`) and the place-name search (`api.kartverket.no/stedsnavn/v1/navn`), with `treffPerSide=5` each, and shows addresses first. There is no kind selector.
- Suggestions start at three characters after a 300 ms pause (was 650 ms). An `AbortController` cancels the previous pair; only the latest pair renders.
- A tab sends at most 20 search pairs a minute; beyond that the person is asked to wait. The services' own limits are not documented in this repository [UNK].
- Without network the box stays usable, says that address search needs a connection, and sends nothing. Coordinates still work.
- What is sent is unchanged: only the typed phrase, never stored coordinates, notes or geometry, and nothing on focus.
- Verification: unit tests (`tests/location-search.test.ts`) and the browser journey with intercepted providers (`e2e/location-search.spec.ts`). No live provider sample was taken for this change.

## Candidate for offline search in the open area, 1 January 2027

On the personal map, the offline combobox can also search the currently open [map reference](GC-SRC-012-map-references.md#numbers-in-the-open-area). This uses only the verified area already in memory. It never prefetches a directory or caches responses from the online text search. The result limit is ten. A query started in this offline search stays local through reconnection. Clear the field to start a new online search. Coordinates, route fields and the separate personal-point disclosure keep their existing scope.
