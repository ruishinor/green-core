# Reusable Open-Source Asset Register

Research edition 2026-12-01. Metadata from the GitHub API on 2026-12-01, recorded in `evidence/gh_meta.tsv` [O]. Machine-readable: `oss-asset-register.csv`.

**Reuse rule.** Green Core copies **no** source code from these projects. "USE" means a dependency installed from npm under its stated licence (see `dependency-licensing-register.md`). "REFERENCE ONLY" means we read public documentation or data models to learn from them; ideas are not copyrightable, but code and text are, so nothing is copied verbatim [J]. GitHub's `NOASSERTION` means the API could not classify the licence file; check the repository's LICENSE before any use [O].

| Repository | GitHub licence | Last push | Archived | Role | Decision | Note |
|---|---|---|---|---|---|---|
| [better-auth/better-auth](https://github.com/better-auth/better-auth) | MIT | 2026-12-01 | false | Authentication | USE (ADR) | F-S1/F-S3 in our usage, not library defects |
| [postgis/postgis](https://github.com/postgis/postgis) | GPL-2.0 | 2026-12-01 | false | Spatial database | USE (ADR) | GPL-2 server extension, used over the network (not distributed with app code) [J] |
| [JamesLMilner/terra-draw](https://github.com/JamesLMilner/terra-draw) | MIT | 2026-11-18 | false | Drawing modes | USE (ADR) | Pin version; benchmark on every bump |
| [Turfjs/turf](https://github.com/Turfjs/turf) | MIT | 2026-12-01 | false | Client geometry | USE (modules only) | Agrees with PostGIS on 222 real pairs [O] |
| [placemark/togeojson](https://github.com/placemark/togeojson) | BSD-2-Clause | 2026-11-27 | false | KML/GPX → GeoJSON | USE |  |
| [maplibre/maplibre-gl-js](https://github.com/maplibre/maplibre-gl-js) | NOASSERTION | 2026-12-01 | false | Vector map renderer | USE (ADR) | GitHub API reports NOASSERTION; npm registry: BSD-3-Clause [O] |
| [GoogleChrome/workbox](https://github.com/GoogleChrome/workbox) | MIT | 2026-12-01 | false | Service-worker toolkit | USE (ADR) | Range requests for PMTiles |
| [vite-pwa/vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | MIT | 2026-12-01 | false | Vite + Workbox integration | USE |  |
| [honojs/hono](https://github.com/honojs/hono) | MIT | 2026-12-01 | false | HTTP framework | USE (ADR) |  |
| [dexie/Dexie.js](https://github.com/dexie/Dexie.js) | Apache-2.0 | 2026-11-28 | false | IndexedDB with migrations | USE (ADR) |  |
| [protomaps/PMTiles](https://github.com/protomaps/PMTiles) | NOASSERTION | 2026-09-16 | false | Single-file tiles + MapLibre protocol | USE (ADR) |  |
| [protomaps/basemaps](https://github.com/protomaps/basemaps) | NOASSERTION | 2026-09-11 | false | Basemap builds and styles | USE (data ODbL; check asset licences for glyphs/sprites) | WP-1.7 |
| [protomaps/go-pmtiles](https://github.com/protomaps/go-pmtiles) | BSD-3-Clause | 2026-07-22 | false | CLI extract | USE (tooling) | Used to cut the Lillestrøm pack [O] |
| [qgis/QGIS](https://github.com/qgis/QGIS) | GPL-2.0 | 2026-12-01 | false | Desktop GIS for inspecting data | USE AS TOOL | GPL; never linked into Green Core |
| [adobe/react-spectrum](https://github.com/adobe/react-spectrum) | Apache-2.0 | 2026-12-01 | false | React Aria accessible components | USE |  |
| [keycloak/keycloak](https://github.com/keycloak/keycloak) | Apache-2.0 | 2026-12-01 | false | Identity service | NOT CHOSEN | Separate Java service to operate; heavier than needed for a ≤ 30-person pilot [J] |
| [logto-io/logto](https://github.com/logto-io/logto) | MPL-2.0 | 2026-12-01 | false | Identity service | NOT CHOSEN | Extra service to operate [J] |
| [ory/kratos](https://github.com/ory/kratos) | Apache-2.0 | 2026-07-29 | false | Identity service | NOT CHOSEN |  |
| [zitadel/zitadel](https://github.com/zitadel/zitadel) | AGPL-3.0 | 2026-12-01 | false | Identity service | NOT CHOSEN | AGPL |
| [pocketbase/pocketbase](https://github.com/pocketbase/pocketbase) | MIT | 2026-10-26 | true | BaaS | NOT CHOSEN | Archived on GitHub at research time [O] |
| [supabase/supabase](https://github.com/supabase/supabase) | Apache-2.0 | 2026-12-01 | false | BaaS | NOT CHOSEN | Many services to self-host [J] |
| [drizzle-team/drizzle-orm](https://github.com/drizzle-team/drizzle-orm) | Apache-2.0 | 2026-12-01 | false | ORM | TRANSITIVE ONLY | Plain SQL migrations chosen |
| [kysely-org/kysely](https://github.com/kysely-org/kysely) | MIT | 2026-12-01 | false | Query builder | TRANSITIVE (better-auth) |  |
| [geoman-io/maplibre-geoman](https://github.com/geoman-io/maplibre-geoman) | MIT | 2026-11-19 | false | Drawing alternative | NOT CHOSEN | 34 npm dependencies vs 0 for Terra Draw [O]; free/pro feature split not reviewed [U] |
| [mapbox/mapbox-gl-draw](https://github.com/mapbox/mapbox-gl-draw) | ISC | 2026-11-30 | false | Drawing alternative | NOT CHOSEN | Mapbox-oriented; MapLibre 6 compatibility not tested [U] |
| [mapbox/supercluster](https://github.com/mapbox/supercluster) | ISC | 2026-09-03 | false | Point clustering | OPTIONAL | M3+ if point counts grow |
| [mourner/flatbush](https://github.com/mourner/flatbush) | ISC | 2026-11-26 | false | Static spatial index | OPTIONAL | If hit-testing gets slow |
| [Leaflet/Leaflet](https://github.com/Leaflet/Leaflet) | BSD-2-Clause | 2026-12-01 | false | Raster-first renderer | NOT CHOSEN | No native vector tiles |
| [maplibre/maplibre-native](https://github.com/maplibre/maplibre-native) | BSD-2-Clause | 2026-12-01 | false | Native renderer | M5 CONDITIONAL |  |
| [openlayers/openlayers](https://github.com/openlayers/openlayers) | BSD-2-Clause | 2026-12-01 | false | Alternative renderer | FALLBACK (EXP-03) | Only if MapLibre fails the low-end gate |
| [ionic-team/capacitor](https://github.com/ionic-team/capacitor) | MIT | 2026-11-30 | false | Native shell | M5 CONDITIONAL | GC-A01 |
| [tauri-apps/tauri](https://github.com/tauri-apps/tauri) | Apache-2.0 | 2026-12-01 | false | Desktop shell | NOT NEEDED |  |
| [meshtastic/firmware](https://github.com/meshtastic/firmware) | GPL-3.0 | 2026-12-01 | false | Mesh radio | M5 CONDITIONAL | GPL-3.0; separate program only |
| [digidem/comapeo-core](https://github.com/digidem/comapeo-core) | MIT | 2026-12-01 | false | Offline community mapping roles | REFERENCE ONLY | Read roles model; no code copied |
| [getodk/central](https://github.com/getodk/central) | Apache-2.0 | 2026-12-01 | false | Form data collection | REFERENCE ONLY |  |
| [getodk/collect](https://github.com/getodk/collect) | NOASSERTION | 2026-12-01 | false | Offline forms | REFERENCE ONLY |  |
| [hotosm/tasking-manager](https://github.com/hotosm/tasking-manager) | BSD-2-Clause | 2026-12-01 | false | Task-area lifecycle | REFERENCE ONLY | Read status model; no code copied |
| [kobotoolbox/kpi](https://github.com/kobotoolbox/kpi) | AGPL-3.0 | 2026-12-01 | false | Forms platform | REFERENCE ONLY | AGPL |
| [opengisch/QField](https://github.com/opengisch/QField) | GPL-2.0 | 2026-12-01 | false | Field GIS | REFERENCE ONLY | GPL |
| [owntracks/frontend](https://github.com/owntracks/frontend) | MIT | 2026-11-19 | false | Location sharing UI | REFERENCE ONLY |  |
| [traccar/traccar](https://github.com/traccar/traccar) | Apache-2.0 | 2026-12-01 | false | GPS tracking | REFERENCE ONLY | Apache-2.0; M5 tracking reference |
| [umap-project/umap](https://github.com/umap-project/umap) | NOASSERTION | 2026-11-30 | false | Collaborative map UX | REFERENCE ONLY | NOASSERTION on GitHub [O]; licence not reviewed [U]; do not copy |
| [ushahidi/platform](https://github.com/ushahidi/platform) | NOASSERTION | 2026-11-27 | false | Crisis reports | REFERENCE ONLY | NOASSERTION on GitHub [O]; licence not reviewed [U] |
| [graphhopper/graphhopper](https://github.com/graphhopper/graphhopper) | Apache-2.0 | 2026-12-01 | false | Routing engine | M5 CONDITIONAL |  |
| [valhalla/valhalla](https://github.com/valhalla/valhalla) | NOASSERTION | 2026-12-01 | false | Routing engine | M5 CONDITIONAL |  |
| [komoot/photon](https://github.com/komoot/photon) | Apache-2.0 | 2026-11-23 | false | Geocoder | NOT NEEDED | Kartverket APIs cover Norway |
| [pelias/pelias](https://github.com/pelias/pelias) | MIT | 2026-07-24 | false | Geocoder | NOT NEEDED |  |
| [fastify/fastify](https://github.com/fastify/fastify) | MIT | 2026-12-01 | false | HTTP framework | NOT CHOSEN | Hono chosen |
| [electric-sql/pglite](https://github.com/electric-sql/pglite) | Apache-2.0 | 2026-11-30 | false | Postgres in browser | NOT CHOSEN | Bundle size; Dexie sufficient |
| [jakearchibald/idb](https://github.com/jakearchibald/idb) | ISC | 2026-10-06 | false | IndexedDB wrapper | NOT CHOSEN | Dexie chosen for versioned migrations |
| [rhashimoto/wa-sqlite](https://github.com/rhashimoto/wa-sqlite) | MIT | 2026-11-18 | false | SQLite in browser | NOT CHOSEN |  |
| [sqlite/sqlite-wasm](https://github.com/sqlite/sqlite-wasm) | NOASSERTION | 2026-11-06 | false | SQLite in browser | NOT CHOSEN | Not needed for the data volumes expected [J] |
| [tinyplex/tinybase](https://github.com/tinyplex/tinybase) | MIT | 2026-11-18 | false | Reactive store | NOT CHOSEN |  |
| [automerge/automerge](https://github.com/automerge/automerge) | MIT | 2026-12-01 | false | CRDT | NOT CHOSEN (ADR) |  |
| [powersync-ja/powersync-service](https://github.com/powersync-ja/powersync-service) | Apache-2.0 | 2026-12-01 | false | Sync service | NOT CHOSEN | Service licence not reviewed in this research [U] |
| [rocicorp/mono](https://github.com/rocicorp/mono) | Apache-2.0 | 2026-12-01 | false | Zero sync | NOT CHOSEN |  |
| [yjs/yjs](https://github.com/yjs/yjs) | NOASSERTION | 2026-11-23 | false | CRDT | NOT CHOSEN (ADR) | Field-level server-authoritative ops chosen; licence field NOASSERTION on GitHub, MIT on npm |
| [felt/tippecanoe](https://github.com/felt/tippecanoe) | BSD-2-Clause | 2026-12-01 | false | Vector tiles from GeoJSON | OPTIONAL TOOL | For large static overlays |
| [makinacorpus/maplibre-offline-pmtiles](https://github.com/makinacorpus/maplibre-offline-pmtiles) | MIT | 2026-09-29 | false | Offline PMTiles helper | REFERENCE ONLY | Own Workbox route chosen |
| [mapbox/geojson-vt](https://github.com/mapbox/geojson-vt) | ISC | 2026-09-30 | false | GeoJSON tiling | TRANSITIVE (MapLibre) |  |
| [mapbox/tippecanoe](https://github.com/mapbox/tippecanoe) | BSD-2-Clause | 2026-06-29 | false | Older tippecanoe | NOT CHOSEN | Use felt/tippecanoe |
| [maplibre/martin](https://github.com/maplibre/martin) | Apache-2.0 | 2026-12-01 | false | Tile server | NOT NEEDED | Static PMTiles suffice |
| [onthegomap/planetiler](https://github.com/onthegomap/planetiler) | Apache-2.0 | 2026-12-01 | false | Tile generation | OPTIONAL TOOL | If own tiles are needed |
| [emilkowalski/vaul](https://github.com/emilkowalski/vaul) | MIT | 2025-10-03 | false | Drawer | NOT CHOSEN | Custom non-modal sheet chosen so the map stays usable (P-2) [J] |
| [radix-ui/primitives](https://github.com/radix-ui/primitives) | MIT | 2026-10-14 | false | Accessible primitives | NOT CHOSEN | React Aria chosen |
| [tldraw/tldraw](https://github.com/tldraw/tldraw) | NOASSERTION | 2026-12-01 | false | Canvas interaction reference | REFERENCE ONLY | NOASSERTION on GitHub [O]; licence terms not reviewed, so treat as not reusable [U] |

Decisions marked (ADR) are justified in Volume 02. A project marked NOT CHOSEN can be reconsidered only through a new ADR with evidence (Volume 13 rule 12).
