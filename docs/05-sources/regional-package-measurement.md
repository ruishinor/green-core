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


## Hosted acquisition and public-repository boundary — 2 December 2026

The previously blocked [acquisition run 46895486505](https://github.com/ruishinor/green-core/actions/runs/46895486505) passed after runner execution resumed on candidate `c3c882d14f2715a8a75efbb8d90f3ef1e35bbac5`. Observed output:

| Region | Zoom range | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Mainland overview | 0–8 | 52,728,043 | 8ffacfd37b5a19d82f2d2df7edf8fb2b479bd410a4843b990f90cdb449159a3c |
| Svalbard overview | 0–8 | 1,052,223 | b292f4ab48d091231a193709358298aac0fda5d5b7fd07b72668b59f6a193e31 |
| Jan Mayen overview | 0–8 | 226,947 | 29535ee24b3df7cd00a028dcffb7430822429958a2397c44204f6f008f165f4d |
| Bergen detail | 0–14 | 3,721,423 | d157a026b77a47555a2dc4582c886e0f009403cebcee8585ddbba12d5fc2b3ce |

The historical artifact 15615658379 is 57,735,427 bytes, reported ZIP SHA-256 `311d6dabde4ebf409cd081fd9ef83e435e037f020395f8f87f041799480c811a`. Logs and artifact metadata were inspected; no independent archive download or renderer inspection. GitHub repository visibility is now public. An artifact uploaded there must not be treated as confidential staging: the already-created artifact may be accessible to other authenticated GitHub users. No removal, access revocation or legal clearance is claimed. Protomaps' [downloads documentation](https://docs.protomaps.com/basemaps/downloads) was rechecked: regional extraction and self-hosted cartographic use are supported, with OSM attribution; this is not blanket permission for every downstream use or evidence of the app's attribution behavior.

Preserve reproducible extraction and on-runner verification, but until the regional publication boundary is qualified, upload only measurement JSON and attribution notices for public or unknown repository visibility. Full package staging retention is restricted to explicitly private repository events. No package bytes are added to Git or a production registry. Public artifact upload behavior must itself pass the hosted workflow before this control is considered verified. The earlier full artifact is subject to its existing retention; do not infer that this change affects already-created artifacts.


## Independent staged archive readback — 2 December 2026

Downloaded existing Actions artifact 15615658379 from [run 46895486505](https://github.com/ruishinor/green-core/actions/runs/46895486505) using the authorized connector. Local ZIP length 57,735,427 bytes, SHA-256 `311d6dabde4ebf409cd081fd9ef83e435e037f020395f8f87f041799480c811a` matches provider metadata; ZIP CRC check passed. Independently streamed all four PMTiles member digests, verified version 3, vector tile type 1, declared bounds, zoom and archive extent against their measurement records; all match the table above. Decoded gzip-compressed root directories with a separate standard-library Python probe (not the acquisition tool): every archive has zero leaf-directory bytes; counts, nonoverlapping tile ID runs, unique tile-content offsets, and tile bounds match the header. Sampled seven fixed public locations at the advertised highest zoom using PMTiles Hilbert tile IDs and decoded vector-tile protobuf layer and feature counts.

| Sample | Zoom | Observed content (selected layers) |
| --- | ---: | --- |
| Bergen centre, Bergen detail | 14 | 463 road, 28 building, 6 place and 81 POI features |
| Oslo, mainland overview | 8 | 32 road and 27 place features |
| Bergen, mainland overview | 8 | 13 road and 5 place features |
| Tromsø, mainland overview | 8 | 5 road and 3 place features |
| Jotunheimen, mainland overview | 8 | 5 road and 1 place feature |
| Longyearbyen, Svalbard overview | 8 | 1 place feature; no roads in sampled tile |
| Jan Mayen, Jan Mayen overview | 8 | Earth, land use, POI and water; no roads or places in sampled tile |

These are encoded feature counts, not distinct real-world roads or buildings, and not rendered coverage or accuracy. All metadata advertise the nine expected Protomaps source layers (boundaries, buildings, earth, landcover, landuse, places, pois, roads, water). The source record and rights boundary remain in force. This independently closes archive-access and byte-identity uncertainty; it does not establish cartographic readability, public distribution clearance, device capacity, download/retry or selectable offline runtime. Bergen detail is the smallest useful additional urban pilot (3.55 MiB; zoom 14). The mainland overview is 50.29 MiB and max zoom 8, not street-level coverage. Do not bundle these bytes or imply nationwide offline navigation. Next implement/qualify a second explicit region against a pinned descriptor without replacing the Lillestrøm cache, preserve current cache and item identity on failure, and verify rendering/restart before extending the release registry. No source bytes were added to Git or uploaded to Vercel. Local repository checkout remains unavailable (github.com DNS failure).


### Staged second-region browser candidate

The Bergen detail pack is selected for a bounded, low-size second-region
exercise against the existing fixture. Runtime candidate uses an allowlisted
build-time descriptor and distinct content-addressed cache, verifies full
bytes before cache write, and serves optional-region Range requests from
cache only. Selection updates the existing vector source without replacing
user layers, Terra Draw or the workspace. Selection resets to Lillestrøm
on restart; the cached optional region can be explicitly reselected offline.
A failed acquisition does not replace the existing fixture. The optional
registry entry requires both E2E flags and is absent from ordinary builds.
The separate regional-runtime workflow retrieves the exact historical ZIP
while retained, verifies both digests, installs only the named Bergen member
in an ignored test-build path and runs the dedicated browser exercise with
corruption, cache identity, actual rendered vector features, offline restart,
cache loss and unchanged workspace assertions. No public package or trace
artifacts are uploaded. Expired artifact means qualification cannot run;
no substitution or automatic upstream acquisition. Normal publication
inventory still rejects all additional map files. Do not promote this
candidate as nationwide offline or a complete user download workflow.
Physical devices, actual coverage/legibility, publication/attribution,
storage and release registry remain distinct gates. Static self-review only;
local checkout/dependencies unavailable. Record actual hosted outcomes.


## County detail packages, zoom 14 — 4 December 2026

`scripts/measure-county-packages.mjs` with `.github/workflows/county-packages.yml` ([run 47334646484](https://github.com/ruishinor/green-core/actions/runs/47334646484), PR #153). County bounds from Kartverket's kommuneinfo API (`/fylker`, `/fylker/{nr}/omrade`, EPSG:4326), padded 0.01° and rounded outward; newest listed Protomaps daily build; pinned go-pmtiles v1.31.2 `extract --maxzoom=14 --overfetch=0`, then `verify`. Bytes were deleted on the runner; only `counties.json` was uploaded (public repository). Observed sizes:

| County | MiB | County | MiB |
| --- | ---: | --- | ---: |
| 03 Oslo | 17.3 | 39 Vestfold | 26.8 |
| 11 Rogaland | 92.2 | 40 Telemark | 149.8 |
| 15 Møre og Romsdal | 103.0 | 42 Agder | 172.8 |
| 18 Nordland | 370.0 | 46 Vestland | 204.1 |
| 31 Østfold | 48.7 | 50 Trøndelag | 402.4 |
| 32 Akershus | 90.6 | 55 Troms | 161.3 |
| 33 Buskerud | 187.5 | 56 Finnmark | 292.8 |
| 34 Innlandet | 378.6 | Total | 2,697.9 |

Bounding rectangles overlap neighbouring counties and the sea, so the total is larger than one national extract would be. Delivery in verified parts: [GC-ADR-004](../04-decisions/GC-ADR-004.md). Not yet published; hosting is an owner decision.


## Explicit regional input requalification – 10 December 2026

The historical 20261130 daily build and artifact 15615658379 now return HTTP 404. The existing fixture and historical measurements remain unchanged; the old staged Bergen runtime identity must not be silently replaced. [County measurement 48489479999](https://github.com/ruishinor/green-core/actions/runs/48489479999) succeeded with build `20261209`; downloaded measurement artifact 16373194206 confirms that source URL, 15 measured counties and 2,868,842,897 bytes in aggregate. The provider documents limited daily-build retention and ODbL Produced Work attribution. The new explicit acquisition candidate pins `20261209` for the same four fixed staging rectangles and existing verified CLI. This is not a measurement of those rectangles or a qualification of their runtime yet. Require actual verified extraction results, explicit new Bergen identity and current runtime evidence before integration. Public repository: metadata and notices only; no new package, map tile, trace containing staged cartography or generated build may be uploaded. No release registry, live acquisition or production permission changes.

Hosted [acquisition 48495201729](https://github.com/ruishinor/green-core/actions/runs/48495201729) passed on candidate `a34f645dc0b094cc50cbcf1f38d212262f3c414e`. Downloaded measurement-only ZIP 16377250196, SHA-256 `fd010fca7880e92632a07d729808976de209fec61fd51ace3af7ca4deb3da153`, CRC passed; exactly four measurement JSONs and four attribution notices, no PMTiles. Reported verified identities:

| Region | Bytes | SHA-256 |
| --- | ---: | --- |
| Mainland overview | 54,963,697 | `1acd6b25b0036c535efc2d51a53ec17f94d63478b2e99c61c58d8a3975947689` |
| Svalbard overview | 1,052,062 | `10a12cd6b11e3ebe378a0e8b70f2a4b261ddcfcf032908eb745315c26dfc1d84` |
| Jan Mayen overview | 226,947 | `a178559024737d878b01ca5360f0e019e1f3f45be59e1f428b5188fb23bfe030` |
| Bergen detail | 3,722,900 | `a962386b4e58e45852b848ad3367cf79a89be217ceb3a5bd43f47f6a1391d0fa` |

The new runtime candidate replaces the expired historical ZIP dependency with the existing bounded acquisition tool in the same disposable runner job. It independently checks the exact measured Bergen bytes and SHA-256 before staging, uses the test-only catalog entry with the new date and accurate daily-build credit, retains every existing corrupt/missing/cache/offline/render/export/workspace identity assertion, and removes the staged bytes and build afterwards. No package artifacts, no production registry change. The earlier historical archive remains a separate qualification record. A future expiry or different digest must fail closed; explicitly requalify a new source and identity, never automatically float the pin. No independent readback of the new map bytes outside the runner. Current runtime validation pending.
