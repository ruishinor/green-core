# START HERE — WoW: Forever virtual-world feasibility (10 December 2026)

Research package, not an accepted decision. Isolated from the civilian product: no Green Core application source, schema, dependency, workflow or deployment changed. Base: `main` `6bfc86db554167c28785e8acc055d153b2ea82f7`. Legal and licensing analysis excluded by the owner (licences are only recorded).

## Conclusion

A small, useful virtual-world experiment is technically feasible **without changing Green Core**:

- **Map:** Forever (interface 16001, build 1.60.1.71346) runs the modern client with the **Classic Era map system**. Zones are identified by uiMapID (Elwynn Forest = 1429; new zones 2482, 2521, 2524, 2548, 2652). Positions are 0..1 fractions of the zone's map picture, x right, y down. An exact picture can be exported from your own install with wow.export (`wowf`). A marker belongs at `left: x·100 %, top: y·100 %` — verified to 0.03 px on a synthetic map.
- **In the game:** HandyNotes (Forever-compatible) already does capture, display and persistence. No own add-on is needed to start; a tested ~150-line one is ready if ordinary use shows a need.
- **Between them:** read HandyNotes' saved file after `/reload` (game → browser); paste a generated `/hnnew` command for the way back. No live sync, server or sharing.
- **Green Core reuse:** its data layer (records, tasks, ordering, Undo, archive, persistence) runs unmodified for game records under a separate database; its map, editor and sync do not fit. Never put game coordinates in Green Core's `geometry` — it silently accepts them as real-world positions.

**Recommended path (P1):** HandyNotes in the game + a small private browser workspace that uses Green Core's data layer from a pinned submodule. Alternatives only on evidence: own add-on (P2) or a standalone page without Green Core (P3). See [research.md §6](research.md).

## Immediate next action (owner)

Do **Stage 0** in [the handbook, section B](implementation-handbook.md#stage-0--one-evening-in-the-game-before-any-building): one evening in the game to confirm map number, picture size, file location and alignment (checks R1–R5), using the ready-made viewer. If everything matches, build with section C (about an hour: the workspace is assembled by a script and already passes its tests).

## Inventory

| File | Purpose |
| --- | --- |
| [research.md](research.md) | Findings, evidence, reuse probe, exchange options, paths, recommendation, runtime questions, self-review |
| [implementation-handbook.md](implementation-handbook.md) | ELI18 manual for P1: what, preparation (Windows), build, verification, use and evaluation, backup and removal |
| [implementation-brief.md](implementation-brief.md) | Bounded assignment for a coding agent (after Stage 0 and owner approval) |
| [sources.md](sources.md) | Sources, exact revisions, licences, limits |
| [reference-lab/](reference-lab/README.md) | Probes, reader, viewer, workspace seed and assembly script, optional add-on, raw evidence |

## What was executed here and what was not

Executed (Linux, Node 22.23.5, synthetic data only): Green Core reuse probe 14/14; build probe 4/4; reader and exchange tests 11/11; viewer placement 15/15 in Chromium; workspace data layer 5/5; workspace page 18/18 in Chromium; the full handbook build sequence from an empty folder; add-on logic 15/15 under Lua 5.1.5 with fake game functions and 4/4 cross-language checks; TypeScript 7.0.2 typecheck of all workspace code with the Green Core files it imports.

**Not executed:** anything in the Forever client; Windows; real map pictures or real `HandyNotes.lua` files; wow.export; screen readers and narrow screens. Map IDs and geometry rest on source inspection plus a third-party live record (Questie, build 69913). The expected picture size 1002 × 668 is unverified. These are exactly the Stage 0 checks.

## Remaining limitations

- HandyNotes' saved-file layout is internal to HandyNotes, not a published format; a future HandyNotes change could break the reader (it fails safely with a message).
- The workspace imports Green Core application files, not a published package; moving the pin needs the probes rerun.
- One zone at a time; no world/continent view, distances, routes or phases; Zephras Isle and Darkspear Islands cannot be placed on the world map at all.
- Utility is unproven until Stage 0 and two to four weeks of ordinary use (handbook E).

The branch is downloadable as a ZIP from GitHub (Code → Download ZIP on PR #183's branch).
