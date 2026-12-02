// Offline basemap download, driven by the PAGE (not the service worker's install step).
//
// Why not in `install`? Verified in this slice (Chromium 1255 via Playwright 1.65.1):
// `cache.addAll(["/basemap/lillestrom.pmtiles"])` (4.6 MB) inside the install handler failed
// with "Cache.addAll() encountered a network error"; because install waited on it, the whole
// service worker became `redundant` and the app shell was not available offline either.
// A region download is a user-visible, retryable job; the app shell install must stay small.
export const BASEMAP_CACHE = "gc-basemaps-v1"; // must match sw.ts

export type BasemapState = "checking" | "downloading" | "ready" | "failed" | "unsupported";

export async function basemapCached(url: string): Promise<boolean> {
  if (!("caches" in self)) return false;
  return !!(await (await caches.open(BASEMAP_CACHE)).match(url));
}

/** Download the whole PMTiles file once and keep it in Cache Storage. Idempotent. */
export async function ensureOfflineBasemap(url: string, onState: (s: BasemapState) => void): Promise<BasemapState> {
  if (!("caches" in self)) { onState("unsupported"); return "unsupported"; }
  onState("checking");
  try {
    const cache = await caches.open(BASEMAP_CACHE);
    if (await cache.match(url)) { onState("ready"); return "ready"; }
    onState("downloading");
    // No Range header: we want the full 200 body. `cache: "no-store"` bypasses the HTTP cache.
    const res = await fetch(url, { cache: "no-store" });
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const expected = Number(res.headers.get("content-length") ?? "0");
    const body = await res.blob();
    if (expected && body.size !== expected) throw new Error(`truncated: ${body.size}/${expected}`);
    await cache.put(url, new Response(body, { status: 200, headers: { "content-type": "application/octet-stream", "content-length": String(body.size) } }));
    onState("ready"); return "ready";
  } catch (e) {
    console.warn("[gc] basemap download failed", e);
    onState("failed"); return "failed";
  }
}
