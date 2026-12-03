# GC-SRC-005 — Kartverket online topographic background

The [offline mainland map](GC-SRC-008-offline-norway.md) uses a separate, licensed overview export from the WMS service.

Reviewed 2 December 2026. Publisher Kartverket. Official WMTS colour
`topo` and grey `topograatone`, PNG, EPSG:3857, tile matrix webmercator,
fixed REST template
`https://cache.kartverket.no/v1/wmts/1.0.0/{layer}/default/webmercator/{z}/{y}/{x}.png`.
[Provider documentation](https://cache.kartverket.no/) and
[embedding example](https://www.kartverket.no/til-lands/kart/bygge-inn-kart-pa-nett)
explicitly document these display uses. [Public catalogue](https://data.norge.no/nb/data-services/85e935ae-ec7e-3f1d-8ba2-2b507986673e/topografisk-norgeskart-wmts-cache)
(updated 20 March 2026) describes national topographic coverage, scale
datasets N50–N2000 plus detailed mapping, elevation and depth.

[Terms of use](https://kartverket.no/api-og-data/vilkar-for-bruk)
(updated 8 January 2025): CC BY 4.0 free products; credit © Kartverket
with link. The terms distinguish Geovekst material at detailed zooms
12–20: display as provided is permitted, but copying or other uses
require specific permission. Adopt ordinary on-demand viewing as a
development candidate; no bulk download, proxy mirror, app-managed
offline cache, derivative vector extraction or redistribution. Browser's
ordinary HTTP cache is not an offline package. Retain original tiles,
attribution and no-referrer policy. No key, credentials or new paid
service. No user-authored data in tile URLs; provider sees network IP
and requested tile extent. Explicit session choice; local mode remains
available. Do not assume grey is a separate street dataset.

Capabilities URL and sample tile were inaccessible from the web retrieval
environment and container DNS resolution failed. Source documentation
verified, live service bytes, CORS, actual zoom limits, rates, provider
availability and geographic completeness not independently verified.
Use a conservative client maximum zoom 18 pending actual capabilities.
Browser regression uses a synthetic same-size PNG through route
interception, not downloaded geographic data or provider traffic.
Require live sample and browser smoke at fixed public locations before
release; no claim of current live coverage or availability from mocks.
No source licence grant for other layers or address/place APIs. Separate
source qualification required for those and downloadable offline maps.


### Hosted sample evidence

[Run 46871393137](https://github.com/ruishinor/green-core/actions/runs/46871393137), sample job 143426199935: actual log reports both layer links, webmercator matrix IDs 00–18, 256×256 PNG and CORS for z14 colour Oslo (93,496 B), Bergen (121,854 B), Tromsø (81,486 B) and grey Ålesund (57,779 B). Bodies not retained or visually inspected. This supersedes only the earlier inaccessible sample observation. No proof of nationwide geographic completeness, rural/other scale cartography, rates, browser rendering or operational acceptance. No bulk use or caching rights expansion.
