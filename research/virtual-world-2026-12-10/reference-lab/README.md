# Reference lab

Isolated reference code and raw verification output for this research package. Not part of the Green Core application, package scripts, CI or deployment. No game art or real player data: every fixture is synthetic.

| Folder | What it answers | Executed here |
| --- | --- | --- |
| [gc-reuse-probe/](gc-reuse-probe/README.md) | Which Green Core code runs without terrestrial geography? | Yes: 14/14, Node 22.23.5 |
| [build-probe/](build-probe/README.md) | Can a separate workspace bundle unmodified Green Core files from a pinned checkout and run them in a browser? | Yes: typecheck, Vite build, 4/4 in Chromium |
| [vw-core/](vw-core/) | Reading HandyNotes and add-on saved files safely; the interchange record; coordinate maths | Yes: 11/11 `node --test vw-core/test/*.test.mjs` |
| [viewer/](viewer/) | Showing one zone image with correctly placed notes; a local check page for the owner's real image and notes file | Yes: 15/15 in Chromium (`node viewer/check-viewer.mjs`) |
| [workspace-seed/](workspace-seed/README.md) | Starter data layer for the first slice (database, records, HandyNotes mirror, backup) | Yes: 5/5 tests; TypeScript 7.0.2 typecheck clean |
| [make-workspace.mjs](make-workspace.mjs) | Assembles the first-slice workspace (files, configs, tests) into an empty repository | Yes: from an empty folder, typecheck clean, 11/11 + 5/5 tests, 14/14 browser checks ([evidence](evidence/handbook-sequence.txt)) |
| [addon/](addon/README.md) | Smallest own add-on (conditional alternative) | Logic only: 15/15 under Lua 5.1.5 with stubs, 4/4 cross-check. **Not run in the game.** |
| [evidence/](evidence/) | Raw output of the runs above, plus the files the Lua test wrote | — |

Requirements: Node 22.7+ (the probe needs `--experimental-transform-types`), Playwright with Chromium for the viewer check, Lua 5.1 for the add-on test.

Use the viewer with your own files: from `reference-lab/`, run `py -m http.server 8000` (Windows) or `python3 -m http.server 8000`, open `http://localhost:8000/viewer/`, choose the zone PNG and `HandyNotes.lua`. Nothing is uploaded; the page only reads the files you pick.
