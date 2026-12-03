# Part 2 — Information architecture and user journeys

## Is the current structure organised by user need?

Mostly yes at the top, mostly no underneath. [JDG] The five perspectives are activity-shaped (where, what, to do, now, my resources). The fragmentation is one level down:

| Concept | Where it appears today [SRC][OBS] | Problem |
| --- | --- | --- |
| Preparedness places and contacts | Plan (disclosure), Resources (open form), separate database | Same records, two entry points, two component instances with separate DB handles |
| Linking a task to a place | Plan › "Mine steder – egenberedskap" | A task property edited outside the task |
| Task status | Plan row square, editor select, map card select, two filters | Three controls, two vocabularies |
| Location search | Map search popover, preparedness form (pick mode) | One component, two modes, but notes, tasks and resources without map drawing cannot get a location at all except by coordinates |
| Official sources | Settings › About › Official sources | Operational information buried in app information |
| Coordinates | List › "Search with coordinates" disclosure, map search, editor buttons, preparedness form | Four entry points to an expert feature |
| Help | `HelpHint` "i" buttons, FAQ in Settings, inline paragraphs | Three help models |

## Proposed structure

Keep five perspectives. Give each a single job and move each record type's editing to one place.

```
Top bar:   [Workspace name ✎]                 [status ●] [☾] [Files ▾] [⚙]
Perspectives (phone: bottom tab bar · desktop: top tabs)
  Map        — where. Search, layers, draw, select. Selection card → editor sheet.
  List       — everything I have recorded, searchable and filterable. Opens the same editor.
  Plan       — tasks only: add, tick, reorder, templates. Opens the same editor.
  Overview   — what matters now: counts, outstanding tasks, past-date items, useful sources, download.
  Resources  — my things, places and contacts: search, add, show on map, copy.
Files ▾      — Import, Export, Backup and restore, Deleted items, Exercise workspace
Settings ⚙   — Language, Appearance, Help (FAQ), About (version, text, sources link)
```

Moves (all keep data and capability):

1. Preparedness places and contacts → **Resources** only (list first, Add opens a sheet). Plan no longer shows the preparedness form. [Fix for 314/315]
2. Task ↔ place link → the task editor's **Location** field ("At a saved place…" is one of its options). The "Mine steder" disclosure is removed after the field exists.
3. "Create with coordinates" in List → **Add ▾** menu on List ("Point from coordinates", "Line or area from coordinates") so List has one Add entry, mirroring the map's Add menu.
4. Official sources → **Overview › Useful sources** (compact list of links + "Save a note from a source"), and still reachable from Settings › About. [D-09]
5. Templates → Plan's **Add ▾** menu ("From a template…", "Save selected as template…").

## Navigation rules for child workflows

These rules are the contract every dialog, sheet and popover must implement. They come from the owner's rules for the source dialog [DOC] generalised to the whole app, and the WAI-ARIA APG dialog pattern [STD].

| Rule | Meaning |
| --- | --- |
| N-1 Parent memory | Every child surface records its opener (`returnTo`: element ref + surface id). |
| N-2 Explicit Close/Cancel/Back | Returns to the parent surface, focus on the element that opened the child. |
| N-3 Escape and outside click | Dismiss the *whole* transient stack (popover → dialog → popover) back to the underlying perspective, focus on the perspective's main heading or the map. Exception: a surface with unsaved changes asks first (N-5). |
| N-4 Successful Save in a repeatable form | Stays open, clears for the next entry, focus to the first field, status announced (source notes, contacts). |
| N-5 Dirty guard | Close, Escape, outside click, perspective switch or browser back with unsaved changes → small confirm: "Discard changes?" with **Keep editing** (default focus) and **Discard**. |
| N-6 In-flight write | No dismissal of any kind while a write is pending; the control shows busy; the dismissal is re-tried automatically after the write settles. |
| N-7 Perspective change | Closes child surfaces (after N-5) and resets selection, as now. |

