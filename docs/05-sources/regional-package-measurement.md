# Measuring offline region packages

WP-2.6 / P1.4. This is a repeatable, local measurement procedure, not a new map download or approval of regional publication.

Run from reference-slice after the exact existing fixture has been assembled:

```sh
node scripts/assemble-basemap.mjs
node scripts/measure-offline-package.mjs apps/web/public/basemap/lillestrom.pmtiles
```

For each separately qualified, pinned regional extract, run the same measurement against its local file. Record requested extent and zoom, source build/date, rights and credit in its source record, and measured bytes, full SHA-256, declared geographic bounds, zoom and tile counts from the tool. Header values do not prove tile coverage, map legibility, licensing or data accuracy. The tool reads only local files; no network, cache, publication or dependency installation.

## Existing measurement baseline

At main 363d67b180a98913c58bcb15ea653bc5fe219341, the first binary part of the archived fixture was retrieved in base64 and its 127-byte PMTiles header decoded. Blob identity d51d50b01be6319a19bbf9e53330b096e2ce2755. Actual declared bounds [10.98, 59.93, 11.1199999, 59.99], min/max zoom 0/15, tile type MVT (1), 268 addressed tiles, 267 entries and 267 contents. Header tile-data offset 2107 and length 4621540 reach the recorded archive size 4623647 bytes (about 4.41 MiB). The full archive digest was verified in previous hosted runs; it was not independently reassembled in this session. The added integration test measures the assembled full file and verifies its digest and header together.

Next compare separately licensed urban and rural extracts at equal requested zoom limits; do not extrapolate bytes per area from this fixture. Select regions that represent actual pilot use, check map display and attribution, observe download time, memory/storage usage and offline restart on actual devices. No regional package beyond the existing fixture is qualified or measured here. No national offline-coverage claim. Source format reference: [PMTiles v3 specification](https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md). See [GC-SRC-001](GC-SRC-001-protomaps-basemap.md) and [source qualification](README.md).
