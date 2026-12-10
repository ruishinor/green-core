# GreenCoreVW — minimal native add-on (reference, conditional)

**Not part of the recommended first step** (which uses HandyNotes unchanged). Build or install this only if ordinary use shows HandyNotes is not enough (see the handbook, section E). Not run in the game client in this research: the logic was executed under Lua 5.1.5 with stubbed game functions.

| Command | What it does |
| --- | --- |
| `/gcvw add <title>` | Saves a note at your position on the current map. Inside dungeons and other places where the game gives no position, saves it without an exact spot and says so. |
| `/gcvw` | Lists this map's notes, nearest first, with numbers. |
| `/gcvw go <n>` | Puts the game's own map pin on note *n* and turns on its tracking arrow. |
| `/gcvw del <n>` | Deletes note *n* (use the numbers from the last list). |
| `/gcvw export` | Opens a box with all notes as one line of text; Ctrl+C copies it for the browser workspace. |

Notes are stored in `GCVW_DB` → `WTF\Account\<ACCOUNT>\SavedVariables\GreenCoreVW.lua` on logout, `/reload` or exit.

Game API used (all present in Forever's generated API docs, `wow-ui-source` branch `forever` at `733304d`): `C_Map.GetBestMapForUnit`, `C_Map.GetPlayerMapPosition`, `C_Map.GetMapInfo`, `C_Map.CanSetUserWaypointOnMap`, `C_Map.SetUserWaypoint`, `UiMapPoint.CreateFromCoordinates`, `C_SuperTrack.SetSuperTrackedUserWaypoint`; templates `BackdropTemplate`, `UIPanelScrollFrameTemplate`, `UIPanelCloseButton`.

Tests (from this folder): `lua5.1 test/run.lua ../evidence` (15 checks) then `node test/cross-check.mjs ../evidence` (4 checks). Recorded output: [../evidence/addon-lua-tests.txt](../evidence/addon-lua-tests.txt), [../evidence/addon-cross-check.txt](../evidence/addon-cross-check.txt).
