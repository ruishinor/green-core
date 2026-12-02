/// <reference lib="webworker" />
// Service worker: precached app shell + offline basemap served with HTTP Range support.
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { RangeRequestsPlugin } from "workbox-range-requests";
import { createHandlerBoundToURL } from "workbox-precaching";
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any };

import { BASEMAP_CACHE, BASEMAP_PATH } from "./basemap-identity.ts";

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html")));

// The basemap file is NOT fetched during install (see offline-basemap.ts for the measured failure).
// The page stores the WHOLE file (status 200) in BASEMAP_CACHE; PMTiles then asks for byte ranges
// and the RangeRequestsPlugin answers each Range request with a 206 slice of the cached body.
// Only the page's verified full-file download may populate this cache.
registerRoute(({ url }) => url.origin === self.location.origin && url.pathname === BASEMAP_PATH,
  new CacheFirst({ cacheName: BASEMAP_CACHE, plugins: [new RangeRequestsPlugin(), { cacheWillUpdate: async () => null }], matchOptions: { ignoreVary: true } }));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// Do not take over an older shell or trigger an implicit reload. The browser
// activates a fully installed update when the older controlled clients close.
