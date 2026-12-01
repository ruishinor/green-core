# Dependency and Licensing Register

Research edition 2026-12-01 · source: `npm ls --omit=dev` + package metadata of the reference slice, recorded in `evidence/prod-licences.csv` [O] (copied here as `dependency-licensing.csv`).

## Summary

124 production packages (direct + transitive), all permissive [O]:

| Licence | Count | Obligations (plain language) [J] |
|---|---|---|
| MIT | 93 | Keep copyright + licence notice |
| Apache-2.0 | 10 | Keep notice + NOTICE file if present; state changes; patent grant |
| ISC | 9 | Keep notice |
| BSD-3-Clause | 5 | Keep notice; no endorsement by names |
| BSD-2-Clause | 3 | Keep notice |
| Unlicense | 2 | None (public-domain dedication) |
| (MIT OR Apache-2.0) | 1 | Choose one; keep its notice |
| 0BSD | 1 | None |

Not a legal opinion. Shipping the web app distributes these packages to browsers, so notices must ship too: generate `THIRD-PARTY-NOTICES.txt` at build time (for example with `npx license-checker-rseidelsohn --production --out`, after checking that tool's own licence) and link it from "Om Green Core" [R]. Not yet done in the slice [O].

## Data and content licences (not npm)

| Asset | Licence | Obligation | Where |
|---|---|---|---|
| OpenStreetMap data in the PMTiles basemap | ODbL 1.0 | Attribution "© OpenStreetMap contributors"; share-alike applies to derived *databases* we publish [V] | `reference-slice/apps/web/public/basemap/ATTRIBUTION.txt` |
| MET Norway alerts | NLOD 2.0 and CC BY 4.0 | Attribution to MET Norway; identifying User-Agent ([MET licence](https://api.met.no/doc/License), [MET terms](https://api.met.no/doc/TermsOfService)) | Volume 03 DS-01 |
| NVE warnings | NLOD (per [NVE API docs](https://api.nve.no/doc/)) | Attribution; wording to confirm [U] | Volume 03 DS-03 |
| Kartverket APIs and maps | CC BY 4.0 ([Kartverket terms](https://www.kartverket.no/api-og-data/vilkar-for-bruk)) | "© Kartverket" | Volume 03 DS-07–10 |
| DSB public shelters | NLOD ([Geonorge metadata](https://kartkatalog.geonorge.no/metadata/uuid/dbae9aae-10e7-4b75-8d67-7f0e8828f3d8)) | Attribution | Volume 03 DS-06 |

## Rules for new dependencies

1. Allowed without asking: MIT, ISC, BSD-2/3, Apache-2.0, 0BSD, Unlicense, CC0, Zlib, BlueOak-1.0.0.
2. Ask the owner: MPL-2.0, LGPL, EPL, CC BY-SA (content), any custom licence, `NOASSERTION`, `UNLICENSED`, missing licence.
3. Do not add to the app: GPL, AGPL, SSPL, BUSL, Commons Clause, "non-commercial" licences. They may be used as separate tools or programs (QGIS, Meshtastic firmware) that are never linked or bundled.
4. Add a CI check that fails on rule-2/3 licences in `npm ls --omit=dev` output (WP-0.2).
5. Re-run this register on each dependency change; diff against the CSV.

## Package list

| Package | Version | Licence | First required by |
|---|---|---|---|
| @better-auth/core | 1.7.29 | MIT | @gc/server |
| @better-auth/drizzle-adapter | 1.7.29 | MIT | @gc/server |
| @better-auth/kysely-adapter | 1.7.29 | MIT | @gc/server |
| @better-auth/memory-adapter | 1.7.29 | MIT | @gc/server |
| @better-auth/mongo-adapter | 1.7.29 | MIT | @gc/server |
| @better-auth/prisma-adapter | 1.7.29 | MIT | @gc/server |
| @better-auth/telemetry | 1.7.29 | MIT | @gc/server |
| @better-auth/utils | 0.5.1 | MIT | @gc/server |
| @better-fetch/fetch | 1.3.3 | MIT | @gc/server |
| @hono/node-server | 2.1.11 | MIT | @gc/server |
| @internationalized/date | 3.12.4 | Apache-2.0 | @gc/web |
| @internationalized/number | 3.6.9 | Apache-2.0 | @gc/web |
| @internationalized/string | 3.2.10 | Apache-2.0 | @gc/web |
| @jridgewell/resolve-uri | 3.1.3 | MIT | @gc/server |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT | @gc/server |
| @jridgewell/trace-mapping | 0.3.31 | MIT | @gc/server |
| @mapbox/jsonlint-lines-primitives | 2.0.3 | MIT | @gc/web |
| @mapbox/point-geometry | 1.1.0 | ISC | @gc/web |
| @mapbox/tiny-sdf | 2.3.0 | BSD-2-Clause | @gc/web |
| @mapbox/unitbezier | 1.0.0 | BSD-2-Clause | @gc/web |
| @mapbox/vector-tile | 3.0.0 | BSD-3-Clause | @gc/web |
| @maplibre/geojson-vt | 7.0.1 | ISC | @gc/web |
| @maplibre/maplibre-gl-style-spec | 26.11.0 | ISC | @gc/web |
| @maplibre/mlt | 1.4.0 | (MIT OR Apache-2.0) | @gc/web |
| @maplibre/vt-pbf | 4.3.3 | MIT | @gc/web |
| @noble/ciphers | 2.4.0 | MIT | @gc/server |
| @noble/hashes | 2.4.0 | MIT | @gc/server |
| @nodable/entities | 3.1.0 | MIT | @gc/sources |
| @protomaps/basemaps | 5.7.2 | BSD-3-Clause | @gc/web |
| @react-types/shared | 3.37.0 | Apache-2.0 | @gc/web |
| @standard-schema/spec | 1.1.0 | MIT | @gc/server |
| @swc/helpers | 0.5.24 | Apache-2.0 | @gc/web |
| @tmcw/togeojson | 7.1.4 | BSD-2-Clause | @gc/web |
| @turf/boolean-disjoint | 7.4.0 | MIT | @gc/sources |
| @turf/boolean-intersects | 7.4.0 | MIT | @gc/sources |
| @turf/boolean-point-in-polygon | 7.4.0 | MIT | @gc/sources |
| @turf/helpers | 7.4.0 | MIT | @gc/sources |
| @turf/invariant | 7.4.0 | MIT | @gc/sources |
| @turf/line-intersect | 7.4.0 | MIT | @gc/sources |
| @turf/meta | 7.4.0 | MIT | @gc/sources |
| @turf/polygon-to-line | 7.4.0 | MIT | @gc/sources |
| @types/chai | 5.2.3 | MIT | @gc/server |
| @types/deep-eql | 4.0.2 | MIT | @gc/server |
| @types/estree | 1.0.11 | MIT | @gc/server |
| @types/geojson | 7946.0.16 | MIT | @gc/sources |
| @types/node | 26.6.11 | MIT | @gc/server |
| @types/react | 19.3.3 | MIT | @gc/web |
| @vitest/mocker | 5.1.2 | MIT | @gc/server |
| @vitest/spy | 5.1.2 | MIT | @gc/server |
| anynum | 1.0.1 | MIT | @gc/sources |
| aria-hidden | 1.2.6 | MIT | @gc/web |
| assertion-error | 2.0.1 | MIT | @gc/server |
| better-auth | 1.7.29 | MIT | @gc/server |
| better-call | 1.4.6 | MIT | @gc/server |
| bidi-js | 1.1.0 | MIT | @gc/web |
| chai | 6.3.0 | MIT | @gc/server |
| client-only | 0.0.1 | MIT | @gc/web |
| clsx | 2.1.1 | MIT | @gc/web |
| csstype | 3.2.4 | MIT | @gc/web |
| defu | 6.1.7 | MIT | @gc/server |
| dexie | 4.4.7 | Apache-2.0 | @gc/web |
| earcut | 3.2.4 | ISC | @gc/web |
| es-module-lexer | 2.3.2 | MIT | @gc/server |
| estree-walker | 3.0.3 | MIT | @gc/server |
| expect-type | 1.4.0 | Apache-2.0 | @gc/server |
| fast-xml-builder | 1.3.2 | MIT | @gc/sources |
| fast-xml-parser | 5.12.1 | MIT | @gc/sources |
| fdir | 6.5.0 | MIT | @gc/server |
| fflate | 0.8.3 | MIT | @gc/web |
| gl-matrix | 3.4.4 | MIT | @gc/web |
| hono | 4.13.23 | MIT | @gc/server |
| is-unsafe | 2.0.3 | MIT | @gc/sources |
| jose | 6.2.19 | MIT | @gc/server |
| json-stringify-pretty-compact | 4.0.0 | MIT | @gc/web |
| kdbush | 4.1.0 | ISC | @gc/web |
| kysely | 0.29.9 | MIT | @gc/server |
| magic-string | 1.4.5 | MIT | @gc/server |
| maplibre-gl | 6.20.0 | BSD-3-Clause | @gc/web |
| mgrs | 1.0.0 | MIT | @gc/sources |
| minimist | 1.2.8 | MIT | @gc/web |
| murmurhash-js | 1.0.0 | MIT | @gc/web |
| nanostores | 1.5.5 | MIT | @gc/server |
| obug | 3.0.0 | MIT | @gc/server |
| path-expression-matcher | 1.6.2 | MIT | @gc/sources |
| pbf | 5.2.1 | BSD-3-Clause | @gc/web |
| pg | 8.23.1 | MIT | @gc/server |
| picomatch | 4.0.7 | MIT | @gc/server |
| pmtiles | 4.5.0 | BSD-3-Clause | @gc/web |
| point-in-polygon-hao | 1.2.4 | MIT | @gc/sources |
| potpack | 2.1.0 | ISC | @gc/web |
| proj4 | 2.23.0 | MIT | @gc/sources |
| quickselect | 3.0.0 | ISC | @gc/web |
| react | 19.3.1 | MIT | @gc/server |
| react-aria | 3.53.1 | Apache-2.0 | @gc/web |
| react-aria-components | 1.22.1 | Apache-2.0 | @gc/web |
| react-dom | 19.3.1 | MIT | @gc/server |
| react-stately | 3.51.0 | Apache-2.0 | @gc/web |
| require-from-string | 2.0.2 | MIT | @gc/web |
| robust-predicates | 3.0.3 | Unlicense | @gc/sources |
| robust-predicates | 2.0.4 | Unlicense | @gc/sources |
| std-env | 4.3.0 | MIT | @gc/server |
| strnum | 2.5.1 | MIT | @gc/sources |
| terra-draw | 1.40.0 | MIT | @gc/web |
| terra-draw-maplibre-gl-adapter | 1.5.0 | MIT | @gc/web |
| tinybench | 6.2.5 | MIT | @gc/server |
| tinyexec | 1.4.0 | MIT | @gc/server |
| tinyglobby | 0.2.17 | MIT | @gc/server |
| tinyqueue | 2.0.3 | ISC | @gc/sources |
| tinyqueue | 3.0.0 | ISC | @gc/web |
| tslib | 2.9.1 | 0BSD | @gc/sources |
| undici-types | 8.9.0 | MIT | @gc/server |
| use-sync-external-store | 1.7.0 | MIT | @gc/web |
| vite | 8.4.0 | MIT | @gc/server |
| vitest | 5.1.2 | MIT | @gc/server |
| why-is-node-running | 3.2.1 | MIT | @gc/server |
| wkt-parser | 1.9.0 | MIT | @gc/sources |
| workbox-core | 7.4.1 | MIT | @gc/web |
| workbox-precaching | 7.4.1 | MIT | @gc/web |
| workbox-range-requests | 7.4.1 | MIT | @gc/web |
| workbox-routing | 7.4.1 | MIT | @gc/web |
| workbox-strategies | 7.4.1 | MIT | @gc/web |
| xml-naming | 0.3.1 | MIT | @gc/sources |
| zod | 4.6.7 | MIT | @gc/domain |
| zustand | 5.1.0 | MIT | @gc/web |
