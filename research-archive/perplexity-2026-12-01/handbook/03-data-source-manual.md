# Volume 03 — Geographic and External Data-Source Manual

Research edition 2026-12-01 · evidence labels as defined in Volume 00 §1 · machine-readable companion: `registers/data-source-catalogue.json`

> **ELI18.** Green Core shows other people's information (warnings, shelters, transport disruptions, addresses) next to your own notes. Every such source has an owner, a set of rules (licence, rate limits, attribution), a format, and a meaning that is easy to get wrong. A yellow MET polygon means "the warning applies to this area". It does **not** mean "it is raining here now". This volume is a recipe card for each source: how to fetch it, how to parse it, how to label it honestly, and how to tell when it is broken.

## 1. Rules that apply to every source

| # | Rule | Why | Where enforced |
|---|---|---|---|
| S-1 | **Server fetches, clients read.** The browser never calls a third-party API directly. The server polls, caches, normalises and serves `ExternalNotice` rows. | Rate limits apply to *us*, not to each phone. Keys stay secret. Identification headers are set once. | `packages/sources` (parsers, pure), future `apps/server/src/ingest/*` (fetchers) |
| S-2 | **Identify yourself.** Send a `User-Agent` (MET) or `ET-Client-Name` (Entur) that names Green Core plus a contact address. | MET requires it [V]([MET ToS](https://api.met.no/doc/TermsOfService)); Entur asks for it [V]([Entur authentication](https://developer.entur.org/pages-intro-authentication)) | `GC_SOURCE_CONTACT` env var (WP-3.1) |
| S-3 | **Use conditional requests and caching.** Respect `Expires`/`Last-Modified`, send `If-Modified-Since`, back off on `429`/`503`. | MET says to use conditional requests and that it throttles abusive clients [V]([MET ToS](https://api.met.no/doc/TermsOfService)) | fetcher wrapper (WP-3.1) |
| S-4 | **Keep provenance on every row.** `provider`, `sourceUrl`, `retrievedAt`, `licence`, `attribution`, `sourceId`, `sent`/`effective`/`expires`. | Lets people judge freshness and lets us honour attribution | `ExternalNotice` schema in `packages/domain` |
| S-5 | **Say what the geometry means.** Each notice carries `extentSemantics` (implemented: `provider_defined_warning_area`, `administrative`, `observed`, `reported`, `inferred`; to add: `facility_point`, `forecast_region`). The UI uses it in wording. | Discovery report §G and the brief ("published geographical coverage" ≠ "confirmed physical effects") | `relation()` returns `overlaps_warning_area`, never "affected" |
| S-6 | **Official ≠ ours.** External items are read-only, visually distinct and never merged into community items. A person may *link* an observation to a notice. | Distinguish civilian capability from official authority (P-3 in Volume 01) | UI and domain model (Volumes 05, 06) |
| S-7 | **Fail visibly.** Each source has a health record (`lastSuccessAt`, `lastError`, `consecutiveFailures`). The UI shows "MET-farevarsler: sist oppdatert 14:05" and turns amber when stale. | A silent empty list looks like "no warnings" | WP-3.2 |
| S-8 | **Public is not the same as reusable.** Licence is recorded per source from the provider's own terms page; anything unclear is marked `[U]` and not redistributed. | Explicit instruction in the brief | §4 below |
| S-9 | **Pin samples as fixtures.** Every parser is tested against a real response saved in `evidence/api-samples/` (copied to `tests/fixtures/`). | Formats drift; tests catch it | `tests/sources.test.ts` |

### PowerShell and Windows note

Every retrieval recipe below gives a Bash `curl` command (executed on Linux during this research unless stated) and a **PowerShell 7** equivalent. **PowerShell was not available in the research sandbox, so none of the PowerShell lines were executed [U].** They use only `Invoke-RestMethod`/`Invoke-WebRequest` with `-Headers` and `-OutFile`, which are documented cmdlet parameters [D]. Run them once on Windows and record the result in `evidence/research-log.md` (WP-0.3).

Use `curl.exe` (not the PowerShell `curl` alias) if you prefer identical behaviour on Windows 10/11, which ship `curl.exe` [D].

## 2. Source catalogue at a glance

| ID | Source | What Green Core uses it for | Milestone | Access | Status in reference slice |
|---|---|---|---|---|---|
| DS-01 | MET Norway MetAlerts 2.0 | Weather, flood-related weather, wind, ice, forest-fire danger warnings with polygons | M2 | Open, no key, identifying User-Agent | **Parser implemented and tested** [O] |
| DS-02 | MET CAP feed (same alerts, CAP 1.2 XML) | Authoritative alert detail, multilingual text | M2 | Open | Shared CAP parser implemented; tested on NVE CAP and synthetic Update/Cancel, **not yet on a MET CAP document** [O] |
| DS-03 | NVE flood warnings (Flomvarsling) | Flood warnings per municipality/region | M2 | Open, no key | **CAP parser tested on a real NVE flood message** [O] |
| DS-04 | NVE landslide warnings (Jordskredvarsling) | Landslide warnings | M3 | Open | Endpoint documented [D]; not fetched in slice |
| DS-05 | NVE avalanche warnings (Varsom snøskred) | Avalanche danger per region | M3 | Open | Endpoint documented [D]; not parsed |
| DS-06 | DSB public shelters (Tilfluktsrom) WFS | Show nearest public shelters | M2 | Open WFS, GML only; **WFS discontinued 2027-01-01** [V] | **Parser + reprojection implemented and tested** [O]; replacement API to be found |
| DS-07 | Kartverket topographic WMTS (topo, grayscale) | Online Norwegian basemap | M1 | Open, CC BY 4.0 | Capabilities + one tile fetched [O]; not wired into UI |
| DS-08 | Kartverket/Geonorge address search | Search box, reverse geocode a point | M1 | Open | Sample fetched [O]; not wired |
| DS-09 | Kartverket place names (Stedsnavn) | Search for places that are not addresses | M1 | Open | Sample fetched [O] |
| DS-10 | Kartverket kommuneinfo (point → municipality) | Label items with municipality; pick NVE region | M2 | Open | Sample fetched [O] |
| DS-11 | Protomaps OpenStreetMap basemap (PMTiles) | Offline basemap per region | M1 | Download, ODbL | **Implemented; offline start verified in Chromium** [O] |
| DS-12 | Entur real-time (SIRI SX) and Journey Planner GraphQL | Public transport disruptions | M3 | Open, `ET-Client-Name` | GraphQL sample (54 situations) fetched [O]; not parsed |
| DS-13 | Statens vegvesen DATEX II traffic messages | Road closures, incidents | M3 (conditional) | **Requires account** | Endpoint returned 401 without credentials [O] |
| DS-14 | Krisinformation.se | Swedish crisis news (border communities only) | M5 (conditional) | Open | Sample fetched [O]; Swedish-only content |
| DS-15 | OpenStreetMap standard tile server, Nominatim | **Not used in production** | — | Usage policy restricts heavy use | Policy read [V] |
| DS-16 | NVDB (road database) | Road network attributes | Deferred | Open | `/status` probe returned 404 [O]; correct endpoint not established [U] |
| DS-17 | Power-outage information | Outage areas | Deferred | — | **No national open source found** [U] |
| DS-18 | Hjertestarterregisteret (defibrillators) | Nearest AED | Deferred | — | Public API terms not established [U] |

## 3. Recipe cards

### DS-01 MET Norway MetAlerts 2.0 (JSON / GeoJSON)

| Field | Value |
|---|---|
| Owner | Norwegian Meteorological Institute (MET Norway) |
| Documentation | [MetAlerts 2.0 documentation](https://api.met.no/weatherapi/metalerts/2.0/documentation) [V] |
| Endpoints | `/current.json` (active), `/all.json` (active + recent), `/archive.json` (historical), `/test.json` and `/example.json` (test data) [V] |
| Base URL | `https://api.met.no/weatherapi/metalerts/2.0` |
| Auth | None. **Must** send an identifying `User-Agent` (app name + contact); generic agents may be blocked [V]([MET ToS](https://api.met.no/doc/TermsOfService)) |
| Rate limit | Stay below 20 requests/second per application; expect `429` when exceeded; use caching headers [V]([MET ToS](https://api.met.no/doc/TermsOfService)) |
| Licence | Norwegian Licence for Open Government Data (NLOD) 2.0 and CC BY 4.0; credit "Data from MET Norway" [V]([MET licence](https://api.met.no/doc/License)) |
| Format | GeoJSON `FeatureCollection`; each feature a polygon with properties (event, awareness level, title, description, instruction, eventEndingTime, etc.) [O] |
| Coordinates | WGS 84 longitude/latitude [O] |
| Observed size | `current.json` 63.5 kB with 37 features; `all.json` 738 kB (2026-12-01) [O] |
| Geometry meaning | `provider_defined_warning_area`: the area the warning is issued for. **Not** observed effects |
| Poll interval (recommendation) | Every 5 minutes with `If-Modified-Since` [J]. The documentation does not prescribe one [U] |

**Retrieve — Bash (executed [O])**

```bash
curl -sS -A "GreenCore/0.1 (contact: you@example.org)" \
  -H "If-Modified-Since: Tue, 01 Dec 2026 12:00:00 GMT" \
  -o metalerts_current.json -w "%{http_code}\n" \
  "https://api.met.no/weatherapi/metalerts/2.0/current.json"
```

**Retrieve — PowerShell 7 (not executed [U])**

```powershell
$h = @{ "User-Agent" = "GreenCore/0.1 (contact: you@example.org)" }
Invoke-WebRequest -Uri "https://api.met.no/weatherapi/metalerts/2.0/current.json" `
  -Headers $h -OutFile metalerts_current.json
```

**Parse.** `packages/sources/src/index.ts → parseMetAlerts(json, retrievedAt)` returns `{ ok: ExternalNotice[], rejected: {index, reason}[] }`. A malformed feature is rejected and counted, never silently dropped [O]. Awareness level strings like `"2; yellow; Moderate"` are split by `parseAwarenessLevel` [O].

**Test.** `tests/sources.test.ts` parses the saved `metalerts_current.json` ("parses every real feature without rejection"), checks that provider semantics stay explicit, and checks that one malformed feature is rejected without dropping the others [O]. The geographic relationship test compares Turf and PostGIS on 222 alert × probe pairs with 0 disagreements [O].

**Failure modes.** `403` = User-Agent missing or blocked; `429` = too fast; `304` = unchanged (keep cache); empty `features` = genuinely no warnings (show "Ingen aktive farevarsler fra MET" *with* the retrieval time, not a blank list).

### DS-02 MET CAP 1.2 feed

| Field | Value |
|---|---|
| Documentation | [MET CAP v1 profile](https://docs.api.met.no/doc/metalerts/CAP-v1-profile.html) [V] |
| Endpoint | `https://api.met.no/weatherapi/metalerts/2.0/current.rss` lists items, each linking to a CAP XML document [O] |
| Why both JSON and CAP | JSON is easiest to render. CAP is the international standard; it carries `msgType` (Alert/Update/Cancel), `references` to earlier messages, and several languages [V] |
| Licence, UA, rate limit | As DS-01 |

**Parse.** `parseCap(xmlText, "met", retrievedAt, "no")` uses `fast-xml-parser`; `capPolygonToRing` turns the CAP `"lat,lon lat,lon …"` string (note: **latitude first**) into a GeoJSON ring (longitude first) [O]. `reconcileNotices` applies `Update`/`Cancel` chains through `references`, so a cancelled alert disappears instead of lingering [O].

**Trap.** CAP polygons are lat,lon; GeoJSON is lon,lat. A swapped polygon lands in the Indian Ocean. The test "swaps CAP lat,lon to GeoJSON lon,lat and closes rings" guards this [O]. The CAP parser has been run on NVE messages only; add a MET CAP fixture before relying on it for MET (WP-3.3).

### DS-03 NVE flood warnings

| Field | Value |
|---|---|
| Documentation | [NVE Flomvarsling API](https://api.nve.no/doc/flomvarsling/) [V] |
| Base | `https://api01.nve.no/hydrology/forecast/flood/v1.0.10` |
| CAP feed | `…/api/CAP/Feed/1` (RSS listing; observed title "Flomvarsler for Norge") → `…/api/Cap/Id/{id}` (CAP XML) [O] |
| Licence | NLOD per [NVE API overview](https://api.nve.no/doc/) [V]; attribution text "Data fra NVE" is our proposal [J] — confirm the provider's preferred wording [U] |
| Geometry meaning | CAP `area` for the warning; may be municipality-based rather than a drawn hazard polygon [I] |
| Status | RSS feed (1.8 kB) and one CAP item (27.9 kB) fetched [O]; `tests/sources.test.ts › "parses a real NVE flood CAP message"` passes [O]. The RSS feed listing itself is not parsed yet (WP-3.3) |

```bash
curl -sS -A "GreenCore/0.1 (contact: you@example.org)" -o nve_flood_feed.xml \
  "https://api01.nve.no/hydrology/forecast/flood/v1.0.10/api/CAP/Feed/1"
```

```powershell
Invoke-WebRequest -Uri "https://api01.nve.no/hydrology/forecast/flood/v1.0.10/api/CAP/Feed/1" `
  -Headers @{ "User-Agent" = "GreenCore/0.1 (contact: you@example.org)" } -OutFile nve_flood_feed.xml
```

**Overlap with MET.** MET and NVE both publish warnings that mention flooding. The discovery report suggests deduplication; we recommend **not** merging them, but grouping them visually by area and time with both sources named [J]. Merging across authorities risks inventing a single "official" statement that neither made.

### DS-04 NVE landslide warnings

Same structure as DS-03: `https://api01.nve.no/hydrology/forecast/landslide/v1.0.10/api/CAP/Feed/1` [D, from the NVE documentation; not fetched in this research]. Plan: reuse `parseCap`, add a fixture, add a test (WP-3.4).

### DS-05 NVE avalanche warnings (Varsom)

`https://api01.nve.no/hydrology/forecast/avalanche/v6.3.0/api/RegionSummary/Simple/1/{from}/{to}` returns danger levels per forecast region for a date range; language `1` = Norwegian [D]. **Region polygons are not in this response**; they must be fetched separately or matched by region ID [I]. This is why avalanche is M3, not M2. Geometry meaning: `forecast_region` (value to be added) (a large area with a danger level, not avalanche locations).

### DS-06 DSB public shelters (WFS)

| Field | Value |
|---|---|
| Owner | Norwegian Directorate for Civil Protection (DSB) |
| Endpoint | `https://ogc.dsb.no/wfs.ashx` — layer `layer_340` (Tilfluktsrom) [O] |
| Format | **GML only.** Requesting `outputFormat=application/json` returned HTTP 500 [O] |
| Coordinates | EPSG:32633 (UTM zone 33N) [O]; reprojected to WGS 84 with `proj4` |
| Paging | WFS 2.0 `COUNT` and `STARTINDEX` [O] |
| Licence | **NLOD** per the Geonorge catalogue entry "Tilfluktsrom – Offentlige" [V]([Kartkatalogen](https://kartkatalog.geonorge.no/metadata/uuid/dbae9aae-10e7-4b75-8d67-7f0e8828f3d8)); data.norge.no lists NLOD 1.0 for its distributions [V]([data.norge.no](https://data.norge.no/nb/datasets/17dc5b4a-ac2c-396d-8490-c0b961d6e8da/tilfluktsrom-offentlige)). Attribution "Kilde: DSB" |
| **Service change** | Geonorge alert: the "Tilfluktsrom – Offentlige WFS" service **will be discontinued, effective 1 January 2027**, when DSB Kart is shut down. The dataset stays available from DSB but will be distributed through **DSB's APIs** [V]([Geonorge alert](https://register.geonorge.no/varsler/tilfluktsrom-offentlige-wfs/5c06637a-aaa3-41ee-a8d3-daeb6413a624)). Whether `ogc.dsb.no/wfs.ashx` is the service named in the alert is not established [U]; assume it is at risk |
| Geometry meaning | `facility_point` (value to be added): the shelter location. Capacity attributes are informative; whether a shelter is open or usable is **not** in the data [I] |

```bash
curl -sS -o shelters.xml "https://ogc.dsb.no/wfs.ashx?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=layer_340&COUNT=50&STARTINDEX=0"
```

```powershell
Invoke-WebRequest -OutFile shelters.xml `
  -Uri "https://ogc.dsb.no/wfs.ashx?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=layer_340&COUNT=50&STARTINDEX=0"
```

**Parse.** `parseDsbShelters(gml)` reads `gml:pos`, detects the CRS, reprojects with `proj4` (`+proj=utm +zone=33 +datum=WGS84`) and returns `Shelter` objects [O]. The test asserts every shelter lands inside Norway [O]. Shelters change rarely; refresh daily [J].

**Consequential update (reversal of an earlier draft).** An earlier draft of this volume said the shelter licence was unknown and the 2027 change unconfirmed. Both were checked on 2026-12-01 and are now [V] (rows above). This agrees with the discovery report (H.7). Consequences [R]: (1) do **not** build further on the WFS adapter; keep `parseDsbShelters` as a tested parser for the GML shape only; (2) after 1 January 2027, find DSB's replacement API and its format, and add a fixture and test (WP-2.4b); (3) until then, the shelter layer can ship from a **dated snapshot** (NLOD permits this, with attribution) so it does not break on the cut-over date.

### DS-07 Kartverket topographic WMTS

| Field | Value |
|---|---|
| Capabilities | `https://cache.kartverket.no/v1/wmts/1.0.0/WMTSCapabilities.xml` (fetched, 35.6 kB) [O] |
| Terms | [Kartverket vilkår for bruk](https://www.kartverket.no/api-og-data/vilkar-for-bruk): CC BY 4.0, credit "© Kartverket" [V]. **Geovekst data at zoom 12–20 must not be copied/stored without permission** [V] |
| Consequence | Use Kartverket tiles **online only**; never put them in the offline cache. Offline uses Protomaps/OSM (DS-11) [R] |
| Use | Optional "Topografisk (Kartverket)" basemap toggle in M1 (WP-1.7) |

The raster tile URL pattern is taken from the capabilities document, not hard-coded from memory. Record the exact template in `apps/web/src/basemaps.ts` with the date you read it.

### DS-08, DS-09, DS-10 Kartverket search and municipality lookup

| ID | Endpoint | Sample result (2026-12-01) |
|---|---|---|
| DS-08 Address search | `https://ws.geonorge.no/adresser/v1/sok?sok=Storgata%201%20Lillestrøm&treffPerSide=5` | `kartverket_adresse.json` [O] |
| DS-08 Reverse (point) | `https://ws.geonorge.no/adresser/v1/punktsok?lat=59.956&lon=11.049&radius=100` | `kartverket_punktsok.json` [O] |
| DS-09 Place names | `https://api.kartverket.no/stedsnavn/v1/navn?sok=Lillestrøm&treffPerSide=2` | `stedsnavn.json`: "Lillestrøm", type By, 3 hits [O]. A different path variant returned 404 (`kartverket_stedsnavn.json`) — use the `/stedsnavn/v1/navn` form |
| DS-10 Municipality | `https://api.kartverket.no/kommuneinfo/v1/punkt?nord=59.956&ost=11.049&koordsys=4258` | `{"kommunenavn":"Lillestrøm","kommunenummer":"3205","fylkesnavn":"Akershus"}` [O] |

Licence: CC BY 4.0 under Kartverket's general terms [V]. **Search must be debounced (300 ms) and proxied** by our server so that the per-user request rate stays low [J]. Do not use OSM Nominatim for autocomplete: its policy forbids autocomplete and limits to 1 request/second [V]([Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)).

### DS-11 Protomaps OpenStreetMap basemap (PMTiles)

| Field | Value |
|---|---|
| What | A single-file vector tile archive (PMTiles) of OpenStreetMap data in the Protomaps schema |
| Source | Daily planet builds; build `20261130.pmtiles` is 139.9 GB [V]([Protomaps builds](https://build.protomaps.com/20261130.pmtiles), [build metadata](https://build-metadata.protomaps.dev/builds.json)) |
| Licence | OpenStreetMap data is ODbL; Protomaps tiles are a "produced work"; attribution "© OpenStreetMap" required [V]([Protomaps downloads](https://docs.protomaps.com/basemaps/downloads)) |
| Our attribution | "© OpenStreetMap-bidragsytere · Protomaps" (shown in the slice) [O] |
| Extract tool | `pmtiles extract` CLI [V]([PMTiles CLI](https://docs.protomaps.com/pmtiles/cli)) |
| Measured extracts | Lillestrøm (small bbox) 4.6 MB in 12.6 s; Akershus+Oslo to z15 178 MB; all of Norway z12 1.3 GB, z14 4.2 GB [O] |
| Serving | Static file over HTTP with **range requests**; the slice caches the small region file in Cache Storage and serves ranges via `workbox-range-requests` [O]([Workbox range requests](https://developer.chrome.com/docs/workbox/modules/workbox-range-requests)) |

**Extract — Bash (executed [O])**

```bash
pmtiles extract https://build.protomaps.com/20261130.pmtiles lillestrom.pmtiles \
  --bbox=10.98,59.93,11.12,59.99 --maxzoom=15
```

**Extract — PowerShell (not executed [U])** — download `pmtiles.exe` from the go-pmtiles GitHub releases, then:

```powershell
.\pmtiles.exe extract https://build.protomaps.com/20261130.pmtiles lillestrom.pmtiles --bbox=10.98,59.93,11.12,59.99 --maxzoom=15
```

**Consequential note.** A 178 MB regional file over a mobile network is untested (EXP-05). The slice's page-driven download checks `content-length` and retries, but it does not resume partial downloads [O]. See Volume 07 §4.

### DS-12 Entur real-time disruptions

| Field | Value |
|---|---|
| Documentation | [Entur real-time open data](https://developer.entur.no/open-data/realtime) (SIRI SX/ET/VM, GTFS-RT) [V]; [authentication](https://developer.entur.org/pages-intro-authentication) [V] |
| Header | `ET-Client-Name: <company>-<application>` [V] |
| Licence | NLOD [V] |
| Recommended endpoint | Journey Planner GraphQL `https://api.entur.io/journey-planner/v3/graphql`: a query for current `situations` returned 54 items (2026-12-01) [O]. Alternative: SIRI SX REST `https://api.entur.io/realtime/v1/rest/sx` [D] |
| Geometry meaning | Situations reference lines, stops or areas, **not polygons**; mapping needs stop coordinates [I] |
| Milestone | M3 (requires stop lookup and a "lines near my area" relationship) |

```bash
curl -sS -H "ET-Client-Name: greencore-pilot" -H "Content-Type: application/json" \
  -d '{"query":"{ situations { id summary { value language } validityPeriod { startTime endTime } } }"}' \
  https://api.entur.io/journey-planner/v3/graphql -o entur_situations.json
```

```powershell
$body = '{"query":"{ situations { id summary { value language } validityPeriod { startTime endTime } } }"}'
Invoke-RestMethod -Method Post -Uri "https://api.entur.io/journey-planner/v3/graphql" `
  -Headers @{ "ET-Client-Name" = "greencore-pilot" } -ContentType "application/json" -Body $body |
  ConvertTo-Json -Depth 10 | Set-Content entur_situations.json
```

(The exact GraphQL fields above follow the sample we fetched; re-check against Entur's schema explorer before coding WP-3.6 [I].)

### DS-13 Statens vegvesen DATEX II traffic messages

| Field | Value |
|---|---|
| Documentation | [Trafikkmeldinger API](https://dataut.vegvesen.no/en/dataservice/trafikkmeldinger-api) [V] |
| Access | Requires registering for a user account [V]; an unauthenticated call to `…/datexapi/GetSituation/pullsnapshotdata` returned **401** [O] |
| Format | DATEX II XML (large, schema-heavy) [D] |
| Recommendation | Conditional. Only start after a pilot community says road closures matter, and after reading the account terms [R] |

### DS-14 Krisinformation.se

`https://api.krisinformation.se/v3/news?format=json&allcounties=true` returned Swedish news items (sample headline: SE-Alert test on 7 December) [O]. The [open-data page](https://www.krisinformation.se/om-krisinformation.se/oppen-data) describes the API [V]. Only relevant to border communities; **M5 conditional** [R].

### DS-15 OSM standard tiles and Nominatim — do not use in production

The OSMF tile usage policy forbids heavy use and bulk download, and requires a valid User-Agent and attribution [V]([OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/)). Nominatim allows at most 1 request/second and no autocomplete [V]([Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)). Both are acceptable for a one-off developer test and nothing more.

### DS-16 to DS-18 Deferred or unknown sources

| ID | What we tried | Result | Next step |
|---|---|---|---|
| DS-16 NVDB | `GET …/status` | 404 [O] | Find the current NVDB API base URL in Vegvesen's documentation before any use [U] |
| DS-17 Power outages | Searched for a national open outage API | None found [U]. Outage maps are per grid company [I] | Ask pilot communities which grid company serves them; check that company's terms. Until then, outages are **community observations** only |
| DS-18 Defibrillators | Looked for Hjertestarterregisteret public API terms | Not established [U] | Contact the registry; do not copy its data from its web map |

## 4. Licence and attribution summary

| Source | Licence | Attribution string to show | Offline caching allowed? |
|---|---|---|---|
| MET | NLOD 2.0 + CC BY 4.0 [V] | "Data fra MET Norge" | Yes, with attribution [I] |
| NVE | NLOD [V] | "Data fra NVE" (wording to confirm) | Yes [I] |
| Kartverket (tiles, search) | CC BY 4.0 [V] | "© Kartverket" | **No for Geovekst zoom 12–20 tiles** [V]; search results can be stored with an item [I] |
| Protomaps/OSM | ODbL (data), produced work (tiles) [V] | "© OpenStreetMap-bidragsytere · Protomaps" | Yes [V] |
| DSB shelters | NLOD [V] | "Kilde: DSB" | Yes, with attribution [I] |
| Entur | NLOD [V] | "Data fra Entur" | Yes [I] |
| Vegvesen DATEX | Account terms not read [U] | — | Unknown |

"Offline caching allowed" entries marked [I] are inferences from the licence type; they are not legal opinions (Volume 10 §3).

## 5. Normalised model: `ExternalNotice`

As implemented in `packages/sources/src/index.ts` [O] (abridged):

```ts
type ExtentSemantics = "provider_defined_warning_area" | "administrative" | "observed" | "reported" | "inferred";
interface ExternalNotice {
  provider: "met" | "nve";       providerId: string;            // CAP identifier
  msgType: "Alert" | "Update" | "Cancel";  references: string[];  // earlier messages this one updates/cancels
  event: string; title: string;
  level: 1 | 2 | 3 | 4 | null;   levelColour: string | null;    // 2 yellow, 3 orange, 4 red
  severity: string | null; certainty: string | null;
  validFrom: string | null; validTo: string | null; municipalities: string[];
  geometry: Geometry; extentSemantics: ExtentSemantics;
  description: string; instruction: string;
  sourceUrl: string | null; retrievedAt: string; attribution: string;
}
```

Gaps to close in WP-3.1 [R]: add `licence` (the slice keeps only `attribution`), widen `provider` beyond MET/NVE, and add `"facility_point"` and `"forecast_region"` to `ExtentSemantics` for shelters and avalanche regions. Shelters currently use a separate `Shelter` type.

The relationship to a community item is computed, not stored as truth: `relation(notice, myGeometry)` returns `"overlaps_warning_area"` or `"outside_warning_area"` [O]. UI wording: "Området ditt overlapper et farevarsel (gult nivå) fra MET". It never says "berørt" (affected). The test "answers overlap with provider-area wording, not impact" guards this [O].

## 6. How to add a new source (checklist for a person or an agent)

1. Find the provider's **own** terms page. Record the licence, attribution, rate limits and identification rules in `registers/data-source-catalogue.json`. If you cannot find them, set `"licence": "unknown"` and stop at display-only.
2. Fetch one real response with the commands above. Save it under `tests/fixtures/<source>/` with the date in the filename.
3. Write a pure parser in `packages/sources` that returns `{ ok, rejected }`. No network calls inside parsers.
4. Write a test that parses the fixture and checks: count, coordinate order (inside Norway's bounding box), time fields parse, and every row has `licence` and `attribution`.
5. Add a fetcher in `apps/server/src/ingest/<source>.ts` that uses the shared wrapper (User-Agent, conditional request, back-off, health record).
6. Decide `extentSemantics` and write the UI sentence that describes it. Ask "could a reader take this as confirmation of physical effects?" If yes, rewrite it.
7. Add the attribution to the map's attribution control when the layer is visible.
8. Update `registers/requirements-traceability-matrix.csv` (GC-R14…R17) and the acceptance matrix.
