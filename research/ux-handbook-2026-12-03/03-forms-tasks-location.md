# Part 4 — Form editing, drafts, saving and recovery

## The states a piece of information can be in

Users need to be able to tell these apart, and the code needs one representation of each. [JDG]

| State | Where it lives | Visible as | Exported / synced? |
| --- | --- | --- | --- |
| **Working draft** | React state of the open form | The form itself; Save enabled | No |
| **Recoverable draft** | `drafts` table (IndexedDB), one row per record being edited | "Unsaved changes" tag on the row; restore banner in the form | No |
| **Committed record** | `items` (+ outbox op in the same transaction) | Normal row; "Last changed …" | Yes |
| **Immediate action** | committed directly (status, reorder, colour, visibility, map geometry drag) | Change + notice with Undo | Yes (visibility: no, it is session-only today) |
| **Committed, not yet synced** | `items.syncState = "pending"` + outbox | Nothing in personal mode; in shared mode a quiet "Not sent yet" | Yes when sync runs |
| **Failed or partial** | Form keeps the draft; outbox/recovery ledger for sync failures | Persistent error at the Save button with Retry; recovery panel for sync conflicts | No (until committed) |

Today the first three are blurred because each field writes itself. [SRC]

## Why not "just turn off the timers"

Turning off the `DraftField` timers alone would leave: the blank record created at Add (301); per-field `flush()` calls on unmount and `pagehide` that still commit; six separate field writes for one Save (six outbox `patch` ops instead of one, and partial commits if one fails); and the journal keyed per field rather than per record. The brief explicitly rejects that shortcut, and I agree. [DOC][JDG]

## Target design

### Data

Add a local-only table to `GreenCoreDB` (version 4). It is never exported, never synced and never included in the personal archive.

```ts
// local-db.ts — version 4: per-record form drafts. Local only. Never exported or synced.
export type FormDraft = {
  key: string;                 // `${workspaceId}:${recordId}` or `${workspaceId}:new:${draftId}`
  workspaceId: string;
  recordId: string | null;     // null while creating
  kind: ItemFields["kind"];
  baseUpdatedAt: string | null;// updatedAt of the record when editing began (stale detection)
  fields: Partial<ItemFields>; // only fields the user changed
  savedAt: string;             // when the draft was journalled
  tabId: string;               // which tab owns it (multi-tab detection)
};
this.version(4).stores({ drafts: "key, workspaceId, recordId" });
```

Exercise mode uses its own database already, so drafts are isolated automatically. [SRC]

### Commit

One function writes everything in one transaction, reusing the existing patch path so the outbox and conflict semantics do not change.

```ts
// repo.ts — commit a whole form at once. One item write + one outbox op.
export async function commitItemForm(db: GreenCoreDB, input: {
  workspaceId: string; actor: string;
  recordId: string | null;            // null = create
  kind: ItemFields["kind"];
  changed: Partial<ItemFields>;
  baseUpdatedAt: string | null;
  draftKey: string;
}): Promise<LocalItem> {
  return db.transaction("rw", db.items, db.outbox, db.meta, db.drafts, async () => {
    let saved: LocalItem;
    if (input.recordId === null) {
      // Create with all fields in ONE create op (no blank record first).
      const fields = ItemFieldsSchema.parse({ ...newItemFields(input.kind, input.changed.geometry ?? null), ...input.changed });
      saved = await writeNewItemWithFields(db, input.workspaceId, input.actor, fields);
    } else {
      const current = await db.items.get(input.recordId);
      if (!current || current.deleted) throw new FormError("gone");
      if (input.baseUpdatedAt && current.updatedAt !== input.baseUpdatedAt) {
        // Someone (another tab, an import, a restore) changed it. Do not overwrite silently.
        const clash = Object.keys(input.changed).filter(f => changedSince(current, input.baseUpdatedAt!, f));
        if (clash.length) throw new FormError("stale", clash);
      }
      saved = await patchItem(db, input.recordId, input.actor, input.changed); // existing single-op patch
    }
    await db.drafts.delete(input.draftKey);
    return saved;
  });
}
```

`writeNewItemWithFields` is a small generalisation of the existing `writeNewItem` that accepts complete fields. `changedSince` needs field-level timestamps that the local item does not keep today; the first version may treat *any* `updatedAt` change as a clash and show both values (simpler, slightly more prompts). [INF]

### Form hook

