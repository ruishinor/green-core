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

The executed coordinate checks are in [reference-lab](reference-lab/README.md) (see §4). The 0.42/0.65 values are a synthetic example, not a claimed landmark position.

## 2. Stage status

Stage A (map identity, coordinates, representation): **complete for a decision**; remaining unknowns need the game client (§7). Stages B–D follow below as they are completed.
