# Implementation brief — Forever virtual workspace, first slice (P1)

For a coding agent, after the owner has done Stage 0 (handbook section B and checks R1–R5) and approved this slice. **This brief does not authorize anything by itself**: it needs the owner's go-ahead, including creating the repository. It authorizes no change to the Green Core repository, its CI, deployment or civilian data.

## Goal

A small browser workspace, running locally, where the owner can see one Forever zone map with the notes made in the game (read from HandyNotes' saved file), add their own notes and tasks with or without a spot, plan them, back them up and remove everything cleanly. It must exercise Green Core's real local write path without modifying Green Core.

## Inputs (read first)

- `reference-lab/workspace-seed/src/` — start from these four files (`db.ts`, `records.ts`, `import-handynotes.ts`, `backup.ts`; 5/5 tests, typecheck clean). Together with `src/main.ts`, `index.html` and `reference-lab/make-workspace.mjs`, they already implement steps 1–8 in a minimal form (typecheck clean; 11 + 5 tests; 18/18 browser checks, from an empty folder). The remaining work is review, Windows verification with the owner's real files, and the polish listed under "Remaining work".
- `research/virtual-world-2026-12-10/research.md` §1–§6 in `ruishinor/green-core` (map identity, coordinates, reuse classification, exchange, recommendation).
- `reference-lab/vw-core/` (reader, interchange, coordinates; 11 tests), `reference-lab/viewer/` (percentage placement; Chromium check), `reference-lab/build-probe/` (Vite + pinned Green Core; 4/4), `reference-lab/gc-reuse-probe/probe.mjs` (B1–B14: what Green Core accepts and refuses).
- Stage 0 results from the owner: actual UiMapID(s), image size(s), confirmation that the reference viewer read their `HandyNotes.lua`. If any differ from the research expectations, stop and report before building.

## Where

- New **private** repository in the owner's account, suggested name `green-core-vw`. Never inside `ruishinor/green-core` (public; civilian CI and release policy).
- Green Core as a Git submodule at `vendor/green-core`, pinned to `6bfc86db554167c28785e8acc055d153b2ea82f7` (or a later `main` commit the owner names; rerun the probes before moving the pin).
- Copy `vw-core/lua-literal.mjs`, `vw-core/vw-core.mjs` and their tests/fixtures from the research package into `lib/vw-core/`, imported as `vw-core` (Vite alias + `tsconfig` `paths`, `allowJs: true`, as in `reference-lab/build-probe/tsconfig.seed.json`). Convert to TypeScript only if behaviour stays identical; the existing tests must pass unchanged.
- Never commit map images, real `HandyNotes.lua` files or backups. Add `*.png`, `*.webp`, `*.lua` (except fixtures), `backups/` to `.gitignore` with explicit fixture exceptions.

## Stack (versions as pinned by Green Core at `6bfc86d`)

Node 24.11+ (Green Core's engine floor), TypeScript 7.0.2, Vite 8.4.0, dexie 4.4.7, zod 4.6.7; tests with vitest 5.1.2 + fake-indexeddb 6.2.8; one browser check with the pre-installed Playwright Chromium (or `@playwright/test` 1.65.1). Plain DOM and TypeScript — no React, no map library, no service worker, no network requests.

## Build exactly this

1. **Scaffold** from `reference-lab/build-probe` (`vite.config.ts` aliases `@gc/domain` and `gc-web`; `tsconfig.json` `paths`). `npm run typecheck`, `npm run build`, `npm test`, `npm run e2e`.
2. **`src/db.ts`** — `class VwDB extends GreenCoreDB` with name `gc-vw-forever-v1` and `version(6).stores({ vwPlacements: "itemId, [flavor+uiMapId], externalId", vwImages: "uiMapId" })`. Placement: `{ itemId, flavor: "forever", uiMapId, x: number|null, y: number|null, origin: "handynotes"|"workspace", externalId?: string, missingSince?: string }`. Image: `{ uiMapId, blob, width, height, source: "wow.export"|"screenshot", addedAt }`.
3. **`src/records.ts`** — the only module that writes. Every create/edit/delete runs in one `db.transaction("rw", [items, outbox, meta, vwPlacements], …)` that calls Green Core's `createItem`/`patchItem`/`deleteItem`/`restoreDeletedItem` from `gc-web/repo.ts` and writes the placement. Kinds used: `note` and `task` only; `geometry` is **always `null`**; never set `locationLabel` or `relatedItemId` (Green Core refuses them without geometry, B6–B7). Validate positions with `validFraction`.
4. **`src/import-handynotes.ts`** — file picker for `HandyNotes.lua` → `notesFromHandyNotes` → the same rules as `mergeSnapshot`, applied to placements with `origin: "handynotes"`. Added → new `note` item + placement (`externalId` = `hn:<map>:<coord>`); updated → `patchItem` title/note; missing → set `missingSince`, keep the item. Mirrored notes are read-only in the workspace (they are edited in the game). Show a one-line result: "12 notes read: 2 new, 1 changed, 1 no longer in the game file."
5. **`src/map-view.ts`** — per UiMapID: pick an image once (stored in `vwImages`), show it with notes at `left/top` percentages (copy `toPercent`), map selector of UiMapIDs that have an image or notes, zoom buttons (CSS scale). Click on the map in "Place" mode → new workspace note at that spot (normal placement commits without opening an editor; Green Core product rule). Click a pin → compact card: title, coordinates as in game (`42.0, 65.0`), **Edit**, **Delete**, **Copy /hnnew** (`hnnewCommand`, with "use this while you are in <zone>"). Keyboard: pins are buttons with accessible names.
6. **`src/list-view.ts`** — notes and tasks for the selected map and a "no exact spot" group; task status toggle, priority, due date, prerequisites (Green Core validates cycles, B4), manual order via `moveInOrder`; Delete with Undo (`restoreDeletedItem`).
7. **`src/backup.ts`** — Backup: `{ format: "green-core-vw/forever-backup@1", flavor: "forever", createdAt, greenCoreArchive: <string from exportPersonalArchive>, placements: [...], images: [{ uiMapId, width, height, source }] }` (no image bytes). Restore only into an empty `gc-vw-forever-v1`, in one transaction over `db.tables`, validating the inner archive with Green Core's own `restorePersonalArchive`. Export notes as `green-core-vw/forever-notes@1` with `writeDocument`.
8. **Removal page** — "Delete all workspace data" deletes the `gc-vw-forever-v1` database after a confirmation that names what is lost and offers a backup first.

## Acceptance checks (all automated unless marked owner)

- vitest: the copied `vw-core` tests pass unchanged; records: create/edit/delete/Undo keep item and placement consistent; a forced failure after both writes leaves neither (as probe B9); `geometry` is `null` on every record; import of the synthetic fixture twice → second run reports 0 new; removing a note from the fixture → `missingSince` set, item kept; backup → wipe → restore gives identical items and placements; Green Core's `fromGeoJSON` and `restorePersonalArchive` refuse the workspace backup and notes export; the backup refuses a `green-core/personal-local@*` file presented on its own.
- Playwright (synthetic schematic only): pins at 10/10, 42/65, 90/90 within 1 px at two sizes and 2× zoom; keyboard can reach and open a pin card; no request leaves `localhost`; only database `gc-vw-forever-v1` exists.
- Owner: R5 alignment with the real exported image; one week of ordinary use (handbook E).

## Remaining work after the seed

- Run `make-workspace.mjs` into the new repository and keep all existing tests passing.
- Owner-side: Stage 0 results (R1–R5) recorded; first real import; real picture alignment.
- Narrow-screen layout and a check at 390 px width; visible focus on all controls in both light and dark system themes.
- Due date, priority and prerequisite controls in the list (Green Core's `patchItem` already validates them; the seed only shows Done).
- Manual reorder (`moveInOrder`) in the list.
- An honest "no image for this map yet" state instead of an empty frame.

## Out of scope (refuse if asked implicitly)

Server, accounts, sync, sharing, service worker or install prompt, deployment, other game flavors, world or continent maps, distances, routes, phases, writing game files, any change to `vendor/green-core`, any use of Green Core's `map-core.ts`, `ItemEditor.tsx`, `io.ts` exports or server code, real data in fixtures or logs.

## Stop and report if

Stage 0 contradicts the research (IDs, image size, file layout); a Green Core function needed here throws for geometry-less records in a way the probe did not show; the pinned Green Core files stop typechecking or building; the slice grows beyond what the list above names.

## Evidence to record in the workspace repository's PR

Green Core pin, Node/OS, exact commands and outcomes of typecheck, build, unit and browser tests, what was not run (game client), and the owner's Stage 0 results by ID (R1–R5), without account names or file contents.
