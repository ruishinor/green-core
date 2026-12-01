# Volume 04 — Geospatial and Drawing Implementation Cookbook

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · code: `reference-slice/apps/web/src/map-core.ts`, `io.ts`, `packages/domain`, `packages/sources`

> **ELI18.** A map app has three jobs that are easy to blur together: **show** a map (tiles), **let people draw** on it (a drawing tool), and **remember what they drew** (data). Green Core keeps them apart on purpose. MapLibre shows the map and all saved shapes. Terra Draw is switched on only while someone is drawing. As soon as they finish, the shape is saved to the database and Terra Draw is cleared. This is why drawing, styling, adding a note and carrying on using the map feel like one smooth action instead of a fight with a drawing tool.

## 1. Coordinates: the five rules

| # | Rule | Why | Evidence |
|---|---|---|---|
| G-1 | Store all geometry as **GeoJSON in WGS 84 (EPSG:4326), `[longitude, latitude]`** | One format from the browser to PostGIS. GeoJSON mandates lon,lat (RFC 7946) [V] | ADR-013 |
| G-2 | Keep **7 decimal places** (about 1 cm) | Enough precision, smaller payloads | `coordinatePrecision: 7` in `map-core.ts` [O] |
| G-3 | Reproject **only at the edges**: imports (DSB GML in EPSG:32633), display of UTM coordinates for rescue-style readouts | A single internal CRS avoids silent double-projection bugs | `parseDsbShelters` uses `proj4` [O] |
| G-4 | **Watch for lat,lon sources**: CAP polygons, many GPS readouts and most humans write latitude first | The classic bug is a polygon in the Indian Ocean | CAP test guards this [O] |
| G-5 | Never compute areas or distances in degrees. Use Turf's geodesic functions on the client and `geography` casts in PostGIS | 1° of longitude at 60° N is about half of 1° at the equator [V, basic geodesy] | §6 |

**Ring orientation.** RFC 7946 recommends counter-clockwise outer rings, but MapLibre, Turf and PostGIS do not require it. Green Core accepts either orientation and does not rewrite rings (ADR-013) [O]. If an exporter needs a specific orientation, use `@turf/rewind` at export time.

**Closed rings.** GeoJSON polygons repeat the first coordinate at the end. CAP sometimes does, sometimes does not; `capPolygonToRing` closes rings when needed [O].

## 2. Rendering saved shapes with MapLibre

All saved items live in **one GeoJSON source** (`gc-items`) with three layers [O]:

```ts
m.addSource("gc-items", { type: "geojson", data: emptyFC, promoteId: "id" });
m.addLayer({ id: "gc-fill", type: "fill", source: "gc-items", filter: isPoly,
  paint: { "fill-color": ["get", "fill"], "fill-opacity": ["get", "fillOpacity"] } });
m.addLayer({ id: "gc-outline", type: "line", source: "gc-items", filter: ["!=", ["geometry-type"], "Point"],
  paint: { "line-color": ["get", "stroke"],
           "line-width": ["case", ["boolean", ["feature-state", "selected"], false],
                          ["+", ["get", "strokeWidth"], 3], ["get", "strokeWidth"]] } });
m.addLayer({ id: "gc-point", type: "circle", source: "gc-items", filter: ["==", ["geometry-type"], "Point"],
  paint: { "circle-color": ["get", "fill"], "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], 11, 8],
           "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 } });
```

Why this shape:

- **Data-driven styling** (`["get", "fill"]`) means changing colour is just `setData` with new properties. There is no per-item layer, and 2,000 areas still use three layers [O].
- **Selection is feature-state**, not data: `setFeatureState({source, id}, {selected: true})` thickens the outline without re-tiling [O].
- **Semi-transparent fill + solid outline** is what makes the benchmark's "semi-transparent styling" readable over any basemap. The default style is `fill #d9480f, opacity 0.3, stroke width 2` [O]. The user picks from six swatches and three opacities (Svak 0.15 / Middels 0.3 / Sterk 0.5) instead of a free colour picker. That keeps choices quick on a phone and keeps contrast predictable [J].

**MapLibre 6 gotchas found while building the slice [O]:**

