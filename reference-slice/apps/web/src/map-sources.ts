// The published provider URL is a fixed allowlist, never derived from an item.
// No app-managed cache, prefetch, bulk download or automatic geolocation.
export type MapMode = "local" | "topo" | "topograatone";
export const KARTVERKET_SOURCE = "gc-kartverket";
export const KARTVERKET_LAYER = "gc-kartverket-basemap";
import { FIXTURE_REGION, regionContains, type OfflineRegion } from "./region-catalog.ts";
// The existing fixture remains the default region in every build.
export const LOCAL_REGION=FIXTURE_REGION;
export const LOCAL_BOUNDS=LOCAL_REGION.bounds;
export function outsideLocalCoverage(lon:number,lat:number,region:OfflineRegion=LOCAL_REGION){
  return !regionContains(region,lon,lat);
}
export function kartverketTiles(mode: Exclude<MapMode, "local">) {
  if (mode !== "topo" && mode !== "topograatone") throw new Error("Unsupported map layer");
  return `https://cache.kartverket.no/v1/wmts/1.0.0/${mode}/default/webmercator/{z}/{y}/{x}.png`;
}
