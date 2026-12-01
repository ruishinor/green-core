# Source and Evidence Register

Research edition 2026-12-01. Every consequential claim in the handbook should trace to a row here or to a file in `evidence/`.

## A. Inputs supplied by the owner

| Input | State | Treatment |
|---|---|---|
| `CoRe Awareness — Independent Deep Research.md` (project files) | Present; read; **unchanged** | Used as a design input, not a specification. Upstream IDs (CAP-xx, WF-xx, J-xx, N-xx, G.x, H.x) are cited in Volume 01 |
| Independent Research Assessment | **Not found** in project files | Recorded as missing; reconcile when supplied (Volume 13 §5) |
| Greenfield Product Strategy | **Not found** | Same |
| Illustrations / mock-ups | **Not found** | Same |
| Owner's reflections | **Not found** | Same |
| Existing CoRe Awareness implementation | **Deliberately not inspected** (brief) | Green Core is greenfield |

## B. External sources verified on 2026-12-01 [V]

| Topic | Source | What it established |
|---|---|---|
| Node.js LTS schedule | [nodejs/Release](https://github.com/nodejs/Release) | Supported LTS lines |
| Terra Draw modes, styling, events | [Modes guide](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/4.MODES.md), [Styling guide](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/5.STYLING.md), [Events guide](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/6.EVENTS.md), [README](https://github.com/JamesLMilner/terra-draw) | Select-mode editing flags; adapter compatibility table |
| PMTiles | [CLI](https://docs.protomaps.com/pmtiles/cli), [MapLibre integration](https://docs.protomaps.com/pmtiles/maplibre), [downloads and licence](https://docs.protomaps.com/basemaps/downloads), [build 20261130](https://build.protomaps.com/20261130.pmtiles) | Extract tool, range serving, ODbL attribution |
| Workbox range requests | [Chrome docs](https://developer.chrome.com/docs/workbox/modules/workbox-range-requests) | Serving PMTiles ranges from cache |
| WebKit storage policy | [WebKit blog](https://webkit.org/blog/14403/updates-to-storage-policy/) | Eviction and persistence behaviour |
| Dexie versioning | [Dexie.version()](https://dexie.org/docs/Dexie/Dexie.version()) | Upgrade functions |
| MET Norway | [Terms of service](https://api.met.no/doc/TermsOfService), [Licence](https://api.met.no/doc/License), [MetAlerts 2.0](https://api.met.no/weatherapi/metalerts/2.0/documentation), [CAP profile](https://docs.api.met.no/doc/metalerts/CAP-v1-profile.html) | User-Agent, NLOD/CC BY, endpoints, CAP semantics |
| NVE | [Flood API](https://api.nve.no/doc/flomvarsling/), [API overview](https://api.nve.no/doc/) | Endpoints, NLOD |
| Kartverket | [Terms of use](https://www.kartverket.no/api-og-data/vilkar-for-bruk) | CC BY 4.0; Geovekst z12–20 storage restriction |
| DSB shelters | [Geonorge metadata](https://kartkatalog.geonorge.no/metadata/uuid/dbae9aae-10e7-4b75-8d67-7f0e8828f3d8), [data.norge.no](https://data.norge.no/nb/datasets/17dc5b4a-ac2c-396d-8490-c0b961d6e8da/tilfluktsrom-offentlige), [WFS discontinuation alert](https://register.geonorge.no/varsler/tilfluktsrom-offentlige-wfs/5c06637a-aaa3-41ee-a8d3-daeb6413a624) | NLOD; WFS ends 2027-01-01 |
| Entur | [Authentication](https://developer.entur.org/pages-intro-authentication), [Real-time open data](https://developer.entur.no/open-data/realtime) | `ET-Client-Name`; SIRI SX |
| Statens vegvesen | [Trafikkmeldinger API](https://dataut.vegvesen.no/en/dataservice/trafikkmeldinger-api) | Account required |
| OSM Foundation | [Tile policy](https://operations.osmfoundation.org/policies/tiles/), [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) | Not for production heavy use; no autocomplete |
| Krisinformation.se | [Open data](https://www.krisinformation.se/om-krisinformation.se/oppen-data) | API exists |
| HOT Tasking Manager | [statuses.py](https://raw.githubusercontent.com/hotosm/tasking-manager/develop/backend/models/postgis/statuses.py) | Task lifecycle reference (no code copied) |
| CoMapeo | [roles.js](https://raw.githubusercontent.com/digidem/comapeo-core/main/src/roles.js) | Role model reference (no code copied) |

## C. Direct observations (files in `evidence/`)

| File | Content |
|---|---|
| `research-log.md` | Chronological log of commands, results, findings F-W1…F-W13, F-S1…F-S3, negative controls |
| `api-samples/*` | Raw responses from MET, NVE, DSB, Kartverket, Entur, Krisinformation, Vegvesen (401), NVDB (404) |
| `npm_meta.txt`, `gh_meta.tsv` | Package versions/licences and repository metadata on 2026-12-01 |
| `docs_batch1.json`, `docs_batch2.json` | Fetched documentation extracts |
| `prod-licences.csv` | 124 production dependencies with licences |
| `e2e-screenshots/` | Benchmark screenshots per profile, including offline WebKit |

## D. Claims deliberately not made

No legal-compliance claim (GDPR, ekomloven, accessibility law, CRA, sikkerhetsloven). No cost figures. No claim about real-device or iOS Safari behaviour. No claim that drafts in Volume 11 run. See `open-questions-and-experiments.md`.