| ID | Symptom | Cause | Fix |
|---|---|---|---|
| F-W1 | Build error on `import maplibregl from "maplibre-gl"` | MapLibre 6 is ESM-only with named exports | `import { Map, NavigationControl, addProtocol, setWorkerUrl } from "maplibre-gl"` |
| F-W2 | "Worker failed to load" (404) after `vite build` | The library resolves its worker relative to its own module URL, which changes after bundling | `import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url"; setWorkerUrl(workerUrl)` and add `*.mjs` to the precache glob |
| F-W8 | Occasional blank rectangles in 2 of 6 headless screenshots after a programmatic zoom | Unknown; not seen on fresh loads | Verify on real devices (EXP-03); treat as unexplained |

**Labels.** The Protomaps style's text (symbol) layers need glyph files (fonts as PBF). The slice filters them out (`l.type !== "symbol"`) because glyphs are not yet self-hosted [O]. WP-1.7 adds self-hosted glyphs from the Protomaps basemaps assets so that place names also work offline. Until then the offline map has no labels. That is a real usability gap, and it is recorded in the acceptance matrix.

## 3. Drawing with Terra Draw

### 3.1 Lifecycle (the key idea)

```
idle ──"Legg til → Område"──▶ drawing(area)  ──finish──▶ save to Dexie ──▶ clear Terra Draw ──▶ select new item, open sheet
  ▲                                │ cancel / Esc                                                     │
  └────────────────────────────────┴──────────────────────────────────────────────────────────────────┘
```

- Terra Draw runs in `static` mode except while drawing [O]. Its own rendering layers therefore never compete with saved items for clicks.
- On `finish` with `ctx.action === "draw"`, `map-core` reads the snapshot feature, stops drawing, clears Terra Draw and emits `drawn(kind, geometry)` [O]. `App.tsx` calls `createItem` (one IndexedDB transaction: item + outbox op), selects the item and opens the sheet [O].
- **Undo last point** uses `TerraDrawModeUndoRedo` with `canUndo()/undo()` [O]. Terra Draw documents undo/redo per mode [D]([Terra Draw modes guide](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/4.MODES.md)).
- **Finish button for touch.** Terra Draw finishes polygons on its `finish` keyboard key (Enter by default) or by tapping the first point [D]. The slice's "Ferdig" button dispatches a synthetic `keyup Enter` on the canvas [O]. That works in Chromium and WebKit tests, but it is **fragile**: it depends on Terra Draw's keyboard handling. WP-1.3 should check whether the installed Terra Draw version exposes a public finish API and switch to it [I]. Until then, keep the E2E test that covers it.

### 3.2 Mode configuration used [O]

```ts
new TerraDrawPolygonMode({
  pointerDistance: 30,                       // px; generous closing-point hit area on touch
  validation: (f, { updateType }) =>
    updateType === "finish" || updateType === "commit" ? ValidateNotSelfIntersecting(f) : { valid: true },
  styles: { fillColor: () => cur.fill, fillOpacity: () => cur.fillOpacity, outlineColor: () => cur.stroke, outlineWidth: 2 },
}),
new TerraDrawLineStringMode({ styles: { lineStringColor: () => cur.stroke, lineStringWidth: 3 } }),
new TerraDrawPointMode({ styles: { pointColor: () => cur.fill, pointWidth: 7 } }),
```

