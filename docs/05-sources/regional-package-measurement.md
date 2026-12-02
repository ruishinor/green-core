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

## Independent full-fixture and scoped code checks — 2 December 2026

Main `363d67b180a98913c58bcb15ea653bc5fe219341`: retrieved all 12 archived parts by exact path in base64, decoded and compared every byte count and SHA-256 to the manifest; concatenated in manifest order. All matched; complete size 4,623,647 bytes and SHA-256 `c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9`. Independent hash routine checked standard empty and abc vectors first. Header matches recorded bounds, zoom 0–15, MVT type and counts 268/267/267. This supersedes the earlier header-only observation, not a new regional acquisition. Direct network acquisition from build.protomaps.com failed DNS resolution in the local environment.

Candidate `9cf148f2d3bb64368fa5246a6b2da41fecbe1812`: executed six isolated Node 22.16.0 synthetic smoke tests of the exact Git blobs `8faae8fb615d7af1df65253b001c12f4060ed6b0` (offline-pack.ts) and `93a180d3d47431321e0ed35bf701d7fa061e767a` (measure-offline-package.mjs), verified with git hash-object. All six passed: valid package, corrupt/truncated/misleading/partial rejection, descriptor cap, overlong stream cancellation, synthetic file measurement, malformed header. Node 22 with experimental type stripping is below the repository's >=24.11 requirement; this is not the full test suite, browser cache validation, source acquisition or device qualification. Required hosted runs [46893949560](https://github.com/ruishinor/green-core/actions/runs/46893949560) and [46893949577](https://github.com/ruishinor/green-core/actions/runs/46893949577) failed before runner allocation/steps; cause unresolved. Do not merge until the required gate passes.
