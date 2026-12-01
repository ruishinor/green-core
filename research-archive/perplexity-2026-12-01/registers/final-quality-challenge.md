# Final Quality Challenge (brief §19)

Research edition 2026-12-01. This is a self-challenge of the handbook before handover. Answers are grouped by theme.

## 1. Is every "done" claim backed by execution?

Yes for the claims marked [O]: typecheck, Vitest 34/34, Playwright 12/12, the WebKit benchmark repeats, the Turf/PostGIS comparison, the negative controls (advisory lock, F-W10, F-W13) and the live API calls. Commands and outputs are in `evidence/research-log.md`. Everything in Volume 11 (compose, Caddy, backups), all PowerShell blocks, the CI file and every M1+ work package is **unexecuted**, and is labelled so.

## 2. Where is the evidence weakest?

| Claim | Weakness | Consequence |
|---|---|---|
| The PWA works on iPhones | Only Playwright WebKit on Linux was run | EXP-01 step 2 blocks M1 exit |
| MapLibre is fast enough on low-end Android | Headless software rendering only; numbers are not device numbers | EXP-03 / AT-05 block M1 exit |
| Field-level server-authoritative sync is the right model | Tested by automated scenarios, not by real group use | The M2 pilot retrospective must review conflicts seen |
| Legal position | No legal advice obtained | L-01…L-07 open; no compliance claim |
| Performance thresholds (50 ms, 150 ms, 3 s) | Professional judgement, not standards | Revisit after WP-1.1 measurements |

## 3. Consequential reversals and departures from the input research

| Earlier position | New position | Why |
|---|---|---|
| DSB shelter licence unknown; WFS stable | NLOD verified; WFS ends 2027-01-01 | Verified on Geonorge (Volume 03 DS-06) |
| GC-R08/R11/R12 (search, warnings) in M1 | Moved to M2 | Rule S-1 needs a server; none exists in M1 (Volume 01 revision note) |
| Style edits safe as whole-object writes | Partial patches merged in the transaction | F-W10 lost update found in WebKit |
| Undo after delete safe | Undo only removes an unsent delete; `undelete` op planned | F-W13 found while writing Volume 12 |
| Shared item scope per item | Workspace kind decides scope | Simpler permissions, fewer leaks (Volume 06) |

## 4. Opposite-preference check

See `executive-decision-summary.md` §"Opposite-preference check". Summary: native-first, CRDT-first and public-first preferences would change the order of work or the scope of hardening. They would not change the core data model, the server-authority choice or the evidence gates [J].

## 5. Sycophancy, contrarianism and invented precision

- The input research was treated as a design input, and the handbook departs from it where evidence or simplicity argued for that. Examples: no `corroborated` state, no FAKS 14-day retention, no cross-provider warning merging, no CoT. Each departure is justified where it is made.
- No defects were invented. F-W12 is labelled a hypothesis because it was not reproduced.
- No costs, dates, or user numbers are given. Timing numbers are reported as upper bounds from headless runs.

## 6. What a reader could still misread

- "Tested" in this research means tested in a Linux sandbox, not on devices. The evidence ladder (Volume 10 §4.1) makes the level explicit.
- "Overlaps a warning area" never means "affected". The wording table (Volume 09 §3) is binding.
- The reference slice is not the product. Prototype shortcuts are listed as WPs (`skipWaiting`, synthetic Enter, bundled basemap, sudo-based test setup).

## 7. Missing inputs

The Independent Research Assessment, the Greenfield Product Strategy, the illustrations and the owner's reflections were not available. Conclusions that could change when they arrive: priorities of M1 vs M2 (O-01, O-04), the pilot use case, and the visual design direction. Conclusions unlikely to change: the evidence gates, the security fixes before pilot, and the data-source rules [J].
