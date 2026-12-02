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

## Controlled acquisition candidate

The [Protomaps download and extraction guidance](https://docs.protomaps.com/basemaps/downloads) and [CLI contract](https://docs.protomaps.com/pmtiles/cli) permit bounded extracts for self-hosted cartographic use (ODbL Produced Work; maintain attribution and source separation). The pinned 30 November 2026 source is the recorded existing build; the build service retains daily files for only a limited period. Never silently replace it with a newer build if unavailable. The [go-pmtiles v1.31.2 release metadata](https://api.github.com/repos/protomaps/go-pmtiles/releases/tags/v1.31.2) identifies the Linux x86_64 archive of 17,444,324 bytes and SHA-256 `3ed7dbf4ec2e6dfe5e25b6f70d1ffc932729f93c86db353bf514dd71010a312f`. The acquisition job verifies that exact archive before extraction; no runtime dependency is added.

The separately scoped acquisition workflow requests four fixed rectangles (mainland overview z0–8, Svalbard overview z0–8, Jan Mayen overview z0–8, Bergen detail z0–14), verifies each PMTiles archive, measures its full bytes/hash/header and writes attribution and metadata to a staging directory outside the checkout. These rectangular extracts are not exact national borders or detailed national coverage, and may include nearby foreign geography. Two download threads, zero overfetch, bounded child runtime and 64 MiB prototype file limit; this cap does not bound upstream traffic or certify device capacity. No arbitrary source URL, credentials, automatic production writes, publishing or upload to public site. Successful staging artifacts are retained for seven days for inspection; failed jobs do not publish partial artifacts. Review exact source metadata, rendered features, package rights, browser storage/memory, actual offline restart and application integration separately before adding any pack to the release registry.

Direct local checks on 2 December 2026 found DNS resolution unavailable for build.protomaps.com and api.kartverket.no; no local pmtiles executable. This is not evidence of provider downtime. Hosted acquisition must actually run before any bytes, package identity or readiness may be claimed. A trusted, separately verified CLI can also run the acquisition script locally with a new external staging directory and one of the four named regions. No new archive in the repository.
