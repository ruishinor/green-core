# TAKwerx Market capability inventory

GC-TW-MARKET – research intake, 9 December 2026. Documented, partially source-verified; no architecture decision or implementation authorization.

## Evidence and boundaries

- [Public marketplace](https://takwerx.github.io/takwerx-market/) and [live product catalogue](https://mapdepot.takwerx.org/depot/product.inf). Earlier conversational snapshot reported 33 plugins (20 TAKwerx, 13 community), last changed 1 December 2026. Neither live endpoint could be independently reread here. Do not treat that count or the old versions as a current complete catalogue.
- Pinned [market source 175a621](https://github.com/takwerx/takwerx-market/tree/175a62106382cc1ae02a48721241e8e4bb18233c): README documents Market 1.12 for ATAK-CIV 5.6/5.7/5.8; [community registry](https://github.com/takwerx/takwerx-market/blob/175a62106382cc1ae02a48721241e8e4bb18233c/community/plugins.json) contains 14 repositories, including MeshRelayTAK listed 1 December. A registry listing is not proof of a downloadable compatible build. [Page generator](https://github.com/takwerx/takwerx-market/blob/175a62106382cc1ae02a48721241e8e4bb18233c/.github/scripts/plugins_page.py) combines live products and community listings; [MarketCatalog](https://github.com/takwerx/takwerx-market/blob/175a62106382cc1ae02a48721241e8e4bb18233c/app/src/main/java/com/atakmap/android/takwerxmarket/MarketCatalog.java) directly inspected.
- Green Core baseline: [scope](../01-product/scope.md), [roadmap](../10-roadmap/product-milestones.md), [checkpoint](../10-roadmap/checkpoint.md), [source qualification](../05-sources/README.md) on main at 574bbe0. GC-PROD-11 closure recorded; M1/M2 physical, recovery and operational gates remain open. Reference implementation is not production acceptance.

## First-party inventory

Historical versions below preserve the earlier observation, except Market's documented 1.12. Individual latest releases and implementation were not verified. A = direct relevance; B = complementary; C = conditional; D = outside current scope. IDs are research finding identifiers, not backlog entries.

| ID | Repository / historical version | Capability | Fit | Green Core question / disposition |
| --- | --- | --- | --- | --- |
| TW-M01 | [AirAware](https://github.com/takwerx/air-aware) 0.8 | Aviation information | C | Defer; civilian airspace source qualification only if justified. |
| TW-M02 | [Atmosphere](https://github.com/takwerx/atmosphere) 0.27 | Environmental overlays | A | P4 MET/NVE/Varsom freshness and cache. |
| TW-M03 | [Cam Depot](https://github.com/takwerx/cam-depot) 1.9 | Public cameras | B | Optional road conditions; rights and privacy. |
| TW-M04 | [Comms](https://github.com/takwerx/comms) 0.10 | Radio infrastructure | C | Defer; communications availability. |
| TW-M05 | [Cursorwerx](https://github.com/takwerx/cursorwerx) 0.5 | Desktop input | A | P0 mouse/trackpad consistency; native web alternatives. |
| TW-M06 | [Dozer Country](https://github.com/takwerx/dozer-country) 0.8 | Terrain suitability | C | Defer; no automated safe-route claim. |
| TW-M07 | [Evac Zone](https://github.com/takwerx/evac-zone) 0.7 | Evacuation geography | B | Qualified public areas and personal plans, not official direction. |
| TW-M08 | [Feature Layer](https://github.com/takwerx/feature-layer) 0.18 | GIS layers | A | P4 bounded source adapters, CRS, provenance. |
| TW-M09 | [FireCast](https://github.com/takwerx/firecast) 0.6 | Wildfire modelling | C | Defer modelling; qualified official hazards first. |
| TW-M10 | [FOBS](https://github.com/takwerx/fobs) 0.7 | Field surveys and boundaries | A | Existing geometry/editing/interchange; compare usability. |
| TW-M11 | [IPAWS Alerts](https://github.com/takwerx/ipaws-alerts) 0.6 | Public alerts | A | P4 CAP update/cancel/expiry semantics; Norwegian sources. |
| TW-M12 | [IWI](https://github.com/takwerx/iwi) 0.3 | Incident workflow | C | Assistance lifecycle only; no medical registry. |
| TW-M13 | [LCES](https://github.com/takwerx/lces) 0.2 | Field reference | B | Offline procedures; existing resource library. |
| TW-M14 | [Map Depot](https://github.com/takwerx/map-depot) 1.17 | Offline map acquisition | A | P1 package catalogue, integrity, storage, interruption, retry. |
| TW-M15 | [MAST](https://github.com/takwerx/mast) 0.1 | Configurable toolsets | A | Activity templates; one underlying workspace. |
| TW-M16 | [PLSS Grid](https://github.com/takwerx/plss-grid) 0.8 | US cadastral grid | D | Data packaging pattern only. |
| TW-M17 | [Signal DF](https://github.com/takwerx/signal-df) 0.3 | Radio bearings | D | Exclude. |
| TW-M18 | [Sit Rep](https://github.com/takwerx/sit-rep) 0.10 | Geographical situation reporting | A | P3/P4 Brief, qualified bounded context; separate facts/inference. |
| TW-M19 | [TAKwerx Market](https://github.com/takwerx/takwerx-market) 1.12 | Versioned capability distribution | B | Resource manifest/version lifecycle, not dynamic code marketplace. |
| TW-M20 | [Traffic](https://github.com/takwerx/traffic) 0.9 | Traffic overlays | B | Vegvesen/Entur disruption sources. |

The table contains 20 identified first-party entries including Market; the live catalogue remains unverified.

## Community registry (14 pinned source entries)

| ID | Repository | Capability | Fit | Disposition |
| --- | --- | --- | --- | --- |
| TW-C01 | [TakVideoWall](https://github.com/RyanR3/TakVideoWall) | Multiple video feeds | D | Defer. |
| TW-C02 | [SARTAK](https://github.com/RyanR3/SARTAK) | SAR incident coordination | B | Volunteer activity records and task handover. |
| TW-C03 | [ATAK ICU](https://github.com/jpat-12/TAK-PluginSuite-ATAK_ICU) | Phone camera streaming | C | Voluntary media only; privacy/bandwidth. |
| TW-C04 | [Hats](https://github.com/Hellikandra/ATAK-Plugin-Hats) | Profiles | B | Separate personal/group/activity context. |
| TW-C05 | [Map Favorites](https://github.com/Hellikandra/ATAK-Plugin-MapFavorites) | Bookmarked places | A | Existing places and navigation. |
| TW-C06 | [ERT](https://github.com/Hellikandra/ATAK-Plugin-ERT) | Arrival estimates | B | Qualified routing, uncertainty. |
| TW-C07 | [KMLReplay](https://github.com/Hellikandra/ATAK-Plugin-KMLReplay) | Timestamped track replay | B | Synthetic exercise evaluation; no continuous tracking. |
| TW-C08 | [TAK Beacon](https://github.com/cfd2474/TAK_Beacon) | Background tracking | D | Outside current scope. |
| TW-C09 | [Nearby Drop](https://github.com/RyanR3/TakNearbyDrop) | Nearby package/file exchange | A | Future offline transfer research, not synchronization. |
| TW-C10 | [KestrelWx](https://github.com/mighkel/ATAK-Plugin-KestrelWx) | Sensor readings | C | Defer external sensor adapters. |
| TW-C11 | [Map Compressor](https://github.com/AM-Ripple2/map-compressor) | Orthomosaic optimization | B | Optional storage-efficient overlay preparation. |
| TW-C12 | [DARS](https://github.com/getdars/dars-atak-plugin) | Drone Remote ID | C | Defer; privacy and scope. |
| TW-C13 | [MeshRelayLite](https://github.com/RyanR3/MeshRelayLite) | PTT with separate app | C | Defer native communications. |
| TW-C14 | [MeshRelayTAK](https://github.com/RyanR3/MeshRelayTAK) | Integrated PTT | C | Alternative to Lite, not additive; defer. |

The 20 historical first-party rows plus 14 pinned community listings are 34 distinct research entries, not a verified simultaneous live plugin count. Classifications are analyst judgement; consult individual rows rather than treating ratings as backlog priorities.

## Research findings and validation

| Finding | Evidence / applicability confidence | Alternatives and next evidence | Disposition |
| --- | --- | --- | --- |
| TW-F01 Offline packages | Medium / high; Map Depot documentation was previously inspected, not runtime tested. | Existing regional PMTiles contracts vs staged download, retain previous verified pack, verify size/digest, space, interrupted transfer, recovery on Android/iPhone. | Research against P1, no replacement. |
| TW-F02 Catalogue integrity | High for pinned parser / high for package lifecycle. Exact-version catalogue, fallback, package+version+hash proof matching; README describes signature checks, not independently tested. | Static versioned manifests and signed/pinned resources before any executable extensions; missing proof must not imply qualification. Test mismatches, stale/fallback and recovery. | Research only. |
| TW-F03 Source adapters and warning lifecycle | Medium / high; catalogue capability descriptions, not code inspection. | Existing CAP fixtures, source qualification, GeoJSON/WFS/OGC/ArcGIS adapters as justified. Test invalid/stale/unavailable, update/cancel and rights. | P4 independent research. |
| TW-F04 Contextual Brief | Medium / high. | Existing Brief and manual source directory versus optional derived contextual reports, source time and geographic relevance distinct from verified impact. | P3/P4 research. |
| TW-F05 Activity configurations | Medium / medium. | Existing templates before optional capability profiles; no separate products, arbitrary runtime plugins or fragmented models. | Defer until M1 workflow evidence. |
| TW-F06 Disconnected transfer | High for community description / medium for fit. | Existing portable archives; compare QR small payloads, system share and local transfer; explicit recipient, preview, dedup, integrity and privacy. | Defer native/mesh; no sync claim. |
| TW-F07 Exercise replay | High for registry description / medium for fit. | Synthetic timestamped records, separate exercise workspace, no real tracking. | Research after core qualification. |

Norwegian source candidates: Kartverket/Geonorge and licensed OSM for maps, MET/NVE/Varsom for warnings/environment, Vegvesen/Entur for transport, DSB and local procedures for reference. Candidate names are not permission, confirmed endpoints or production clearance. Qualify exact publisher, rights, coverage, freshness, failure and storage before integrating.

Suggested sequence: Map Depot; Sit Rep; Feature Layer; IPAWS; Atmosphere; MAST; Nearby Drop; FOBS; Map Favorites; KML Replay. Research may proceed independently without changing P0/M1/M2 priority. Keep one workspace (Map, Items, Plan, Brief), independent sources and explicit local/shared boundaries. Prefer static, internal modules over executable third-party plugins. No architecture change, code reuse, deployment or real data authorized.

## Rights and qualification

Market source declares AGPL-3.0-or-later with a TAK-specific exception; inspect the actual licence and exception for any intended reuse. Each repository and dataset has separate rights. Public access, a signed APK or listing is not a security review or permission to redistribute. Study concepts and reimplement independently if rights are unclear. No APK installed, external command executed, runtime test, independent audit or licence clearance performed. Recheck live catalogue before claiming current versions or completeness.