Implementation: one `useSurfaceStack()` hook (Part 3, component C-11) instead of ad-hoc `sourceReturnToSettings`, `sourceBackdropDown`, `restoreGeometryFocus` refs in `App.tsx`.

## Journeys

Each row specifies entry, steps, confirmation, repetition, cancellation, return and focus. "Today" is the candidate; "Target" is after the work packages.

### J-1 Create a task, edit, save, continue planning

| Step | Target behaviour | Focus |
| --- | --- | --- |
| Plan › Add task | Opens editor sheet in *create* mode. No record exists. | Title field |
| Type title, note | Draft only, journalled locally after 500 ms idle | — |
| Save | One `create` op with all fields. Sheet closes, new row appears at the top of "Not done" (or at the end in manual order), briefly highlighted. Inline status "Task added" announced. | New row's status square |
| Add another quickly | Plan's Add button stays where it was | — |
| Cancel with text typed | N-5 confirm | Keep editing |
| Cancel with nothing typed | Closes, nothing written | Add task button |

Today: record created at Add, autosaved, modal OK after Save (301, 307).

### J-2 Change task status repeatedly without opening the editor

Tap the square: Not done → Done (green tick, row tinted). Tap again → Not done. Row menu (⋯) › "Cancel task" → Cancelled (orange ✕, title struck through, row tinted orange). Tap square on a cancelled row → Not done. Each change commits immediately, announces "‘Check water’ marked done", and offers Undo in the notice for 10 s. Focus stays on the square. Keyboard: Space/Enter toggles; Shift+F10 or the ⋯ button opens the row menu.

### J-3 Reorder a list

Drag by the handle (⠿) on desktop or touch-and-hold on the handle on touch. Drop indicator line between rows; list auto-scrolls near edges. Escape cancels. Keyboard and screen reader: React Aria drag mode (Enter on handle → arrow keys → Enter) or row menu › Move up / Move down / Move to top. Persisted immediately as a `sortKey` patch; announced "Moved ‘X’ to position 3 of 8". Disabled (handle hidden, explanation in sort menu) when the list is filtered or sorted by something other than "My order".

### J-4 Create a preparedness meeting place from an ordinary address

Resources › Add › Place → sheet: Name, Location (`LocationPicker`), Note → type "Storgata 1 Lill" → suggestions show address, postcode, municipality → choose → summary "Storgata 1, 2000 Lillestrøm · chosen from address search" with a small map preview (offline map only) and "Adjust on map" → Save. Row shows the name and address. Offline: search field says "Address search needs a connection" with "Pick on map" and "Enter coordinates" still available.

### J-5 Select items and save them as a reusable template

Plan › Add ▾ › Save as template… → rows show checkboxes (selection mode, header shows "3 selected", Cancel) → Next → template sheet: name, the selected entries as editable rows (title, note), "Include map location" checkbox per entry where available, reorder → Save template. Private contacts and preparedness records cannot be selected. Statuses, references and history are not copied.

### J-6 Official sources: find municipal information, record two notes, return

Overview › Useful sources (or Settings › About › Official sources) → dialog → "Your municipality" combobox → type "Guov" → "Guovdageaidnu – Kautokeino (Finnmark)" → links: municipality website (from register) → open link (new tab) → back → "Save a note from a source": source preselected to that municipality, title, note → Save → stays open, cleared, focus in Title → second note → Save → Close → returns to whichever opened it (Overview, or Settings with About expanded), focus on the button that opened it.

### J-7 Draw and style an area while continuing to use the map

Map › Add › Area → tap points → Finish → area committed (direct manipulation, as today) → selection card with colour swatches inline (commit immediately, undo available) → Done → map free, area visible. Editing title/note: card › Edit → editor sheet (D-01 rules).

### J-8 Find an item and show it on the map

List › search "vann" → row › map icon "Show on map" → Map perspective, item selected, card open, camera fitted, focus on card heading. Back to List via the tab returns to the same scroll position and search text (preserve list state per perspective).

### J-9 Work offline outside the detailed map region