```ts
// features/forms/useRecordForm.ts — the only way ordinary forms edit records.
export function useRecordForm<K extends keyof ItemFields>(opts: {
  db: GreenCoreDB; workspaceId: string; record: LocalItem | null; kind: ItemFields["kind"];
  fields: readonly K[];                    // which fields this form edits
  validate?: (v: Pick<ItemFields, K>) => Partial<Record<K, string>>;
}) {
  const initial = pick(opts.record ?? newItemFields(opts.kind, null), opts.fields);
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState<"clean"|"dirty"|"saving"|"saved"|"failed"|"stale">("clean");
  const changed = diff(initial, values);   // only changed fields are written
  const dirty = Object.keys(changed).length > 0;
  const draftKey = useMemo(() => opts.record ? `${opts.workspaceId}:${opts.record.id}` : `${opts.workspaceId}:new:${crypto.randomUUID()}`, [opts.record?.id]);

  // Journal (not commit) after 500 ms idle and on pagehide/visibility hidden. Never writes items/outbox.
  useDebouncedEffect(() => { if (dirty) void journalDraft(opts.db, draftKey, opts, changed); else void opts.db.drafts.delete(draftKey); }, [values], 500);
  usePageHide(() => { if (dirty) void journalDraft(opts.db, draftKey, opts, changed); });

  const save = async () => {
    const errors = opts.validate?.(values) ?? {};
    if (Object.keys(errors).length) { setStatus("dirty"); return { ok: false as const, errors }; }
    if (!dirty && opts.record) return { ok: true as const, record: opts.record };
    setStatus("saving");
    try {
      const record = await commitItemForm(opts.db, { workspaceId: opts.workspaceId, actor: ACTOR, recordId: opts.record?.id ?? null,
        kind: opts.kind, changed, baseUpdatedAt: opts.record?.updatedAt ?? null, draftKey });
      setStatus("saved"); return { ok: true as const, record };
    } catch (e) { setStatus(e instanceof FormError && e.reason === "stale" ? "stale" : "failed"); return { ok: false as const }; }
  };
  const discard = async () => { setValues(initial); setStatus("clean"); await opts.db.drafts.delete(draftKey); };
  return { values, set: (k: K, v: ItemFields[K]) => { setValues(x => ({ ...x, [k]: v })); setStatus("dirty"); }, dirty, status, save, discard };
}
```

### Rules

1. **No record before Save.** Add opens the form in create mode. Close with nothing typed writes nothing and leaves no draft.
2. **Save writes once.** One `create` or one `patch` op. If validation fails, nothing is written; the first invalid field gets focus.
3. **Feedback is inline** (D-02): Save button shows "Saving…" then the form shows "Saved" in a status line for 3 s, announced politely; on failure "Not saved. Your changes are still here." + Retry, announced assertively.
4. **After Save:** create → close and focus the new row; edit from a list → close and focus the row; edit from the map card → return to the card (selection kept). Repeatable forms (source notes, contacts in sequence) stay open (N-4).
5. **Leaving a dirty form** triggers N-5. Browser unload with a dirty form: the draft is journalled; additionally set `beforeunload` only while dirty so the browser's own prompt appears (allowed and expected for unsaved forms).
6. **Recovery:** on load, drafts for existing records show an "Unsaved changes" tag in lists; opening the record shows "You have unsaved changes from 14:02. Restore · Discard". Drafts for new records appear in the Plan/List under "Unsaved new items" until restored or discarded. Recovery never commits on its own.
7. **Multiple tabs:** the draft row stores `tabId`. If another tab owns a fresher draft for the same record, show "This item is being edited in another tab" and offer "Edit here anyway" (takes over). Commit-time stale detection (above) is the real protection. Use the existing `storage` event approach or a `BroadcastChannel("gc-drafts")` to refresh.
8. **Exports, archive and sync read only `items`**, so drafts are excluded by construction. Add a test (Part 11) so this stays true.
9. **Deletion** stays an immediate action with Undo (10 s notice) and Deleted Items for durable recovery. Deleting a record also deletes its draft.
10. **Offline** changes nothing: all of this is local.
11. **Future shared workspaces:** the commit is still one op with `baseVersion`; the server's field-level conflict rule applies unchanged. A rejected/conflicting op uses the existing recovery ledger. The form never shows "Saved" for a shared record until the local commit succeeds; it shows "Not sent yet" separately when pending.

