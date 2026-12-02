// The published provider URL is a fixed allowlist, never derived from an item.
// No app-managed cache, prefetch, bulk download or automatic geolocation.
export type MapMode = "local" | "topo" | "topograatone";
export const KARTVERKET_SOURCE = "gc-kartverket";
export const KARTVERKET_LAYER = "gc-kartverket-basemap";
export const LOCAL_BOUNDS = [10.98, 59.93, 11.12, 59.99] as const;
export function outsideLocalCoverage(lon: number, lat: number) {
  const [west, south, east, north] = LOCAL_BOUNDS;
  return lon < west || lon > east || lat < south || lat > north;
}
export function kartverketTiles(mode: Exclude<MapMode, "local">) {
  if (mode !== "topo" && mode !== "topograatone") throw new Error("Unsupported map layer");
  return `https://cache.kartverket.no/v1/wmts/1.0.0/${mode}/default/webmercator/{z}/{y}/{x}.png`;
}
