# GC-SRC-010 — Route planning: OpenStreetMap router (FOSSGIS) and Entur Journey Planner

Status: development candidate, owner-requested 4 December 2026 ("route planning just like Google Maps, A to B to C to D, time and distance from open data"). Not qualified for operational use.

## Driving, cycling and walking — FOSSGIS OSRM

- Publisher: FOSSGIS e.V. operates the public OSRM servers used by openstreetmap.org's own directions. [About page](https://routing.openstreetmap.de/about.html), [FOSSGIS terms](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/) (German), reviewed 4 December 2026.
- Endpoints: `https://routing.openstreetmap.de/routed-{car|bike|foot}/route/v1/driving/{lon,lat;…}` with `overview=full&geometries=geojson&steps=true` and `alternatives=3` only for two places. Up to ten places per route (start plus nine stops, the Google Maps limit).
- Data: OpenStreetMap, ODbL. Durations are free-flow estimates from the OSRM profiles; no live traffic. The bike and foot profiles differ from stock OSRM.
- Terms (from the about page): show attribution and a link to "fix the map"; valid user agent/referrer; at most one request per second; no scraping or heavy use; requests are written to the server log. The app shows `© OpenStreetMap · FOSSGIS · Meld feil i kartet` under results, waits at least one second between route requests, debounces field changes by 250 ms and sends no referrer.
- Observed 4 December 2026 from a Vercel sandbox (arn1), fixed public coordinates in Lillestrøm and Oslo, no bodies retained: HTTP 200, `access-control-allow-origin: *`, car/bike/foot each returned routes; car with two alternatives off, bike and foot with two alternatives each.
- Limits: a free community service with no availability promise. Heavy or operational use needs a self-hosted router (OSRM, Valhalla or GraphHopper on Norwegian OSM extracts) — recorded as the path if usage grows.

## Public transport — Entur Journey Planner v3

- Publisher: Entur AS. [Documentation](https://developer.entur.no/docs/open-services/journey-planner), licence [NLOD](https://data.norge.no/nlod/en). Reviewed 4 December 2026.
- Endpoint: `POST https://api.entur.io/journey-planner/v3/graphql` with `ET-Client-Name: coreawareness-web` (required `<company>-<application>` format; no personal data). Query `trip(from, to, dateTime, arriveBy, numTripPatterns: 5)` with `tripPatterns { expectedStartTime expectedEndTime duration walkDistance distance legs { mode distance duration expectedStartTime expectedEndTime fromPlace{name} toPlace{name} line{publicCode name} pointsOnLink{points} } }`.
- Observed 4 December 2026 from the same sandbox: preflight allows `ET-Client-Name` from any origin (`access-control-allow-origin: *`); a fixed Lillestrøm → Oslo query returned trip patterns with the fields above.
- Two places only, as in Google Maps (transit cannot take extra stops). Leave now, depart at or arrive by.
- Rate limits are on a separate Entur page and were not reviewed [UNK].

## Privacy and failure

- Nothing is sent until the person has filled every place in the directions panel. The chosen places (coordinates and, for Entur, the place label) and the person's IP address go to the provider. The panel's info button says so; the map layers' info button keeps the Kartverket notice.
- "Din posisjon" uses the browser's location permission once per press; it is not stored.
- Offline: the panel says that directions need a connection and sends nothing. Provider errors show "Fant ingen rute nå. Prøv igjen." Routes are not stored in the workspace and disappear when the panel closes.

## Tests

- `tests/route-planning.test.ts`: request building, parsing, malformed responses, polyline decoding, formatting.
- `e2e/route-planning.spec.ts`: search bar, directions with prefilled destination, typed coordinates, alternatives, turn steps, a third stop, transit disabled with three stops, cycling, transit times and lines, closing clears the map. Providers are routed; no live traffic in tests.
