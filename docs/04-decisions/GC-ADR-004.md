# GC-ADR-004 — County detail map packages delivered in verified parts

Status: accepted for the reference slice (4 December 2026). Extends the explicit offline region choice ([GC-SRC-008](../05-sources/GC-SRC-008-offline-norway.md), [regional package measurement](../05-sources/regional-package-measurement.md)). Package hosting is an owner decision and is not settled here.

## Context

The owner asked for offline detail maps beyond Lillestrøm. Measured zoom-14 Protomaps extracts per county (run [47334646484](https://github.com/ruishinor/green-core/actions/runs/47334646484), 4 December 2026) total 2,698 MiB for 15 counties, from 17 MiB (Oslo) to 402 MiB (Trøndelag). The existing regional path downloads a whole package into memory, hashes it with Web Crypto and caches it, with a 64 MiB cap. That cannot hold a 400 MiB package on a phone, and an interruption restarts from zero. Web Crypto has no incremental hash.

## Decision

- Each county package is published as fixed 32 MiB parts named `<whole sha256>/<NNN>.part`. The build-time catalog (`apps/web/src/reference-data/county-packages.json`) lists every part's SHA-256 and is generated from the published bytes by `scripts/county-catalog.mjs`. An empty catalog offers no county.
- The page downloads only missing parts, verifies each part's length and digest with the existing `verifiedPackBytes`, and caches it in `gc-basemap-parts-v1-<sha256>`. Memory is bounded by one part. A failed or wrong part stops the download; verified parts stay, so a retry resumes. A storage estimate smaller than the missing bytes fails before any request.
- The service worker answers PMTiles range requests for `/basemap/county/<slug>.pmtiles` by slicing cached parts (`parted-pack.ts`). It never fetches or repairs a part; a missing part returns 503. The overview export reads the same parts.
- Readiness on restart checks that every part is present with its expected length; digests are checked when a part is stored, not re-hashed on each start (400 MiB per start would be too slow on a phone).
- The chosen county is remembered next to the existing Norway overview preference and restored offline; a lost part shows the existing "saved map is missing" message pattern.
- The county choice reuses the existing offline map buttons and wording ("Last ned eller vis …", "Detaljkart … (uten nett)", "Lokalt kart: …"). Package size is shown on the button before download.
- Parts may live on another origin; that host must allow CORS GET. The web CSP has no `connect-src`, so no header change is needed.

## Alternatives considered

- Whole-file download with an incremental JavaScript SHA-256: no new format, but still loses all progress on interruption and needs a hand-written hash.
- Lower zoom (13) for large counties: smaller packages, but less detail than asked for and still over 64 MiB for the largest counties.
- Per-municipality packages: small files, but a different choice model from the county unit the owner asked for.

## Consequences

- No change for ordinary builds until the catalog is filled from published parts.
- Hosting (Cloudflare R2, Vercel Blob or the current Vercel static hosting for the smaller counties) and the publish step remain open; the catalog's `partOrigin` is the only app-side setting.
- Tests: `tests/parted-pack.test.ts` (ranges across parts, missing and wrong-length parts, catalog and split round trip) and `e2e/county-package.spec.ts` (corrupt part, resume, render, overview export, offline restart, lost part), run by the `county-browser` job in `regional-runtime.yml` with a test catalog built from the committed Lillestrøm fixture.