Offline, Map shows the nationwide overview everywhere and detail where installed. Zooming beyond overview detail in an area without detail shows the pill "Less detail here offline". Search field explains it needs a connection. Drawing and editing work. Nothing is sent.

### J-10 Recover an interrupted edit without committing it

Edit a note, close the tab without Save. Reopen → the List row shows "Unsaved changes" tag; opening the item shows a banner "You have unsaved changes from 14:02 — Restore · Discard". Restore puts them into the form as a draft (not saved). Discard removes the journal entry. Nothing reaches the item store or outbox until Save.

## Journey diagram (task create and edit)

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> CreateDraft: Add task
    Closed --> EditClean: Open existing
    CreateDraft --> CreateDraft: type (journal after idle)
    EditClean --> EditDirty: change a field
    EditDirty --> EditClean: change back to stored value
    CreateDraft --> Saving: Save (valid)
    EditDirty --> Saving: Save (valid)
    Saving --> Closed: write acknowledged (create) / stays open (edit, per journey)
    Saving --> SaveFailed: write rejected
    SaveFailed --> Saving: Retry
    SaveFailed --> EditDirty: keep editing
    CreateDraft --> ConfirmDiscard: Close/Esc/switch with content
    EditDirty --> ConfirmDiscard: Close/Esc/switch
    ConfirmDiscard --> CreateDraft: Keep editing
    ConfirmDiscard --> EditDirty: Keep editing
    ConfirmDiscard --> Closed: Discard (journal cleared)
    CreateDraft --> Closed: Close with no content
    EditClean --> Closed: Close
