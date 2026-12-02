# GC-SRC-001 — bundled Protomaps basemap

Reviewed 2 December 2026 against the existing reference fixture, not a new acquisition.

## Identity and provenance

- Publisher: Protomaps; underlying OpenStreetMap contributors and Natural Earth as identified in the bundled attribution.
- Recorded build: Protomaps Basemap v4.15.2, 30 November 2026; original extraction URL `https://build.protomaps.com/20261130.pmtiles`.
- Recorded bounds: west 10.98, south 59.93, east 11.12, north 59.99; zoom levels 0–15. Vector basemap in PMTiles, conventional Web Mercator tile display. These are recorded extraction parameters, not independently surveyed coverage.
- [Fixture manifest](../../reference-slice/test-assets/basemap/manifest.json): 4,623,647 bytes, SHA-256 `c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9`. The manifest and historical intake evidence establish identity of the retained extract, not accuracy or independent authentication of the complete upstream build. The upstream BLAKE3 hash was not independently retrieved.
- The original download command is preserved in [the bundled notice](../../reference-slice/apps/web/public/basemap/ATTRIBUTION.txt). No new download or redistribution was initiated.

## Rights and intended use

The [publisher's downloads documentation](https://docs.protomaps.com/basemaps/downloads), accessed 2 December 2026, identifies the basemap as an ODbL Produced Work, supports regional extraction and recommends copying the tiles to one's own storage rather than hotlinking. This supports using the retained extract as a self-hosted cartographic background with appropriate attribution; it is not blanket approval to reconstruct or redistribute an underlying database.

The [OSMF attribution guidance](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines), adopted 25 June 2021, describes attribution near a browsable map, visible without interaction initially, with a way to reach licence information. See the [ODbL legal text](https://opendatacommons.org/licenses/odbl/1-0/) and [OSM copyright page](https://www.openstreetmap.org/copyright). Retain the bundled notice and provide a visible linked credit adjacent to the map, including when its editor is open. The application build inventory checks notice presence and essential strings; browser assertions check actual link visibility and reachability. Neither is legal certification.

## Limits and decision

Use remains limited to the existing reference fixture and synthetic exercises. The map is static at the recorded acquisition date. It is not evidence of current access, safety, infrastructure availability or official restrictions. Labels were omitted in the original reference style. PR [#69](https://github.com/ruishinor/green-core/pull/69), merged through #68, restored local road and place labels using browser font glyphs without a remote glyph or sprite endpoint. The benchmark checks named rendered features after offline restart in the emulated profiles; [46872878890](https://github.com/ruishinor/green-core/actions/runs/46872878890) passed. This does not extend the fixture's recorded coverage or certify physical-device legibility. No live source, automated updates, geocoding, underlying feature extraction, new coverage or operational publication is approved. OSM data and authored workspace items remain separate. Review data rights again if those uses or the source generation change.

Remaining: actual published asset and attribution smoke, device legibility and offline behaviour, full upstream provenance and operational acceptance. The bounded web reference deployment and its build-inventory evidence are recorded in [operations](../09-operations/README.md); newer candidate checks do not establish the live site's behaviour. This record narrows source-rights uncertainty but does not close GC-Q12 or GC-Q14.
