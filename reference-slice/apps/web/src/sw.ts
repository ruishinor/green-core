/// <reference lib="webworker" />
// Service worker: precached app shell + offline basemap served with HTTP Range support.
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { RangeRequestsPlugin, createPartialResponse } from "workbox-range-requests";
import { createHandlerBoundToURL } from "workbox-precaching";
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any };

import { BASEMAP_CACHE, BASEMAP_PATH } from "./basemap-identity.ts";
import { EXTRA_OFFLINE_REGIONS, regionCacheName } from "./region-catalog.ts";
import { partUrl, rangeFromParts } from "./parted-pack.ts";

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html")));

// The basemap file is NOT fetched during install (see offline-basemap.ts for the measured failure).
// The page stores the WHOLE file (status 200) in BASEMAP_CACHE; PMTiles then asks for byte ranges
// and the RangeRequestsPlugin answers each Range request with a 206 slice of the cached body.
// Only the page's verified full-file download may populate this cache.
registerRoute(({ url }) => url.origin === self.location.origin && url.pathname === BASEMAP_PATH,
  new CacheFirst({ cacheName: BASEMAP_CACHE, plugins: [new RangeRequestsPlugin(), { cacheWillUpdate: async () => null }], matchOptions: { ignoreVary: true } }));
// Optional regional range requests are cache-only: loss/eviction must not
// trigger an implicit network repair. A full-file explicit acquisition
// passes through but can only populate the cache after page-side verification.
for(const region of EXTRA_OFFLINE_REGIONS){
  const pack=region.parts;
  // A parted package has no file at its path; ranges are sliced from its verified parts.
  if(pack){
    registerRoute(({url})=>url.origin===self.location.origin&&url.pathname===region.path&&url.search==="",
      async ({request})=>{
        const cache=await caches.open(regionCacheName(region));
        return rangeFromParts(request.headers.get("range"),pack,async index=>{
          const part=await cache.match(partUrl(pack,index,self.location.origin));
          return part&&part.status===200?part.blob():null;
        });
      });
    continue;
  }
  registerRoute(({url})=>url.origin===self.location.origin&&url.pathname===region.path&&url.search==="",
    async ({request})=>{
      if(!request.headers.has("range"))return fetch(request);
      const cached=await (await caches.open(regionCacheName(region))).match(request.url);
      if(!cached||cached.status!==200)return new Response(null,{status:503,statusText:"Regional package unavailable"});
      return createPartialResponse(request,cached);
    });
}
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// Do not take over an older shell or trigger an implicit reload. The browser
// activates a fully installed update when the older controlled clients close.
