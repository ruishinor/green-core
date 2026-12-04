// Offline basemap download, driven by the PAGE (not the service worker's install step).
//
// Why not in `install`? Verified in this slice (Chromium 1255 via Playwright 1.65.1):
// `cache.addAll(["/basemap/lillestrom.pmtiles"])` (4.6 MB) inside the install handler failed
// with "Cache.addAll() encountered a network error"; because install waited on it, the whole
// service worker became `redundant` and the app shell was not available offline either.
// A region download is a user-visible, retryable job; the app shell install must stay small.
import { BASEMAP_CACHE, LEGACY_BASEMAP_CACHE, FIXTURE_IDENTITY, matchesBasemap } from "./basemap-identity.ts";
import { verifiedPackBytes } from "./offline-pack.ts";
import { partIdentity, partUrl, type PartedPack } from "./parted-pack.ts";
import { EXTRA_OFFLINE_REGIONS, regionCacheName, type OfflineRegion } from "./region-catalog.ts";
export { BASEMAP_CACHE };

export type BasemapState = "checking" | "downloading" | "ready" | "failed" | "unsupported";

export async function basemapCached(url: string): Promise<boolean> {
  if (!("caches" in self)) return false;
  const cached = await (await caches.open(BASEMAP_CACHE)).match(url);
  return !!cached && await matchesBasemap(cached);
}

/** Download the whole PMTiles file once and keep it in Cache Storage. Idempotent. */
export async function ensureOfflineBasemap(url: string, onState: (s: BasemapState) => void): Promise<BasemapState> {
  if (!("caches" in self)) { onState("unsupported"); return "unsupported"; }
  onState("checking");
  try {
    const cache = await caches.open(BASEMAP_CACHE);
    const cached = await cache.match(url);
    if (cached && await matchesBasemap(cached)) { onState("ready"); return "ready"; }
    // A corrupt current-generation entry is not a ready map and must not
    // intercept the repair download. Preserve any older generation cache.
    if (cached) await cache.delete(url);
    // Adopt an existing legacy download only if its full bytes match this
    // generation. This also supports same-fixture upgrades while offline.
    if ((await caches.keys()).includes(LEGACY_BASEMAP_CACHE)) {
      const legacy = await (await caches.open(LEGACY_BASEMAP_CACHE)).match(url);
      if (legacy && await matchesBasemap(legacy.clone())) {
        await cache.put(url, legacy);
        onState("ready"); return "ready";
      }
    }
    onState("downloading");
    // No Range header: we want the full 200 body. `cache: "no-store"` bypasses the HTTP cache.
    const res = await fetch(url, { cache: "no-store", redirect: "error" });
    const bytes = await verifiedPackBytes(res,FIXTURE_IDENTITY);
    if (!bytes) throw new Error("basemap identity mismatch");
    const candidate = new Response(bytes, { status: 200, headers: { "content-type": "application/octet-stream", "content-length": String(bytes.byteLength) } });
    await cache.put(url, candidate);
    onState("ready"); return "ready";
  } catch (e) {
    console.warn("[gc] basemap download failed", e);
    onState("failed"); return "failed";
  }
}

// Optional regions are explicitly chosen, never downloaded on app startup.
// Verify the whole same-origin pack before the atomic cache put. An invalid
// candidate cannot replace a verified package of this or another region.
export async function ensureRegionalPack(region:OfflineRegion,allowDownload:boolean,onState:(s:BasemapState)=>void):Promise<BasemapState>{
  if(!EXTRA_OFFLINE_REGIONS.includes(region))throw Error("Unknown offline region");
  if(!("caches" in self)){onState("unsupported");return "unsupported";}
  onState("checking");
  if(region.parts)return ensurePartedPack(region,region.parts,allowDownload,onState);
  try{
    const url=new URL(region.path,location.origin).href;
    const cache=await caches.open(regionCacheName(region));
    const current=await cache.match(url);
    if(current&&await verifiedPackBytes(current.clone(),region)){onState("ready");return "ready";}
    if(!allowDownload){onState("failed");return "failed";}
    if(current)await cache.delete(url);
    onState("downloading");
    const response=await fetch(url,{cache:"no-store",redirect:"error",credentials:"same-origin",referrerPolicy:"no-referrer"});
    const bytes=await verifiedPackBytes(response,region);
    if(!bytes)throw Error("Regional map identity mismatch");
    await cache.put(url,new Response(bytes,{status:200,headers:{"content-type":"application/octet-stream","content-length":String(bytes.byteLength)}}));
    onState("ready");return "ready";
  }catch{onState("failed");return "failed";}
}

const partResponse=(bytes:Uint8Array<ArrayBuffer>)=>new Response(bytes,{status:200,headers:{"content-type":"application/octet-stream","content-length":String(bytes.byteLength)}});
async function partPresent(cache:Cache,url:string,size:number){
  const cached=await cache.match(url);
  return !!cached&&cached.status===200&&cached.headers.get("content-length")===String(size);
}
/** Parts already verified and cached are kept; only missing parts are fetched. */
async function ensurePartedPack(region:OfflineRegion,pack:PartedPack,allowDownload:boolean,onState:(s:BasemapState)=>void):Promise<BasemapState>{
  try{
    const cache=await caches.open(regionCacheName(region));
    const missing:number[]=[];
    for(let i=0;i<pack.parts.length;i++)if(!await partPresent(cache,partUrl(pack,i,location.origin),partIdentity(pack,i).size))missing.push(i);
    if(!missing.length){onState("ready");return "ready";}
    if(!allowDownload){onState("failed");return "failed";}
    const needed=missing.reduce((n,i)=>n+partIdentity(pack,i).size,0);
    const estimate=await navigator.storage?.estimate?.().catch(()=>undefined);
    if(estimate?.quota!==undefined&&estimate.usage!==undefined&&estimate.quota-estimate.usage<needed){onState("failed");return "failed";}
    onState("downloading");
    for(const i of missing){
      const url=partUrl(pack,i,location.origin);
      const response=await fetch(url,{cache:"no-store",redirect:"error",credentials:new URL(url).origin===location.origin?"same-origin":"omit",referrerPolicy:"no-referrer"});
      const bytes=await verifiedPackBytes(response,partIdentity(pack,i));
      if(!bytes)throw Error("Offline package part mismatch");
      await cache.put(url,partResponse(bytes));
    }
    onState("ready");return "ready";
  }catch{onState("failed");return "failed";}
}
