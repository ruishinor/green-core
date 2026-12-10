# Virtual-world technical feasibility — WoW: Forever (10 December 2026)

Status: **research, not an accepted decision or implementation authorization.** Base: `main` at `6bfc86db554167c28785e8acc055d153b2ea82f7` (two commits after the observed `9354240`; the delta touches only regional-package acquisition, not map, domain or persistence code). Continues [GC-VW intake](../../docs/02-research/virtual-world-intake-2026-12-08.md). Legal and licensing analysis is excluded by the owner; licences are only recorded in [sources.md](sources.md). Evidence labels as in sources.md: **SRC** source/API observation, **RT3** third-party runtime report, **RT** runtime verified in this session, **DOC** secondary, **INF** inference.

## 1. The actual game environment (priority A)

| Question | Finding | Evidence |
| --- | --- | --- |
| What is Forever? | A separate "Classic+" branch: original (pre-Cataclysm) Azeroth, level cap 60, new zones and races, launched around 4 November 2026, included with a subscription. | DOC (S3) |
| Which client and interface? | Interface **16001**, client build **1.60.1.71346** (9 Dec 2026). Project ID 18, `WOW_PROJECT_CAMELOT`. It runs the **modern (Mainline-family) client and Lua API**, not the Classic Era client (11509). | SRC (S1, S2, S4), RT3 (S5) |
| Which map system? | The **Classic Era map system** on the modern client: the hierarchy is rooted at Azeroth **947**; the original zones keep their Classic Era UiMap IDs; new content has new IDs. | SRC (S4), RT3 (S5) |
| Does Classic-only add-on data apply? | Map IDs and world geometry: yes (Questie measured Classic constants within 2.74e-7 of Forever's native rectangles). API: no — Classic-only add-ons do not load (wrong interface number) and Forever has Mainline APIs. | RT3 (S5), SRC (S2, S4) |

Map identity table (Forever, RT3 from Questie on build 69913, consistent with HBD source):

| Map | UiMapID | Type / note |
| --- | --- | --- |
| Azeroth | 947 | World |
| Eastern Kingdoms / Kalimdor | 1415 / 1414 | Continent |
| Elwynn Forest | **1429** | Zone (worked example below) |
| Westfall, Dun Morogh, Teldrassil, The Barrens, Mulgore | 1436, 1426, 1438, 1413, 1412 | Zone |
| Mount Hyjal, Riverglades, Shen'dralas | 2482, 2548, 2652 | New Forever zones |
| Zephras Isle, Darkspear Islands | 2521, 2524 | New; separate instances directly under Azeroth, **no world rectangle** (cannot be placed on the continent or world map) |

Consequence for the workspace: a record's map identity is the **UiMapID**. Do not use zone names (localised, can repeat) or the older "mapFile" names. Treat the game flavor as part of identity (`forever`): Retail uses different IDs for the same zone (Elwynn Forest is 37 there).

### Coordinate semantics

- **Normalized map coordinates.** `C_Map.GetPlayerMapPosition(uiMapID, "player")` returns `x, y` in 0..1 of that map's canvas. Origin top-left, **x to the right, y downward**. The familiar "42.0, 65.0" is the same value × 100. (SRC S1; matches HandyNotes and HBD use.)
- **Canvas = map art layer 0.** The canvas is `layerWidth × layerHeight` from `C_Map.GetMapArtLayers(uiMapID)[1]`. The art is cut into `tileWidth × tileHeight` tiles laid out row-major from the top-left (`Blizzard_MapCanvasDetailLayer.lua`). Pixel position on an image of that canvas: `px = x × layerWidth`, `py = y × layerHeight`. For any scaled copy of the image: `px = x × imageWidth`. (SRC S1, S6)
- **Zoom and pan independence.** Because positions are fractions of the canvas, a marker drawn at `left: x·100%`, `top: y·100%` stays correct at any zoom, pan or image resolution. Never store pixel positions.
- **Parent/child maps.** Each map has `parentMapID` and `mapType`. `C_Map.GetMapRectOnMap(child, parent)` gives the child's rectangle inside the parent (minX, maxX, minY, maxY); converting is linear: `parentX = minX + x·(maxX−minX)`. Not needed for a single-zone experiment; defer.
- **World coordinates.** `C_Map.GetWorldPosFromMapPos` gives instance + world yards. HBD uses these for distances. Not needed initially.
- **Unavailable positions.** `GetBestMapForUnit` and `GetPlayerMapPosition` are nilable: inside dungeons, raids, some instances, on transports or during loading they can return nothing. Zephras Isle and Darkspear Islands have no world rectangle. A record must allow "no position" (map known, point unknown) and "map unknown"; never substitute 0,0 or the zone centre. Phases: wow.export exposes per-phase map art (`UiMapXMapArt.PhaseID`); keep the default phase initially and record the image provenance.
- **Precision.** HandyNotes quantizes to 1/10,000 of the canvas (≈ 0.1 px on a 1002 px map). Four decimal places are enough.

### Map representation for the browser

| Option | Fidelity | Owner effort | Verdict |
| --- | --- | --- | --- |
| **Export the zone image from the owner's own Forever install with wow.export** (`wowf` product, Zones tab, PNG) | Exact: image = layer-0 canvas, so normalized coordinates map directly | Install a desktop tool once; export each zone once | **Recommended.** Exact and repeatable; same art as the client. Not executed here. |
| Screenshot of the in-game world map, cropped | Approximate; cropping error shifts markers | None beyond a screenshot | Fallback; verify with two calibration notes (see handbook D). |
| Third-party map websites | Unknown version; may show Classic Era art rather than Forever art | Low | Not recommended as the map source; useful only for comparison. |
| Synthetic schematic | Tests code, not usefulness | None | Test fixtures only. |

Rendering: one zone is a single image of about 1000 × 670 px (Classic-era zone size; **verify** with `/dump C_Map.GetMapArtLayers(1429)`). This needs **no tile server, no GIS library and no map projection**. An `<img>` plus absolutely positioned markers (or one SVG with `viewBox="0 0 W H"`) is enough; CSS transform gives zoom/pan if wanted. Leaflet with `CRS.Simple` would also work but adds a dependency for no first-stage benefit. MapLibre (Green Core's renderer) only accepts geographic coordinates; using it would require pretending virtual positions are longitude/latitude, which the assignment rules out.

### Worked example — Elwynn Forest (UiMapID 1429)

1. **Map source.** wow.export → source: local Forever install (`wowf`) → Zones → "Elwynn Forest" (AreaID 12) → Export PNG. Expected file `Zone_12_Elwynn_Forest_….png`. Rename to `forever-1429.png`.
2. **Check identity and size.** In game, standing in Elwynn: `/dump C_Map.GetBestMapForUnit("player")` → `1429`; `/dump C_Map.GetMapArtLayers(1429)` → `layerWidth`, `layerHeight`. The PNG's size must equal those numbers (expected 1002 × 668; unverified).
3. **Record.** `/hnnew` in game creates a HandyNotes note at the player's position. Suppose it stores `coord = 42006500` → `x = 0.4200, y = 0.6500` (HandyNotes `getXY`).
4. **Place.** On a 1002 × 668 image: `px = 0.42 × 1002 = 420.84`, `py = 0.65 × 668 = 434.20`. On the same image shown at 501 × 334: 210.42, 217.10. With percentage positioning: `left: 42%`, `top: 65%`, whatever the display size.
5. **Verify.** `/hnnew 10 10` and `/hnnew 90 90` in Elwynn create two calibration notes at known positions. After import they must sit at 10 %/10 % and 90 %/90 % of the image. A visible offset means the wrong image, wrong map or a cropped screenshot.

Executed here (RT): the packing/unpacking and pixel maths are unit-tested ([vw-core tests](reference-lab/evidence/vw-core-tests.txt), 11/11), and a Chromium check placed the 42/65 note and both calibration notes on a synthetic 1002 × 668 schematic within 0.03 px at widths 501, 1002 and 2004 and at 2× zoom ([viewer check](reference-lab/evidence/viewer-check.txt), 15/15; [screenshot](reference-lab/evidence/viewer-1429-synthetic.png)). The real Elwynn image, its size and the in-game IDs on the current build still need the owner's client (§7). The 0.42/0.65 values are a synthetic example, not a claimed landmark position.

## 2. Green Core reuse (priority B)

### Runtime-verified reuse probe

[`reference-lab/gc-reuse-probe`](reference-lab/gc-reuse-probe/README.md) runs **unmodified** Green Core source (`repo.ts`, `local-db.ts`, `workspace-archive.ts`, `io.ts`, `@gc/domain`) headlessly in Node 22.23.5 with an in-memory IndexedDB, under an isolated database name. Raw output: [evidence/gc-reuse-probe.txt](reference-lab/evidence/gc-reuse-probe.txt) and [.json](reference-lab/evidence/gc-reuse-probe.json). Run on branch head `f49ad7b`, whose `reference-slice/` tree is identical to main `6bfc86d` (`git diff --stat 6bfc86d HEAD -- reference-slice` empty). **14/14 checks passed** (RT):

| Check | Result |
| --- | --- |
| B1 | A `GreenCoreDB` subclass under the name `gc-vw-forever-v1` opens with Green Core's v1–v5 schema plus one extra table `vwPlacements`; the civilian `green-core` database is never created. |
| B2–B5 | Geometry-less notes and tasks: create, edit, priority, due date, prerequisites, manual order (fractional keys), cycle refusal, delete and Undo all work through the real write path. |
| B6 | GC-VW-01 still holds: `locationLabel` on a geometry-less record is refused (`repo.ts:260`). |
| B7 | **New constraint:** a task's `relatedItemId` must point to an item *with geometry*; a task cannot link to a geometry-less virtual note. |
| B8 | **Hazard:** `Point [0.42, 0.65]` and `[42, 65]` are accepted as WGS84 (they would sit in the Gulf of Guinea and northern Russia); only pixel-sized values fail. The domain cannot detect a virtual coordinate put in `geometry`. |
| B9 | A Green Core item and its virtual placement commit **atomically** in one outer Dexie transaction; a failure after both writes leaves neither. |
| B10 | Records and placements survive closing and reopening the database. |
| B11 | Green Core's personal archive exports and restores the isolated database, but **does not include** the placement table. |
| B12–B13 | Green Core's GeoJSON import and archive restore both **refuse** a virtual-world interchange file. |
| B14 | The archive of the isolated database uses the civilian format `green-core/personal-local@7`: a game archive restored into the civilian app **would be accepted** (confirms GC-VW-07: profile separation is not semantic separation). |

A second probe, [`reference-lab/build-probe`](reference-lab/build-probe/README.md), settles how a separate workspace would use these files: with Green Core checked out at `6bfc86d` under `vendor/green-core`, a Vite alias and matching `tsconfig` `paths`, TypeScript 7.0.2 typechecks the workspace **including the imported Green Core files**, Vite 8.4.0 bundles them, and in Chromium the bundled `repo.ts` writes an item and a placement to `gc-vw-forever-v1` only, both survive reload, with no external requests (4/4, [evidence](reference-lab/evidence/build-probe.txt)). No copying or modification of Green Core source is needed.

### Component classification

| Class | Components (exact paths, revision `6bfc86d`) | Evidence |
| --- | --- | --- |
| 1. Directly reusable, unmodified | `@gc/domain` schemas except `Geometry` use (`ItemFields`, `Op`, `newItemFields`); `apps/web/src/repo.ts` (`createItem`, `patchItem`, `deleteItem`, `restoreDeletedItem`, `liveItems`, `moveInOrder`); `local-db.ts` `GreenCoreDB` under another name; `task-planning.ts`; `sort-key.ts`; `ordering.ts`; `workspace-archive.ts` `exportPersonalArchive`/`restorePersonalArchive` (items only). Import closure of `repo.ts` is 7 local files + `@gc/domain` + `dexie`; no MapLibre, DOM or network. | RT (probe), SRC |
| 2. Reusable with a small adapter | Placement side table (subclass + outer transaction, B9); an own backup wrapper that bundles the Green Core archive **plus** placements and an explicit `flavor: "forever"` tag (B11, B14); small React controls `ui/TaskStatusToggle.tsx`, `ui/SearchCombobox.tsx` (only React/react-aria dependencies) if the workspace uses React. | RT (B9–B11), SRC |
| 3. Only after meaningful refactoring | `ItemEditor.tsx` (pulls `location-search.ts`, `location-readback.ts`, `point-coordinates.ts`); `ArchiveDialog.tsx`, `DeletedItemsDialog.tsx` (terrestrial coordinate helpers); `App.tsx` (1,537 lines tying map, sync, preparedness and sources together); task→place links (`relatedItemId` requires geometry); `Geometry` would need a coordinate-frame discriminator — a canonical domain change, not authorized. | SRC, RT (B7) |
| 4. Unsuitable | `map-core.ts` (MapLibre + Terra Draw + PMTiles, WGS84 only), `map-sources.ts`, `offline-basemap.ts`, `offline-pack.ts`, `region-catalog.ts`, `location-search.ts`, `utm-readback.ts`, `NearbyAddressReadback.tsx`, `shelter-reference.ts`, preparedness overlays, server sync (`apps/server/src/sync.ts`); `io.ts` GeoJSON/KML/GPX export (writes WGS84 semantics; exporting virtual positions through it would forge terrestrial data). | SRC |

### What this means

- An isolated workspace **can** exercise real Green Core code — the local write path, task planning, ordering, Undo, archive and persistence — without touching the civilian architecture. It **cannot** reuse the map, drawing, editor or sync layers without refactoring the canonical app.
- Minimum data model to stop virtual records being treated as terrestrial: keep `geometry: null` on every virtual record; put the position in a separate placement record with an explicit frame (`flavor`, `uiMapId`, `x`, `y`); use a separate database name; use an own interchange and backup format that Green Core importers refuse (B12–B13); never pass virtual records through `io.ts` exports. Storage separation (database name) and semantic separation (frame-tagged placement, `geometry` null, own formats) are different things; both are needed.
- Challenge to the reuse assumption: the reusable part is the **unglamorous** part (local records, tasks, Undo, archive). A separate lightweight implementation would need about the same amount of workspace code, but would exercise no Green Core code. Reuse is justified only if exercising those paths under real use is a goal — the original purpose says it is. The cost is a build step (Vite, as Green Core uses) and a pinned Green Core revision.

## 3. Native in-game interaction (priority C)

**The smallest useful native interaction already exists: HandyNotes.** Its Forever-compatible release (TOC interface 16001, S7) lets the player Alt+right-click the world map, or type `/hnnew` to use the current position, then enter a title, description and icon. Notes show on the world map and minimap and are saved per account. That covers *record, retrieve, retain* without any new code. What it lacks: stable identifiers (the key *is* the position), timestamps, status, an export, and any notion of tasks.

API facts relevant to any own add-on (SRC, `wow-ui-source` `forever` `733304d`): `C_Map.GetBestMapForUnit("player")` and `C_Map.GetPlayerMapPosition(map, "player")` exist and are nilable; no `SecretReturns` or `ConditionalSecret` flag is set on any `C_Map` function (unlike unit, aura and cooldown APIs, which have such flags), so positions are not documented as hidden from add-ons. Forever's own UI places the native map pin with `CanSetUserWaypointOnMap` → `UiMapPoint.CreateFromCoordinates` → `SetUserWaypoint`, and `C_SuperTrack.SetSuperTrackedUserWaypoint` exists. `C_ChatInfo.SendAddonMessage` exists for player-to-player add-on messages. Add-on folders are reported as `World of Warcraft\_forever_\Interface\AddOns` and saved files under `_forever_\WTF\Account\<ACCOUNT>\SavedVariables\` (DOC; verify on the owner's install). Saved files are written on logout, `/reload` and normal exit, not continuously (standard client behaviour; INF for Forever).

**Own add-on, if needed.** [`reference-lab/addon/GreenCoreVW`](reference-lab/addon/README.md) is a complete ~150-line add-on: `/gcvw add <title>` (position, or "no exact spot" where the game gives none, or nothing saved when the map is unknown), `/gcvw` (this map's notes, nearest first), `/gcvw go <n>` (native map pin + tracking arrow), `/gcvw del <n>`, `/gcvw export` (one line of interchange JSON in a copy box). Its logic passed 15/15 checks under Lua 5.1.5 with stubbed game functions, and the browser-side reader accepted both its export text and its saved file (4/4). **It has not run in the game.** Extending HandyNotes was considered and rejected for a first step: its plugin API is for displaying other add-ons' data, and changing HandyNotes itself would mean maintaining a fork.

## 4. Moving information between the game and the browser (priority D)

| Direction and mechanism | What moves | Player effort | Timing | Main failure modes | Verdict |
| --- | --- | --- | --- | --- | --- |
| Game → web: **read HandyNotes' saved file** (`HandyNotes.lua`) | All HandyNotes notes: map, position, title, description | `/reload` or log out, then pick the file in the browser | After each reload/logout (snapshot, not live) | Unsaved after a crash; folder path differs; layout is HandyNotes-internal; old entries keyed by map name | **Recommended.** Reader built and tested (strict, cannot run code; ignores `profileKeys`, which contain character and realm names). |
| Game → web: GreenCoreVW export text | Own add-on notes incl. id and time | `/gcvw export`, Ctrl+C, paste | Immediate, no reload | Needs the own add-on; edit-box behaviour unverified in game | Conditional (alternative A). |
| Game → web: GreenCoreVW saved file | Same | `/reload`, pick file | After reload | As for HandyNotes | Conditional. |
| Web → game: **`/hnnew 42.00 65.00`** generated by the workspace | One spot; title typed in game | Copy, paste in chat **while in that zone**, type title | Immediate | Wrong zone gives a wrong note; one at a time | **Recommended** for the few plans that need a native marker. |
| Web → game: native map pin (Ctrl+click the world map) | One approximate spot | Click near the shown position | Immediate | Approximate; one pin at a time | Acceptable fallback. |
| Web → game: writing a saved file | Many notes | Game must be closed | Next login | Game overwrites the file at logout if it was running; a format error loses data | **Not recommended.** |
| Player ↔ player: `SendAddonMessage`, map-pin chat links | Small messages; one pin link | — | Live in game | Not to/from the browser | Deferred: collaboration is not part of the first step. |

**Is exchange needed for the first useful workflow?** One direction is: without reading the game's notes, the workspace would require typing everything twice, which defeats the purpose. A snapshot read after `/reload` is enough; live synchronization is not needed. The other direction can stay manual. **Minimal interchange record** (`green-core-vw/forever-notes@1`, implemented in [`vw-core.mjs`](reference-lab/vw-core/vw-core.mjs)): `{format, flavor:"forever", exportedAt, notes:[{id, source, uiMapId, x, y, title, text, createdAt?, updatedAt?}]}`. Identity: `hn:<uiMapId>:<coord>` for HandyNotes notes (HandyNotes has no other id; moving a note in the game therefore looks like delete + add), `gcvw:<time>-<seq>` for the own add-on, `ws:<uuid>` for workspace records. Positions are 0..1 fractions or both `null`. A wrong format or flavor rejects the whole file; individual bad notes are listed, never silently dropped; re-reading a snapshot updates same-id notes, adds new ones and reports (but keeps) ones that disappeared. Green Core's own importers refuse this file (B12–B13).

## 5. Existing tools — smallest shortlist

| Tool | Use it for | Replaces custom work? | Version / licence |
| --- | --- | --- | --- |
| HandyNotes | In-game capture, display, persistence | Yes, for the native side of the first step | `438a547`, Interface 16001; licence not identified |
| wow.export | Exact zone images from the owner's own install (`wowf`) | Yes, for map art | 0.2.21 `81cc25e`; MIT |
| HereBeDragons | Reference for coordinate and world transforms (only if an own add-on needs distances or world maps) | Not needed initially | `90a7b2d`; BSD (TOC) |
| Questie `docs/forever-development.md` | Source of Forever map IDs and live geometry checks | Research input only | `2f4b737`; GPLv3 (LICENSE.md) |
| Green Core `repo.ts`/`local-db.ts`/`workspace-archive.ts` | Workspace records, tasks, Undo, archive | Yes, for workspace persistence | `6bfc86d` |

TomTom, GatherMate2 and Routes were not needed: the Blizzard map pin covers navigation to one spot, and gathering or route plotting is not part of the first workflow.

## 6. Implementation paths and recommendation

| | **P1 HandyNotes + isolated Green Core-derived workspace (recommended)** | P2 Own add-on + same workspace (conditional A) | P3 HandyNotes + standalone light workspace, no Green Core code (conditional B) | Rejected |
| --- | --- | --- | --- | --- |
| Recurring personal utility | In-game notes as today; planning, overview and longer notes outside | Same, plus ids, times, "nearest" list, export without reload | Same as P1 | Fork the full Green Core app onto a game map: needs canonical domain/map changes. Native-only rich add-on: much Lua for no Green Core learning. Shared backend/live sync: no demonstrated need. MapLibre with fake longitude/latitude: forges terrestrial data. Existing tools only: valid as Stage 0, but gives no engineering learning. |
| Native interaction | HandyNotes (proven add-on) | Own add-on (not yet game-tested) | HandyNotes | |
| Actual Green Core code exercised | repo/local-db/archive/task-planning/ordering, unmodified | Same | None | |
| Setup and friction | Install HandyNotes and wow.export; `/reload` + pick file to update | Install own add-on | As P1 | |
| Initial effort | Small: one browser slice (data layer reuses Green Core, new map view and list) | P1 + add-on hardening in game | Slightly less than P1 | |
| Maintenance | Pinned Green Core revision; HandyNotes file layout | + own add-on across client patches | Lowest | |
| Isolation and reversibility | Separate repository and database; nothing in civilian app | Same | Same | |
| Learning value | High: real use of Green Core's local write path | Higher native learning | Low for Green Core | |
| Main open dependency | Runtime checks in §7 | Add-on game test | Runtime checks | |

**Recommendation: P1**, in two steps.

1. **Stage 0 — verify in the game (hours, no development).** Install HandyNotes, export Elwynn Forest with wow.export, run the §7 checks and open the real image and `HandyNotes.lua` in the reference viewer. This settles the remaining runtime facts the build depends on and starts real use at once.
2. **Stage 1 — build the isolated workspace** described in [implementation-brief.md](implementation-brief.md) and taught in [implementation-handbook.md](implementation-handbook.md): a separate private repository; Green Core pinned as a Git submodule; unmodified `repo.ts`, `local-db.ts`, `workspace-archive.ts` through a `VwDB` subclass under `gc-vw-forever-v1`; a placement table; the `vw-core` reader and interchange; an image-plus-percentage map view; notes and tasks with and without a spot; import of `HandyNotes.lua`; own backup; `/hnnew` copy for the way back.

   A minimal version of this slice already exists and is verified with synthetic data: [`reference-lab/workspace-seed`](reference-lab/workspace-seed/README.md) plus [`make-workspace.mjs`](reference-lab/make-workspace.mjs) assemble it into an empty repository, and the handbook's exact sequence passed there (typecheck clean; 11 + 5 tests; 18/18 browser checks including import, placement, Undo, backup, refused restore, delete-all and restore; [evidence](reference-lab/evidence/handbook-sequence.txt)). The workspace uses its own fixed address `localhost:5175` (browsers keep data per address and port; Green Core's previews use other ports).

Switch to **P2** if ordinary use shows HandyNotes' missing ids/timestamps cause confusion, or `/reload` before each update is a real annoyance. Switch to **P3** if keeping Green Core pinned and building costs more than the learning it brings (for example, if canonical internals change so often that the pin cannot be moved without rework).

Where interactions belong: capturing a spot, seeing it while playing and being guided to it belong **in the game**. Planning several steps, reading longer notes, reviewing a whole zone, keeping tasks and backups belong **in the browser**. Each note is written once — in the game (HandyNotes) or in the browser (workspace-only plans); notes from the game are a read-only mirror in the workspace, so the same information is not maintained twice.

**Deliberately not developed:** live synchronization, a server or account, sharing with other players, a custom map framework or tiles, world/continent maps, distance or route calculation, phases and instances beyond "no exact spot", writing into the game's saved files, any change to Green Core's domain, map, editor, sync or deployment, any reuse of `io.ts` GeoJSON/KML/GPX export for game data.

## 7. Questions only the game client or real use can answer

| # | Check (owner, in Forever) | Expected | If different |
| --- | --- | --- | --- |
| R1 | `/dump C_Map.GetBestMapForUnit("player")` in Elwynn Forest | `1429` | Use the number shown; update fixtures. |
| R2 | `/dump C_Map.GetMapArtLayers(1429)` | `layerWidth`/`layerHeight` equal the exported PNG size (expected 1002 × 668) | Wrong image or a changed map: re-export, or rely on calibration notes. |
| R3 | wow.export opens the local `_forever_` install and exports Elwynn Forest; image matches the in-game map | Same art | Forever may have changed the zone; use the screenshot fallback with calibration. |
| R4 | HandyNotes loads; `/hnnew` and Alt+right-click save notes; after `/reload`, `HandyNotes.lua` exists under `_forever_\WTF\Account\<ACCOUNT>\SavedVariables\` | Viewer reads it without errors | Send the error text (not the file) for a parser fix. |
| R5 | `/hnnew 10 10` and `/hnnew 90 90` in Elwynn, `/reload`, open in viewer | Pins on the 10 %/90 % positions of the image | Image misaligned (see R2/R3). |
| R6 | In a dungeon or on Zephras Isle: `/dump C_Map.GetPlayerMapPosition(C_Map.GetBestMapForUnit("player"), "player")` | `nil` in places without a position | Records will simply carry positions there. |
| R7 (P2 only) | GreenCoreVW loads; `add`, list, `go` (pin and arrow), `export` copy box, export of 50+ notes pastes completely | As in the add-on README | Note the exact error. |
| U1–U4 | After two weeks of ordinary play: notes added without reminder; notes looked up again; something not forgotten or not done twice; workspace opened voluntarily | — | See handbook E for what to do with the answers. |

## 8. Answers to the assignment's completion questions

1. **Map source and representation:** a PNG of the zone's layer-0 map art exported from the owner's own Forever install with wow.export (`wowf`), keyed by UiMapID (Classic Era IDs plus new Forever IDs). §1.
2. **Render and annotate one zone:** show the image; place each note at `left = x·100 %`, `top = y·100 %`. Verified to 0.03 px on a synthetic schematic; real Elwynn needs R1–R5. §1.
3. **Reusable Green Core code:** local records, tasks, ordering, Undo, archive and persistence, unmodified (14/14). Not the map, editor or sync. §2.
4. **Adaptation and isolation:** separate database name; `geometry` always `null`; frame-tagged placement table written in the same transaction; own interchange and backup formats; never Green Core's `io.ts` exports; a separate private repository. §2.
5. **Smallest native interaction:** HandyNotes as it is; GreenCoreVW only if needed. §3.
6. **Exchange mechanisms:** saved-file snapshot (game→web), copy-paste export (own add-on), `/hnnew` and map pin (web→game); player messaging exists but is out of scope. §4.
7. **Is exchange needed initially?** Game→web snapshot: yes. Web→game: manual is enough. §4.
8. **Best value for effort:** P1. §6.
9. **What to build first:** Stage 0 checks, then the workspace slice in the brief. §6.
10. **Verify, use, maintain, remove:** the handbook (sections D–F).
11. **Not to build:** §6, last paragraph.
12. **Needs the game or real use:** §7.

## 9. Self-review (labelled: self-review by the researching agent, not an independent review)

- **Strongest credible alternative:** P3, or simply HandyNotes alone. HandyNotes already delivers the core personal value in the game, and a standalone page could show the same notes with fewer moving parts. P1 wins only because the original purpose includes exercising real Green Core code under ordinary use; if that purpose is dropped, P3 (or nothing) is the better choice. The handbook makes this an explicit decision point.
- **Most consequential technical weakness:** nothing has run in the Forever client here. Map IDs and geometry rest on a third-party live record (Questie, build 69913) and source inspection; the image size (1002 × 668) is an expectation; HandyNotes' saved-file layout was read from source, and the reader was tested on a synthetic file modelled on that source, not on a real one. R1–R5 are designed to expose each of these in one session.
- **Second weakness:** P1 imports Green Core files that are application internals, not a published package. A change on `main` can break the workspace when the pin is moved. The submodule pin makes this deliberate rather than accidental, and the probe is the early-warning test.
- **Bias check:** the recommendation does not depend on the owner's interest in the idea; Stage 0 alone produces the utility evidence, and §6 names the conditions for stopping.
- **Not done:** no legal or licence analysis (excluded); no game art or real player files committed; wago.tools unreachable (not needed); no game client.
