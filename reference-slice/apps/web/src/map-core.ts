// Framework-agnostic map core: MapLibre GL JS renders, Terra Draw draws.
// Persisted items are rendered by MapLibre layers (fast, data-driven styling).
// Terra Draw holds ONLY the geometry currently being drawn, then hands it over.
// MapLibre GL JS 6 is ESM-only with NAMED exports (no default export; `import maplibregl from` fails to build).
import { Map as MlMap, NavigationControl, addProtocol, setWorkerUrl, type GeoJSONSource, type VectorTileSource, type LayerSpecification, type StyleSpecification } from "maplibre-gl";
// MapLibre 6 loads its web worker from a separate file resolved next to its own module URL.
// After bundling that file does not exist (HTTP 404, "Worker failed to load"), so we let Vite
// emit the worker as an asset and tell MapLibre where it is. Must run before the first Map.
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
setWorkerUrl(maplibreWorkerUrl);
import { Protocol } from "pmtiles";
import { localBasemapLayers, basemapPaintChanges } from "./basemap-palette.ts";
import { TerraDraw, TerraDrawPolygonMode, TerraDrawLineStringMode, TerraDrawPointMode, TerraDrawModeUndoRedo, ValidateNotSelfIntersecting } from "terra-draw";
import { TerraDrawMapLibreGLAdapter } from "terra-draw-maplibre-gl-adapter";
import type { Geometry, Item, Style } from "@gc/domain";
import type { ShelterReferenceSnapshot } from "./shelter-reference.ts";
import { GeometryPointerHandles } from "./geometry-pointer-handles.ts";
import { watchRaster } from "./raster-protocol.ts";
import { arcgisKey, ESRI_IMAGERY_ATTRIBUTION, esriImageryTiles, esriLabelTiles, KARTVERKET_LAYER, KARTVERKET_SOURCE, KARTVERKET_WMTS, kartverketTiles, type MapMode } from "./map-sources.ts";
const wmtsOrigins = [KARTVERKET_WMTS.topo, KARTVERKET_WMTS.topograatone].map(layer => new URL(layer.tiles).origin + "/");
const LABEL_SOURCE = "gc-imagery-labels";
import { FIXTURE_REGION, EXTRA_OFFLINE_REGIONS, coverageFor, regionContains, type Coverage, type OfflineRegion } from "./region-catalog.ts";

const NORWAY_RASTER = "gc-norway-offline";
const ROUTE_SOURCE = "gc-route";
const ROUTE_STOPS = "gc-route-stops";

export type DrawKind = "area" | "line" | "point" | "task" | "note" | "resource";
const MODE: Record<DrawKind, string> = { area: "polygon", line: "linestring", point: "point", task: "point", note: "point", resource: "point" };

