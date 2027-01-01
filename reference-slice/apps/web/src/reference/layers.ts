import type { FeatureCollection, GeoJsonProperties } from "geojson";
import type { AreaNumber } from "./area-search.ts";
import type { LayerSpecification, Map as MapLibre, SourceSpecification } from "maplibre-gl";
import { watchRaster } from "../raster-protocol.ts";
import { municipalLimits, type ArchiveKind, type ImageArea, type ParcelArea, type Point } from "./area.ts";
import { archiveTiles, archiveZoom } from "./archive.ts";
import { liveBuildingTiles, liveLineTiles, liveParcelTiles } from "./parcels.ts";

// Reconcile only the affected group, independently of the basemap and of
// Terra Draw. The numeric prefix fixes layer order across asynchronous loads.
type Layer = Exclude<LayerSpecification, { type: "background" | "sky" | "custom" }>;
type Style = Layer extends infer L ? L extends Layer ? Omit<L, "source"> : never : never;
function mount(map: MapLibre, key: string, source: SourceSpecification, styles: Style[]) {
  const name = "gc-ref-" + key;
  const before = map.getStyle().layers.find(l =>
    l.id.startsWith("gc-ref-") && l.id > name || l.id === "gc-shelter-reference")?.id;
  function remove() {
    if (!map.getStyle()) return;
    for (const style of styles) if (map.getLayer(name + "-" + style.id)) map.removeLayer(name + "-" + style.id);
    if (map.getSource(name)) map.removeSource(name);
  }
  try {
    map.addSource(name, source);
    for (const style of styles) map.addLayer({ ...style, id: name + "-" + style.id, source: name }, before);
    return remove;
  } catch (error) { remove(); throw error; }
}
const pixels: Style = { id: "pixels", type: "raster", paint: { "raster-fade-duration": 0 } };

export function showArchive(map: MapLibre, kind: ArchiveKind, missing: () => void) {
  const stream = watchRaster(archiveTiles(kind), missing);
  try {
    const remove = mount(map, "10-image", {
      type: "raster", tiles: stream.tiles, tileSize: 256, maxzoom: archiveZoom,
    }, [pixels]);
    return () => { remove(); stream.dispose(); };
  } catch (error) { stream.dispose(); throw error; }
}

export function showImage(map: MapLibre, area: ImageArea) {
  const [w, s, e, n] = area.bounds;
  const url = URL.createObjectURL(area.blob);
  let backing: (() => void) | undefined;
  try {
    // Transparent gaps must never reveal contemporary streets or photos
    // as if they belonged to the selected date. Leave the surroundings free.
    if (area.gaps) backing = mount(map, "09-image-mask", {
      type: "geojson", data: { type: "Feature", properties: {}, geometry: {
        type: "Polygon", coordinates: [[[w,n], [e,n], [e,s], [w,s], [w,n]]],
      } },
    }, [{ id: "missing", type: "fill", paint: { "fill-color": "#697883", "fill-antialias": false } }]);
    const remove = mount(map, "10-image", {
      type: "image", url, coordinates: [[w,n], [e,n], [e,s], [w,s]],
    }, [pixels]);
    return () => { remove(); backing?.(); URL.revokeObjectURL(url); };
  } catch (error) { backing?.(); URL.revokeObjectURL(url); throw error; }
}

const font = ["sans-serif"];
const white = { "text-color": "#fff", "text-halo-color": "#122330", "text-halo-width": 1.7 };

// Protomaps basemaps 5.7.2, address_label. The offline layer has a house
// number but no street name or registry identity. Keep it visual only, on
// the original vector source and below authored items. Never add it to a
// photograph, another number layer or the shared brief style.
export function showDetailNumbers(map:MapLibre) {
  const id="gc-ref-50-detail-numbers";
  map.addLayer({
    id, source:"protomaps", "source-layer":"buildings", type:"symbol", minzoom:18,
    filter:["all",["==",["get","kind"],"address"],["has","addr_housenumber"]],
    layout:{ "text-field":["get","addr_housenumber"], "text-size":13, "text-font":font, "text-padding":4 },
    paint:white,
  }, "gc-shelter-reference");
  return () => { if (map.getStyle() && map.getLayer(id)) map.removeLayer(id); };
}

const address: Style = {
  type: "symbol", id: "houses", minzoom: 16,
  filter: ["==", ["get", "kind"], "address"],
  layout: { "text-field": ["get", "house"], "text-size": 13, "text-font": font, "text-padding": 3 },
  paint: white,
};
const cadastral: Style = {
  type:"symbol", id:"cadastral", minzoom:17,
  filter:["==",["get","kind"],"cadastralAddress"],
  layout:{ "text-field":["concat","M ",["get","label"]], "text-size":13, "text-font":font, "text-padding":5 },
  paint:{ ...white, "text-color":"#a6f6ff" },
};
const building: Style = {
  type: "symbol", id: "buildings", minzoom: 18, filter: ["==", ["get", "kind"], "building"],
  layout: { "text-field": ["get", "number"], "text-size": 13, "text-font": font, "text-padding": 4 },
  paint: { ...white, "text-color": "#fff185" },
};

