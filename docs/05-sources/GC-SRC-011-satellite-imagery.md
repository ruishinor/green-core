# GC-SRC-011 — Satellite map type: Esri World Imagery

Status: development candidate, owner-requested 4 December 2026 ("Satellite view layer map?"). Source chosen by the owner on 4 December 2026 from four options (Esri World Imagery with a free key; Norge i bilder; Sentinel-2; MapTiler Satellite). Not qualified for operational use.

## Source

- Publisher: Esri, through ArcGIS Location Platform. Imagery credits from the service: Esri, Maxar, Earthstar Geographics, and the GIS User Community.
- Imagery tiles: `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=<key>`, 256 px, used to z19. Endpoint from Esri's MapLibre guide ([display multiple basemap layers](https://developers.arcgis.com/maplibre-gl-js/maps/raster-tile-basemaps/display-multiple-basemap-layers/)), reviewed 4 December 2026.
- Place-name overlay: `https://static-map-tiles-api.arcgis.com/arcgis/rest/services/static-basemap-tiles-service/v1/arcgis/imagery/labels/static/tile/{z}/{y}/{x}?token=<key>`, 512 px ([reference](https://developers.arcgis.com/rest/static-basemap-tiles/arcgis-imagery-labels-tile-get/)). If the key lacks the static basemap tiles privilege the photo still shows, without names.
- Pricing: 2,000,000 basemap tiles a month free, then USD 0.15 per 1,000 ([pricing](https://location.arcgis.com/pricing/), reviewed 4 December 2026). Each satellite view loads both imagery and label tiles.
- Attribution ([Esri guidance](https://developers.arcgis.com/documentation/esri-and-data-attribution/interactive-maps/)): "Powered by Esri" plus the data credit, always visible. The map footer shows `Powered by Esri · Esri, Maxar, Earthstar Geographics, and the GIS User Community` while satellite is on. The credit is a fixed string, as in Esri's MapLibre example; recheck it against the service metadata (`copyrightText`) when the source is reviewed.
- Comparison kept for the record: Kartverket's open Norge i bilder service was closed; it now needs a token and an agreement ([Geonorge](https://www.geonorge.no/nib)). Kartverket's Sentinel-2 mosaic is free but 10 m. MapTiler's free plan is non-commercial ([plans](https://www.maptiler.com/cloud/plans)).

## Key

- Build-time variable `VITE_ARCGIS_API_KEY` (an ArcGIS Location Platform API key with the Basemaps privilege). The key is public by design: it is in the page and in every tile URL. Restrict it to the app's origins (referrer) in ArcGIS; the app sends its origin as referrer (`strict-origin-when-cross-origin`).
- Without a key, or with a malformed one, the Satellitt tile is not shown and a remembered satellite choice falls back to Kart.
- Browser tests build with the placeholder `e2e-test-key`; every Esri request is routed in tests.

## Privacy and failure

- Nothing goes to Esri unless satellite is chosen. Then the person's IP address and the area viewed go to Esri. The Karttype info button says so.
- Exercise workspaces and offline use never load satellite, as for the Kartverket maps.
- Imagery tile errors show the same "some map tiles could not load" notice as Kartverket; label errors are ignored.
- No app-managed cache or bulk download of Esri tiles.

## Tests

- `tests/satellite-source.test.ts`: key validation and the fixed tile endpoints.
- `tests/map-home-preference.test.ts`: satellite is remembered, and falls back to Kart without a key.
- `e2e/home-focus.spec.ts` ("satellite is a map type in Kartlag…"): tile order, imagery and label requests, Esri credit, remembered across reload.
