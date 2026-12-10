# Implementation handbook — a Forever map workspace on Green Core's data layer

For: the owner (Windows), or any technically motivated learner. Path: **P1** from [research.md](research.md) §6. Read top to bottom the first time; each step says what you do, why, and how you know it worked.

**Status of this handbook.** Every command and file in section C was executed in this research on Linux (Node 22.23.5), from an empty folder, with synthetic data: typecheck clean, 11 + 5 tests and 18 browser checks passed ([evidence](reference-lab/evidence/handbook-sequence.txt)). **Nothing was run in the game client, on Windows, with a real map image or with a real `HandyNotes.lua`.** Section B, Stage 0, is where you check those.

---

## A. What you are building

### The idea in one paragraph

While you play, you mark useful places in the game (a herb spot, a quest giver, a place to come back to). Later — between sessions, or on a second screen — you open a small web page that shows the same zone map with those marks, and lets you add plans and tasks around them: "collect 10 Linen here", "come back at level 20", "check this cave". The page keeps everything in your own browser. Nothing is uploaded and nothing is shared.

### The parts and who does what

```
 GAME (World of Warcraft: Forever)                YOUR PC                         BROWSER (localhost:5175)
 ┌──────────────────────────────┐   /reload   ┌───────────────────────────┐  pick   ┌───────────────────────────────┐
 │ HandyNotes add-on            │ ──writes──▶ │ _forever_\WTF\Account\…\   │ ─file─▶ │ Forever workspace             │
 │  Alt+right-click map /hnnew  │             │ SavedVariables\            │         │  zone image + pins            │
 │  notes on map and minimap    │             │   HandyNotes.lua           │         │  notes, tasks, Undo, backup   │
 └──────────────────────────────┘             └───────────────────────────┘         │  Green Core data layer        │
          ▲                                                                          └──────────────┬────────────────┘
          └──────────── you paste "/hnnew 42.00 65.00" while in that zone ◀── Copy /hnnew ──────────┘
 wow.export (desktop tool) ── reads your own install ──▶ Zone_12_Elwynn_Forest_….png ──▶ picked once in the workspace
```

| Part | What it is | Built or reused |
| --- | --- | --- |
| HandyNotes | An existing add-on that already lets you place, see and keep notes on the game's map | Reused as is (Forever-compatible release, interface 16001) |
| `HandyNotes.lua` | The file the game writes HandyNotes' notes into when you log out or type `/reload` | Read by the workspace; never written |
| wow.export | A desktop tool that reads your installed game files and exports a zone's map picture | Used once per zone |
| Workspace page | A small TypeScript web page in its own private repository | Built (this handbook) |
| Green Core data layer | Green Core's own code for saving records, tasks, ordering, Undo and backups (`repo.ts`, `local-db.ts`, `workspace-archive.ts`) | **Reused unmodified**, pinned as a Git submodule |
| `vw-core` | Reads the saved file safely; the note exchange format; coordinate maths | From the research lab |

**Why reuse Green Core at all?** One purpose of this experiment is to use Green Core's real code in daily life and find its weak spots. The research showed that its *data* layer works without any real-world geography (14 checks), while its *map*, *editor* and *sync* parts are built for the real world and cannot be reused without changing Green Core. So the workspace reuses the first and builds its own small map view. If you later decide the Green Core learning is not worth it, a standalone page is the simpler alternative (P3).

### Three rules that keep game data and real-world data apart

1. **A game position is not a place on Earth.** Positions are stored as `x, y` fractions of the zone's map picture (0 = left/top, 1 = right/bottom), with the map's number (`uiMapId`). Green Core's `geometry` field — which means longitude/latitude — is always empty (`null`). *Why it matters:* Green Core accepts `[0.42, 0.65]` as a real position in the Gulf of Guinea without complaint (research B8).
2. **Separate storage.** The workspace uses its own browser database `gc-vw-forever-v1` on its own address `http://localhost:5175`. Green Core's own database is called `green-core` and is never opened.
3. **Separate file formats.** Backups are `green-core-vw/forever-backup@1` and note exports are `green-core-vw/forever-notes@1`. Green Core's importers refuse both (tested), and the workspace refuses Green Core's files.

### Coordinates explained once