function originalNumber(data: FeatureCollection | undefined, number: AreaNumber) {
  return data?.features.find(f => f.geometry.type === "Point" &&
    f.properties?.kind === number.kind && f.properties.sourceId === number.sourceId);
}

// Put this one symbol above the other reference numbers. MapLibre places
// it first and still suppresses collisions. Keep the large source untouched.
export function showChosenNumber(map: MapLibre, data: FeatureCollection, number: AreaNumber) {
  const match = originalNumber(data, number);
  if (!match) return;
  const style = number.kind === "building" ? building : number.kind === "address" ? address : cadastral;
  return mount(map, "60-chosen", { type: "geojson", data: match, maxzoom: 18 }, [{ ...style, id:"number" }]);
}

export type NumberLabel = {
  kind:"address" | "cadastralAddress" | "building";
  text:string;
  point:Point;
  positionVerified?:boolean;
  status?:string;
  updated?:string;
};

function numberLabel(p: NonNullable<GeoJsonProperties>, point: Point): NumberLabel {
  return {
    kind:p.kind, text:p.kind === "address" ? p.street + " " + p.house : p.kind === "building" ? p.number : p.label,
    positionVerified:p.positionVerified, status:p.status, updated:p.updated, point,
  };
}

// Keyboard inspection follows the chosen record, never a nearby glyph.
// Use the stored point at full precision, as a label may span two parcels.
export function chosenBuildingAt(data: FeatureCollection, number: AreaNumber, centre: Point) {
  if (number.kind !== "building") return;
  const match = originalNumber(data, number);
  if (!match?.properties || match.geometry.type !== "Point") return;
  const [lon,lat] = match.geometry.coordinates;
  if (centre[0] !== lon || centre[1] !== lat) return;
  return numberLabel(match.properties, centre);
}

export function addressHere(map: MapLibre, coordinates: Point, addresses?: FeatureCollection, buildings?: FeatureCollection): NumberLabel | undefined {
  const layers = ["gc-ref-60-chosen-number","gc-ref-50-addresses-houses","gc-ref-50-addresses-cadastral","gc-ref-40-parcels-buildings"]
    .filter(id => map.getLayer(id));
  if (!layers.length) return;
  const hit = map.queryRenderedFeatures(map.project(coordinates), { layers })[0];
  // Use the address point, even when the pointer hit the edge of a glyph
  // over the neighbouring property. The map-centre command bypasses labels.
  if (hit?.geometry.type !== "Point") return;
  const p = hit.properties;
  // Tile coordinates are quantised. Recover the original verified point
  // from the same source as the label before choosing the parcel beneath it.
  const source = p.kind === "building" ? buildings : addresses;
  const original = originalNumber(source, {kind:p.kind, sourceId:p.sourceId});
  return numberLabel(p, (original?.geometry.type === "Point" ? original.geometry : hit.geometry).coordinates as Point);
}

export function showHouses(map: MapLibre, data: FeatureCollection) {
  const features = data.features.filter(feature => ["address","cadastralAddress"].includes(feature.properties?.kind));
  // Lay out street numbers ahead of the longer cadastral addresses.
  return mount(map, "50-addresses", { type: "geojson", data: { type:"FeatureCollection", features } }, [cadastral,address]);
}

export function showRoads(map: MapLibre, data: FeatureCollection | string, overImage = true) {
  const live = typeof data === "string";
  const roads = live ? { "source-layer": "transportation" } : {};
  const named = live ? { "source-layer": "transportation_name" } : {};
  const source: SourceSpecification = live
    ? { type: "vector", tiles: [data], minzoom: 4, maxzoom: 14 }
    : { type: "geojson", data };
  const layers: Style[] = [
    {
      ...roads, type: "line", id: "roads", minzoom: 10,
      filter: ["all", ["==", ["geometry-type"], "LineString"],
        live ? true : ["in", ["get", "kind"], ["literal", ["transportation","road"]]],
        ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"]]]],
      paint: { "line-color": "#ffda75", "line-opacity": 0.62,
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1, 16, 2, 18, 3] },
    },
    {
      ...named, type: "symbol", id: "names", minzoom: 11,
      filter: live ? ["has", "name"] : ["all", ["has", "name"],
        ["in", ["get", "kind"], ["literal", ["transportation_name","road"]]]],
      layout: { "symbol-placement": "line", "symbol-spacing": 230, "text-field": ["get", "name"],
        "text-font": font, "text-size": 13, "text-padding": 5 },
      paint: white,
    },
  ];
  // A pale road by itself disappears against the offline overview or
  // empty background. Keep the thin hybrid style on photographs.
  const road = layers[0];
  if (!overImage && road.type === "line") layers.unshift({
    ...road, id:"road-casing", paint:{ "line-color":"#253e56", "line-opacity":0.9,
      "line-width":["interpolate",["linear"],["zoom"],10,2.5,16,4.5,18,6] },
  });
  if (live) layers.push({
    "source-layer": "place", type: "symbol", id: "places", minzoom: 5, maxzoom: 16,
    filter: ["in", ["get", "class"], ["literal", ["city", "town", "village", "suburb", "hamlet", "neighbourhood"]]],
    layout: { "text-field": ["get", "name"], "text-font": font, "text-size": 15, "text-padding": 12 },
    paint: white,
  });
  return mount(map, "20-roads", source, layers);
}

