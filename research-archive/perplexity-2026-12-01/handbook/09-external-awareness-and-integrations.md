# Volume 09 — External Awareness, Geographic Relationships and Integration Manual

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · builds on Volume 03 (sources) and Volume 04 §6 (spatial operations)

> **ELI18.** Raw feeds are noise. Fifty yellow polygons across Norway tell a community in Lillestrøm nothing. What helps is a short answer to "does any official notice concern **our** places, and since when?", worded so nobody mistakes "the warning area covers our field" for "our field is flooded". This volume shows how to get from feeds to that answer, and which outside systems Green Core should and should not talk to.

## 1. Pipeline

```
 provider API ──(server poller, per source)──▶ raw snapshot (kept 7 days, for debugging)
        │ parse (pure, packages/sources)                    │
        ▼                                                    ▼
 ExternalNotice rows (reconciled: Update/Cancel applied) ──▶ health record per source
        │ spatial join (PostGIS ST_Intersects, GiST index)
        ▼
 Relationship rows: (notice, workspace item) "overlaps_warning_area" ──▶ pull API ──▶ device cache ──▶ UI
```

| Stage | Where | Status |
|---|---|---|
| Parsers (MET JSON, CAP, DSB GML) | `packages/sources` | Implemented and tested [O] |
| Poller with User-Agent, conditional GET, back-off, health | `apps/server/src/ingest/` | **Not built** (WP-3.1) |
| `external_notices` table (provider, provider_id, msg_type, references, geometry, valid_from/to, extent_semantics, attribution, licence, raw_url, retrieved_at) | migration `002_external.sql` | **Not built** (WP-3.1) |
| Spatial join | SQL | Proven equivalent to Turf on 222 real pairs [O]; production query not written |
| Device cache and layer | `apps/web` | **Not built** (WP-2.4) |

**Why the server joins, not the phone [J]:** the server already has every workspace's geometry indexed. Sending only *relevant* notices (those overlapping a workspace's items or its area of interest) keeps phones light and works offline, because the relationship arrives with the next pull. The phone can still run `relation()` with Turf for a newly drawn item before the next sync. Both give the same answer [O].

## 2. Area of interest

Each shared workspace gets an optional **area of interest** (AOI): a polygon drawn by the owner, or a municipality chosen from Kartverket (DS-10). Notices are matched against the AOI **and** against individual items [R]. Without an AOI, a workspace with no items would see nothing, which is wrong for a preparedness group.

## 3. How relationships are worded and shown

| Relationship (computed) | UI text (bokmål) | Never say |
|---|---|---|
| Notice polygon intersects item | "Overlapper farevarsel fra MET (gult nivå: kraftig vind), gyldig til tirs. 18:00" | "Rammet", "i faresonen" |
| Notice polygon intersects AOI only | "Farevarsel i området deres" | "Fare for dere" |
| Notice is municipality-based (no polygon) | "Gjelder Lillestrøm kommune" | Drawing a municipality outline as if it were a hazard footprint |
| Notice cancelled | Removed from the active list; shown in history as "Avlyst 14:20 av MET" | Silent disappearance |
| Source stale (no successful fetch for more than 3× its interval) | Amber chip "MET-varsler ikke oppdatert siden 13:05" | Empty list with no explanation |

**Visual rules [R]:** official layers sit **below** community items, with a dashed outline, the level colour from the provider (`levelColour`), 0.12 fill opacity, and a "Offisiell kilde" badge in the detail sheet with a link to the provider's own page (`sourceUrl`). They are non-editable, but people can "Lag notat om dette" to create a linked community item.

## 4. Deduplication and grouping

- **Within a provider:** CAP `references` chains are reconciled (Update replaces, Cancel removes) [O, `reconcileNotices` with synthetic Update/Cancel fixtures].
- **Across providers (MET vs NVE):** do **not** merge [J]. Group them in the list when they overlap in time and space ("2 offisielle varsler om flom/regn") and show each with its own source. A merged notice would be a statement that neither authority made.

## 5. Integrations: what to build, defer or avoid

| Integration | Direction | Recommendation | Reasoning |
|---|---|---|---|
| CAP 1.2 | Consume | **Build (M2)** | Official standard used by MET and NVE [V]([MET CAP profile](https://docs.api.met.no/doc/metalerts/CAP-v1-profile.html)) |
| CAP authoring | Produce | **Never** | Public warnings are an official function; a community tool must not look like a warning issuer [J] |
| GeoJSON / KML / GPX | Both | **Built** [O] | Everyday GIS exchange (Volume 04 §4) |
| GeoPackage | Both | Defer (M3+) | Useful for municipal GIS staff; check WASM reader licences first |
| EDXL-SitRep | Produce | **Conditional (M4)** | A structured handover brief to a municipality's crisis team. Only build when a real recipient asks for it; the discovery report cites the OASIS spec [V via discovery] |
| EMSI (ISO/TR 22351) | — | Use as a vocabulary reference only | The standard is not freely available [I]; no Norwegian civilian partner identified [U] |
| CoT / TAK | Produce/consume | **Avoid** until a partner requires it | Military/first-responder ecosystem; positions-centric; mismatched with person-free geometry [J] |
| Meshtastic (LoRa mesh) | Both | **M5 conditional**, through a separate native or desktop bridge | GPL-3.0 firmware and apps [O, gh_meta]; Web Bluetooth is not available on iOS [V via discovery H.3]; message size is tiny, so only short text/points fit [I] |
| SMS gateway | Produce | Avoid in M1–M4 | Cost, abuse risk and confusion with official SMS warnings [J] |
| Municipal systems (DSB-CIM etc.) | — | **Do not assume access** | Restricted government systems (brief) |
| Calendar (iCal) for exercises | Produce | Nice-to-have (M4) | Low effort; no sensitive data |

## 6. Handover export (M4, design)

When a community hands information to officials, the most useful thing is a **dated, sourced, plain summary**, not a live feed [J]. Proposed "Overlevering" export:

1. A PDF/HTML page: workspace name, time range, AOI map image, list of items with title, kind, source type, verification, observed time and author's display name (or "medlem" if the member opted out), plus every official notice that overlapped, with source links.
2. A GeoJSON file of the same items (`green-core/items@1`).
3. A banner on every page: "Samfunnsinnsamlet informasjon – ikke offisielt bekreftet med mindre merket."
4. Exercise workspaces print "ØVELSE" on every page.

## 7. Testing integrations

| Layer | Test |
|---|---|
| Parser | Real fixture per source; count, coordinate order, time parse, attribution present [O for MET/NVE/DSB] |
| Reconciliation | Synthetic Update and Cancel chains [O] |
| Spatial agreement | Turf vs PostGIS on real polygons [O] |
| Poller | Fake HTTP server returning 200 / 304 / 429 / 500 / malformed. Assert back-off and health state (WP-3.1) |
| Contract drift | Weekly scheduled CI job that fetches each live source once and runs the parser. Failure opens an issue, never blocks a release (WP-3.2) |
| Wording | Snapshot test of the UI strings for each relationship type, so "rammet" can never appear (WP-2.4) |