### State diagram — record lifecycle

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Draft: Add (nothing stored)
    Draft --> Journalled: idle 500 ms / pagehide
    Journalled --> Draft: keep typing
    Draft --> Committed: Save ok (one op)
    Journalled --> Committed: Save ok
    Draft --> [*]: Discard / close empty
    Journalled --> [*]: Discard
    Journalled --> Restorable: tab closed / crash
    Restorable --> Draft: Restore (still not committed)
    Restorable --> [*]: Discard
    Committed --> Draft: Edit (base = stored)
    Committed --> Pending: shared workspace, op queued
    Pending --> Synced: server applied
    Pending --> Recovery: conflict / rejected
    Committed --> Deleted: Delete (undo 10 s, Deleted Items)
    Deleted --> Committed: Undo / Restore
```

## Migration from `DraftField`

Do this per form, not all at once. Each step is mergeable alone.

| Step | Change | Keeps working |
| --- | --- | --- |
| M-1 | Add `drafts` table (DB v4) and `commitItemForm`; unit-test them with fake-indexeddb (existing test setup) | Everything |
| M-2 | Add `useRecordForm`, `RecordForm` layout (C-03), `FormStatus`, dirty guard in `useSurfaceStack` | Everything |
| M-3 | Convert the **task/note/resource editor** in `App.tsx` to `RecordForm` (title, note, reference, status-in-form, priority, due, observed, validUntil, related item, source type, verification). Remove `saveDialog`, `titleSave`, `noteSave`, `referenceSave`, `observedSave`, `validitySave`, `dueSave`, `pendingSettings` for these fields | Map style swatches and opacity stay immediate (they are visual direct manipulation) |
| M-4 | Change `addLocalItem` to open create mode instead of calling `createItem` | Template apply and import keep creating records (they are explicit bulk actions with preview) |
| M-5 | Migrate old journal: on first load after upgrade, read `gc-draft-v1:*` localStorage entries, group by record id, convert to `FormDraft` rows, then delete the old keys only after the new rows are acknowledged | Old unsaved text is not lost |
| M-6 | Convert Preparedness, Source note and Workspace name forms to `useRecordForm`-style hooks over their own stores (`usePreparednessForm` with the same rules) | — |
| M-7 | Delete `DraftField.tsx` and `draft-journal.ts` when no imports remain; keep `draft-journal.test.ts` scenarios as `form-draft.test.ts` | — |

**Rollback:** M-1/M-2 are additive. If M-3 must be reverted, the v4 table can stay (unused); Dexie never needs a downgrade. Do not delete old journal keys until M-5 has shipped and been verified.

**Tests to rewrite, not delete:** `quick-task-status.spec.ts` (first test fills the title and polls IndexedDB without Save: change to press Save and assert one `patch` op), `draft-recovery.spec.ts`, `tombstone-draft.test.ts`, `draft-journal.test.ts`, the geographic benchmark's "note reachable and persists before styling" assertion (`design/README.md` UX-03, now superseded).

---

# Part 5 — Task management, templates and persistent ordering

## Task status interaction

### Options compared

| Model | Errors | Discoverability of Cancelled | Speed for common case | Screen reader | Verdict |
| --- | --- | --- | --- | --- | --- |
| Three-state cycle (current) | Done → Not done passes through Cancelled; double-tap cancels; a mode error users cannot predict from the square | High (it appears) | 1 tap to done; 2 taps to undo done | Needs "current. Change to next" label (implemented) | Not recommended |
| Binary toggle + Cancel in row menu (recommended) | Low; Cancel is deliberate | Medium; mitigated by visible orange state and menu label | 1 tap to done, 1 to undo | Simple: "Mark X as done" | **Recommended** |
| Status menu on tap | Low | High | 2 taps for every change | Good | Too slow for checklists |
| Swipe actions (Todoist/Apple style) | Low | Low (hidden gesture) | Fast on touch | Needs alternative | Optional later, touch only |

Comparable products: Microsoft To Do and Todoist use a single round completion toggle; Linear separates "Canceled" as its own status chosen from a menu; Apple Reminders has no cancelled state. None I know of uses a tap-cycle through cancellation. [JDG — from product familiarity, not a systematic review; verify before citing externally]

**Owner decision O-1 (3 Dec 2026):** the toggle above is decided. The square switches only between Not done and Done. Cancelled is set from the row menu or the editor and always shows a short Undo notice ("«Hent ved» er avbrutt. [Angre]", 10 s, pauses on hover or focus). Do not implement a tap cycle.

### Domain mapping (no data change)

| Stored `workStatus` | Ordinary row | Square | Text | Square tap → |
| --- | --- | --- | --- | --- |
| `open` | Not done | empty | (none) | `done` |
| `in_progress` | Not done + "Started" tag | small dot | Started | `done` |
| `done` | Done | ✓ green | Done | `open` |
| `cancelled` | Cancelled | ✕ orange, title struck | Cancelled | `open` |
| `none` (non-task kinds) | no square | — | — | — |

Editor status control: segmented control "Not done · Done · Cancelled" plus "More statuses ▾" containing Started. Filters: "All · Not done · Done · Cancelled" where Not done includes Started. Overview counts: "Not done" (open + in_progress) and "Started" only when > 0.

## Persistent ordering

### Root cause and immediate fix

`liveItems()` returns rows ordered by the index (`workspaceId`) and then primary key, which is a random UUID [SRC][INF]; EXP-02 confirms instability. Immediate correction (WP-A1):

```ts
export async function liveItems(db: GreenCoreDB, workspaceId: string) {
  const rows = await db.items.where("workspaceId").equals(workspaceId).filter(i => !i.deleted).toArray();
  return rows.sort(compareItems);
}
export function compareItems(a: LocalItem, b: LocalItem) {
  // Manual order first (when present), then creation time, then id as a stable tie-break.
  if (a.sortKey && b.sortKey && a.sortKey !== b.sortKey) return a.sortKey < b.sortKey ? -1 : 1;
  if (!!a.sortKey !== !!b.sortKey) return a.sortKey ? -1 : 1;
  return a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : (a.createdAt < b.createdAt ? -1 : 1);
}
```

New rows must be inserted into React state at the position `compareItems` gives, not appended.

### Manual order model

- **Field:** `sortKey?: string | null` in `ItemFields`, validated `^[0-9A-Za-z]{1,64}$`, optional for compatibility (same pattern as `priority`, `dueAt`).
- **Keys:** fractional indexing (string keys that sort lexicographically; a key can always be generated between two others). Use `fractional-indexing` (CC0, Rocicorp) or a 30-line in-repo implementation of its algorithm; the library is small and dependency-free, so adopting it is reasonable after the repo's dependency qualification step. [STD: rocicorp/fractional-indexing README]
- **One ordering per collection, not per view.** Tasks share one order (Plan). Resources share one order (Resources). List shows creation order or sort options; it does not offer manual order (mixed kinds make it confusing). [JDG]
- **First reorder:** if the collection has no keys, assign keys to all visible items in their current order in one transaction (one `patch` op per item, `sortKey` only), then apply the move. Acceptable for ≤ a few hundred tasks; larger collections are not expected in personal use. [INF]
- **Filtering:** manual reorder only when the filter is "All" and sort is "My order"; otherwise the handle is hidden and the sort menu says "Clear filters to reorder".
- **Concurrency (shared, future):** `sortKey` should be exempt from field conflicts (last writer wins) because a reorder conflict is low-stakes and fractional keys from two writers still sort; equal keys tie-break by `id`. This needs a server change in the conflict rule (add `sortKey` to a `LWW_FIELDS` list) and a test. **Coordinate with the sync owner before shipping to shared mode.**
- **Export/archive:** GeoJSON/KML exports omit `sortKey` (it means nothing outside Green Core) but export features in display order; the personal archive includes it (it is user data). Bump archive version only if the archive schema is strict about unknown fields (check `workspace-archive.ts`; v6 is strict [DOC]).

## Personal templates

### What exists

- Built-in **activity templates**: translated title lists with reserved UUIDv5 seed identities; applying creates title-only tasks, skipping existing titles. [SRC]
- **Exercise templates**: custom, stored in the preparedness database's `templates` table, exercise-only. [SRC]

Reuse the *selection and preview UI* and the *skip-duplicates rule*; do not reuse the exercise store (different isolation boundary) or the seed-identity mechanism (it exists to make built-in seeds idempotent, not for user templates).

### Data model

```ts
// New Dexie table in GreenCoreDB (version 4 or 5): personal templates. Exercise DB gets its own copy of the table.
export type TemplateEntry = {
  entryId: string;                         // uuid, stable within the template
  kind: "task" | "note" | "point" | "line" | "area";
  title: string; note: string;
  geometry?: Geometry | null;               // only if the user ticked "Include map location"
  style?: Style;
  privateRef?: string;                      // id of a PrivateTemplateEntry (a place); never holds private data itself
  contactRefs?: string[];                   // 0..n PrivateTemplateEntry ids (contacts) for "Who to contact"; optional
};

