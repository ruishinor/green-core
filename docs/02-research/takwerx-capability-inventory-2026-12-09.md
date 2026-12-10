# TAKwerx ecosystem capability inventory

GC-TW-MARKET / GC-TW-INFRA / GC-TW-PORTFOLIO – consolidated research intake, 9 December 2026. Documented, partially source-verified; no architecture decision or implementation authorization.

Scope: 20 historical first-party marketplace entries and 14 pinned community listings; 37 public account repositories; infra-TAK operational and engineering surfaces plus all 42 entries in its bundled ETL catalogue. These overlapping inventories must not be added together as a count of unique products.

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

Marketplace-specific sequence: Map Depot; Sit Rep; Feature Layer; IPAWS; Atmosphere; MAST; Nearby Drop; FOBS; Map Favorites; KML Replay. See the consolidated sequence below for cross-portfolio priorities. Research may proceed independently without changing P0/M1/M2 priority. Keep one workspace (Map, Items, Plan, Brief), independent sources and explicit local/shared boundaries. Prefer static, internal modules over executable third-party plugins. No architecture change, code reuse, deployment or real data authorized.

## Rights and qualification

Market source declares AGPL-3.0-or-later with a TAK-specific exception; inspect the actual licence and exception for any intended reuse. Each repository and dataset has separate rights. Public access, a signed APK or listing is not a security review or permission to redistribute. Study concepts and reimplement independently if rights are unclear. No APK installed, external command executed, runtime test, independent audit or licence clearance performed. Recheck live catalogue before claiming current versions or completeness.


## infra-TAK inventory (GC-TW-INFRA)

### Source and scope