let protocolRegistered = false;
export function basemapStyle(pmtilesUrl: string, theme: "light" | "dark" = "light"): StyleSpecification {
  if (!protocolRegistered) { addProtocol("pmtiles", new Protocol().tile); protocolRegistered = true; }
  // MapLibre 6.20 renders text with local fonts when no glyph URL is set.
  // Keep only road/place text labels from the existing tile extract; no sprites,
  // remote fonts or additional network sources. Preserve provider zoom/filter rules.
  const base = localBasemapLayers(theme === "dark");
  return {
    version: 8,
    sources: { protomaps: { type: "vector", url: `pmtiles://${pmtilesUrl}`, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap-bidragsytere</a> · <a href="https://protomaps.com">Protomaps</a>' } },
    layers: base,
  } as StyleSpecification;
}

export type { Coverage } from "./region-catalog.ts";
export interface MapCoreEvents {
  routeSelect: (index: number) => void;
  drawn: (kind: DrawKind, geometry: Geometry) => void;
  select: (id: string | null) => void;
  selectOverlaps: (ids: string[]) => void;
  drawingProgress: (committedPoints: number) => void;
  drawingValidity: (valid: boolean) => void;
  // WP-E1: where the offline map has street-level detail ("detail"), only the basic
  // Norway map ("overview-only"), or nothing ("none").
  coverage: (coverage: Coverage) => void;
  onlineMapError: () => void;
}

export class MapCore {
  /** Set while the item editor waits for one tap on the map. */
  pointPick: ((point: [number, number]) => void) | null = null;
  /** Called only after the draw, pick, route and authored feature handlers decline a click. */
  inspectReference: ((point: [number, number]) => boolean) | null = null;
  readonly map: MlMap;
  private draw!: TerraDraw;
  private handlers: Partial<MapCoreEvents> = {};
  private drawing: DrawKind | null = null;
  private geometryEdit: ((point: [number, number], vertex: number | null) => void) | null = null;
  private geometryHandles: GeometryPointerHandles | null = null;
  private destroyed = false;
  private drawStyle: Style | null = null;
  readonly ready: Promise<void>;
  private basemapTheme: "light" | "dark" = "light";
  private backgroundTiles?: ReturnType<typeof watchRaster>;
  private basemapMode: MapMode = "local";
  private localRegion:OfflineRegion=FIXTURE_REGION;
  // Layer stack (handbook Part 7, WP-E1): the Norway overview, once loaded, stays underneath;
  // one detailed vector package draws on top. Where the detail ends, the overview shows through.
  private overview=false;
  private backgroundCovered=false;
  private detail:OfflineRegion=FIXTURE_REGION;
  private localLayers: {id: string; visibility: "visible" | "none"}[] = [];

  constructor(container: HTMLElement, opts: { pmtilesUrl: string; center: [number, number]; zoom: number }) {
    this.map = new MlMap({ container, style: basemapStyle(opts.pmtilesUrl), center: opts.center, zoom: opts.zoom, maxZoom: 18, attributionControl: false });
    this.map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    // Recorded reference-fixture extraction bounds, not a surveyed coverage polygon.
    this.map.on("moveend", () => this.emitCoverage());
    this.map.on("error", event => {
      const e = event as typeof event & {sourceId?: string; error: Error & {url?: string}};
      if (this.basemapMode === "local") return;
      const url = e.error?.url;
      if (e.sourceId === KARTVERKET_SOURCE || wmtsOrigins.some(origin => url?.startsWith(origin)) ||
          url?.startsWith("https://ibasemaps-api.arcgis.com/")) this.handlers.onlineMapError?.();
    });
    this.ready = new Promise((resolve, reject) => this.map.once("load", () => {
      try { this.localLayers = this.map.getStyle().layers.map(l => ({id:l.id,visibility:this.map.getLayoutProperty(l.id,"visibility")==="none"?"none":"visible"})); this.setupLayers(); this.setupDraw(); resolve(); }
      catch (error) { reject(error); }
    }));
  }

  on<K extends keyof MapCoreEvents>(k: K, h: MapCoreEvents[K]) { this.handlers[k] = h; }

  // Change only paint on existing basemap layers. Never replace the map, its
  // source, its user layers, or the live drawing adapter.
  setBasemapAppearance(dark: boolean): boolean {
    const theme = dark ? "dark" : "light";
    if (theme === this.basemapTheme) return true;
    const edits = basemapPaintChanges(localBasemapLayers(this.basemapTheme === "dark"), localBasemapLayers(dark));
    if (!edits.length || edits.some(edit => !this.map.getLayer(edit.id))) return false;
    // Object.entries erases the paint-property key/value type. Both values originate
    // from typed provider styles whose layer structure was checked above.
    type PaintKey = Parameters<MlMap["setPaintProperty"]>[1];
    type PaintValue = Parameters<MlMap["setPaintProperty"]>[2];
    const setPaint = (id: string, key: string, value: unknown) =>
      this.map.setPaintProperty(id, key as PaintKey, value as PaintValue);
    const applied: typeof edits = [];
    try {
      for (const edit of edits) {
        applied.push(edit);
        setPaint(edit.id, edit.key, edit.next);
      }
      this.basemapTheme = theme;
      this.rasterPaint();
      return true;
    } catch {
      for (const edit of applied.reverse()) {
        try { setPaint(edit.id, edit.key, edit.previous); } catch { /* report failure */ }
      }
      return false;
    }
  }

  // Switch the background in place. Do not replace the style, the Terra Draw
  // instance, item source, selected feature state, camera or local cache.
  setBasemap(mode: MapMode, retry = false) {
    if (mode === this.basemapMode && !(retry && mode !== "local")) return;
    const m = this.map;
    const clear = () => {
      for (const id of [LABEL_SOURCE, KARTVERKET_LAYER]) if (m.getLayer(id)) m.removeLayer(id);
      for (const id of [LABEL_SOURCE, KARTVERKET_SOURCE]) if (m.getSource(id)) m.removeSource(id);
      this.backgroundTiles?.dispose();
      this.backgroundTiles = undefined;
    };
    try {
      clear();
      if (mode !== "local") {
        const before = m.getStyle().layers.find(layer => layer.id.startsWith("gc-ref-"))?.id
          ?? (m.getLayer("gc-shelter-reference") ? "gc-shelter-reference" : "gc-fill");
        if (mode === "satellite") {
          const key = arcgisKey();
          if (!key) throw new Error("Satellite map needs an ArcGIS key");
          m.addSource(KARTVERKET_SOURCE, { type: "raster", tiles: [esriImageryTiles(key)], tileSize: 256, maxzoom: 19, attribution: ESRI_IMAGERY_ATTRIBUTION });
          m.addLayer({ id: KARTVERKET_LAYER, type: "raster", source: KARTVERKET_SOURCE, paint: { "raster-fade-duration": 0 } }, before);
          // Place names on top of the photo, as in Google Maps. Missing labels never fail the map.
          m.addSource(LABEL_SOURCE, { type: "raster", tiles: [esriLabelTiles(key)], tileSize: 512, maxzoom: 18 });
          m.addLayer({ id: LABEL_SOURCE, type: "raster", source: LABEL_SOURCE, paint: { "raster-fade-duration": 0 } }, before);
        } else {
          this.backgroundTiles = watchRaster(kartverketTiles(mode), () => {
            if (this.basemapMode === mode) this.handlers.onlineMapError?.();
          });
          m.addSource(KARTVERKET_SOURCE, { type: "raster", tiles: this.backgroundTiles.tiles, tileSize: KARTVERKET_WMTS.tileSize, maxzoom: KARTVERKET_WMTS.maxZoom, attribution: "© Kartverket" });
          m.addLayer({ id: KARTVERKET_LAYER, type: "raster", source: KARTVERKET_SOURCE, paint: { "raster-fade-duration": 0 } }, before);
        }
      }
      this.setOfflineVisibility(mode === "local");
      this.basemapMode = mode;
    } catch (error) {
      clear();
      this.setOfflineVisibility(true);
      this.basemapMode = "local";
      throw error;
    }
  }

  // Suspend the completely obscured background during full-screen imagery.
  // Keep the active source, user choice and drawing editor intact.
  setBackgroundCovered(covered: boolean) {
    this.backgroundCovered = covered;
    if (this.basemapMode === "local") this.setOfflineVisibility(!covered);
    else for (const id of [KARTVERKET_LAYER, LABEL_SOURCE])
      if (this.map.getLayer(id)) this.map.setLayoutProperty(id, "visibility", covered ? "none" : "visible");
  }

  private setOfflineVisibility(visible: boolean) {
    for (const layer of this.localLayers) this.map.setLayoutProperty(layer.id, "visibility", visible ? layer.visibility : "none");
    if (this.map.getLayer(NORWAY_RASTER)) this.map.setLayoutProperty(NORWAY_RASTER, "visibility", visible && this.overview ? "visible" : "none");
  }

  /** Coverage at the current view. Over-zooming the overview past z12 is allowed but reported. */
  coverageAt(lng: number, lat: number, zoom: number): Coverage { return coverageFor(this.detail, this.overview, lng, lat, zoom); }
  // Loading the overview never removes the retained vector detail region.
  hasOfflineStreets(lng: number, lat: number) { return regionContains(this.detail, lng, lat); }
  private emitCoverage() {
    const c = this.map.getCenter();
    this.handlers.coverage?.(this.coverageAt(c.lng, c.lat, this.map.getZoom()));
  }
  private rasterPaint() {
    if (!this.map.getLayer(NORWAY_RASTER)) return;
    // The Kartverket raster cannot be re-themed; dim it in dark mode so it does not glare.
    const dark = this.basemapTheme === "dark";
    this.map.setPaintProperty(NORWAY_RASTER, "raster-brightness-max", dark ? 0.75 : 1);
    this.map.setPaintProperty(NORWAY_RASTER, "raster-saturation", dark ? -0.3 : 0);
  }

  // Only select a trusted, already verified local package. The caller must
  // recheck cache identity before switching. No style/adapter reconstruction.
  setOfflineRegion(region:OfflineRegion){
    if(region!==FIXTURE_REGION&&!EXTRA_OFFLINE_REGIONS.includes(region))throw Error("Unknown offline region");
    if(region===this.localRegion)return;
    const map = this.map;
    const url = `pmtiles://${location.origin}${region.path}`;
    if (region.kind === "overview-webp") {
      if (!map.getSource(NORWAY_RASTER)) {
        map.addSource(NORWAY_RASTER, {
          type: "raster", url, tileSize: 256, maxzoom: region.maxZoom, attribution: "© Kartverket",
        });
        try {
          // Directly above the background, below every detail layer (earth, water, roads, labels).
          const above = this.localLayers.find(l => map.getLayer(l.id)?.type !== "background")?.id ?? "gc-shelter-reference";
          map.addLayer({ id: NORWAY_RASTER, type: "raster", source: NORWAY_RASTER,
            layout: { visibility: "none" }, paint: { "raster-fade-duration": 0 } }, above);
        } catch (error) {
          map.removeSource(NORWAY_RASTER);
          throw error;
        }
      }
      this.overview = true;
      this.rasterPaint();
    } else {
      const source = map.getSource("protomaps") as VectorTileSource | undefined;
      if (!source) throw Error("Missing local vector source");
      const previousUrl = source.serialize().url;
      try { source.setUrl(url); }
      catch (error) {
        if (previousUrl) {
          try { source.setUrl(previousUrl); } catch { /* the caller reports the failure */ }
        }
        throw error;
      }
      this.detail = region;
    }
    this.localRegion = region;
    this.setOfflineVisibility(this.basemapMode === "local" && !this.backgroundCovered);
    this.emitCoverage();
  }

  /** Draw planned routes and their lettered stops. Never touches workspace items. */
  setRoute(view: { options: { geometry: [number, number][]; transit?: { paths: { mode: string; geometry: [number, number][] }[] } }[]; selected: number; stops: { lon: number; lat: number }[] } | null) {
    const lines = this.map.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined;
    const points = this.map.getSource(ROUTE_STOPS) as GeoJSONSource | undefined;
    if (!lines || !points) return;
    const features: GeoJSON.Feature[] = [];
    view?.options.forEach((o, index) => {
      if (index === view.selected) return;
      features.push({ type: "Feature", properties: { role: "alt", index }, geometry: { type: "LineString", coordinates: o.geometry } });
    });
    const chosen = view?.options[view.selected];
    if (chosen?.transit) for (const path of chosen.transit.paths) { if (path.geometry.length > 1) features.push({ type: "Feature", properties: { role: path.mode === "foot" ? "walk" : "main" }, geometry: { type: "LineString", coordinates: path.geometry } }); }
    else if (chosen) features.push({ type: "Feature", properties: { role: "main" }, geometry: { type: "LineString", coordinates: chosen.geometry } });
    lines.setData({ type: "FeatureCollection", features });
    const stops = view?.stops ?? [];
    points.setData({ type: "FeatureCollection", features: stops.map((p, i) => ({ type: "Feature", properties: { letter: String.fromCharCode(65 + i), last: i === stops.length - 1 && stops.length > 1 }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) });
  }
  /** Fit the chosen route (or the stops) in the part of the map not covered by the panel. */
  fitRoute(coords: [number, number][], panel?: HTMLElement) {
    if (!coords.length) return;
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const [x, y] of coords) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    const canvas = this.map.getContainer().getBoundingClientRect();
    const box = panel?.getBoundingClientRect();
    const wide = canvas.width > 700;
    const padding = { top: 60 + (box && !wide ? Math.max(0, box.bottom - canvas.top) : 0), bottom: 60, left: 40 + (box && wide ? Math.max(0, box.right - canvas.left) : 0), right: 70 };
    if (padding.top + padding.bottom >= canvas.height - 40 || padding.left + padding.right >= canvas.width - 40) { this.map.jumpTo({ center: [(w + e) / 2, (s + n) / 2] }); return; }
    if (w === e && s === n) { this.map.jumpTo({ center: [w, s], zoom: Math.max(this.map.getZoom(), 14), padding }); return; }
    this.map.fitBounds([[w, s], [e, n]], { padding, maxZoom: 16, duration: 0 });
  }

  private setupLayers() {
    const m = this.map;
    // Independently controlled reference source, below authored objects. Never selectable as an item.
    m.addSource("gc-shelter-reference", {type:"geojson", data:{type:"FeatureCollection",features:[]}});
    m.addLayer({id:"gc-shelter-reference",type:"circle",source:"gc-shelter-reference",layout:{visibility:"none"},paint:{"circle-color":"#65439b","circle-radius":8,"circle-stroke-color":"#ffffff","circle-stroke-width":2}});
    m.addLayer({id:"gc-shelter-reference-label",type:"symbol",source:"gc-shelter-reference",layout:{visibility:"none","text-field":"S","text-font":["sans-serif"],"text-size":11,"text-allow-overlap":true},paint:{"text-color":"#ffffff"}});
    // Route planning: alternatives grey, the chosen route blue, walking legs dotted.
    m.addSource(ROUTE_SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    m.addLayer({ id: "gc-route-alt", type: "line", source: ROUTE_SOURCE, filter: ["==", ["get", "role"], "alt"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#8c9aa8", "line-width": 6, "line-opacity": 0.9 } });
    m.addLayer({ id: "gc-route-casing", type: "line", source: ROUTE_SOURCE, filter: ["==", ["get", "role"], "main"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#0d47a1", "line-width": 10 } });
    m.addLayer({ id: "gc-route-line", type: "line", source: ROUTE_SOURCE, filter: ["==", ["get", "role"], "main"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#1a73e8", "line-width": 6 } });
    m.addLayer({ id: "gc-route-walk", type: "line", source: ROUTE_SOURCE, filter: ["==", ["get", "role"], "walk"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#1a73e8", "line-width": 5, "line-dasharray": [0.1, 1.6] } });
    m.addSource("gc-items", { type: "geojson", data: { type: "FeatureCollection", features: [] }, promoteId: "id" });
    const isPoly = ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]] as any;
    m.addLayer({ id: "gc-fill", type: "fill", source: "gc-items", filter: isPoly, paint: { "fill-color": ["get", "fill"], "fill-opacity": ["get", "fillOpacity"] } });
    m.addLayer({ id: "gc-outline", type: "line", source: "gc-items", filter: ["!=", ["geometry-type"], "Point"],
      paint: { "line-color": ["get", "stroke"], "line-width": ["case", ["boolean", ["feature-state", "selected"], false], ["+", ["get", "strokeWidth"], 3], ["get", "strokeWidth"]] } });
    m.addLayer({ id: "gc-point", type: "circle", source: "gc-items", filter: ["all", ["==", ["geometry-type"], "Point"], ["any", ["!=", ["get", "kind"], "note"], ["==", ["get", "label"], ""]]],
      paint: { "circle-color": ["get", "fill"], "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], ["case", ["in", ["get", "kind"], ["literal", ["task", "resource"]]], 15, 11], ["in", ["get", "kind"], ["literal", ["task", "resource"]]], 12, 8], "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 } });
    // A task carries a distinct square/check glyph over the user's coloured point.
    // Generate the tiny original icon locally; no fonts or external assets.
    const icon = document.createElement("canvas");
    icon.width = icon.height = 32;
    const ctx = icon.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#fff"; ctx.fillRect(3, 3, 26, 26);
      ctx.strokeStyle = "#1b1f23"; ctx.lineWidth = 3; ctx.strokeRect(3, 3, 26, 26);
      ctx.beginPath(); ctx.moveTo(8, 16); ctx.lineTo(13, 21); ctx.lineTo(24, 10); ctx.stroke();
      m.addImage("gc-task-mark", ctx.getImageData(0, 0, 32, 32), { pixelRatio: 2 });
      m.addLayer({ id: "gc-task-markers", type: "symbol", source: "gc-items", filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "kind"], "task"]],
        layout: { "icon-image": "gc-task-mark", "icon-allow-overlap": true, "icon-ignore-placement": true } });
    }
    // A titled geographic note is a text annotation, not a separate geometry or style schema.
    // Keep a selectable point until a nonblank title is committed; local font rendering needs no remote glyph endpoint.
    m.addLayer({ id: "gc-note-labels", type: "symbol", source: "gc-items", filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "kind"], "note"], ["!=", ["get", "label"], ""]],
      layout: { "text-field": ["get", "label"], "text-font": ["sans-serif"], "text-size": 14, "text-max-width": 12, "text-allow-overlap": true, "text-ignore-placement": true },
      paint: { "text-color": ["case", ["boolean", ["feature-state", "selected"], false], "#174a8b", "#1b1f23"], "text-halo-color": "#ffffff", "text-halo-width": 2 } });
    if (ctx) {
      ctx.clearRect(0,0,32,32);ctx.fillStyle="#fff";ctx.fillRect(3,8,26,20);
      ctx.strokeStyle="#1b1f23";ctx.lineWidth=3;ctx.strokeRect(3,8,26,20);ctx.strokeRect(10,3,12,5);
      ctx.beginPath();ctx.moveTo(3,17);ctx.lineTo(29,17);ctx.stroke();
      m.addImage("gc-resource-mark",ctx.getImageData(0,0,32,32),{pixelRatio:2});
      m.addLayer({id:"gc-resource-markers",type:"symbol",source:"gc-items",filter:["all",["==",["geometry-type"],"Point"],["==",["get","kind"],"resource"]],layout:{"icon-image":"gc-resource-mark","icon-allow-overlap":true,"icon-ignore-placement":true}});
    }
    m.addSource("gc-geometry-preview", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    m.addLayer({ id: "gc-geometry-preview-line", type: "line", source: "gc-geometry-preview", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#1b6cdb", "line-width": 4, "line-dasharray": [2, 1] } });
    m.addLayer({ id: "gc-geometry-preview-vertices", type: "circle", source: "gc-geometry-preview", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": ["case", ["boolean", ["get", "active"], false], 11, 7], "circle-color": ["case", ["boolean", ["get", "active"], false], "#1b6cdb", "#ffffff"], "circle-stroke-color": "#17345a", "circle-stroke-width": 2 } });
    m.addSource(ROUTE_STOPS, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    m.addLayer({ id: "gc-route-stops", type: "circle", source: ROUTE_STOPS, paint: { "circle-radius": 11, "circle-color": ["case", ["get", "last"], "#d93025", "#ffffff"], "circle-stroke-color": ["case", ["get", "last"], "#ffffff", "#202124"], "circle-stroke-width": 2 } });
    m.addLayer({ id: "gc-route-stop-labels", type: "symbol", source: ROUTE_STOPS, layout: { "text-field": ["get", "letter"], "text-font": ["sans-serif"], "text-size": 12, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": ["case", ["get", "last"], "#ffffff", "#202124"] } });
    m.on("mouseenter", "gc-route-alt", () => { if (!this.drawing && !this.geometryEdit) m.getCanvas().style.cursor = "pointer"; });
    m.on("mouseleave", "gc-route-alt", () => { if (!this.drawing && !this.geometryEdit) m.getCanvas().style.cursor = ""; });
    const selectableLayers = () => ["gc-fill", "gc-outline", "gc-point", "gc-task-markers", "gc-note-labels", "gc-resource-markers"].filter(id => !!m.getLayer(id));
    for (const id of selectableLayers()) {
      m.on("mouseenter", id, () => { if (!this.drawing && !this.geometryEdit) m.getCanvas().style.cursor = "pointer"; });
      m.on("mouseleave", id, () => { if (!this.drawing && !this.geometryEdit) m.getCanvas().style.cursor = ""; });
    }
    m.on("click", e => {
      if (this.drawing) return;
      // "Velg på kartet" from the item editor (owner decision 3 Dec 2026): one tap returns a position, nothing is selected.
      if (this.pointPick) { const p = e.lngLat.wrap(), done = this.pointPick; this.pointPick = null; done([p.lng, p.lat]); return; }
      const { x, y } = e.point;
      if (this.geometryEdit) {
        if (this.geometryHandles?.blocksMapClick() || (e.originalEvent?.target as Element | null)?.closest?.(".gc-vertex-handle")) return;
        const hit = m.queryRenderedFeatures([[x-12,y-12],[x+12,y+12]], { layers: ["gc-geometry-preview-vertices"] })[0];
        const index = hit?.properties?.vertex;
        const p = e.lngLat.wrap();
        this.geometryEdit([p.lng,p.lat], typeof index === "number" && Number.isInteger(index) ? index : null);
        return;
      }
      const alt = m.queryRenderedFeatures([[x-6,y-6],[x+6,y+6]], { layers: ["gc-route-alt"] })[0]?.properties?.index;
      if (typeof alt === "number" && this.handlers.routeSelect) { this.handlers.routeSelect(alt); return; }
      const layers = selectableLayers();
      if (!layers.length) { this.handlers.select?.(null); return; }
      const hits = m.queryRenderedFeatures([[x-12,y-12],[x+12,y+12]], {layers});
      const ids = [...new Set(hits.flatMap(feature => typeof feature.id === "string" ? [feature.id] : []))];
      if (!ids.length && this.inspectReference) {
        const p = e.lngLat.wrap();
        if (this.inspectReference([p.lng, p.lat])) return;
      }
      if (ids.length > 1) this.handlers.selectOverlaps?.(ids);
      else this.handlers.select?.(ids[0] ?? null);
    });
  }

  private setupDraw() {
    const fromStyle = () => this.drawStyle ?? { fill: "#d9480f", fillOpacity: 0.3, stroke: "#d9480f", strokeWidth: 2 };
    this.draw = new TerraDraw({
      adapter: new TerraDrawMapLibreGLAdapter({ map: this.map, coordinatePrecision: 7 }),
      undoRedo: { modeLevel: new TerraDrawModeUndoRedo() },
      modes: [
        new TerraDrawPolygonMode({
          pointerDistance: 30, // generous hit area for closing the ring on touch screens
          validation: (feature, { updateType }) => {
            if (updateType !== "finish" && updateType !== "commit") return { valid: true };
            const result = ValidateNotSelfIntersecting(feature);
            this.handlers.drawingValidity?.(result.valid);
            return result;
          },
          styles: { fillColor: () => fromStyle().fill as any, fillOpacity: () => fromStyle().fillOpacity, outlineColor: () => fromStyle().stroke as any, outlineWidth: 2 },
        }),
        new TerraDrawLineStringMode({ styles: { lineStringColor: () => fromStyle().stroke as any, lineStringWidth: 3 } }),
        new TerraDrawPointMode({ styles: { pointColor: () => fromStyle().fill as any, pointWidth: 7 } }),
      ],
    });
    this.draw.start();
    this.draw.on("change", () => {
      if (!this.drawing) return;
      const f = this.draw.getSnapshot().find((x) => x.properties.currentlyDrawing);
      // Terra Draw 1.40.0 publishes committedCoordinateCount for polygons,
      // not lines. Our line mode has no inserted coordinates: its snapshot
      // contains one trailing provisional coordinate, including after undo.
      const n = !f ? 0 : f.geometry.type === "LineString"
        ? Math.max(0, f.geometry.coordinates.length - 1)
        : Number(f.properties.committedCoordinateCount ?? 1);
      this.handlers.drawingProgress?.(n);
    });
    this.draw.on("finish", (id, ctx) => {
      if (ctx.action !== "draw" || !this.drawing) return;
      const f = this.draw.getSnapshotFeature(id);
      const kind = this.drawing;
      this.stopDrawing();
      if (f) this.handlers.drawn?.(kind, f.geometry as Geometry);
    });
  }

  startDrawing(kind: DrawKind, style: Style) {
    this.drawing = kind; this.drawStyle = style;
    this.draw.setMode(MODE[kind]);
    this.handlers.drawingValidity?.(true);
    this.handlers.drawingProgress?.(0);
  }
  /** Touch-friendly "Finish": Terra Draw finishes polygons/lines on its `finish` key (Enter by default). */
  finishDrawing() { this.map.getCanvas().dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true })); }
  undoPoint() {
    if (this.draw.canUndo()) {
      this.handlers.drawingValidity?.(true);
      this.draw.undo();
    }
  }
  cancelDrawing() { this.stopDrawing(); }
  private stopDrawing() {
    this.drawing = null;
    this.draw.setMode("static");
    this.draw.clear();
    this.map.getCanvas().style.cursor = "";
  }
  isDrawing() { return this.drawing !== null; }

  /** Stage an independent overlay; the committed item source stays unchanged. */
  showGeometryEdit(points: [number, number][], closed: boolean, active: number, onPosition: (point: [number, number], vertex: number | null) => void, options: { enabled: boolean; select: (index: number) => void; move: (index: number, point: [number, number]) => void; dragging: (value: boolean) => void }) {
    this.geometryEdit = onPosition;
    if (!this.geometryHandles) this.geometryHandles = new GeometryPointerHandles(this.map, (next, index) => this.renderGeometryEdit(next, closed, index));
    this.geometryHandles.update({ points, active, ...options });
  }
  private renderGeometryEdit(points: [number, number][], closed: boolean, active: number) {
    if (this.destroyed) return;
    const src = this.map.getSource("gc-geometry-preview") as GeoJSONSource | undefined;
    const features: import("geojson").Feature[] = points.map((point, index) => ({type: "Feature", geometry: {type: "Point", coordinates: point}, properties: {vertex: index, active: index === active}}));
    if (points.length > 1) features.unshift({type: "Feature", geometry: {type: "LineString", coordinates: closed ? [...points, points[0]] : points}, properties: {}});
    src?.setData({type: "FeatureCollection", features});
  }
  clearGeometryEdit() {
    this.geometryEdit = null;
    this.geometryHandles?.clear(); this.geometryHandles = null;
    if (!this.destroyed) (this.map.getSource("gc-geometry-preview") as GeoJSONSource | undefined)?.setData({type: "FeatureCollection", features: []});
  }
  /** Keep the initial draft in the unobscured part of the map. */
  focusGeometryForEdit(g: Geometry, panel: HTMLElement) {
    const canvas = this.map.getCanvas(), bounds = canvas.getBoundingClientRect(), box = panel.getBoundingClientRect();
    const wide = box.width < bounds.width * .65 && box.height > 0;
    const padding = { top: wide ? 24 : Math.min(Math.max(24, box.bottom - bounds.top + 24), canvas.clientHeight * .65), bottom: 24, left: wide ? Math.min(Math.max(24, box.right - bounds.left + 24), canvas.clientWidth * .65) : 24, right: 24 };
    const coords = g.type === "Point" ? [g.coordinates] : g.type === "LineString" ? g.coordinates : g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
    const west = Math.min(...coords.map(c => c[0])), east = Math.max(...coords.map(c => c[0]));
    const south = Math.min(...coords.map(c => c[1])), north = Math.max(...coords.map(c => c[1]));
    this.map.fitBounds([[west, south], [east, north]], { duration: 0, padding, maxZoom: g.type === "Point" ? Math.max(14, this.map.getZoom()) : 16 });
  }

  setShelterReference(snapshot: ShelterReferenceSnapshot | null) {
    const src = this.map.getSource("gc-shelter-reference") as GeoJSONSource | undefined;
    if (!src) return;
    src.setData({type:"FeatureCollection",features:(snapshot?.rows ?? []).map(row => ({
      type:"Feature",id:row.id,geometry:{type:"Point",coordinates:[row.lon,row.lat]},properties:{places:row.places}
    }))});
    for (const id of ["gc-shelter-reference", "gc-shelter-reference-label"])
      this.map.setLayoutProperty(id,"visibility",snapshot ? "visible" : "none");
  }

  setItems(items: Item[]) {
    const src = this.map.getSource("gc-items") as GeoJSONSource | undefined;
    src?.setData({ type: "FeatureCollection", features: items.filter((i) => i.geometry && !i.deleted).map((i) => ({
      type: "Feature", id: i.id, geometry: i.geometry as any,
      properties: { id: i.id, title: i.title, label: Array.from(i.title.trim()).slice(0,80).join(""), kind: i.kind, fill: i.style.fill, fillOpacity: i.style.fillOpacity, stroke: i.style.stroke, strokeWidth: i.style.strokeWidth } })) });
  }
  focusGeometry(g: Geometry, card?:HTMLElement) {
    const coords = g.type === "Point" ? [g.coordinates] : g.type === "LineString" ? g.coordinates : g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
    let west = 180, east = -180, south = 90, north = -90;
    for (const c of coords) { west = Math.min(west, c[0]); east = Math.max(east, c[0]); south = Math.min(south, c[1]); north = Math.max(north, c[1]); }
    const canvas = this.map.getCanvas(), rect=canvas.getBoundingClientRect(), box=card?.getBoundingClientRect();
    const margin=Math.min(32,canvas.clientWidth/8,canvas.clientHeight/8);
    const padding={top:margin,bottom:margin,left:margin,right:margin};
    if(box&&box.width>0&&box.height>0){
      if(box.width<rect.width*.65&&box.left>rect.left+rect.width*.35)padding.right=Math.min(rect.width*.75,Math.max(margin,rect.right-box.left+margin));
      else padding.bottom=Math.min(rect.height*.75,Math.max(margin,rect.bottom-box.top+margin));
    }
    // Clear any padding left by the graphical editor; calculate the new
    // camera without retaining card-specific padding on later map actions.
    this.map.setPadding({top:0,bottom:0,left:0,right:0});
    const camera=this.map.cameraForBounds([[west,south],[east,north]],{padding,maxZoom:g.type==="Point"?Math.max(14,Math.min(16,this.map.getZoom())):16});
    if(camera)this.map.jumpTo(camera);
    else this.map.jumpTo({center:[(west+east)/2,(south+north)/2],zoom:g.type==="Point"?14:10});
  }
  private selected: string | null = null;
  setSelected(id: string | null) {
    if (this.selected) this.map.setFeatureState({ source: "gc-items", id: this.selected }, { selected: false });
    this.selected = id;
    if (id) this.map.setFeatureState({ source: "gc-items", id }, { selected: true });
  }
  destroy() { this.clearGeometryEdit(); this.destroyed = true; this.draw?.stop(); this.map.remove(); this.backgroundTiles?.dispose(); }
}
