# Sources — virtual-world technical feasibility (10 December 2026)

Consequential sources only. "Inspected" means the source files were cloned and read in this session (shallow or sparse Git clone through the session proxy). Licence is the stated licence or identifier where readily available; `Not identified` otherwise. No licence interpretation was performed (owner exclusion).

Evidence labels: **SRC** direct source-code or generated-API observation · **RT3** runtime result reported by a third party (not reproduced here) · **DOC** secondary documentation · **INF** inference.

## Game client and API surface

| ID | Source | Exact revision / version | What it establishes | Licence | Limits |
| --- | --- | --- | --- | --- | --- |
| S1 | Blizzard interface files mirror, `https://github.com/Gethe/wow-ui-source`, branch `forever` | commit `733304ddcbc8d5253be566457fd2e95f59985d76` (9 Dec 2026), `version.txt` = `1.60.1.71346` | SRC: Forever has its own interface branch. `Blizzard_APIDocumentationGenerated/MapDocumentation.lua` lists 40 `C_Map` functions, including `GetBestMapForUnit`, `GetPlayerMapPosition` (nilable result, "Only works for the player and party members"), `GetMapInfo` (`UiMapDetails`: mapID, name, mapType, parentMapID, flags), `GetMapArtLayers` (`UiMapLayerInfo`: layerWidth/Height, tileWidth/Height), `GetMapArtLayerTextures`, `GetMapRectOnMap`, `SetUserWaypoint`, `GetUserWaypointHyperlink`. `UIMapType` 0–6 (Cosmic…Orphan). `ChatInfoDocumentation.lua` has `RegisterAddonMessagePrefix`/`SendAddonMessage`. `Blizzard_MapCanvas/Blizzard_MapCanvasDetailLayer.lua` lays tiles row-major from top-left. Generated docs mark many map calls `SecretArguments = "AllowedWhenUntainted"`. | Not identified | Third-party mirror of client UI files, not Blizzard documentation. Documented availability ≠ runtime behaviour in the client. Branch moves; pin the commit. |
| S2 | `https://github.com/bjth/EvermoreUI` (Forever UI suite) | shallow clone 10 Dec 2026 | SRC: 17 TOC files declare `## Interface: 16001, 120100` (Forever + Retail 12.1 from one source). | Not identified | Only establishes the interface number used by a working add-on. |
| S3 | Wikipedia, Game Informer and news reports on the BlizzCon 2026 announcement (see research.md §1) | accessed 10 Dec 2026 | DOC: Forever is a "Classic+" branch of original Azeroth, level cap 60, new zones, launched ~4 Nov 2026, included in subscription. | n/a | Secondary; zone list and dates differ between reports. |

## Map identity, coordinates and map art

| ID | Source | Exact revision / version | What it establishes | Licence | Limits |
| --- | --- | --- | --- | --- | --- |
| S4 | HereBeDragons, `https://github.com/Nevcairiel/HereBeDragons` | commit `90a7b2d8c065010dfb866e2b6bd56f5bc930029b` (2 Oct 2026), MINOR 35; TOC `## Interface: 11509,16001,20506,50504,120100,120105` | SRC: Forever detected as `WOW_PROJECT_ID == WOW_PROJECT_CAMELOT`; grouped with Classic Era for map discovery (root 947 Azeroth) and for empty instance transforms; Forever world-map constants equal Classic Era's to ≤0.01 yd. Standard coordinate library for HandyNotes/TomTom/GatherMate2. | `X-License: BSD` (TOC) | Library code, not a Blizzard contract. |
| S5 | Questie, `https://github.com/Questie/Questie`, `docs/forever-development.md`, `Questie_Forever.toc` | commit `2f4b7373fa1a4679f6ab1ab2a9d190af1a728833` (10 Dec 2026), Questie 12.19.0, TOC Interface 16001 | RT3: live Forever runs (build 69913) opened Elwynn Forest **1429**, Westfall 1436, Dun Morogh 1426, Teldrassil 1438, The Barrens 1413, Eastern Kingdoms 1415, Kalimdor 1414, Azeroth 947; Mulgore 1412. New Forever maps: Mount Hyjal 2482, Riverglades 2548, Zephras Isle 2521, Darkspear Islands 2524, Shen'dralas 2652. Zephras Isle and Darkspear Islands are separate instances directly under Azeroth with all-zero world rectangles. Nine-map three-point geometry audit: max normalized error 7.46e-8 after HBD v34. Forever uses Era content; project ID 18. | LICENSE.md states GPLv3 | Third-party runtime record; screenshots and JSON are local to that project and not inspected. Build 69913 is older than the current 71346. |
| S6 | wow.export, `https://github.com/Kruithne/wow.export` | commit `81cc25e4c500d2153c503b381eba82a906f52ba8` (6 Nov 2026), version 0.2.21 | SRC: product list contains `{ product: 'wowf', title: 'World of Warcraft Forever' }` for local and remote CASC sources. `src/js/modules/tab_zones.js` composes `UiMapArtTile` tiles (with offsets and world-map overlays) onto a canvas of exactly `LayerWidth × LayerHeight` of layer 0 and exports PNG/WebP named `Zone_<AreaID>_<zone>_<area>.png`. Zone list is keyed by AreaTable ID and resolved to UiMap through the first matching `UiMapAssignment`. | MIT | Not executed here (Windows/desktop tool, needs a local install). Area→UiMap resolution takes the first match; verify image size against the in-game layer size. |

