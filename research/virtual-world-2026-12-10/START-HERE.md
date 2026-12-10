# START HERE — WoW: Forever virtual-world feasibility (10 December 2026)

Research package, not an accepted decision. Isolated from the civilian product: no application source, schema, dependency, workflow or deployment change.

## Status (updated per stage)

- Stage A — game geography: **done** ([research.md §1](research.md)). Forever = interface 16001, modern client, Classic Era map IDs (Elwynn Forest = 1429), normalized 0..1 coordinates on the map-art canvas; exact zone images can be exported from the owner's own install with wow.export.
- Stage B — Green Core reuse: **done** (14/14 runtime checks): local records, tasks, Undo, archive and persistence are reusable unmodified under an isolated database; map, editor and sync are not. Virtual coordinates in `geometry` are silently accepted as WGS84 — keep them out.
- Stage C/D — native add-on and exchange: pending.
- Handbook, brief, reference lab: pending.

## Inventory

| File | Purpose |
| --- | --- |
| [research.md](research.md) | Findings, evidence, comparison, recommendation |
| [sources.md](sources.md) | Exact sources, revisions, licences, limits |
