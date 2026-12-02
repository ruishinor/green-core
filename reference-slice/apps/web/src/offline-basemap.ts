// Offline basemap download, driven by the PAGE (not the service worker's install step).
//
// Why not in `install`? Verified in this slice (Chromium 1255 via Playwright 1.65.1):
// `cache.addAll(["/basemap/lillestrom.pmtiles"])` (4.6 MB) inside the install handler failed
// with "Cache.addAll() encountered a network error"; because install waited on it, the whole
// service worker became `redundant` and the app shell was not available offline either.
// A region download is a user-visible, retryable job; the app shell install must stay small.
import { BASEMAP_CACHE, LEGACY_BASEMAP_CACHE, matchesBasemap } from "./basemap-identity.ts";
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
    const res = await fetch(url, { cache: "no-store" });
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const expected = Number(res.headers.get("content-length") ?? "0");
    const body = await res.blob();
    if (expected && body.size !== expected) throw new Error(`truncated: ${body.size}/${expected}`);
    const candidate = new Response(body, { status: 200, headers: { "content-type": "application/octet-stream", "content-length": String(body.size) } });
    if (!(await matchesBasemap(candidate.clone()))) throw new Error("basemap identity mismatch");
    await cache.put(url, candidate);
    onState("ready"); return "ready";
  } catch (e) {
    console.warn("[gc] basemap download failed", e);
    onState("failed"); return "failed";
  }
}