Inspected 9 December 2026 at [infra-TAK 1ecbcf18](https://github.com/takwerx/infra-TAK/tree/1ecbcf18d3ea56115af0982eb7d6db90420eb54e); README identifies v10.4.13-alpha. Recursive tree returned 998 entries (files and directories), including 643 blobs under tests/; neither count is a count of independent capabilities or passing tests. Read the README, architecture, installation, recovery, security practices, Guard Dog, simulator, module-development documentation and selected implementation files (registry, hands-off, client feed, ATLAS, bundled ETL catalogue). Inspected filenames for other surfaces; not a line-by-line audit of all files or execution of the stack.

The appliance is a single Flask/Gunicorn console under systemd orchestrating separate applications through Docker/system packages. Settings are JSON, not a database; that statement applies to the console, not the managed applications. The documented platform matrix covers Ubuntu 22.04/24.04 and Rocky/RHEL 9; ARM64 support has limitations. The upstream console's one-host operational model is not a replacement for Green Core's local-first web client, Hono/PostGIS reference server or host-neutral deployment contracts. See [architecture](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/ARCHITECTURE.md) and [installation](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/docs/INSTALL.md).

### Component and operational inventory

Evidence confidence: H = pinned implementation or repository structure directly inspected; M = upstream documentation; L = filename/label only. Fit uses A–D above. H is not runtime or security assurance. Rows cover named operational capabilities, not one row per script, template or managed application.

| ID | Component / surface | Capability | Evidence / fit | Green Core disposition |
| --- | --- | --- | --- | --- |
| TW-I01 | Console / installer | Single management entry point, setup, version/update control | M/A | Compare small documented deployment/recovery path; no privileged web console needed. |
| TW-I02 | TAK Server | CoT server deployment and configuration | M/B | Interoperability research only, not a server replacement. |
| TW-I03 | Federation Hub | Multi-server connectivity | M/C | Defer until real cross-community need and governance. |
| TW-I04 | Authentik | Identity, LDAP/SSO | M/B | Compare managed identity with current server access model; no migration implied. |
| TW-I05 | TAK Portal | User and certificate administration | M/C | Enrollment and lifecycle reference; avoid separate portal without demand. |
| TW-I06 | Caddy | TLS and reverse proxy | M/A | Existing synthetic host; compare configuration and renewal failure handling. |
| TW-I07 | CloudTAK | Web mapping and integration | M/A | Comparative interaction and data-lifecycle research. |
| TW-I08 | MediaMTX | Video streaming | M/C | Outside initial product scope; avoid media infrastructure. |
| TW-I09 | TAK Video Restreamer | Media conversion and redistribution; conflicts with MediaMTX | M/C | Defer; dependency/conflict declaration is transferable. |
| TW-I10 | Node-RED | Flow-based data integration | M/B | Compare explicit adapters vs generic automation; no arbitrary runtime flows. |
| TW-I11 | Email Relay | Outbound notifications | M/B | Service alerts distinct from end-user communication; prefer minimal provider-neutral design. |
| TW-I12 | Guard Dog | Health checks, alerts, controlled recovery | M/A | Process/readiness separation, persistence, disk, failure thresholds, cooldowns. |
| TW-I13 | Module registry | Descriptors, lifecycle, dependency/conflict rules, job status | H/A | Static capability contracts, not a public plugin framework. |
| TW-I14 | Privilege broker / SELinux | Separation of console and privileged operations | M/B | Least privilege and bounded operations; do not reproduce host broker. |
| TW-I15 | Connectivity / relay / DDNS | Connectivity setup and remote reachability | M/C | Document network failure, recovery and supported host modes. |
| TW-I16 | NetBird | Overlay-network management | M/C | Optional private pilot access alternative; qualify independently. |
| TW-I17 | Firewall / Fail2ban / hardening | Host security and network exposure | M/B | Minimal host security baseline; use provider controls where appropriate. |
| TW-I18 | Certificate management | TLS and machine/client identity | M/B | Expiry monitoring, rotation and recovery, no custom CA unless justified. |
| TW-I19 | EUD Remote Assist | Remote support | M/D | Defer; separate authorization and privacy risks. |
| TW-I20 | WebODM | Aerial imagery processing | M/C | Defer; only licensed prepared geographic inputs if needed. |
| TW-I21 | Cesium Tiles | 3D geographic data | M/C | Defer; 2D nationwide and offline coverage first. |
| TW-I22 | ATLAS and supporting modules | Managed Android devices, identity, roster, backup and renewal | H/C | Not for personal BYOD; no device control, tracking or enrollment requirements. |
| TW-I23 | Client Feed | Token-scoped read-only GeoJSON/ArcGIS publishing | H/A | Study selective publication, revocation, source namespace; no location feed enabled. |
| TW-I24 | MeshRelay | Communications module | H/C | Deferred native communications research. |
| TW-I25 | ETL Runner | Local execution of catalogue integrations | H/A | Study review, pinning, source isolation; prefer first-party bounded read-only adapters. |
| TW-I26 | TAK Simulator / plugin | Synthetic scenarios and controlled activity | M/A | Isolated synthetic qualification, repeatable event sequences, deterministic clocks and cleanup. |
| TW-I27 | Hands-off switch | Stop automatic intervention, retain monitoring | H/A | Operator control for maintenance and recovery; do not disable essential alerts. |
| TW-I28 | Recovery tooling | Independent SSH path, rollback, credentials recovery | M/A | Separate app recovery from service/host restoration; rehearse and document. |
| TW-I29 | Source/version verification helpers | CloudTAK source, TAK Portal/Server tested-version records | H/B | Tie qualified integrations and releases to exact revisions. |
| TW-I30 | Logs/status/times and health endpoints | Observable operational state | H/A | Redacted diagnostic events, useful error status, freshness and retention. |
| TW-I31 | Security/release/CI infrastructure | Scans, lint, pin checks, test gates and patch classification | H/A | Risk-based checks, exact candidate and release evidence, no unsupported compliance claims. |
| TW-I32 | Marketplace/help/customization/login | Operator-facing configuration and discovery | H/B | Review concise state and recovery affordances, not a new admin UI. |

Principal evidence: [module registry](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/modules/__init__.py), [module development](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/docs/MODULE-DEVELOPMENT.md), [Guard Dog](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/docs/GUARDDOG.md), [hands-off](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/modules/hands_off.py), [client feed](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/modules/clientfeed.py), [ATLAS](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/modules/atlas.py), [simulator](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/docs/SIMULATOR.md), [recovery](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/docs/RECOVERY.md), [security practices](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/docs/SECURITY-PRACTICES.md). Some H rows denote presence of source paths, not full behavioural inspection.

### Nested operational capabilities and limits

- Guard Dog documents connectivity, process, database, resource exhaustion, storage/I/O, certificates, optional managed-service monitoring and maintenance checks; repeated-failure thresholds, boot delays, cooldowns and alert-only treatment for some conditions. Adapt thresholds to measured Green Core failure modes rather than copy them. Its network probe or process check does not establish application usability or data integrity.
- Registry directly demonstrates validated descriptors and per-module in-memory job state/locks. Its dependency-detection error is deliberately fail-open as a hint, not an authorization gate. Its background jobs are not evidence of durable scheduling, multi-process exclusion or transactional recovery; Green Core should preserve durable lifecycle, idempotency and fail-closed authorization for shared operations.
- Simulator documents eight presets (demonstration, wildfire, wilderness SAR, law-enforcement perimeter, disaster coordination, aviation, load and sensor showcase), pause/tempo, expiry and cleanup. The transferable subset is civilian synthetic event/task/observation lifecycles and load tests. Use separate synthetic environments and identities; do not reproduce the option of injecting synthetic records into live groups. No simulator deployed or scenario executed. Synthetic behaviour is not genuine adoption evidence.
- Client Feed documents per-consumer revocable tokens scoped by channels and two geographic representations. Green Core should prefer explicit selected-record exports over a continuously exposed people/position feed; test non-disclosure, revocation and expiry. No live federation or tracking.
- Security practices describe SBOMs, signed releases, vulnerability scans, exposure/patch triage, fresh installs, upgrade/rollback and soak checks. The upstream document explicitly states no independent audit or certification; reported practices and standards alignment are not verified compliance. Review only applicable controls and actual evidence.
- Repository CI includes PR checks, CodeQL, ETL catalogue freshness, CloudTAK plugin nightly and Scorecard workflows; presence is not passing status. Platform installer executes privileged changes; never run upstream install commands or scripts merely to evaluate a design.

### ETL catalogue inventory (42 records)

Pinned [bundled catalogue](https://github.com/takwerx/infra-TAK/blob/1ecbcf18d3ea56115af0982eb7d6db90420eb54e/modules/etlrunner/catalog.json) and [separate signed-catalogue repository](https://github.com/takwerx/infratak-etl-catalog/tree/f09606ba8df1a0f6193e3127817c32269e6a1230) were read on 9 December 2026. Both have serial 202611240417 and 42 entries; raw UTF-8 text is identical in the two retrieved files. The following table is exhaustive for the bundled catalogue, not all ETLs in the wider TAK ecosystem. Versions, installable flag and presence of review metadata are copied from the pinned JSON; categories and fit are analyst classifications. Review recorded does not establish independent security assurance, working integration, licensing or suitability. Missing review metadata or a non-installable flag must not be interpreted as ready. The signed catalogue README describes Ed25519 verification, monotonic serial, pinned source revisions, offline signing and retention of the last accepted catalogue; signature verification was not executed here.

| ID | Adapter | Version | Category / fit | Installable flag | Review metadata |
| --- | --- | --- | --- | --- | --- |
| TW-E01 | Active 911 | 4.13.0 | Dispatch / C | Yes | Recorded |
| TW-E02 | ADS-B Exchange | 5.19.0 | Aviation / C | Yes | Recorded |
| TW-E03 | AirData | 2.16.0 | Aviation / C | Yes | Recorded |
| TW-E04 | ALERTWest | 2.5.0 | Hazard imagery / C | Yes | Recorded |
| TW-E05 | Axon | 1.20.0 | Agency systems / D | Yes | Recorded |
| TW-E06 | BRINC | 1.10.0 | Aviation / C | Yes | Recorded |
| TW-E07 | BUDDI | 1.16.0 | Tracking / C | Yes | Recorded |
| TW-E08 | CalTopo | 5.21.0 | Mapping / A | Yes | Recorded |
| TW-E09 | Cell Ping | 1.5.0 | Tracking / C | No | Recorded |
| TW-E10 | CentralSquare | 1.14.0 | Dispatch / C | Yes | Recorded |
| TW-E11 | Colorado Avalanche Information Center | 3.20.0 | Public hazard / A | Yes | Recorded |
| TW-E12 | COtrip Dynamic Message Signs | 4.14.0 | Transport / B | Yes | Absent |
| TW-E13 | COtrip Incidents | 5.16.0 | Transport / B | Yes | Recorded |
| TW-E14 | COtrip Snowplows | 4.16.0 | Transport / B | Yes | Recorded |
| TW-E15 | COtrip Traffic Cameras | 2.17.0 | Transport / B | Yes | Recorded |
| TW-E16 | COtrip Weather Stations | 3.13.0 | Weather / A | Yes | Absent |
| TW-E17 | Cursor-on-Target Webhook | 1.6.0 | Interchange / B | Yes | Recorded |
| TW-E18 | DJI FlightHub 2 | 1.10.0 | Aviation / C | Yes | Recorded |
| TW-E19 | DroneSense | 2.17.0 | Aviation / C | Yes | Recorded |
| TW-E20 | Ensurity Mobile | 1.10.0 | Tracking / C | Yes | Recorded |
| TW-E21 | Esri ArcGIS | 7.36.0 | Mapping / A | Yes | Recorded |
| TW-E22 | Everywhere Hub | 1.16.0 | Tracking / C | Yes | Recorded |
| TW-E23 | First Due | 1.6.0 | Dispatch / C | Yes | Recorded |
| TW-E24 | Garmin inReach | 6.5.0 | Tracking / C | Yes | Recorded |
| TW-E25 | GeoJSON | 2.16.0 | Mapping / A | Yes | Recorded |
| TW-E26 | Geotab | 3.14.0 | Tracking / C | Yes | Recorded |
| TW-E27 | JeffCom 911 | 1.22.0 | Dispatch / C | Yes | Recorded |
| TW-E28 | NASA ACERO | 1.12.0 | Aviation / C | Yes | Recorded |
| TW-E29 | Optimus | 1.21.0 | Tracking / C | Yes | Recorded |
| TW-E30 | Santa Tracker | 2.14.0 | Demonstration / B | Yes | Recorded |
| TW-E31 | Shotover | 2.15.0 | Agency systems / D | Yes | Recorded |
| TW-E32 | Skydio | 1.5.0 | Aviation / C | Yes | Recorded |
| TW-E33 | SkyMira | 2.14.0 | Tracking / C | Yes | Recorded |
| TW-E34 | Slack BSAR | 1.16.0 | Coordination / B | Yes | Recorded |
| TW-E35 | Spidertracks | 2.14.0 | Aviation / C | Yes | Recorded |
| TW-E36 | SPOT | 3.13.0 | Tracking / C | Yes | Recorded |
| TW-E37 | Strato | 2.12.0 | Tracking / C | Yes | Recorded |
| TW-E38 | USGS Stream Gauges | 1.7.0 | Public hazard / A | Yes | Recorded |
| TW-E39 | Verkada | 1.22.0 | Agency systems / D | Yes | Recorded |
| TW-E40 | Waze | 1.4.0 | Transport / B | Yes | Recorded |
| TW-E41 | WildWeb CAD | 4.16.0 | Dispatch / C | Yes | Recorded |
| TW-E42 | CalTopo Two-Way Sync (community) | 5.19.1 | Mapping / A | Yes | Recorded |

Prioritize GeoJSON and generic geographic-layer contracts; consider Norwegian analogues to public hazard, hydrology and transport adapters (MET, NVE/Varsom, Vegvesen, Entur, Geonorge). Commercial dispatch, aviation, fleet/person tracking, cameras and agency systems generally need separate credentials, rights, purpose and governance; do not enable them by analogy. The two unreviewed entries are COtrip Dynamic Message Signs and COtrip Weather Stations; Cell Ping has a false installable flag. The catalogue is an architectural reference rather than a list of services to adopt.

## Public repository portfolio (GC-TW-PORTFOLIO)

The [TAKwerx account repository search](https://github.com/takwerx?tab=repositories) returned 37 public repositories on 9 December 2026; the second results page was empty. No returned repository was marked archived. This is the observed search result, not a guarantee of unindexed/private repository coverage. Repo count is not distinct product count: some entries are forks, support assets, retired projects or overlapping distribution surfaces. Fork status was not exposed by the retrieved search metadata; do not claim ownership of upstream implementations.

README excerpts were read for atak-plugin-pipeline, atak-plugins, atak-terminal, uas-flight-plan, ATAK-Weather-Plugin, CloudTAK, cloudtak-dispatcher-plugin, cloudtak-crosstak-plugin, infratak-etl-catalog, CloudTAK-Plugin-Lightning, taksyndicate-site, takwerx, mediamtx-installer, tak-server-installer and plss-data. Those assessments are documentary (M); other rows use the marketplace inventory or repository names (M/L). Except pinned infra and market evidence, individual README revisions are not established beyond the access date; do not use these as verified latest versions.

### Infrastructure and engineering (9)

| Repository | Purpose | Fit |
| --- | --- | --- |
| [infra-TAK](https://github.com/takwerx/infra-TAK) | Appliance orchestration and operations | A |
| [infratak-etl-catalog](https://github.com/takwerx/infratak-etl-catalog) | Signed integration catalogue | A |
| [atak-plugin-pipeline](https://github.com/takwerx/atak-plugin-pipeline) | Executable release and recurrence-prevention gates | A |
| [atak-plugins](https://github.com/takwerx/atak-plugins) | Shared development and subtree publication | B |
| [CloudTAK](https://github.com/takwerx/CloudTAK) | Browser map and ETL; full optional upstream ETL requires AWS according to README | A |
| [tak-server-installer](https://github.com/takwerx/tak-server-installer) | Ubuntu/Docker installation; README excludes native RHEL scripts | B |
| [mediamtx-installer](https://github.com/takwerx/mediamtx-installer) | Streaming service deployment | C |
| [atak-terminal](https://github.com/takwerx/atak-terminal) | Android emulator packaging for desktop; not native desktop ATAK | B |
| [takwerx-market](https://github.com/takwerx/takwerx-market) | Versioned extension catalogue | A |

### Mapping and geography (7)

| Repository | Purpose | Fit |
| --- | --- | --- |
| [map-depot](https://github.com/takwerx/map-depot) | Offline maps | A |
| [feature-layer](https://github.com/takwerx/feature-layer) | External layers | A |
| [fobs](https://github.com/takwerx/fobs) | Field observations and geometry editing | A |
| [cursorwerx](https://github.com/takwerx/cursorwerx) | Mouse/trackpad interaction | A |
| [plss-data](https://github.com/takwerx/plss-data) | Regional SQLite packs, R-tree and provenance | A |
| [plss-grid](https://github.com/takwerx/plss-grid) | US land survey grid | D |
| [dozer-country](https://github.com/takwerx/dozer-country) | Terrain analysis | C |

### Environmental and contextual awareness (11)

| Repository | Purpose | Fit |
| --- | --- | --- |
| [sit-rep](https://github.com/takwerx/sit-rep) | Contextual situation reports | A |
| [ipaws-alerts](https://github.com/takwerx/ipaws-alerts) | Public warning lifecycle | A |
| [atmosphere](https://github.com/takwerx/atmosphere) | Environmental layers | A |
| [ATAK-Weather-Plugin](https://github.com/takwerx/ATAK-Weather-Plugin) | Forecasts, staleness and prefetch; README points to Hellikandra releases | A |
| [traffic](https://github.com/takwerx/traffic) | Traffic information | B |
| [cam-depot](https://github.com/takwerx/cam-depot) | Public cameras | B |
| [CloudTAK-Plugin-Lightning](https://github.com/takwerx/CloudTAK-Plugin-Lightning) | User-local lightning overlay | B |
| [firecast](https://github.com/takwerx/firecast) | Wildfire modelling | C |
| [air-aware](https://github.com/takwerx/air-aware) | Aviation awareness | C |
| [uas-flight-plan](https://github.com/takwerx/uas-flight-plan) | Retired; README directs users to AirAware | D |
| [evac-zone](https://github.com/takwerx/evac-zone) | Evacuation geography | B |

### Coordination and communication (7)

| Repository | Purpose | Fit |
| --- | --- | --- |
| [cloudtak-crosstak-plugin](https://github.com/takwerx/cloudtak-crosstak-plugin) | Per-user external connections, not federation | A |
| [cloudtak-dispatcher-plugin](https://github.com/takwerx/cloudtak-dispatcher-plugin) | Events, incidents, assignments and after-action records | A |
| [mast](https://github.com/takwerx/mast) | Activity-oriented toolsets | A |
| [lces](https://github.com/takwerx/lces) | Field reference | B |
| [iwi](https://github.com/takwerx/iwi) | Incident workflow | C |
| [comms](https://github.com/takwerx/comms) | Communication infrastructure awareness | C |
| [signal-df](https://github.com/takwerx/signal-df) | Radio direction finding | D |

### Supporting repositories (3)

| Repository | Purpose | Fit |
| --- | --- | --- |
| [taksyndicate-site](https://github.com/takwerx/taksyndicate-site) | Static documentation and discovery site | B |
| [takwerx](https://github.com/takwerx/takwerx) | Profile and navigation | D |
| [.github](https://github.com/takwerx/.github) | Account configuration; content not assessed | D |

### Additional findings from portfolio

| ID | Reference | Evidence / applicability | Finding, alternative and validation |
| --- | --- | --- | --- |
| TW-P01 | [Engineering pipeline](https://github.com/takwerx/atak-plugin-pipeline) | M/high | Convert proven recurrent defects into narrow executable checks; compare existing Green Core and engineering-template gates. Prefer ordinary repository-owned scripts, not mandatory external AI skill installation. Test against a known negative and expected positive when proportional. |
| TW-P02 | [CrossTAK](https://github.com/takwerx/cloudtak-crosstak-plugin) | M/high for conceptual fit | Separate per-user connections, origin namespaces, access boundaries and expiry; compare explicit imports/read-only adapters first. Test source removal, identity collisions, stale records, privacy and no unintended onward sharing. Pre-release, not an approved interoperability stack. |
| TW-P03 | [Dispatcher](https://github.com/takwerx/cloudtak-dispatcher-plugin) | M/high | Events, assignments, lifecycle, reopening and after-action reports. Compare existing Plan and communication records; avoid building a dispatch system or collecting caller details. Test assignment conflict and history using synthetic data. |
| TW-P04 | [PLSS data](https://github.com/takwerx/plss-data) | M/high for packaging, low for US content | Regional SQLite/R-tree, geometry compression, provenance and count reconciliation. Compare PMTiles for display and local indexed data for feature queries. Validate Norwegian source rights, coverage, size, query speed and offline recovery; do not import US survey data. |
| TW-P05 | [Weather plugin](https://github.com/takwerx/ATAK-Weather-Plugin) | M/high | Cached forecasts, explicit stale/offline state and area prefetch. Prefer qualified Norwegian source and explicit time/coverage; compare existing source contract. |
| TW-P06 | [CloudTAK](https://github.com/takwerx/CloudTAK) | M/high | Comparative browser map, ETL and collaboration research, not a replacement product. Review native interaction and workflow on desktop and phones; verify upstream and fork provenance separately. |
| TW-P07 | [Development workspace](https://github.com/takwerx/atak-plugins) / [site](https://github.com/takwerx/taksyndicate-site) | M/medium | Shared engineering and documentation distribution can reduce drift; prefer Green Core's existing single authoritative Git docs and scoped consumers rather than subtree publication unless independently needed. |

## Consolidated disposition and research sequence

The following sequence combines all three inventories, without adding a second roadmap or treating research priority as delivery authorization. IDs refer to the findings and inventory entries above. Green Core's [current checkpoint](../10-roadmap/checkpoint.md), [qualification register](../08-assurance/qualification-register.md) and accepted scope govern execution. GC-PROD-11 closure does not close M1/M2. First complete existing corrective work, physical-device and recovery qualification; independent desk research may proceed if it does not displace those gates.

| Rank | Candidate | Green Core purpose | Next bounded deliverable / evidence gate |
| --- | --- | --- | --- |
| 1 | Engineering pipeline (TW-P01) | P0 recurrence prevention and engineering-template transfer | Compare executable gates with existing workflows; propose only missing, demonstrated controls and validate on a known failure. |
| 2 | Guard Dog / recovery / hands-off (TW-I12/I27/I28) | P0/M2 operational sustainability | Map existing live/readiness, database and recovery controls; synthetic fault matrix with no destructive autonomous repair. |
| 3 | Simulator (TW-I26), replay (TW-C07) | M1/M2 qualification and exercises | Deterministic synthetic civilian scenario and cleanup; test isolation, reconnect, state/expiry, recovery, accessible interactions. |
| 4 | Map Depot / PLSS data (TW-M14/TW-P04) | P1 offline geographic resources | Compare existing manifests and regional pipeline; interrupted acquisition, corrupt package, capacity, stale coverage, old-cache retention and physical-device recovery. |
| 5 | Signed catalogue / ETL (TW-F02/TW-I25) | P1/P4 source and resource integrity | Versioned manifests with exact source revision/rights/review, negative signature/version/freshness cases if cryptographic signing is justified. Start with existing trusted static manifests rather than an executable marketplace. |
| 6 | CloudTAK / Cursorwerx / FOBS (TW-P06/TW-M05/M10) | P0/P2 map interactions | Compare a few actual user journeys and input modes, preserve accessible alternatives and existing geometry. |
| 7 | CrossTAK / Client Feed (TW-P02/TW-I23) | Future controlled interoperability | Read-only, explicitly scoped synthetic interchange; prove no cross-workspace leakage or onward transmission. |
| 8 | Feature Layer / IPAWS / weather / traffic (TW-F03/TW-P05) | P4 external context | Qualify one Norwegian source at a time, schema/CRS, stale/error/update/cancel, rights and bounded requests. |
| 9 | Sit Rep (TW-F04) | P3/P4 Brief | Compare contextual summary against existing Brief; source provenance and time, distinguish observations from inference and geographic relevance from actual impact. |
| 10 | Dispatcher (TW-P03) | P3/M2 lifecycle | Compare real civilian activities with existing tasks and help/check-in records before proposing changes. |
| 11 | MAST / favorites / resources (TW-F05/TW-C05/TW-M13) | P2/P3 recurring activity usability | Test lightweight templates and navigation before new capability profiles; one shared model. |
| 12 | Nearby Drop (TW-F06) | Future offline transfer | Compare explicit portable archive and native share alternatives; no mesh, automatic sync or peer discovery authorization. |

### Architectural synthesis

Maintain one underlying Green Core workspace with Map, Items, Plan and Brief; optional internal capability interfaces may expose qualified external inputs, package acquisition, contextual views or activity templates. Keep source availability and permissions explicit; distinguish authored data, source snapshots and inference. Separate offline transfer from synchronization and backup; separate synthetic testing from real use. Maintain a simple portable deployment with a recovery path, rather than reproducing a privileged infrastructure appliance, military-oriented tooling, third-party plugin runtime, continuous tracking, institutional dispatch, federation, video or managed devices without an independently demonstrated civilian need.

For cross-project transfer, record the exact source revision, licence, expected benefit, alternatives, test evidence and approval in the existing research/decision workflow. Current infra-TAK declares AGPL-3.0-or-later; its README states pre-v10.1.47 releases were MIT, which does not establish rights for current code or third-party software. Market declares AGPL with a specific exception; other repos and data sources have independent terms. No code copied, source credential used, live system installed, provider deployment initiated, independent audit performed or licensing clearance claimed. The inventory is documentary research, not a release authorization.
