# Green Core UI contract

Read this before any user-interface change. It is the short, canonical subset of the
[usability handbook of 3 December 2026](../../research/ux-handbook-2026-12-03/README.md).
Where this file and older sections of the [design principles](README.md) differ, this file wins.

## Status of the rules

- **Owner decisions O-1 to O-7** were made on 3 December 2026 and are product decisions.
- **Handbook decisions D-01 to D-14** were adopted when the owner asked, on 3 December 2026,
  for the handbook to be executed in its entirety. Change them only with a new owner instruction.
- What is implemented, and where it is tested, is recorded per milestone in the pull request
  and the [checkpoint](../10-roadmap/checkpoint.md). A rule here is not evidence that it is built.

## Owner decisions (3 December 2026)

| ID | Decision |
| --- | --- |
| O-1 | The task square switches between Not done and Done. Cancelled is set from the row menu or the editor and shows a short Undo notice. No tap cycle through Cancelled. |
| O-2 | On phones, the perspectives are one bottom bar with five icon tabs. |
| O-3 | "Reference" moves to More details as "Name or reference (optional)". It can be removed later without losing exported data. |
| O-4 | Templates may include ticked map areas, lines and points. Preparedness places and contacts are included only through per-item and Select all / Deselect all toggles in Resources. Template tasks may have an optional "Who to contact" list of contacts. |
| O-5 | Detailed offline maps cover all of Norway but are downloaded region by region. |
| O-6 | Contacts are typed in by hand. An address uses address search or a free-text label. |
| O-7 | Brønnøysundregistrene stays the build-time source of municipality website links. |

## Product decisions (handbook Part 0)

| ID | Rule |
| --- | --- |
| D-01 | Ordinary forms commit only on Save. Drafts are journalled locally for recovery. No record exists before the first Save. Direct manipulation (status square, reorder, map drag, colour, visibility) commits at once with Undo. |
| D-02 | Save feedback is inline and announced, never a blocking dialog. Failures stay visible with Retry. |
| D-03 | Task status follows O-1. The square shows all three looks. |
| D-04 | Stored `in_progress` is kept and shown as Not done with a "Started" tag. No data is rewritten. |
| D-05 | Lists have a stable order: manual `sortKey` when present, then creation time, then id. |
| D-06 | One location picker for every location field and for map search. The chosen address is stored. |
| D-07 | Offline maps are layered: the nationwide overview is always underneath; detail draws on top. |
| D-08 | The municipality catalogue is generated for all 357 municipalities, with only verified links. |
| D-09 | Overview has a "Useful sources" entry; Settings › About keeps its entry. The source dialog returns to its opener. |
| D-10 | Phones: bottom tab bar (O-2). Desktop: top tabs. |
| D-11 | A small component layer in `apps/web/src/ui/`, built inside work packages, not one large refactor. |
| D-12 | The ordinary task editor shows Title, Note, Status, Location and "Last changed … by Me". Everything else is in one "More details" disclosure with a summary line. |
| D-13 | Each change ships a journey test that would have caught the defect, and screenshots at 390 and 1280 px. |
| D-14 | Engineering target: WCAG 2.2 AA. |

## Navigation rules for child surfaces

| Rule | Meaning |
| --- | --- |
| N-1 | Every child surface remembers what opened it. |
| N-2 | Close, Cancel or Back returns to the parent, with focus on the opener. |
| N-3 | Escape or an outside click closes the whole transient stack back to the perspective. |
| N-4 | A successful Save in a repeatable form stays open, clears and focuses the first field. |
| N-5 | Closing with unsaved changes asks "Discard changes?" with Keep editing (default) and Discard. |
| N-6 | Nothing can be dismissed while a write is pending. |
| N-7 | Changing perspective closes child surfaces (after N-5) and clears the selection. |

## Components

Before adding a component or CSS rule, look here. If the concept exists, change that component.

| ID | Component | Where |
| --- | --- | --- |
| C-04 | Task status square and shared status vocabulary | `task-status.ts`, Plan rows |
| C-05 | Rows: the main button carries `data-item-row` for focus restoration | `ui/row-focus.ts` |
| C-10 | Persistent announcer (`announce`, `<Announcer/>`); notices never move focus | `ui/announce.tsx` |
| C-17 | One secondary Download menu in Overview | `App.tsx` Overview |
| — | Stable ordering: `compareItems`, `sortItems`, `upsertSorted` | `ordering.ts` |
| C-02 | Record form: Save-only editor with Close, Delete and Save in the head, inline status line | `ItemEditor.tsx` |
| C-03 | More details disclosure with a summary line; open state remembered per kind | `ItemEditor.tsx`, `ui/tokens.css` |
| — | Form drafts: journalled locally in the `drafts` table, never exported or synced; committed only by `commitItemForm` | `form-drafts.ts`, `repo.ts` |
| — | Discard prompt (N-5): alert dialog with Keep editing (default) and Discard | `App.tsx` |
| — | Design tokens and layout primitives (`gc-stack`, `gc-cluster`, `gc-field`) | `ui/tokens.css` |

The remaining inventory (Field, RecordForm, SortableList, LocationPicker, SearchCombobox, Sheet and
surface stack, MoreDetails, InfoTip, MetaLine, Tabs, map controls) is specified in handbook Part 3 and is
added here as each work package lands.

## Words

Use the [terminology register](../../research/ux-handbook-2026-12-03/registers/terminology.csv).
Task status is always Ikke gjort / Gjort / Avbrutt / Påbegynt (Not done / Done / Cancelled / Started).
Norwegian text says "uten nett", never "offline".

## Checks for every user-interface change

- Name the journeys affected (J-1 to J-10, handbook Part 2).
- Run the unit tests, the affected journey tests and `e2e/a11y/structure.spec.ts` (overflow,
  broken ARIA references, label collisions, label in name, axe screening).
- Look at the result at 390 and 1280 px in light and dark themes, and with the keyboard.
- Record base and head revisions, commands, outcomes and remaining limits in the pull request.
- Device, screen-reader and usability sessions need people. Prepare them; never report them as done
  unless a person ran them.
