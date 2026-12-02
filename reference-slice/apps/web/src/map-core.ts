// Framework-agnostic map core: MapLibre GL JS renders, Terra Draw draws.
// Persisted items are rendered by MapLibre layers (fast, data-driven styling).
// Terra Draw holds ONLY the geometry currently being drawn, then hands it over.
// MapLibre GL JS 6 is ESM-only with NAMED exports (no default export; `import maplibregl from` fails to build).
import { Map as MlMap, NavigationControl, addProtocol, setWorkerUrl, type GeoJSONSource, type LayerSpecification, type StyleSpecification } from "maplibre-gl";
// MapLibre 6 loads its web worker from a separate file resolved next to its own module URL.
// After bundling that file does not exist (HTTP 404, "Worker failed to load"), so we let Vite
// emit the worker as an asset and tell MapLibre where it is. Must run before the first Map.
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
setWorkerUrl(maplibreWorkerUrl);
import { Protocol } from "pmtiles";
import { layers, namedFlavor } from "@protomaps/basemaps";
import { TerraDraw, TerraDrawPolygonMode, TerraDrawLineStringMode, TerraDrawPointMode, TerraDrawModeUndoRedo, ValidateNotSelfIntersecting } from "terra-draw";
import { TerraDrawMapLibreGLAdapter } from "terra-draw-maplibre-gl-adapter";
import type { Geometry, Item, Style } from "@gc/domain";

export type DrawKind = "area" | "line" | "point" | "task" | "note" | "resource";
const MODE: Record<DrawKind, string> = { area: "polygon", line: "linestring", point: "point", task: "point", note: "point", resource: "point" };