## Native add-ons

| ID | Source | Exact revision / version | What it establishes | Licence | Limits |
| --- | --- | --- | --- | --- | --- |
| S7 | HandyNotes, `https://github.com/Nevcairiel/HandyNotes` | commit `438a54761c0bbf949abd6e60cac05967f47b15e4` (2 Oct 2026); TOC `## Interface: 120100,11509,16001,20506,50504`; `## SavedVariables: HandyNotesDB, HandyNotes_HandyNotesDB` | SRC: treats `WOW_PROJECT_CAMELOT` as Mainline. Built-in module `HandyNotes_HandyNotes.lua`: Alt+right-click on world map or `/hnnew [x, y]` (player position via HereBeDragons) opens an edit frame; saved as `HandyNotes_HandyNotesDB.global[uiMapID][coord] = {title, desc, icon, cont}`; `coord = floor(x*10000+0.5)*10000 + floor(y*10000+0.5)` (`HandyNotes.lua:263`). Notes show on world map and minimap. No stable identifier, timestamp, status or export. | Not identified | Not executed in the game here. Storage layout is internal, not a published interchange contract. |

## Install locations and tools (secondary, verify locally)

| ID | Source | Accessed | What it says | Limits |
| --- | --- | --- | --- | --- |
| S10 | CurseForge blog "WoW Forever: migrate add-ons from beta to live" (https://blog.curseforge.com/wow-forever-migrate-addons-beta-to-live/) and guides such as https://www.fdaytalk.com/how-to-install-addons-in-wow-forever/ | 10 Dec 2026 | Add-ons in `World of Warcraft\_forever_\Interface\AddOns`; `WTF` beside it | Not Blizzard documentation; handbook asks the owner to confirm |
| S11 | warcraft.wiki.gg "Saved variables" and "World of Warcraft File Locations" (https://warcraft.wiki.gg/wiki/Saved_variables) | 10 Dec 2026 | Account-wide saved files under `WTF\Account\<ACCOUNT>\SavedVariables` | General WoW behaviour, not Forever-specific |
| S12 | wow.export README (`81cc25e`) | 10 Dec 2026 | Install by downloading from https://www.kruithne.net/wow.export/ | MIT (repository) |

Tools used for the executed checks: Node 22.23.5; Lua 5.1.5 (Debian package `lua5.1`); Playwright with pre-installed Chromium; npm packages pinned to Green Core's versions (dexie 4.4.7, zod 4.6.7, fake-indexeddb 6.2.8, @tmcw/togeojson 7.1.4, vite 8.4.0, typescript 7.0.2).

## Green Core (this repository)

| ID | Source | Revision | What it establishes |
| --- | --- | --- | --- |
| S8 | `reference-slice/packages/domain/src/index.ts` | `6bfc86db554167c28785e8acc055d153b2ea82f7` | SRC: `Geometry` is GeoJSON WGS84 with `Position` bounded to lon −180..180, lat −90..90. `ItemFields.geometry` is nullable. Values such as 0.42/0.65 or 42/65 pass this validation silently. |
| S9 | `reference-slice/apps/web/src/{repo,local-db,workspace-mode,workspace-archive,io,map-core}.ts`, `apps/server/src/sync.ts` | same | SRC: see research.md §3 for the reuse classification. GC-VW-01 (location label requires geometry) still holds at `repo.ts:260`, `workspace-archive.ts:94`, `server/src/sync.ts:90`. |

## Blocked or not used

- `wago.tools` (DB2 browser and build list): refused by this session's network policy (HTTP 403 from proxy). Not needed: S1, S5 and S6 answer the same questions.
- TomTom: no public Git mirror reachable without credentials at the paths tried; not needed for the selected path (HandyNotes and Blizzard's own user waypoint cover the waypoint need).
