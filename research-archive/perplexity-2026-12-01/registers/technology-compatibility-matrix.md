# Technology Compatibility Matrix

Research edition 2026-12-01 · versions installed in `reference-slice/package-lock.json` and recorded in `evidence/npm_meta.txt` [O].

**How to read the cells:** **O** = combination exercised together by executed tests in the reference slice · **D** = the vendor documents it as supported · **U** = not established · **✗** = known problem.

## Runtime and build

| Component | Version | Works with | Evidence |
|---|---|---|---|
| Node.js | 26.14.0 (slice); 24 LTS ≥ 24.11 supported by `engines` | TypeScript type stripping (`node src/main.ts`) | O (26.14); 24.x **U** (not run) |
| TypeScript | 7.0.2 | Vite 8.4, Vitest 5.1, Node type stripping | O |
| Vite | 8.4.0 | vite-plugin-pwa 2.0.0 (`injectManifest`), Workbox 7.4.1 | O (build OK) |
| npm workspaces | npm bundled with Node 26 | `@gc/domain`, `@gc/sources` resolved via symlinks | O |
| Windows 11 + PowerShell | — | All of the above | **U** (WP-0.3) |
| Docker / Compose | — | Volume 11 drafts | **U** (not available in sandbox) |

## Client

| Component | Version | MapLibre 6.20 | Dexie 4.4.7 | Chromium (Playwright 1.65.1) | WebKit (Playwright, Linux) | iOS Safari | Firefox |
|---|---|---|---|---|---|---|---|
| maplibre-gl | 6.20.0 | — | n/a | O | O | U | U |
| terra-draw + maplibre adapter | 1.40.0 / 1.5.0 | O (outside the adapter's documented table [O]) | n/a | O | O | U | U |
| pmtiles | 4.5.0 | O | n/a | O | O | U | U |
| Workbox range requests | 7.4.1 | O | n/a | O (offline start) | O (offline start) | U | U |
| Dexie | 4.4.7 | n/a | — | O | O | U | U |
| React + React Aria Components | 19.3.1 / 1.22.1 | n/a | n/a | O | O | U | U |
| Turf modules | 7.4.0 | n/a | n/a | O (unit, Node) | n/a | n/a | n/a |
| proj4 | 2.23.0 | n/a | n/a | O (unit, Node) | n/a | n/a | n/a |

## Server

| Component | Version | Works with | Evidence |
|---|---|---|---|
| Hono + @hono/node-server | 4.13.23 / 2.1.11 | Node 26 | O |
| better-auth | 1.7.29 | Hono, `pg` 8.23.1, PostgreSQL 18 | O |
| pg | 8.23.1 | PostgreSQL 18.6 | O |
| PostgreSQL + PostGIS | 18.6 + 3.6.2 | RLS, advisory locks, `ST_Intersects` | O; PostgreSQL 16/17 + PostGIS 3.4 **U** |
| zod | 4.6.7 | shared client/server schemas | O |

## Known incompatibilities and fragile points

| Issue | Effect | Mitigation |
|---|---|---|
| Large `cache.addAll()` in SW install (F-W3) | Worker becomes redundant; offline lost [O] | Page-driven region downloads |
| Synthetic Enter to finish Terra Draw shapes | May break on upgrade [J] | WP-1.3; pin version; benchmark on every bump |
| Symbol layers need glyphs (offline) | Labels filtered out in the slice [O] | WP-1.7 self-hosted glyphs |
| DSB WFS discontinued 2027-01-01 | Shelter source disappears [V]([Geonorge alert](https://register.geonorge.no/varsler/tilfluktsrom-offentlige-wfs/5c06637a-aaa3-41ee-a8d3-daeb6413a624)) | WP-1.13 snapshot, WP-2.4b |
| WebKit storage eviction policy | Data may be evicted on iOS if not persisted [V]([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)) | EXP-02, export reminders |