- **Self-intersection** is rejected when a ring is finished or a point committed. The validation API is documented in the modes guide [D]. A dedicated test that draws a bow-tie and expects rejection is **not yet written** (WP-1.3).
- Style functions read the **last used style** so that the shape being drawn already looks like the result [O]. Styling options are documented in [Terra Draw styling](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/5.STYLING.md) [D].
- Events (`change`, `finish`, `select`, `deselect`) are documented in [Terra Draw events](https://raw.githubusercontent.com/JamesLMilner/terra-draw/main/guides/6.EVENTS.md) [D]. The slice uses `change` for "3 punkter – trykk Ferdig" progress text and `finish` for saving [O].

### 3.3 Versions and compatibility

`terra-draw 1.40.0` with `terra-draw-maplibre-gl-adapter 1.5.0` on `maplibre-gl 6.20.0` [O, from `npm_meta.txt` and the slice lockfile]. The adapter declares a peer dependency of `maplibre-gl >=4`, while the README's compatibility table lists v4/v5 [V]([Terra Draw README](https://github.com/JamesLMilner/terra-draw)). **MapLibre 6 is therefore outside the documented table**, although it works in our tests [O]. Treat it as "works, not promised". Pin both versions and re-run the benchmark on every upgrade.

### 3.4 Editing an existing shape (WP-1.4, not built)

The plan [R]:

1. "Rediger form" in the sheet starts Terra Draw `select` mode with **only that item** added (`draw.addFeatures([feature])`). The item is hidden from `gc-items` while it is being edited, so you never see two copies.
2. Enable `draggable`, `coordinates: { midpoints: true, draggable: true, deletable: true }` for that feature. These flags are documented in the modes guide [D].
3. Show "Lagre form" / "Avbryt". On save, compute the new geometry, call `patchItem(id, { geometry })`, clear Terra Draw and unhide.
4. **Touch risk (EXP-04).** Vertex handles must be at least 44 × 44 CSS px to hit. If vertex hit rate on two real phones is below 9/10, build custom handles as MapLibre circle layers instead [H].

### 3.5 Accessible alternative to drawing

Drawing with a pointer is inherently hard for some users. The slice offers a **list perspective** in which every item can be found, opened, renamed, restyled and deleted without the map [O], covered by `benchmark.spec.ts › accessible alternative` [O]. Two further non-pointer creation paths are planned (WP-1.8) [R]:

- "Punkt her": create a point at the map centre (a crosshair is shown), operable by keyboard.
- "Område fra adresse": search an address (DS-08) and create a circle-ish polygon of a chosen radius with `@turf/circle`.

## 4. Import and export

| Format | Read | Write | Library | Notes |
|---|---|---|---|---|
| GeoJSON (`green-core/items@1`) | ✓ | ✓ | own code | **Lossless**: all fields in `properties`, plus a `greenCore` header (format, workspace name, export time) [O] |
| Arbitrary GeoJSON | ✓ | — | own code | Unknown properties are folded into the note text, never dropped silently; invalid features are reported in `skipped` [O] |
| KML | ✓ | ✓ | `@tmcw/togeojson` (BSD-2) for reading; own writer | Styling is approximated [O] |
| GPX | ✓ | ✓ | `@tmcw/togeojson` | Finding: togeojson returns **tracks before waypoints**, so tests must not assume file order [O] |
| Shapefile, GeoPackage | — | — | — | Deferred. QGIS users can convert. If needed later, check `shpjs` (MIT) and a WASM GeoPackage reader, with their licences recorded first [I] |

Round-trip tests in `tests/client.test.ts › import/export round trip` cover GeoJSON, KML and GPX [O].

## 5. Basemaps

| Basemap | When | How | Offline |
|---|---|---|---|
| Protomaps "light" flavour from a regional PMTiles file | Default; always available offline | `pmtiles://` protocol through `addProtocol("pmtiles", new Protocol().tile)` [O]([Protomaps MapLibre guide](https://docs.protomaps.com/pmtiles/maplibre)) | ✓ (cached by `ensureOfflineBasemap`) |
| Kartverket topo / grayscale WMTS | Optional online layer | Raster source from the WMTS capabilities template (DS-07) | ✗. Kartverket's terms restrict copying Geovekst zoom 12–20 data [V]([Kartverket terms](https://www.kartverket.no/api-og-data/vilkar-for-bruk)) |
| Aerial imagery | Not planned | Norge i bilder needs an agreement [I] | ✗ |

**Offline basemap flow (implemented, Volume 07 §4):** after first load the page fetches the PMTiles file with `cache: "no-store"`, checks `content-length` against bytes received, stores it in Cache Storage, and shows a chip (`Laster ned kart… / Kart klart offline / Feilet – prøv igjen`). The service worker serves byte ranges from the cached file via `workbox-range-requests` [O]. This replaced an install-time `cache.addAll()` that failed with "Cache.addAll() encountered a network error" and left the service worker redundant (F-W3; root cause unknown) [O].

**Region sizes measured [O]:** Lillestrøm town 4.6 MB · Akershus + Oslo to z15 178 MB · Norway z12 1.3 GB · Norway z14 4.2 GB. Recommendation: offer **municipality-sized packs to z15** (tens of MB) and a county pack as an explicit choice with its size shown [R]. Size per municipality has to be measured per pack (WP-2.6).

## 6. Measurements and relationships

| Need | Client (Turf 7.4) | Server (PostGIS 3.6) |
|---|---|---|
| Area of a polygon | `@turf/area` (m², geodesic) | `ST_Area(geom::geography)` |
| Length of a line | `@turf/length` (km) | `ST_Length(geom::geography)` |
| Does my area overlap a warning? | `@turf/boolean-intersects` in `relation()` [O] | `ST_Intersects(a.geom, b.geom)` with the GiST index `items_geom_idx` [O] |
| Items within 500 m of a point | `@turf/distance` filter (small N) | `ST_DWithin(geom::geography, pt::geography, 500)` |
| Municipality of a point | Kartverket kommuneinfo (DS-10) | — |

**Consistency check performed [O]:** Turf and PostGIS agreed on all 222 pairs of (real MET warning polygon × probe geometry). The server stores `geom` as a **generated column** from the GeoJSON `fields->'geometry'` (`ST_SetSRID(ST_GeomFromGeoJSON(...), 4326)`), so the GeoJSON stays the single source of truth [O].

**Wording rule.** A relationship is described as geometry, not impact: "Området overlapper varselområdet", never "Området er rammet" (Volume 03 S-5).

## 7. Performance envelope (indicative only)

Measured in headless Chromium/WebKit with software rendering on 2 vCPUs. **This says nothing about a real low-end phone** (EXP-03):

| Profile | Items | Pan frame p50 / p95 (ms) | `setItems` → idle (ms) |
|---|---|---|---|
| Desktop Chromium 1280×800 | 0 | 136–142 / 163–186 | — |
| Desktop Chromium | 2,000 areas | 158–161 / 199–208 | 287–475 |
| Pixel 7 emulation (Chromium) | 0 | 202–205 / 228–236 | — |
| Pixel 7 emulation | 2,000 | 221–229 / 251–269 | 342–567 |
| iPhone 15 emulation (Playwright WebKit, Linux) | 0 / 2,000 | 81 / 104 · 90 / 111 | 398 (2,000) |

Ranges come from several runs on 2026-12-01 [O]. Frame times under software rendering are dominated by the basemap. The relative cost of 2,000 areas is about +10–20 % p95 in Chromium [O]. WebKit numbers are not comparable with Chromium because the rendering paths differ [I]. **Gate for M1 exit:** on the chosen low-end reference Android device (WP-1.1), panning with 2,000 areas must stay at p95 ≤ 50 ms per frame, measured with Chrome remote DevTools [R]. That threshold is a professional judgement, not a standard [J].

## 8. Recipes for common tasks

| Task | Recipe |
|---|---|
| Add a new item kind (e.g. "sirkel") | Add the kind to `ItemFields.kind` in `packages/domain`; add a mode in `map-core.setupDraw` (`TerraDrawCircleMode` is documented [D]); store the **result as a Polygon** so every consumer keeps working; add strings to `i18n.ts`; extend the benchmark |
| Show external warnings | New GeoJSON source `gc-notices` with its own fill/line layers **below** `gc-fill`, dashed outline, level colour, non-interactive except for "tap for details"; attribution added to the control while visible |
| Snap to roads | Not recommended for M1–M3. It needs a road graph and clear meaning; drawing is sketching, not surveying [J] |
| Coordinates readout | Show `59.95597° N, 11.04918° Ø` and, on demand, UTM 32/33 via `proj4`. Label which is which; rescue services in Norway use several formats [I] |
| Print / share a map image | `map.getCanvas().toDataURL()` needs `preserveDrawingBuffer: true` or a render-then-capture; prefer server-free PNG export in WP-2.9 [I] |
