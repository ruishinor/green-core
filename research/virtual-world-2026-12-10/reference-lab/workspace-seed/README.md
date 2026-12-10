# Workspace seed — starter data layer for the first slice

Research reference for [implementation-brief.md](../../implementation-brief.md) and the [handbook](../../implementation-handbook.md), section C. Copy `src/` into the new workspace repository; the handbook explains every file.

| File | Role |
| --- | --- |
| `src/db.ts` | `VwDB`: Green Core's database class under the name `gc-vw-forever-v1`, plus `vwPlacements` and `vwImages` |
| `src/records.ts` | The only writer: Green Core's `repo.ts` + placement in one transaction; `geometry` always `null` |
| `src/import-handynotes.ts` | Mirrors `HandyNotes.lua`: add, update, mark missing (never delete) |
| `src/backup.ts` | Backup = Green Core's own archive + placements; restore all-or-nothing into an empty workspace |
| `src/main.ts`, `index.html` | Minimal page: map image per uiMapID, pins, place mode, list, task without spot, Delete/Undo, Copy `/hnnew`, import, backup, restore, delete all |
| `vite.config.ts` | Aliases `@gc/domain`, `gc-web`, `vw-core` (here pointing at the build probe's pinned checkout) |

Executed here (unmodified Green Core at `6bfc86d`, Node 22.23.5): data layer 5/5 tests (in-memory IndexedDB) ([evidence](../evidence/workspace-seed-tests.txt)); TypeScript 7.0.2 typecheck of these files together with the 16 Green Core files they import: no diagnostics ([evidence](../evidence/workspace-seed-typecheck.txt), config `../build-probe/tsconfig.seed.json`).

Run the tests (after `npm ci --ignore-scripts` in `../gc-reuse-probe`, whose `node_modules` they reuse):

```bash
node --experimental-transform-types --no-warnings --import ./test/register.mjs --test test/seed.test.mjs
```

Page check in Chromium with synthetic files only, after `vite build`: 18/18 (stable over three runs) ([evidence](../evidence/workspace-seed-ui.txt)) — image stored with size, HandyNotes import result, game notes within 0.02 px, read-only mirror, place-mode click commits without an editor (≤1 px; browser mouse positions are whole pixels), task without spot, reload keeps everything, Delete/Undo, keyboard focus and names on pins, backup contents, only `gc-vw-forever-v1` exists, restore refused while data exists, delete-all asks and can be cancelled, delete-all then restore brings back every record and spot, no requests except the page's own `blob:` URLs, no page errors.

To build and check here: `ln -s ../build-probe/vendor vendor; ln -s ../build-probe/node_modules node_modules` (after the build probe's setup), then `node_modules/.bin/vite build` and `node test/check-ui.mjs`.

Not run: anything in the game client; screen readers; narrow screens; real map images or real `HandyNotes.lua` files.
