// The published provider URL is a fixed allowlist, never derived from an item.
// No app-managed cache, prefetch, bulk download or automatic geolocation.
export type MapMode = "local" | "topo" | "topograatone" | "satellite";
// Keep stored user choices stable even when the provider renames its layers.
// The same checked-in descriptor drives the bounded live probe.
import wmts from "./reference-data/kartverket-wmts.json";
export const KARTVERKET_WMTS = wmts;
export type KartverketMode = "topo" | "topograatone";
export const KARTVERKET_SOURCE = "gc-kartverket";
export const KARTVERKET_LAYER = "gc-kartverket-basemap";
import { FIXTURE_REGION, regionContains, type OfflineRegion } from "./region-catalog.ts";
// The existing fixture remains the default region in every build.
export const LOCAL_REGION=FIXTURE_REGION;
export const LOCAL_BOUNDS=LOCAL_REGION.bounds;
export function outsideLocalCoverage(lon:number,lat:number,region:OfflineRegion=LOCAL_REGION){
  return !regionContains(region,lon,lat);
}
export function kartverketTiles(mode: KartverketMode) {
  if (mode !== "topo" && mode !== "topograatone") throw new Error("Unsupported map layer");
  return wmts[mode].tiles;
}
// Esri World Imagery (GC-SRC-011). The key is an ArcGIS Location Platform API key
// restricted to this app's origins; it is public by design and set at build time.
// Without a key the satellite map type is not offered.
export const ESRI_IMAGERY_ATTRIBUTION = "Esri, Maxar, Earthstar Geographics, and the GIS User Community";
export function arcgisKey(env: Record<string, string | undefined> = import.meta.env): string | null {
  const key = env.VITE_ARCGIS_API_KEY?.trim();
  return key && /^[A-Za-z0-9._-]+$/.test(key) ? key : null;
}
export function esriImageryTiles(key: string) {
  return `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${encodeURIComponent(key)}`;
}
export function esriLabelTiles(key: string) {
  return `https://static-map-tiles-api.arcgis.com/arcgis/rest/services/static-basemap-tiles-service/v1/arcgis/imagery/labels/static/tile/{z}/{y}/{x}?token=${encodeURIComponent(key)}`;
}