```

---

# Part 3 — Green Core design system

## Why equivalent controls look and behave differently

1. **Three sources of styling for one control.** A button can be a native `<button>` (PreparednessPanel, SourceDirectory, CopyContent, HelpHint), a React Aria `Button` (App, ActivityTemplates), or a `summary`. Each receives styles from different selectors (`button, .react-aria-Button` at line 11, again at line 126, then component-scoped overrides). [SRC]
2. **Append-only CSS.** Corrections were appended as new rules near the feature, so a later rule wins by order. `.perspectives button` appears in six rule blocks; seven radii and ten gap values exist. [SRC]
3. **No layout primitives.** Spacing between siblings is set per container (`.row-buttons`, `.item-filters`, `.plan-tools`…), so a new container starts with no spacing (the flush "Legg til ressurs" button, 314). [OBS]
4. **Labels are written inline in many ways**: `<label>text<select/></label>`, React Aria `<Label>`, `<label htmlFor>`, `HelpHint` wrapping a label. Wrapping and alignment rules therefore differ. [SRC]

The fix is a thin set of components that own their markup and CSS, plus tokens they read. Not a new framework.

## Cost comparison

| Option | Cost | Benefit | Verdict |
| --- | --- | --- | --- |
| Keep patching | Low per change, high cumulative | None structural | Rejected: produced the current state |
| Consolidate on existing React Aria Components + own tokens (recommended) | Moderate, incremental, no new dependency | Accessible primitives already qualified; one place per component | **Adopt** |
| Adopt Digdir Designsystemet React components | New dependency, Norwegian public-sector visual identity, would restyle everything | Strong Norwegian accessibility practice | Use as *reference* for patterns and wording, not as a dependency [JDG] |
| Radix, MUI, Chakra | New dependency and second interaction model beside React Aria | None that React Aria lacks here | Rejected |

## Design tokens

Put all tokens in `apps/web/src/ui/tokens.css`, imported first. Component CSS may use only tokens (enforced by a stylelint rule `color-no-hex` outside `tokens.css`, and a custom check that `border-radius`, `gap`, `padding` values are `var(--…)`).

```css
/* tokens.css — Green Core design tokens. Light theme is the default. */
:root {
  /* Colour: semantic roles. Values from the existing palette where one exists. */
  --color-bg: #ffffff;            --color-surface: #ffffff;   --color-surface-raised: #ffffff;
  --color-fg: #1b1f23;            --color-fg-muted: #57606a;  /* 6.39:1 on white */
  --color-border: #d0d7de;        /* decorative only */
  --color-control-border: #6e7781;/* ≥3:1 for inputs (SC 1.4.11) */
  --color-accent: #185eae;        --color-on-accent: #ffffff; /* 6.46:1 */
  --color-danger: #b42318;        --color-focus: #0969da;     --color-hover: #eef2f5;
  --color-link: #174d87;
  --status-done-bg: #e9f6ec;      --status-done-border: #4b8460;   --status-done-mark: #17643a;
  --status-cancel-bg: #fff2e1;    --status-cancel-border: #aa6a24; --status-cancel-mark: #9b4f00;
  --status-started-border: #5079aa;

  /* Type: 4 roles only. */
  --font-body: 1rem/1.5 system-ui, sans-serif;
  --text-page: 1.5rem;  --text-section: 1.125rem;  --text-body: 1rem;  --text-meta: .875rem;
  --weight-regular: 400; --weight-strong: 600;
  --measure: 65ch;      /* max line length for prose */

  /* Space: 4px base, 6 steps. Nothing else. */
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px;

  /* Shape */
  --radius-control: 8px;  --radius-surface: 12px;  --radius-pill: 999px;
  --target: 44px;         /* project minimum; WCAG 2.5.8 minimum is 24px */
  --focus-ring: 2px solid var(--color-focus); --focus-offset: 2px;

  /* Elevation and motion */
  --shadow-raised: 0 2px 8px rgb(0 0 0 / .16);
  --duration: 150ms;
}
:root[data-theme="dark"] {
  --color-bg: #171e25; --color-surface: #1d252e; --color-surface-raised: #24303b;
  --color-fg: #e6edf3; --color-fg-muted: #b0bdc8; --color-border: #3a4652; --color-control-border: #8898a8;
  --color-accent: #2464ad; --color-on-accent: #ffffff; --color-danger: #ffaba2; --color-focus: #82bfff;
  --color-hover: #344352; --color-link: #9ecbff;
  --status-done-bg: #1b392b; --status-done-border: #75b991; --status-done-mark: #86d8a6;
  --status-cancel-bg: #402d1a; --status-cancel-border: #d29b57; --status-cancel-mark: #ffbc73;
  --status-started-border: #88afd8;
}
@media (prefers-reduced-motion: reduce) { :root { --duration: 0ms; } }
```

Values above are taken from the existing `styles.css` palette [SRC] except `--color-surface*` in dark mode and `--color-border` dark, which are proposals [JDG]. Every pair must be verified with the contrast test in Part 11 before merge. Ratios I computed from the existing values (WCAG relative luminance formula):

| Pair | Ratio | Requirement |
| --- | --- | --- |
| muted text #57606a on white | 6.39:1 | 4.5:1 text ✓ |
| white on accent #185eae | 6.46:1 | 4.5:1 ✓ |
| control border #6e7781 on white | 4.55:1 | 3:1 non-text ✓ |
| done border #4b8460 on done tint #e9f6ec | 3.95:1 | 3:1 ✓ |
| cancel border #aa6a24 on cancel tint #fff2e1 | 3.97:1 | 3:1 ✓ |
| dark: muted #b0bdc8 on #171e25 | 8.78:1 | ✓ |
| dark: accent fill #2464ad against page #171e25 | **2.8:1** | Acceptable for a button identified by its 6.0:1 label, but a selected tab whose *only* cue is the fill fails 3:1 (SC 1.4.11). Add an underline or border on the selected tab in dark mode. |

**Rules:** blue (`--color-accent`) only for the single primary action of a surface and for the selected tab; status colours only for task status; map authored colours are user data and never themed.

## Layout primitives

Two tiny components remove most spacing defects:

```tsx
// ui/Stack.tsx — vertical rhythm. Children never set their own outer margin.
export function Stack({ gap = 3, as: Tag = "div", className = "", ...rest }:
  { gap?: 1|2|3|4|5|6; as?: keyof JSX.IntrinsicElements } & React.HTMLAttributes<HTMLElement>) {
  return <Tag className={`gc-stack ${className}`} style={{ "--stack-gap": `var(--space-${gap})` } as React.CSSProperties} {...rest} />;
}
// ui/Cluster.tsx — horizontal group that wraps (buttons, chips).
export function Cluster({ gap = 2, align = "center", ...rest }: { gap?: 1|2|3|4; align?: "start"|"center"|"end" } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className="gc-cluster" style={{ "--cluster-gap": `var(--space-${gap})`, alignItems: align } as React.CSSProperties} {...rest} />;
}
```
```css
.gc-stack   { display: flex; flex-direction: column; gap: var(--stack-gap); }
.gc-cluster { display: flex; flex-wrap: wrap; gap: var(--cluster-gap); }
.gc-stack > *, .gc-cluster > * { margin: 0; }
```

## Component inventory and contracts

"Today" lists every current implementation so agents do not create another. Each contract gives purpose, anatomy, semantics, states, keyboard/touch, tokens, anti-patterns and acceptance. Reference implementations are **untested proposals** unless marked otherwise.

| ID | Component | Today (to consolidate) | Disposition |
| --- | --- | --- | --- |
| C-01 | `Button` (primary, secondary, quiet, danger) | RAC `Button`, native `button`, `.primary/.ghost/.danger` classes | Consolidate |
| C-02 | `Field` (label, control, description, error) | inline `<label>` wrappers, RAC `TextField`, `htmlFor` labels | Consolidate |
| C-03 | `RecordForm` + `useRecordForm` | `DraftField` × 6 in editor, local state in Preparedness, SourceDirectory, WorkspaceName | Replace (Part 4) |
| C-04 | `TaskStatusToggle` | `.task-status-toggle` in Plan; `<select>` in editor and map card | Replace |
| C-05 | `ItemRow` / `TaskRow` | `.row`, `.task-row`, `.map-link-row`, `.library-resource-row`, `.brief-item` | Consolidate |
| C-06 | `SortableList` | none | New (React Aria GridList + DnD) |
| C-07 | `LocationPicker` | `LocationSearch` (2 modes), `PointCoordinatesDialog`, preparedness coordinate inputs | Consolidate |
| C-08 | `SearchCombobox` (local catalogue) | municipality input + button list; shelter search | Consolidate |
| C-09 | `CopyButton` | `CopyContent` | Keep, change feedback to announcer |
| C-10 | `Notice` + `useAnnounce` | `.toast`, many `role=status` paragraphs | Consolidate |
| C-11 | `Sheet`, `Dialog`, `useSurfaceStack` | `.sheet` regions, native `<dialog>` × 6, RAC Popover dialogs | Consolidate |
| C-12 | `Disclosure` / `MoreDetails` | `<details>` with varied styling, advanced-task icon button | Consolidate |
| C-13 | `InfoTip` | `HelpHint` | Keep, restrict placement |
| C-14 | `MetaLine` | `dl.task-edit-meta`, provenance paragraphs | Consolidate |
| C-15 | `Tabs` (perspectives) | `nav.perspectives` with `aria-pressed` buttons | Replace |
| C-16 | `MapControl` set | `.map-switch-button`, `.map-reset`, `.fab`, MapLibre zoom | Consolidate |
| C-17 | `DownloadMenu` | three `.brief-export-button` | Replace |

### C-01 Button

- **Purpose:** trigger an action. Links navigate; buttons act.
- **Anatomy:** optional leading icon (20 px, `aria-hidden`), label text. Icon-only buttons need `aria-label` *and* a tooltip with the same text.
- **Semantics:** RAC `Button` only (gives press events across mouse, touch, keyboard). Never `div` with onClick. Never native `<button>` in new code (one model).
- **Variants:** `primary` (one per surface), `secondary` (default, 1 px control border), `quiet` (no border, for toolbars), `danger` (text colour danger, never next to primary without a gap of `--space-5` or a separator).
- **States:** hover (`--color-hover`), pressed, focus-visible (focus ring), disabled (`aria-disabled` via RAC; opacity .5; *keep focusable* when the reason matters and show the reason), busy (spinner + label "Saving…", `isPending`).
- **Size:** min block and inline size `--target`; padding `0 var(--space-4)`; radius `--radius-control`.
- **Anti-patterns:** three primary buttons in a row (Overview today); Delete adjacent to Save in a header (editor today).
- **Acceptance:** every button ≥ 44 × 44 CSS px; accessible name contains visible text (2.5.3); focus ring contrast ≥ 3:1 in both themes.

### C-02 Field

```tsx
// ui/Field.tsx — every form control goes through this so label, help and error are consistent.
export function Field({ label, description, error, help, children }: {
  label: string; description?: string; error?: string; help?: { title: string; text: string }; children: React.ReactElement;
}) {
  const id = useId();
  const control = React.cloneElement(children, {
    id, "aria-describedby": [description && `${id}-d`, error && `${id}-e`].filter(Boolean).join(" ") || undefined,
    "aria-invalid": error ? true : undefined,
  });
  return <div className="gc-field">
    <div className="gc-field-label"><label htmlFor={id}>{label}</label>{help && <InfoTip label={help.title} text={help.text} />}</div>
    {description && <p id={`${id}-d`} className="gc-field-desc">{description}</p>}
    {control}
    {error && <p id={`${id}-e`} className="gc-field-error">{error}</p>}
  </div>;
}
```
```css
.gc-field { display: grid; gap: var(--space-1); }
.gc-field-label { display: flex; align-items: center; gap: var(--space-1); min-block-size: var(--target); }
.gc-field-label label { font-weight: var(--weight-strong); overflow-wrap: anywhere; }
.gc-field input, .gc-field select, .gc-field textarea { inline-size: 100%; min-block-size: var(--target);
  border: 1px solid var(--color-control-border); border-radius: var(--radius-control); padding: 0 var(--space-3); }