// PreparednessDB (local-only), new table `templateLinks` (O-4):
export type PrivateTemplateEntry = {
  id: string;                               // = TemplateEntry.privateRef
  templateId: string;
  recordType: "place" | "contact";
  recordId: string;                         // a preparedness place or contact id
};
// PreparednessDB, new field on places and contacts:
//   templateEligible: boolean  (default false; set only by the resource-library toggle)
export type PersonalTemplate = {
  id: string; name: string;                 // ≤ 80 chars
  version: number;                          // +1 on each saved edit
  entries: TemplateEntry[];                 // array order = template order
  createdAt: string; updatedAt: string;
  origin: "user" | "imported";
};
```

**Never copied into a template:** status, completion history, references/names, observed/valid times, verification, source type, related-item links, shelter references, exercise data. **Copied only when ticked:** geometry of areas, lines and points (owner decision O-4).

**Preparedness places and contacts (owner decision O-4).** They may appear in a template only if the user has switched them on in the resource library first.

- **Resource library toggle.** The private group of Resources gets a selection mode named "Use in templates". Each place and contact has its own checkbox, and the group header has Select all and Deselect all. The choice is stored as `templateEligible` on the record. It defaults to off, including for existing records after migration.
- **Template editor.** "Add from Resources" lists only eligible places and contacts. Ticking one adds a private entry to the template. If a record is later switched off or deleted, its entry shows "No longer available" and is skipped when the template is applied.
- **Privacy boundary.** The template stores only a `privateRef`. The link to the private record lives in `PreparednessDB.templateLinks`, which stays on the device. Names, addresses, phone numbers and coordinates are never copied into `GreenCoreDB`, the personal archive, a template JSON export or future sync. A template exported to a file leaves its private entries out and says how many were left out ("2 private places and contacts were not included").
- **Applying a template.** A private place entry creates a task whose location points at the place through local-only task metadata (Part 5B). It does not copy the coordinates into the item. Contacts work as "Who to contact" on a task entry (see below). Both show in the apply preview with a lock icon and the text "Only on this device".
- **Who to contact (owner decision, 3 Dec 2026).** Each task entry in a template has an optional "Who to contact" field. The user can add none, one or several eligible contacts, and can remove any of them; the choice is saved with the template when the template is saved. It is never required, because a relevant contact may not exist or may not have been found yet. When the template is applied, each created task gets local-only links to the chosen contacts, shown on the task as "Who to contact" with name and contact method. A contact that is no longer available is skipped with the note "1 contact is no longer available"; the task is still created.

### Behaviour

- **Create from items:** Plan or List › Save as template… (selection mode) → template editor (name, entries editable, reorder, include-location ticks) → Save.
- **Edit template:** Plan › Add ▾ › From a template… › template ⋯ › Edit. Saving increments `version`. Instantiated tasks are independent copies and never change when the template changes (test in Part 11).
- **Apply:** preview with checkboxes (all ticked), duplicate detection by normalised title among *not done* tasks only ("Already in your plan" shown greyed and unticked), Apply → one transaction creating the ticked entries in template order with `sortKey`s after the last task.
- **Save a modified plan as new template:** same as create from items.
- **Built-in templates** appear in the same picker under "Suggestions"; "Copy to my templates" makes an editable personal template.
- **Backup:** personal templates are included in the personal archive (they are user content), without their private entries. Exercise templates stay in exercise data. Import of templates from file: preview, never overwrite an existing id (create a copy with "(imported)").
- **Sharing/community templates (future):** export a single template as a JSON file (`application/vnd.green-core.template+json`, versioned); no network distribution is designed now.

---

# Part 6 — Geographic search and location interaction

## LocationPicker contract (C-07)

One component used in: map search (mode `navigate`), and in every form with a location (mode `choose`): tasks, notes, resources, preparedness places, contacts with an address.

**Anatomy (choose mode):**

```
Location
┌───────────────────────────────────────────────┐
│ 🔍  Search address or place                    │  ← combobox input
└───────────────────────────────────────────────┘
  Storgata 1                 Address · 2000 Lillestrøm
  Storgata                   Street · Lillestrøm
  Storgata skole             Place name · School · Lillestrøm
  Searches Kartverket. Only what you type is sent.        (muted, once)