let protocolRegistered = false;
export function basemapStyle(pmtilesUrl: string, theme: "light" | "dark" = "light"): StyleSpecification {
  if (!protocolRegistered) { addProtocol("pmtiles", new Protocol().tile); protocolRegistered = true; }
  // MapLibre 6.20 renders text with local fonts when no glyph URL is set.
  // Keep only road/place text labels from the existing tile extract; no sprites,
  // remote fonts or additional network sources. Preserve provider zoom/filter rules.
  const base = layers("protomaps", namedFlavor(theme), { lang: "nb" }).flatMap<LayerSpecification>((l) => {
    if (l.type !== "symbol") return [l];
    if (!["roads", "places"].includes(l["source-layer"] ?? "") || !l.layout?.["text-field"]) return [];
    const layout = Object.fromEntries(Object.entries(l.layout).filter(([k]) => !k.startsWith("icon-")));
    const paint = Object.fromEntries(Object.entries(l.paint ?? {}).filter(([k]) => !k.startsWith("icon-")));
    return [{ ...l, layout: { ...layout, "text-font": ["sans-serif"] }, paint } as typeof l];
  });
  return {
    version: 8,
    sources: { protomaps: { type: "vector", url: `pmtiles://${pmtilesUrl}`, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap-bidragsytere</a> · <a href="https://protomaps.com">Protomaps</a>' } },
    layers: base,
  } as StyleSpecification;
}

export interface MapCoreEvents {
  drawn: (kind: DrawKind, geometry: Geometry) => void;
  select: (id: string | null) => void;
  drawingProgress: (committedPoints: number) => void;
  outsideCoverage: (outside: boolean) => void;
}

export class MapCore {
  readonly map: MlMap;
  private draw!: TerraDraw;
  private handlers: Partial<MapCoreEvents> = {};
  private drawing: DrawKind | null = null;
  private drawStyle: Style | null = null;
  readonly ready: Promise<void>;
  private readonly basemapUrl: string;
  private basemapTheme: "light" | "dark" = "light";

  constructor(container: HTMLElement, opts: { pmtilesUrl: string; center: [number, number]; zoom: number }) {
    this.basemapUrl = opts.pmtilesUrl;
    this.map = new MlMap({ container, style: basemapStyle(opts.pmtilesUrl), center: opts.center, zoom: opts.zoom, maxZoom: 18, attributionControl: false });
    this.map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    // Recorded reference-fixture extraction bounds, not a surveyed coverage polygon.
    this.map.on("moveend", () => {
      const c = this.map.getCenter();
      this.handlers.outsideCoverage?.(c.lng < 10.98 || c.lng > 11.12 || c.lat < 59.93 || c.lat > 59.99);
    });
    this.ready = new Promise((resolve, reject) => this.map.once("load", () => {
      try { this.setupLayers(); this.setupDraw(); resolve(); }
      catch (error) { reject(error); }
    }));
  }

  on<K extends keyof MapCoreEvents>(k: K, h: MapCoreEvents[K]) { this.handlers[k] = h; }

  // Change only paint on existing basemap layers. Never replace the map, its
  // source, its user layers, or the live drawing adapter.
  setBasemapAppearance(dark: boolean): boolean {
    const theme = dark ? "dark" : "light";
    if (theme === this.basemapTheme) return true;
    type PaintLayer = LayerSpecification & { paint?: Record<string, unknown> };
    const previous = basemapStyle(this.basemapUrl, this.basemapTheme).layers as PaintLayer[];
    const next = basemapStyle(this.basemapUrl, theme).layers as PaintLayer[];
    const edits: { id: string; key: string; before: unknown; after: unknown }[] = [];
    if (previous.length !== next.length) return false;
    for (const [index, layer] of previous.entries()) {
      const target = next[index];
      const { paint: before = {}, ...structure } = layer;
      const { paint: after = {}, ...targetStructure } = target;
      if (JSON.stringify(structure) !== JSON.stringify(targetStructure) || !this.map.getLayer(layer.id)) return false;
      for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (JSON.stringify(before[key]) !== JSON.stringify(after[key]))
          edits.push({ id: layer.id, key, before: before[key] ?? null, after: after[key] ?? null });
      }
    }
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
        setPaint(edit.id, edit.key, edit.after);
      }
      this.basemapTheme = theme;
      return true;
    } catch {
      for (const edit of applied.reverse()) {
        try { setPaint(edit.id, edit.key, edit.before); } catch { /* report failure */ }
      }
      return false;
    }
  }

  private setupLayers() {
    const m = this.map;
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
    for (const id of ["gc-fill", "gc-outline", "gc-point", "gc-note-labels"]) {
      m.on("click", id, (e) => { if (!this.drawing && e.features?.[0]) { this.handlers.select?.(String(e.features[0].id)); e.preventDefault(); } });
      m.on("mouseenter", id, () => { if (!this.drawing) m.getCanvas().style.cursor = "pointer"; });
      m.on("mouseleave", id, () => { if (!this.drawing) m.getCanvas().style.cursor = ""; });
    }
    m.on("click", (e) => { if (!this.drawing && !(e as any).defaultPrevented) this.handlers.select?.(null); });
  }

  private setupDraw() {
    const fromStyle = () => this.drawStyle ?? { fill: "#d9480f", fillOpacity: 0.3, stroke: "#d9480f", strokeWidth: 2 };
    this.draw = new TerraDraw({
      adapter: new TerraDrawMapLibreGLAdapter({ map: this.map, coordinatePrecision: 7 }),
      undoRedo: { modeLevel: new TerraDrawModeUndoRedo() },
      modes: [
        new TerraDrawPolygonMode({
          pointerDistance: 30, // generous hit area for closing the ring on touch screens
          validation: (feature, { updateType }) => updateType === "finish" || updateType === "commit" ? ValidateNotSelfIntersecting(feature) : { valid: true },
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
    this.handlers.drawingProgress?.(0);
  }
  /** Touch-friendly "Finish": Terra Draw finishes polygons/lines on its `finish` key (Enter by default). */
  finishDrawing() { this.map.getCanvas().dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true })); }
  undoPoint() { if (this.draw.canUndo()) this.draw.undo(); }
  cancelDrawing() { this.stopDrawing(); }
  private stopDrawing() {
    this.drawing = null;
    this.draw.setMode("static");
    this.draw.clear();
    this.map.getCanvas().style.cursor = "";
  }
  isDrawing() { return this.drawing !== null; }

  setItems(items: Item[]) {
    const src = this.map.getSource("gc-items") as GeoJSONSource | undefined;
    src?.setData({ type: "FeatureCollection", features: items.filter((i) => i.geometry && !i.deleted).map((i) => ({
      type: "Feature", id: i.id, geometry: i.geometry as any,
      properties: { id: i.id, title: i.title, label: Array.from(i.title.trim()).slice(0,80).join(""), kind: i.kind, fill: i.style.fill, fillOpacity: i.style.fillOpacity, stroke: i.style.stroke, strokeWidth: i.style.strokeWidth } })) });
  }
  focusGeometry(g: Geometry) {
    if (g.type === "Point") {
      this.map.jumpTo({ center: [g.coordinates[0], g.coordinates[1]], zoom: Math.max(14, this.map.getZoom()) });
      return;
    }
    const coords = g.type === "LineString" ? g.coordinates : g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
    let west = 180, east = -180, south = 90, north = -90;
    for (const c of coords) { west = Math.min(west, c[0]); east = Math.max(east, c[0]); south = Math.min(south, c[1]); north = Math.max(north, c[1]); }
    const canvas = this.map.getCanvas();
    this.map.fitBounds([[west, south], [east, north]], { duration: 0, padding: Math.min(32, canvas.clientWidth / 8, canvas.clientHeight / 8), maxZoom: 16 });
  }
  private selected: string | null = null;
  setSelected(id: string | null) {
    if (this.selected) this.map.setFeatureState({ source: "gc-items", id: this.selected }, { selected: false });
    this.selected = id;
    if (id) this.map.setFeatureState({ source: "gc-items", id }, { selected: true });
  }
  destroy() { this.draw?.stop(); this.map.remove(); }
}