export function showCadastre(map: MapLibre, buildings: boolean, linesOnly: boolean, missing: () => void) {
  const stream = watchRaster(buildings ? liveBuildingTiles : linesOnly ? liveLineTiles : liveParcelTiles, missing);
  try {
    const remove = mount(map, buildings ? "55-buildings" : "40-parcels", {
      type: "raster", tiles: stream.tiles, tileSize: 512, minzoom: buildings ? 18 : 14, maxzoom: 18,
    }, [pixels]);
    return () => { remove(); stream.dispose(); };
  } catch (error) { stream.dispose(); throw error; }
}

export function showParcels(map: MapLibre, area: ParcelArea, data: FeatureCollection, buildings: boolean, hasLimit: boolean) {
  const layers: Style[] = [];
  if (area.boundaries === null) {
    // Polygon outlines are a fallback only. They carry no line measurement.
    layers.push({ type: "line", id: "outlines", minzoom: 14,
      filter: ["==", ["get", "kind"], "parcel"],
      paint: { "line-color": "#665d96", "line-width": 2, "line-dasharray": [2, 2] } });
  } else {
    // Draw outside the cadastral stroke. Keep the quality colour and any
    // dashed guide or dispute visible through the gap in the centre.
    if (hasLimit) layers.push({
      type: "line", id: "municipal-limit", minzoom: 14,
      filter: ["in", ["get", "administrative"], ["literal", [...municipalLimits]]],
      paint: { "line-color":"#092a49", "line-gap-width":4, "line-width":2, "line-dasharray":[3,2] },
    });
    for (const disputed of [false, true]) {
      const filter: Extract<LayerSpecification, {type:"line"}>["filter"] =
        ["all", ["==", ["get", "kind"], "boundary"],
          ["==", ["boolean", ["get", "disputed"], false], disputed]];
      // A bright green edge can disappear on pale streets. Leave a 1 px
      // casing on each side. Dash lengths are multiples of stroke width,
      // so the gap on a disputed segment stays transparent on both strokes.
      const id = disputed ? "uncertain" : "edges";
      layers.push({ type: "line", id: id + "-casing", minzoom:14, filter,
        paint: {
          "line-color": ["case", ["==", ["get", "quality"], "MindreNøyaktigeMålingerOgGrenserFraTK"], "#fff", "#112434"],
          "line-width": 4, ...(disputed && { "line-dasharray": [3.5, 1.5] }),
        } });
      layers.push({ type: "line", id, minzoom:14, filter,
        paint: {
          "line-color": ["match", ["get", "quality"],
            "NøyaktigeMålinger", "#00ff00", "MiddelsNøyaktigeOgTransformerteMålinger", "#00bf42",
            "MindreNøyaktigeMålingerOgGrenserFraTK", "#7f00ff", "MindreNøyaktigeGrenserOgGrenserFraØK", "#e000e0",
            "LiteNøyaktigeGrenserOgGrenserFraN50", "#ff8000", "#ff0000"],
          "line-width": 2, ...(disputed && { "line-dasharray": [7, 3] }),
        } });
    }
    layers.push({ type: "line", id: "helper", minzoom: 14,
      filter: ["all", ["==", ["get", "kind"], "helper"], ["!=", ["get", "helperType"], "Teigdeler"]],
      paint: { "line-color": ["case", ["==", ["get", "helperType"], "Vannkant"], "#006ee6", "#797979"],
        "line-width": 2, "line-dasharray": [2, 2] } });
  }
  if (buildings) layers.push(building);
  // Do not send non-rendered parcel polygons to the tile worker. The
  // inspector reads the verified geometry directly, including holes.
  const features = data.features.filter(({properties:p}) =>
    (buildings && p?.kind === "building") || (area.boundaries === null
      ? p?.kind === "parcel" : p?.kind === "boundary" || p?.kind === "helper"));
  return mount(map, "40-parcels", { type: "geojson", data: { type:"FeatureCollection", features }, maxzoom: 18, tolerance: 0 }, layers);
}