.gc-field-desc { color: var(--color-fg-muted); font-size: var(--text-meta); max-inline-size: var(--measure); }
.gc-field-error { color: var(--color-danger); }
```

- Label always **above** the control (never side-by-side on phones; side-by-side causes the collisions owners reported). Help icon sits on the label line, never alone.
- Errors: identify the field and say how to fix it (SC 3.3.1, 3.3.3). On Save with errors: focus the first invalid field and announce "2 fields need attention".
- Native `<select>` is allowed for short fixed lists (language, theme); use C-08 for anything searchable.
- Date/time: native `datetime-local` stays, but labels say *local time* and conversion to UTC happens in code (Part 4); "(UTC)" in labels is removed.

### C-03 RecordForm

Specified in Part 4.

### C-04 TaskStatusToggle

- **Purpose:** show a task's status and toggle Not done ↔ Done in one action.
- **Anatomy:** 28 px visual square inside a 44 px hit area; mark: none (Not done), ✓ (Done), ✕ (Cancelled), small dot (Started). Row tint and border follow the state. Text status is visible in the row for Done/Cancelled/Started ("Done", "Cancelled", "Started") so colour is never the only cue (SC 1.4.1).
- **Semantics:** RAC `Button`, `aria-label` = action + task: "Mark ‘Check water’ as done" / "Mark ‘Check water’ as not done" / "Reopen ‘Check water’". Not `role=checkbox`, because a checkbox cannot honestly represent Cancelled, and `aria-checked="mixed"` means partial selection, not cancellation [STD: APG checkbox].
- **Transitions:** open → done; done → open; in_progress → done; cancelled → open. Cancel only via row menu or editor.
- **Feedback:** optimistic visual change *only after* the transaction resolves (keep current behaviour: it waits for the write, which is fast locally); on failure revert and show persistent error with Retry. Announce via `useAnnounce`. Notice with Undo for 10 s.
- **Acceptance:** Part 11 test "Incorrect task-state feedback".

### C-05 TaskRow / ItemRow

```
┌──────────────────────────────────────────────────────────────┐
│ ⠿  [✓]  Check water storage                      Done   ⋯   │
│         Storgata 1 · due 5 Dec                               │
└──────────────────────────────────────────────────────────────┘
  │    │    └ title: primary text, opens editor (whole text area is the button)
  │    └ status toggle (C-04)
  └ drag handle (only in "My order")          row menu: Edit, Show on map, Cancel task, Move up, Move down, Delete
