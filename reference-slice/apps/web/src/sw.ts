/// <reference lib="webworker" />
// Service worker: precached app shell + offline basemap served with HTTP Range support.
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { RangeRequestsPlugin } from "workbox-range-requests";
import { createHandlerBoundToURL } from "workbox-precaching";
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any };

const BASEMAP_CACHE = "gc-basemaps-v1";

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html")));

// The basemap file is NOT fetched during install (see offline-basemap.ts for the measured failure).
// The page stores the WHOLE file (status 200) in BASEMAP_CACHE; PMTiles then asks for byte ranges
// and the RangeRequestsPlugin answers each Range request with a 206 slice of the cached body.
registerRoute(({ url }) => url.pathname.endsWith(".pmtiles"),
  new CacheFirst({ cacheName: BASEMAP_CACHE, plugins: [new RangeRequestsPlugin()], matchOptions: { ignoreVary: true } }));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.skipWaiting();
