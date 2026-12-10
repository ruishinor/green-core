# Workspace seed — starter data layer for the first slice

Research reference for [implementation-brief.md](../../implementation-brief.md) and the [handbook](../../implementation-handbook.md), section C. Copy `src/` into the new workspace repository; the handbook explains every file.

| File | Role |
| --- | --- |
| `src/db.ts` | `VwDB`: Green Core's database class under the name `gc-vw-forever-v1`, plus `vwPlacements` and `vwImages` |
| `src/records.ts` | The only writer: Green Core's `repo.ts` + placement in one transaction; `geometry` always `null` |
| `src/import-handynotes.ts` | Mirrors `HandyNotes.lua`: add, update, mark missing (never delete) |
| `src/backup.ts` | Backup = Green Core's own archive + placements; restore all-or-nothing into an empty workspace |

Executed here (unmodified Green Core at `6bfc86d`, Node 22.23.5, in-memory IndexedDB): 5/5 tests ([evidence](../evidence/workspace-seed-tests.txt)); TypeScript 7.0.2 typecheck of these files together with the 16 Green Core files they import: no diagnostics ([evidence](../evidence/workspace-seed-typecheck.txt), config `../build-probe/tsconfig.seed.json`).

Run the tests (after `npm ci --ignore-scripts` in `../gc-reuse-probe`, whose `node_modules` they reuse):

```bash
node --experimental-transform-types --no-warnings --import ./test/register.mjs --test test/seed.test.mjs
```

Not included and not run: the map and list views (the [viewer](../viewer/) shows the placement technique), and anything in the game client.