[Pick on map]  [Use saved place ▾]  ▸ Enter coordinates
── after choosing ──
📍 Storgata 1, 2000 Lillestrøm       Address search · [Change] [Remove]
```

**Semantics:** RAC `ComboBox` with `items` from an async list (`useAsyncList` with `signal`), `allowsCustomValue`, `menuTrigger="input"`. Each option has `textValue` = "Storgata 1, 2000 Lillestrøm" and a visible type label. Keyboard: arrows move, Enter chooses, Escape closes the list (first press) then clears (second press) [STD: APG combobox].

**Search behaviour:**

| Rule | Value | Reason |
| --- | --- | --- |
| Start suggesting | ≥ 3 characters | Avoids huge result sets; matches current `location-search.ts` minimum for suggestions [SRC] |
| Debounce | 300 ms | Current 650 ms feels unresponsive [JDG]; keep provider etiquette with the cap below |
| Requests | Address and place-name endpoints **in parallel**, 5 results each, merged: exact address matches first, then places, then streets | Removes the kind selector (320) |
| Cancellation | `AbortController` per keystroke cycle; ignore any response whose request id ≠ latest | Stale-response prevention (current code already aborts [SRC]) |
| Rate cap | ≤ 1 request pair per 300 ms and ≤ 20 per minute per tab | Courtesy to a free public API; provider limits are not documented in the repo [UNK] |
| Offline | Input stays enabled, list shows "Address search needs a connection"; Pick on map and coordinates still work | Honest degraded state |
| No results | "No matches. Try a street name, place or postcode." | Error recovery hint |
| Sámi and Kven place names | The stedsnavn endpoint returns names in several languages; show the language/status the API returns in the detail line (current parser already includes `skrivemåtestatus`) [SRC] | Respect multilingual naming |
| Ambiguity | Always show postcode + municipality for addresses, object type + municipality for places | Disambiguation |
| Privacy | Only the typed phrase is sent, only after the user types; no stored coordinates, notes or geometry are ever sent; no request on focus | Preserve the distinction the brief names |

**Stored result:** forms store both the position and how it was chosen:

```ts
// shared/location.ts
export type ChosenLocation = {
  position: [number, number];                       // WGS84 lon, lat
  label: string;                                    // "Storgata 1, 2000 Lillestrøm"
  method: "address" | "place" | "map" | "coordinates" | "saved-place";
  municipality?: string;                            // from the provider row, if any
  chosenAt: string;
};
```

For map items (`geometry`), the label is stored in a new optional `locationLabel` item field (string ≤ 200, optional; same compatibility pattern) so lists can show "Storgata 1" instead of coordinates. For preparedness places, the v2 record adds `address?: { label, method, municipality? }`.

**Address vs actual position:** the stored position is the provider's representation point. Show "Adjust on map" so users can move the pin (e.g. to a building entrance); after adjusting, method becomes `"map"` and the label becomes "Near Storgata 1" (do not keep claiming it is the address point).

**Nearby address (existing `NearbyAddressReadback`):** stays an explicit button ("Find nearest address") on items that have a position but no label. Its result is a suggestion: "Nearest registered address: Storgata 3 (about 40 m)". Choosing "Use as location label" stores it with `method: "map"`, never as a verified address. [SRC][DOC]

**Coordinates:** behind "Enter coordinates" disclosure: one field accepting "59.955, 11.05", "59°57'N 11°03'E" and UTM 32/33 (existing `proj4` and parsers [SRC]); shows the parsed result before applying. Reuse `parsePointCoordinates`; do not write another parser.

**Reuse of the qualified Kartverket implementation:** keep `location-search.ts` (URL builder, response size cap, strict content-type, coordinate validation are good [SRC]); add a `searchBoth(query, signal)` that calls it twice and merges. GC-SRC-006 remains the source record; update it to note parallel requests.

## Acceptance (Part 6)

- Typing "Storg" then "Storga" quickly results in exactly one rendered result set, for "Storga" (stale test, Part 11).
- Preparedness place saved from an address shows the address in Resources after reload.
- With network offline, the picker shows the offline message and "Pick on map" places a point; no request is made (Playwright `page.on("request")` sees none to `ws.geonorge.no` or `api.kartverket.no`).
- No request is made on opening a record with a stored location.