```
- Semantics: rows are items of a React Aria `GridList` (C-06), so arrow keys move between rows and Tab moves within a row. The title button's accessible name is the title; secondary line is `aria-describedby`.
- Long titles wrap (no truncation in Plan; two-line clamp in List with full text in the accessible name).
- Map shortcut is in the row menu and as an icon button only when the item has geometry.

### C-06 SortableList

React Aria `GridList` with `useDragAndDrop` [STD: React Aria docs]. Already in the dependency `react-aria-components@1.22.1`; verify the DnD API is exported at that version before starting (it has been available since 1.0). Mouse, touch, keyboard and screen-reader dragging are supported by the library; keyboard drag is Enter → arrows → Enter, Escape cancels [STD].

```tsx
// features/plan/SortableTaskList.tsx — reference implementation (untested proposal)
import { GridList, GridListItem, useDragAndDrop, Button } from "react-aria-components";
import { keyBetween } from "../../ordering.ts"; // see Part 5

export function SortableTaskList({ tasks, manual, onMove }: {
  tasks: LocalItem[]; manual: boolean;
  onMove: (id: string, sortKey: string) => Promise<void>;
}) {
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: keys => [...keys].map(k => ({ "text/plain": tasks.find(t => t.id === k)?.title ?? "" })),
    onReorder: async e => {
      const [moved] = [...e.keys] as string[];           // single-item moves only
      const target = tasks.findIndex(t => t.id === e.target.key);
      const before = e.target.dropPosition === "before";
      const prev = tasks[before ? target - 1 : target], next = tasks[before ? target : target + 1];
      await onMove(moved!, keyBetween(prev?.sortKey ?? null, next?.sortKey ?? null));
    },
  });
  return <GridList aria-label={t.plan} items={tasks} dragAndDropHooks={manual ? dragAndDropHooks : undefined}>
    {task => <GridListItem id={task.id} textValue={task.title || t.untitled("task")}>
      {manual && <Button slot="drag" aria-label={t.reorderHandle(task.title)}>⠿</Button>}
      <TaskRow task={task} />
    </GridListItem>}
  </GridList>;
}
```

Anti-patterns: native HTML5 drag-and-drop (no touch, no keyboard); drag without the Move up/down alternative (SC 2.5.7 Dragging Movements requires a single-pointer alternative).

### C-07 LocationPicker

Specified in Part 6.

### C-08 SearchCombobox (local data)

RAC `ComboBox` with `allowsCustomValue={false}`, `menuTrigger="input"`, items filtered locally with a folding comparator (case, diacritics: æ→ae, ø→o, å→a, á→a, č→c, đ→d, ŋ→n, š→s, ŧ→t, ž→z). Empty or unmatched input shows no list (owner rule) and a quiet "No municipality matches ‘xyz’" status only after 3+ characters. Each option's text includes the disambiguator ("Våler (Innlandet)", "Våler (Østfold)"). Selecting commits immediately (it's a choice, not a form).

### C-09 CopyButton

Keep `CopyContent`'s explicit, user-initiated `navigator.clipboard.writeText` (no clipboard reads) [SRC]. Changes: feedback through `useAnnounce` and an icon swap to ✓ for 2.5 s; failure falls back to selecting the text in a read-only field with "Press Ctrl+C / long-press to copy" (insecure contexts and some iOS states). Place only on read-only displays. For complete records, "Copy details" produces plain text in a stable order: Name, Address, Phone, Email, Note.

Native actions: phone numbers render as `tel:` links and emails as `mailto:` links (no automatic dialling or sending; the OS asks). Web Share (`navigator.share`) is offered as "Share…" only when `navigator.canShare?.({ text })` is true and only from a user gesture; it hands text to the OS share sheet and Green Core transmits nothing itself.

### C-10 Notice and announcer

```tsx
// ui/announce.tsx — one persistent polite live region and one assertive region, mounted once in App.
const AnnounceCtx = createContext<(msg: string, urgent?: boolean) => void>(() => {});
export function AnnounceProvider({ children }: { children: React.ReactNode }) {
  const [polite, setPolite] = useState(""); const [urgent, setUrgent] = useState("");
  const say = useCallback((msg: string, isUrgent = false) => {
    const set = isUrgent ? setUrgent : setPolite;
    set(""); requestAnimationFrame(() => set(msg)); // re-announce identical messages
  }, []);
  return <AnnounceCtx.Provider value={say}>{children}
    <div className="visually-hidden" role="status" aria-live="polite">{polite}</div>
    <div className="visually-hidden" role="alert" aria-live="assertive">{urgent}</div>
  </AnnounceCtx.Provider>;
}
export const useAnnounce = () => useContext(AnnounceCtx);
```

Visible notices: success notices may auto-hide after 10 s but pause while hovered or focused; notices with an action (Undo) stay ≥ 10 s; errors never auto-hide. Notices never move focus.

### C-11 Sheet, Dialog and the surface stack

- **Sheet**: the editor and selection card. Phone: bottom sheet, full height for the editor; desktop: side panel that *does not cover* the list it edits (today the panel overlaps the Plan list at 1280 px, `d-task-editor.png`). Use a two-column layout ≥ 1024 px: list left, editor right.
- **Dialog**: RAC `Modal` + `Dialog` (replaces native `<dialog>` so focus containment, `aria-labelledby` and dismissal are uniform). Heading is the label; initial focus on the first field or, for informational dialogs, the heading.
- **useSurfaceStack**: implements N-1 to N-7. API: `open(surfaceId, { returnTo })`, `close(surfaceId, reason: "explicit"|"escape"|"outside"|"saved")`, `guard(surfaceId, isDirty, isBusy)`.

### C-12 MoreDetails

A single `Disclosure` labelled "More details" (Norwegian "Flere detaljer") with a summary line listing filled advanced fields ("Due 5 Dec · High priority · 2 prerequisites"). Remembers open/closed per form type in `localStorage` (try/catch). Replaces the unlabeled sliders icon button and `hidden` attributes.

### C-13 InfoTip

`HelpHint` stays (its positioning and dismissal work [SRC]) with two rules: it must be inside a `Field` label line or a heading line, never alone; and its text is at most two sentences. Anything longer belongs in Settings › Help.

### C-14 MetaLine

"Last changed 3 Dec 2026, 16:40 by Me" as one muted line, `<time datetime>`. If a manual reference/name exists: "… by Me · Reference: Ola N." Created time and provenance live in More details.

### C-15 Tabs (perspectives)

Use RAC `Tabs` semantics (`tablist`/`tab`, `aria-selected`) instead of `aria-pressed` buttons; the panels are the perspective sections. Phone (< 640 px): fixed bottom bar, 5 × 20% width, 24 px icon + 12–13 px label, safe-area padding. Desktop: top row, icon + label. Labels: Kart, Liste, Plan, Oversikt, Ressurser / Map, List, Plan, Overview, Resources.

### C-16 Map controls

One vertical control column (top right): Zoom in, Zoom out, Reset view (home), My map (layers icon, opens the map sheet). Top left: search field (C-07 in map mode). Bottom right: Add. Coverage pill (bottom centre, above Add): appears only when relevant. All 44 px; focus visible; accessible name = visible label or tooltip text.

### C-17 DownloadMenu

One secondary button "Download ▾" with three menu items: "Overview as text (.txt)", "Overview as web page (.html)", "Overview with map (.html)". Busy state on the button; result announced.