The game describes your position on a zone map with two numbers between 0 and 1: how far across (x, from the left) and how far down (y, from the top). Players usually see them ×100: "42.0, 65.0". The map picture is the same rectangle. So a note at x = 0.42 belongs 42 % from the left edge of the picture, whatever size you show it at. On the full-size Elwynn Forest picture (expected 1002 × 668 pixels) that is pixel 0.42 × 1002 = 420.84 across and 0.65 × 668 = 434.2 down; on a half-size copy, 210.42 and 217.1. The workspace places pins with CSS `left: 42%; top: 65%`, so zooming and resizing never move them. HandyNotes stores the two numbers packed into one integer: `42006500` = x 0.4200, y 0.6500.

Each zone map has a number, the **uiMapID**. In Forever, the old zones use the Classic numbers (Elwynn Forest 1429, Westfall 1436, Dun Morogh 1426, The Barrens 1413, Mulgore 1412); new zones have new numbers (Mount Hyjal 2482, Riverglades 2548, Zephras Isle 2521, Darkspear Islands 2524, Shen'dralas 2652). Retail WoW uses different numbers for the same zones, which is why every record also says `flavor: "forever"`.

---

## B. Preparation

### Tools (Windows)

| Tool | Version | Why | Install |
| --- | --- | --- | --- |
| Git for Windows | current | Repository and submodule | `winget install --id Git.Git -e` |
| Node.js | 24.11 or newer (Green Core's minimum) | Build, tests, dev server | `winget install --id OpenJS.NodeJS.LTS -e` |
| A Chromium browser (Edge or Chrome) | current | Runs the workspace | already on Windows |
| wow.export | 0.2.21 or newer (must list "World of Warcraft Forever") | Zone pictures from your install | download from https://www.kruithne.net/wow.export/ |
| HandyNotes | release whose add-on list entry loads in Forever | In-game notes | CurseForge app (choose the Forever game) or its packaged download |
| Python 3 (optional) | any | Only for the quick viewer in Stage 0 | `winget install --id Python.Python.3.12 -e` |

Open **PowerShell** for all commands. WSL works too: use the same commands in its shell, but keep the repository inside the Linux file system (for example `~/src`), not under `/mnt/c`, for speed.

Do **not** use the GitHub source of HandyNotes directly: it relies on libraries that only the packaged release includes.

### Where the game keeps things (check on your PC)

Reported by several guides, not by Blizzard; confirm by looking:

- Add-ons: `…\World of Warcraft\_forever_\Interface\AddOns\` (the game is usually installed in `C:\Program Files (x86)\World of Warcraft`).
- Saved notes: `…\World of Warcraft\_forever_\WTF\Account\<ACCOUNT>\SavedVariables\HandyNotes.lua`.

`<ACCOUNT>` is your account's folder name. Treat it and these files as private: never paste them into chats or commit them.

### Stage 0 — one evening in the game, before any building

This confirms the facts the build depends on (research §7, R1–R6) and starts real use straight away.

1. **Install HandyNotes**, start Forever, and at character select open *AddOns* and make sure HandyNotes is enabled (no "out of date" warning).
2. **Map number (R1).** Stand in Elwynn Forest and type `/dump C_Map.GetBestMapForUnit("player")`. Expected: `1429`.
3. **Picture size (R2).** Type `/dump C_Map.GetMapArtLayers(1429)`. Note `layerWidth` and `layerHeight` (expected 1002 and 668).
4. **Two calibration notes (R5).** Still in Elwynn: `/hnnew 10 10`, give the title "Calibration NW", save; `/hnnew 90 90`, title "Calibration SE", save. Add one or two ordinary notes with `/hnnew` where you stand. Type `/reload`.
5. **No-position places (R6, optional).** Inside a dungeon: `/dump C_Map.GetPlayerMapPosition(C_Map.GetBestMapForUnit("player"), "player")`. Expected: `nil`.
6. **Export the picture (R3).** Open wow.export, choose your local installation and the build tagged *Forever*, open the **Zones** tab, select *Elwynn Forest*, choose PNG, click **Export Map**. The Zones tab's context menu has **Open export directory**; the file is in its `zones` folder, named like `Zone_12_Elwynn_Forest_….png`. Check in Explorer (*Properties → Details*) that its size equals step 3. Look at it: it should match the in-game map. If wow.export cannot open the Forever install or the size differs, use a screenshot of the world map cropped to the map edges instead and rely on the calibration notes in step 7.
7. **Check alignment (R4, R5).** Get the research package (`git clone https://github.com/ruishinor/green-core.git C:\src\green-core`, then `git -C C:\src\green-core checkout charlie/compassionate-brahmagupta-2vanfj` until the research PR is merged), then:

   ```powershell
   cd C:\src\green-core\research\virtual-world-2026-12-10\reference-lab
   py -m http.server 8000
   ```

   Open `http://localhost:8000/viewer/`, choose the PNG and your `HandyNotes.lua`. Expected: "N note(s) on map 1429", the two calibration pins exactly on the 10 %/90 % positions, your notes where you made them. Stop the server with Ctrl+C.

If any expectation fails, note the exact message (not the file) and stop here: the build would rest on a wrong assumption. Otherwise, play normally with HandyNotes for a few days while you build.

---

## C. Building the workspace

Everything here was run end-to-end ([evidence](reference-lab/evidence/handbook-sequence.txt)). You build in a **new private repository** — never inside `green-core`, which is public and has its own checks and release rules.

### C1. Create the repository and pin Green Core

On GitHub, create a private, empty repository named `green-core-vw` (no README). Then:

```powershell
cd C:\src
git clone https://github.com/<your-account>/green-core-vw.git
cd green-core-vw
git submodule add https://github.com/ruishinor/green-core.git vendor/green-core
git -C vendor/green-core checkout 6bfc86db554167c28785e8acc055d153b2ea82f7
```

*What this does:* `vendor/green-core` becomes a copy of Green Core fixed at the exact revision the research tested. A submodule records that revision in your repository, so it never changes by accident. You will only ever *read* from it.

*Check:* `git -C vendor/green-core rev-parse HEAD` prints `6bfc86db554167c28785e8acc055d153b2ea82f7`.

### C2. Assemble the files

```powershell
node C:\src\green-core\research\virtual-world-2026-12-10\reference-lab\make-workspace.mjs .
```

The script ([source](reference-lab/make-workspace.mjs)) writes only inside the current folder, runs nothing else and does not touch the network. Result:

```
green-core-vw/
  package.json        scripts and exact versions (dexie 4.4.7, zod 4.6.7, vite 8.4.0, typescript 7.0.2, …)
  vite.config.ts      three aliases: @gc/domain, gc-web → vendor/green-core/…, vw-core → lib/vw-core
  tsconfig.json       same aliases for the type checker; allowJs for vw-core
  index.html          the page
  .gitignore          keeps images, saved game files and backups out of Git
  lib/vw-core/        reader, exchange format, coordinate maths, their tests and synthetic fixtures
  src/db.ts           the database: Green Core's tables + vwPlacements + vwImages
  src/records.ts      the only code that writes records
  src/import-handynotes.ts   mirrors HandyNotes.lua
  src/backup.ts       backup and restore
  src/main.ts         the page's behaviour
  tests/              data tests, browser check, synthetic schematic
  vendor/green-core/  (from C1, untouched)
```

### C3. Install and check

```powershell
npm install
npm run typecheck
npm test
```

*Expected:* `npm install` adds about 21 packages. `typecheck` prints nothing (no errors) — it also checks the 16 Green Core files the workspace uses. `npm test` reports `# pass 11` (reader) and then `# pass 5` (data layer), no failures.

Optional browser check (synthetic files only):

```powershell
npm install --no-save playwright@1.65.1
npx playwright install chromium
npm run check:ui
```

*Expected:* 18 lines starting with `PASS`, then `SUMMARY failures=0`.

### C4. How the code works (read alongside the files)

**`src/db.ts` — the database.** Green Core's `GreenCoreDB` class (Dexie, a small wrapper around the browser's IndexedDB) is extended, not changed:

```ts
export class VwDB extends GreenCoreDB {
  declare vwPlacements: Table<Placement, string>;
  declare vwImages: Table<MapImage, number>;
  constructor(name = VW_DB_NAME) {                 // "gc-vw-forever-v1"
    super(name);
    this.version(6).stores({ vwPlacements: "itemId, [flavor+uiMapId], externalId", vwImages: "uiMapId" });
  }
}
```

Green Core already defines versions 1–5 of its tables; version 6 adds two of ours. A `Placement` is `{ itemId, flavor: "forever", uiMapId, x, y, origin: "handynotes" | "workspace", externalId?, missingSince? }`; `x` and `y` are both numbers or both `null` ("no exact spot"). **Never edit version 6 once you have data**; a change becomes `version(7)` with an upgrade step, the same rule Green Core follows.

**`src/records.ts` — writing.** Every change calls Green Core's own functions from `gc-web/repo.ts` and writes the placement **in the same transaction** (all or nothing):

```ts
return db.transaction("rw", writeTables(db), async () => {
  const created = await createItem(db, W, ACTOR, kind, null);     // null geometry: not a place on Earth
  const item = await patchItem(db, created.id, ACTOR, { title, note });
  await db.vwPlacements.add({ itemId: item.id, flavor: "forever", uiMapId, x, y, origin, … });
  return item;
});
```

Why a transaction: if anything fails half-way (for example, a bad position), neither the record nor its placement is kept (research B9). Records are only `note` or `task`. The code never sets Green Core's `locationLabel` or `relatedItemId`: Green Core refuses both without a real-world position (research B6, B7). Deleting keeps the placement, so Green Core's Undo (`restoreDeletedItem`) puts the record back in the same spot.

**`src/import-handynotes.ts` — reading the game's notes.** `notesFromHandyNotes` (in `lib/vw-core/vw-core.mjs`) reads only `HandyNotes_HandyNotesDB.global[uiMapID][coord]`. The reader (`lua-literal.mjs`) understands only plain values (tables, text, numbers, true/false); anything that looks like code makes it stop with an error, so a file can never run anything. It ignores `profileKeys`, which contain character and realm names. Each game note gets the id `hn:<map>:<coord>`. On every import: a new id is added; a changed title or text is updated; an id that is no longer in the file is marked "no longer in the game file" — **never deleted** — because HandyNotes has no ids of its own: moving a note in the game looks like "old one gone, new one added". Notes from the game are read-only in the workspace; edit them in the game.

**`src/backup.ts` — backups.** A backup is Green Core's own archive (`exportPersonalArchive`, validated again by Green Core on restore) plus the placements and the picture sizes. The pictures themselves are not included (re-export them). Restore works only into an empty workspace, all or nothing.

**`src/main.ts` — the page.** One zone at a time (the *Map number* box). *Map image* stores the picture for that number in the browser. *HandyNotes.lua* imports. *Place note* turns on placing: each click on the map adds a note there at once, without opening a form (Green Core's rule for normal placement); click *Place note* again to stop. Each row has the title (editable unless it came from the game), a *Done* box for tasks, **Copy /hnnew** and **Delete** (with **Undo delete**). Pins are buttons with readable names, so the keyboard reaches them. Under *Backup and removal*: **Restore backup** (only into an empty workspace) and **Delete all workspace data** (asks first; notes in the game are not affected).

### C5. Run it

```powershell
npm run dev
```

Open **http://localhost:5175/** — always this exact address. The browser keeps the data per address; `--strictPort` makes the server stop rather than quietly move to another port (which would look like "all my notes are gone"). Green Core's own previews use other ports, so the two never share storage.

First use: Map number 1429 → *Map image* → your PNG → *HandyNotes.lua* → the file from Stage 0. Then commit your repository (the `.gitignore` keeps pictures, `.lua` files and backups out):

```powershell
git add .
git commit -m "First slice of the Forever workspace"
git push
```

### C6. The optional own add-on

Only if section E tells you to. Copy `reference-lab\addon\GreenCoreVW` into `_forever_\Interface\AddOns\`, then follow its [README](reference-lab/addon/README.md). Its notes appear in the workspace if you import `GreenCoreVW.lua` the same way (reader: `notesFromGreenCoreVW`), or paste its `/gcvw export` text into a `.json` file and open it in the Stage 0 viewer.

---

## D. Verification

**Already done in this research (synthetic data, Linux):** coordinate maths and HandyNotes packing; strict reader refusing code; exchange-format validation; pins within 0.03 px at four sizes and 2× zoom; Green Core write path, Undo, archive and isolation (14 checks); bundling unmodified Green Core files (typecheck, build, browser); data layer 5/5; page 18/18 (including backup, refused restore, delete-all with confirmation, restore); add-on logic 15/15 with fake game functions.

**Yours to do:**

| Check | How | Expected | If not |
| --- | --- | --- | --- |
| Correct map | Stage 0, step 2 | 1429 in Elwynn | Use the number shown in the *Map number* box |
| Correct positions | Calibration notes after import | On the 10 %/90 % spots of the picture | Wrong or cropped picture: re-export; check its size against step 3 |
| A note made now shows up | `/hnnew` somewhere new → `/reload` → import again | "1 new" | Did you `/reload`? The file is only written then |
| No-position places | Make a note in a dungeon with HandyNotes | HandyNotes may refuse; nothing breaks in the workspace | — |
| Missing note handling | Delete a note in the game → `/reload` → import | "1 no longer in the game file"; the record stays | — |
| Survives restart | Close the browser and the dev server, start again, open the same address | Picture, pins and tasks are back | Different address or port? Browser data cleared? |
| Separation from civilian data | Edge/Chrome DevTools → Application → IndexedDB on `localhost:5175` | Only `gc-vw-forever-v1` | Report: something opened Green Core's database |
| Bad input | Import a random `.lua` file | "No HandyNotes notes in this file…" and nothing changes | Report the message |
| Backup and restore | *Back up* → keep the file. Then *Backup and removal* → *Delete all workspace data* → confirm → *Restore backup* with that file → choose the picture again | Same notes, tasks and spots as before | Keep the file; report the message shown |

Troubleshooting: *"Cannot find package …"* → run `npm install` in the repository folder. *`typecheck` errors inside `vendor/green-core`* → the submodule is not at the pinned revision (C1 check). *Blank page* → open DevTools → Console and read the first red message. *Pins offset by a constant amount* → the picture is cropped; *offset growing towards one side* → wrong picture size.

---

## E. Ordinary use and what to watch

**In the game:** make a note whenever something is worth coming back to: Alt+right-click on the world map, or `/hnnew` where you stand. Use the description for details.
**Between sessions:** `/reload` (or log out), open the workspace, import `HandyNotes.lua`, and turn notes into plans: add tasks (with or without a spot), mark them done, reorder, delete with Undo. For a plan you want to see in the game: **Copy /hnnew**, go to that zone, paste into chat, give it a title.

Keep a five-line diary once a week (private, outside Git): notes added in the game; times you opened the workspace without being reminded; times a note or task actually helped (found something, avoided doing something twice); annoyances (with what you did instead); any error message from the workspace or from Green Core code.

**After two to four weeks, decide:**

| What you saw | Decision |
| --- | --- |
| You use HandyNotes but rarely open the workspace | **Simplify:** keep HandyNotes; stop the workspace. The native note was the value. |
| You open the workspace often but `/reload` before every import annoys you, or moved notes cause confusing duplicates | **Redirect to P2:** try the GreenCoreVW add-on (copy-paste export, stable ids, times). Test it with its README checklist first. |
| Steady use of both; tasks and plans get done | **Expand carefully:** more zones (one picture each), a notes export (`writeDocument`), then perhaps a second zone view side by side. Only then consider sharing with friends — a new decision, with its own privacy questions. |
| A Green Core function misbehaved | Record it in Green Core as an issue with a **synthetic** example (never game files or account names). This is the engineering value of P1. |
| Little or no voluntary use after two weeks | **Discontinue:** follow F. A clear "no" is a useful result. |

---

## F. Backup, recovery and removal

**Back up** (do this weekly and before any change):

- Workspace: *Back up* → save the `forever-workspace-<date>.json` file somewhere outside the repository (for example `Documents\forever-backups\`).
- Game notes: copy `HandyNotes.lua` from the SavedVariables folder to the same place while the game is closed.
- Pictures: keep the exported PNGs; they can also be exported again.

**Restore the game notes:** with the game closed, copy your saved `HandyNotes.lua` back into the SavedVariables folder. Do not edit it by hand: the game overwrites it at the next logout, and a typo can lose notes.

**Restore the workspace:** open *Backup and removal*. *Restore backup* works only into an empty workspace, so first use *Delete all workspace data* (it asks before deleting), then choose the backup file, then choose the map pictures again. The restore is all or nothing: a damaged file changes nothing (tested).

**Remove the experiment:**

1. Browser data: in the workspace, *Backup and removal* → *Delete all workspace data*. (Alternative: DevTools (F12) → *Application* → *IndexedDB* → `gc-vw-forever-v1` → *Delete database*, on `http://localhost:5175`.)
2. The repository: delete `C:\src\green-core-vw`; delete the GitHub repository if you no longer want it.
3. Add-ons: delete `_forever_\Interface\AddOns\HandyNotes` (and `GreenCoreVW` if installed), and their `.lua` files in SavedVariables if you no longer want the notes.
4. Tools: uninstall wow.export as any program; delete exported pictures.

**Your civilian Green Core is unaffected throughout:** the workspace never opens the `green-core` database, uses its own address and port, and its files are refused by Green Core's importers. Nothing in the `green-core` repository was changed except this research folder.
