// Trusted build-time identities. Optional packs download only on request.
import manifest from "../../../test-assets/basemap/manifest.json";
import norway from "./reference-data/norge-topo.json";
export type OfflineRegion = {
  id:"lillestrom"|"bergen-detail"|"norway-topo";
  path:string;
  size:number;
  sha256:string;
  bounds:readonly [number,number,number,number];
  center:[number,number];
  zoom:number;
  maxZoom:number;
};
export const FIXTURE_REGION:OfflineRegion={
  id:"lillestrom",path:`/basemap/${manifest.filename}`,
  size:manifest.size,sha256:manifest.sha256,
  bounds:[10.98,59.93,11.12,59.99],center:[11.0496,59.9556],zoom:14,maxZoom:15,
};
export const NORWAY_REGION: OfflineRegion = {
  id: "norway-topo", path: `/basemap/${norway.filename}`,
  size: norway.size, sha256: norway.sha256,
  bounds: [norway.bounds[0], norway.bounds[1], norway.bounds[2], norway.bounds[3]],
  center: [17, 65], zoom: 4, maxZoom: norway.maxZoom,
};
// Actual staged bytes independently verified on 2 December 2026.
// This is deliberately test-only; never publish this registry entry by
// setting the flag in a production build. Source rights/visual acceptance
// and publication inventory require separate review.
const BERGEN:OfflineRegion={
  id:"bergen-detail",path:"/basemap/bergen-detail.pmtiles",
  size:3721423,sha256:"d157a026b77a47555a2dc4582c886e0f009403cebcee8585ddbba12d5fc2b3ce",
  bounds:[5.25,60.34,5.42,60.45],center:[5.3221,60.393],zoom:13,maxZoom:14,
};
export const EXTRA_OFFLINE_REGIONS: readonly OfflineRegion[] =
  import.meta.env.VITE_E2E === "1" && import.meta.env.VITE_E2E_REGIONAL === "1" ? [NORWAY_REGION, BERGEN] : [NORWAY_REGION];
export const regionCacheName=(region:OfflineRegion)=>`gc-basemaps-v2-${region.sha256}`;
export function regionContains(region:OfflineRegion,lon:number,lat:number){
  const [w,s,e,n]=region.bounds;
  return Number.isFinite(lon)&&Number.isFinite(lat)&&lon>=w&&lon<=e&&lat>=s&&lat<=n;
}
