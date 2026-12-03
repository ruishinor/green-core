# Part 5B — Resource library, workspace ownership, portability and names

These cover amendment sections C–G of the brief.

## Resource library (amendment E)

### Current model [SRC]

- Map items of kind `resource` (and other kinds with geometry) live in `GreenCoreDB.items`, are exported, archived and future-synced.
- Preparedness places and contacts live in a separate `PreparednessDB` (`green-core-preparedness-{mode}-v1`), are local-only, excluded from ordinary export and backup, capped at 200 records.
- The Resources view lists `resource` items and renders a second instance of `PreparednessPanel` in "library mode".

### Assessment

The privacy boundary is justified: contacts and household meeting places are more sensitive than a map note, and keeping them out of ordinary exports and future sync is a deliberate, documented protection [DOC]. Merging the stores would erase that boundary. The user-facing fragmentation is not justified: users see one "Resources" idea. [JDG]

### Target

- **One view, two clearly labelled groups** with one search and one Add button: "Things and places" (map resources, shared-capable) and "Private: household places and contacts" (with a lock icon and the text "Only on this device. Not included in exports."). The boundary becomes visible instead of implicit.
- **One record presentation** (C-05 ItemRow) for both groups: name, address/location label, contact method, Copy, Show on map, menu (Edit, Delete).
- **Categories (later):** a user-defined `category` string on resources (optional field), with a filter chip row. Not in the first iteration; recorded as deferred.
- **Relationships:** a task's Location can point at a resource or preparedness place ("Use saved place"); it stores a reference (`relatedItemId` already exists for items; preparedness places need a local reference field in the task's local metadata, never synced, because the target is private) [INF]. Lists show the relationship by name.
- **No duplicates:** a resource shown on the map, in List and in Resources is the same record (it already is for items [SRC]); the second `PreparednessPanel` instance is replaced by one shared hook (`usePreparedness()`), so there is one DB handle and one live query.
- **Template eligibility (owner decision O-4):** the private group has a "Use in templates" selection mode with a checkbox per place and contact, plus Select all and Deselect all. Only switched-on records can be added to templates. The setting stays on the device (Part 5).
- **Contacts are entered by hand (owner decision, 3 Dec 2026).** Contact details are never fetched from a register or directory. A contact's address is entered either with the same address search as the LocationPicker (C-07), which stores the chosen address, or as a free-text label or nickname ("Mormor", "Hytta") with no lookup. Both stay in `PreparednessDB` on the device.
- **Contact fields (later, needs an owner decision):** typed phone/email fields enable `tel:`/`mailto:` links and validation. Today `method` is free text; render it as a link only when it parses unambiguously as a phone number or email.

## Workspace ownership (amendment D)

| Kind | Recommendation | Status |
| --- | --- | --- |
| Editable workspace name | Keep (GC-UX-211); show in top bar, exports, backup filenames ("Green Core – Hytta – 2026-12-03.json"), printouts | Implemented in candidate [DOC]; filenames to verify |
| Preferred map start | "Set current view as start" in the map sheet; Reset view returns there | New, small (meta key) |
| Preferred background map and visible layers | Remember last choice (already partly) and restore on start, offline-safe (never restore an *online* map automatically when offline) | Partly |
| Personal ordering | D-05 | New |
| Personal templates | Part 5 | New |
| Saved interface preferences | Language, theme, More-details open state, last municipality | Mostly exists |
| Preferences in backup | Include non-sensitive preferences in the personal archive as a `preferences` block; restore asks "Also restore settings?" | New |
| Multiple workspaces | Deferred. The current single personal + single exercise model is adequate; multiple workspaces would multiply storage, backup and sync complexity. Revisit when a user need is demonstrated. | Deferred |

Cosmetic personalisation (colours, avatars) is not recommended now: it adds maintenance without improving the brief's goals. [JDG]

## Copy, share and native actions (amendment F)

Specified in C-09. Rules: user-initiated only; never read the clipboard; never initiate a call, message or share automatically; `tel:`/`mailto:` hand off to the OS which asks the user; Web Share only on supported platforms from a user gesture; secure context required for the Clipboard API (production on HTTPS satisfies it; `http://` LAN testing will fall back to manual copy). Distinguish a chosen address (stored, `method` known) from a nearby-address suggestion (never stored as the address unless the user chooses it) [DOC].

## Names, references and change history (amendment G)

- Default attribution is the actual local actor shown as "Me / Meg" plus a minute-precision local time (candidate implements this [DOC][OBS]).
- The manually entered **Reference** is ordinary user content (a name the user wants to note), not identity. Move it into More details labelled "Name or reference (optional)" with the description "For your own notes. Not a signature." This is decided (owner decision O-3, 3 Dec 2026). If later use shows nobody fills it in, remove the field from the editor in a later release while keeping existing values in exports and archives.
- In shared workspaces (future), "Changed by" shows the member's display name from the account, never the free-text reference.
- Change history: a minimal "Created … · Last changed …" in More details. A full per-field history is not recommended for the personal product; it is an evidence-management feature the brief rules out.
- Exports: include `updatedAt` and, in shared mode, `updatedBy` display name; include the reference only as a normal text field.

---

# Part 11 — Reusable components, references and licensing

| Asset | Use | Licence | Disposition |
| --- | --- | --- | --- |
| react-aria-components 1.22.1 (Adobe) | Buttons, Field primitives, ComboBox, GridList, drag-and-drop, Tabs, Modal/Dialog, Menu | Apache-2.0 | **Already a dependency; integrate more fully** |
| MapLibre GL JS 6.20 | Map rendering, raster + vector layering | BSD-3-Clause | Already used; reuse for layer stack |
| pmtiles 4.5 / Protomaps basemaps 5.7 | Offline vector and raster packages | BSD-3-Clause | Already used |
| Terra Draw 1.40 | Drawing | MIT | Already used |
| Dexie 4.4 | IndexedDB, new `drafts`, `templates` tables | Apache-2.0 | Already used |
| fractional-indexing (Rocicorp) | `sortKey` generation | CC0-1.0 | **Adopt** after dependency qualification, or port the algorithm (≈ 100 lines) with attribution |
| axe-core / @axe-core/playwright | Automated screening in browser tests | MPL-2.0 (dev only) | **Adopt as dev dependency** |
| Kartverket kommuneinfo, adresser, stedsnavn | Municipality list, address/place search | Kartverket open data terms; kommunenummer register NLOD 2.0 | Already qualified for search (GC-SRC-006); add GC-SRC-009 for catalogue |
| Brønnøysund Enhetsregisteret API | Municipality websites | NLOD 2.0 [UNK: confirm] | **Adopt at build time** with qualification |
| Kartverket topo overview (PR #149) | Offline underlay | CC BY 4.0, attribution "© Kartverket" [DOC] | Reuse |
| DSB public shelters (PR #149) | Reference layer | As qualified in GC-SRC-004/008 [DOC] | Reuse |
| Digdir Designsystemet | Pattern and wording reference (Norwegian forms, error summaries, language) | MIT (code) | **Reference only**, no dependency |
| GOV.UK Design System | Pattern reference: error summary, check-answers, "Save and come back later" | MIT (code), OGL (content) | Reference only |
| WAI-ARIA Authoring Practices | Combobox, grid, dialog, disclosure behaviour | W3C document licence | Normative reference |
| Organic Maps / OsmAnd | Offline map download UX (per-region packages, sizes, update dates) | Apache-2.0 / GPL-3.0 | Pattern inspiration only; do not copy GPL code |
| QField / ODK / KoboToolbox | Field forms: explicit save, draft lists, offline queue | GPL / Apache | Pattern inspiration only |
| Google Maps, Strava, Todoist, Microsoft To Do, Linear | Search-as-you-type, bottom tabs, completion toggles, status menus | Proprietary | Interaction reference only |

---

# Part 12 — Testing and product acceptance

## Why green CI coexisted with basic usability defects

1. **Oracles encoded the implementation.** `quick-task-status.spec.ts` checks that a typed title reaches IndexedDB without Save; it passes *because of* the defect the owner reported. [SRC]
2. **No visual oracle.** There are no screenshot assertions (`toHaveScreenshot`) in 55 spec files; "screenshot: only-on-failure" means nobody looks at passing screens. [SRC]
3. **Journeys were not end-to-end.** Tests exercise a feature (save, filter) but rarely the complete path including reload, return and focus. EXP-02 (order after reload) and EXP-03 (focus after delete) are not covered. [SRC][INF]
4. **Accessibility tests measure what is easy to measure**: contrast of one input, target sizes. Roles, label-in-name, focus restoration and announcements are mostly untested. [SRC]
5. **Test count was treated as progress.** The checkpoint records counts; acceptance requires journeys. [DOC]

## Validation architecture

| Layer | What it proves | Tooling | When |
| --- | --- | --- | --- |
| Domain/unit | Ordering keys, form diff, catalogue folding, status mapping | Vitest | Every PR |
| Persistence | One op per Save, no draft in exports, migrations | Vitest + fake-indexeddb | Every PR touching repo/local-db |
| Component | Field, StatusToggle, Combobox states | Vitest + Testing Library (or Playwright component tests) | When components change |
| Journey (browser) | J-1 … J-10 at 390 and 1280 px | Playwright, three projects | Every PR touching UI |
| Visual | Layout, spacing, overflow, theme | Playwright `toHaveScreenshot` for ~12 key states × 2 widths × 2 themes, reviewed in PR | Every UI PR |
| Accessibility automation | Roles, names, refs, contrast pairs, axe screen | Playwright + axe-core | Every UI PR |
| Manual accessibility | Screen reader, voice control, zoom 200/400 % | NVDA+Firefox, VoiceOver iOS, TalkBack | Each milestone |
| Physical devices | Touch, keyboard overlay, sunlight, offline install | Android + iPhone | Each milestone |
| Expert inspection | Heuristic walkthrough with this handbook | Owner + agent | Each milestone |
| Representative users | 5 people × 6 tasks (below) | Moderated, think-aloud | Before calling M3 done |

Avoid count targets. Each test names the requirement or failure mode it protects.

## Example tests that would have caught the observed defects

All are Playwright and use the existing `__gcWorkspace` hook [SRC]. They are **untested proposals** written against the candidate's labels; adapt labels to the terminology register.

```ts
// e2e/journeys/form-commit.spec.ts — premature saving (GC-UX-301)
test("Add then Close creates nothing; typing does not commit without Save", async ({ page }) => {
  await openPlan(page);
  const before = await itemCount(page);
  await page.getByRole("button", { name: "Legg til oppgave" }).click();
  await editor(page).getByRole("textbox", { name: "Tittel" }).fill("Ikke lagret");
  await page.waitForTimeout(1500);                       // longer than any debounce
  expect(await itemCount(page)).toBe(before);            // nothing committed
  await editor(page).getByRole("button", { name: "Lukk" }).click();
  await page.getByRole("button", { name: "Forkast endringer" }).click();
  expect(await itemCount(page)).toBe(before);
  expect(await outboxCount(page)).toBe(0);
});

// e2e/journeys/ordering.spec.ts — lost manual ordering (GC-UX-302)
test("order survives reload and manual moves persist", async ({ page }) => {
  await openPlan(page);
  for (const t of ["A", "B", "C"]) await addTask(page, t);
  await expect(taskTitles(page)).toHaveText(["A", "B", "C"]);
  await page.reload(); await openPlan(page);
  await expect(taskTitles(page)).toHaveText(["A", "B", "C"]);
  await rowMenu(page, "C").getByRole("menuitem", { name: "Flytt opp" }).click();
  await page.reload(); await openPlan(page);
  await expect(taskTitles(page)).toHaveText(["A", "C", "B"]);
});

// e2e/journeys/task-status.spec.ts — incorrect task-state feedback
test("square toggles done and back without passing through cancelled", async ({ page }) => {
  await openPlan(page); await addTask(page, "Vann");
  const square = page.getByRole("button", { name: "Merk «Vann» som gjort" });
  await square.click();
  await expect(row(page, "Vann")).toHaveAttribute("data-task-status", "done");
  await expect(row(page, "Vann")).toContainText("Gjort");                // text, not just colour
  await page.getByRole("button", { name: "Merk «Vann» som ikke gjort" }).click();
  await expect(row(page, "Vann")).toHaveAttribute("data-task-status", "open");
  expect(await statusHistory(page, "Vann")).not.toContain("cancelled"); // from outbox ops
});

// e2e/journeys/focus.spec.ts — inappropriate focus restoration (GC-UX-303, 310)
test("delete moves focus to the next row and undo stays reachable", async ({ page }) => {
  await openPlan(page); await addTask(page, "A"); await addTask(page, "B");
  await openTask(page, "A"); await editor(page).getByRole("button", { name: "Slett" }).click();
  await expect(page.locator(":focus")).toHaveAccessibleName(/B/);
  await page.waitForTimeout(8000);
  await expect(page.getByRole("button", { name: "Angre" })).toBeVisible();
});

// e2e/journeys/location.spec.ts — stale autocomplete results
test("only the latest query's suggestions are shown", async ({ page }) => {
  let n = 0;
  await page.route(/ws\.geonorge\.no\/adresser|api\.kartverket\.no\/stedsnavn/, async route => {
    const q = new URL(route.request().url()).searchParams.get("sok")!;
    await new Promise(r => setTimeout(r, q.startsWith("Storga") ? 50 : 800)); // older query answers later
    await route.fulfill({ json: fakeResults(q, ++n) });
  });
  const box = await openLocationPicker(page);
  await box.pressSequentially("Storg", { delay: 20 }); await box.pressSequentially("a", { delay: 400 });
  await expect(page.getByRole("option")).toHaveText(/Storga/);
  await page.waitForTimeout(1000);
  await expect(page.getByRole("option")).not.toHaveText(/^Storg\b/);       // late, stale response ignored
});

// e2e/journeys/templates.spec.ts — template mutation affecting instances
test("editing a template does not change tasks created from it", async ({ page }) => {
  await createTemplate(page, "Hytta", ["Sjekk vann"]);
  await applyTemplate(page, "Hytta");
  await editTemplateEntry(page, "Hytta", "Sjekk vann", "Sjekk vann og ved");
  await expect(taskTitles(page)).toContainText(["Sjekk vann"]);
  await expect(taskTitles(page)).not.toContainText(["Sjekk vann og ved"]);
});

// e2e/journeys/offline-map.spec.ts — incorrect offline map fallback
test("outside detail, the overview is shown and no tile request leaves the device", async ({ page, context }) => {
  const external: string[] = [];
  page.on("request", r => { if (!r.url().startsWith(new URL(page.url()).origin)) external.push(r.url()); });
  await installOverview(page); await context.setOffline(true);
  await jumpTo(page, [10.75, 59.91], 12);
  await expect(page.getByText("Mindre detaljer her uten nett")).toBeVisible();
  expect(await centrePixelIsBackground(page)).toBe(false);   // not the empty background colour
  expect(external).toEqual([]);
});

// e2e/journeys/source-notes.spec.ts — broken source-note return navigation
test("two notes, then Close returns to the opener with focus", async ({ page }) => {
  await openOverview(page); await page.getByRole("button", { name: "Nyttige kilder" }).click();
  for (const t of ["Første", "Andre"]) {
    await fillSourceNote(page, t); await page.getByRole("button", { name: "Lagre notat" }).click();
    await expect(page.getByRole("textbox", { name: "Tittel" })).toBeFocused();
  }
  await page.getByRole("button", { name: "Lukk" }).click();
  await expect(page.getByRole("button", { name: "Nyttige kilder" })).toBeFocused();
});

// e2e/a11y/structure.spec.ts — label/control collisions, overflow, unreachable controls, label-in-name
for (const width of [320, 390, 768, 1280]) test(`layout invariants at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  for (const view of PERSPECTIVES) {
    await openView(page, view);
    expect(await horizontalOverflow(page)).toEqual([]);               // from audit.cjs
    expect(await labelCollisions(page)).toEqual([]);                  // from audit.cjs
    expect(await brokenAriaRefs(page)).toEqual([]);                   // from audit.cjs
    expect(await labelInNameViolations(page)).toEqual([]);            // visible text ⊂ accessible name
    expect(await obscuredFocusables(page)).toEqual([]);               // focusables covered by fixed bars
  }
});

// e2e/a11y/drag-alternative.spec.ts — invisible or inaccessible drag alternatives
test("every draggable row has a keyboard-reachable Move up/down", async ({ page }) => {
  await openPlan(page); await addTask(page, "A"); await addTask(page, "B");
  await page.getByRole("row", { name: /B/ }).focus();
  await page.keyboard.press("Shift+F10");
  await expect(page.getByRole("menuitem", { name: "Flytt opp" })).toBeVisible();
});
```

**Persistence unit test (private template entries stay on the device, O-4):**

```ts
test("private places in a template never reach archive, template export or items", async () => {
  const { db, prep } = freshDbs();
  const place = await addPreparednessPlace(prep, { label: "Møteplass: Skolen", longitude: 11.05, latitude: 59.95 });
  await setTemplateEligible(prep, [place.id], true);            // resource library toggle
  const t = await createTemplate(db, prep, "Hytta", [{ kind: "task", title: "Møt ved skolen", privateRecordId: place.id }]);
  for (const blob of [await buildPersonalArchive(db), await exportTemplateJson(db, t.id), await liveItems(db, WS)])
    expect(JSON.stringify(blob)).not.toMatch(/Skolen|59\.95/);
  await setTemplateEligible(prep, [place.id], false);
  expect((await previewApply(db, prep, t.id)).entries[0].state).toBe("unavailable");
});
```

**Persistence unit test (drafts excluded from export):**

```ts
test("drafts never appear in GeoJSON, brief or archive", async () => {
  const db = freshDb();
  await journalDraft(db, "ws:new:1", { kind: "note" }, { title: "secret draft" });
  expect(JSON.stringify(toGeoJSON(await liveItems(db, WS)))).not.toContain("secret draft");
  expect(JSON.stringify(await buildPersonalArchive(db))).not.toContain("secret draft");
});
```

**What establishes vs screens:** role, name, focus and DOM-state assertions *establish* the specific property for the scripted path. axe, overflow and target-size scans *screen*: a pass does not prove absence of the problem elsewhere. Screen-reader announcements can only be established by manual testing.

## Structured usability evaluation (proposed, not performed)

Five participants: two everyday users without GIS background, one older adult, one person who uses a screen reader or magnification, one preparedness volunteer. Phone, own device where possible. Tasks:

1. Add three tasks for the cabin trip and mark one done.
2. Undo marking it done.
3. Put the tasks in the order you'd do them, and check the order is still there after closing the app.
4. Save your family's meeting place using its address.
5. Find your municipality's website from the app and write a note about what you found.
6. Without network, look at the map around another town and add a point there.

Measure: completion, errors, time, hesitations, and a single ease question per task. Record findings as GC-UX IDs with "[USR]" evidence. Five participants find most severe problems in small qualitative tests [RES: Nielsen & Landauer, 1993]; they do not produce statistically precise rates, so report counts, not percentages.

## Owner acceptance

Owner acceptance is per milestone, against the journeys, on a named deployed revision, on the owner's own phone. A milestone is accepted when the owner can complete J-1 to J-10 relevant to it without instruction, and any finding is either fixed or recorded with a disposition.

---

# Part 13 — Canonical remediation programme

## Work packages

Classes: **IB** immediate bounded correction · **CR** coordinated component refactoring · **IC** interaction-contract change · **DM** data-model/persistence · **GS** geographic/source integration · **RD** research-dependent · **DV** device/user validation · **DE** deferred.

| WP | Class | Scope | Findings | Depends on | Parallel-safe? |
| --- | --- | --- | --- | --- | --- |
| **WP-A1** Stable order | IB | `compareItems`, sorted `liveItems`, insert in order | 302 | — | Yes |
| **WP-A2** Delete focus and undo | IB | Next-row focus, 10 s undo notice with pause, `useAnnounce` | 303, 319 | — | Yes |
| **WP-A3** One status vocabulary | IB | i18n keys, row/editor/filter/overview labels | 306, 316 | — | Touches i18n: coordinate |
| **WP-A4** Tokens, Stack, Field, InfoTip placement | CR | `ui/tokens.css`, `Stack`, `Cluster`, `Field`; convert editor + Resources form | 202, 314, 317, 321 | — | Touches styles.css: coordinate |
| **WP-A5** Label-in-name sweep | IB | Fix basemap button and any other mismatches; add structure test | 309 | — | Yes |
| **WP-B1** Form transaction | DM + IC | DB v4 `drafts`, `commitItemForm`, `useRecordForm`, inline save status, dirty guard; convert item editor; rewrite affected tests | 301, 307, 311 | A4 (Field) | No: owns editor |
| **WP-B2** Create-on-save | IC | `addLocalItem` → create mode; "Unsaved new items" recovery | 301 | B1 | No |
| **WP-B3** Journal migration | DM | `gc-draft-v1:*` → `drafts` | — | B1 | — |
| **WP-B4** Other forms | IC | Preparedness, source note, workspace name on the same rules | 310 | B1, A4 | — |
| **WP-C1** Ordinary editor + More details | IC | D-12 layout, Reference moved, copy buttons removed from inputs, MetaLine | 204, 311 | B1 | — |
| **WP-C2** Status toggle | IC | C-04, row menu with Cancel, editor segmented control, map card uses square | 201, 306, 322 | A3 | — |
| **WP-C3** Manual order | DM | `sortKey` field (domain + server schema), `SortableList`, Move up/down, LWW rule (shared) | 302, 207 | A1, C2 | Server change: coordinate |
| **WP-C4** Personal templates | DM | `templates` table, editor, apply with preview, archive inclusion; ticked map geometry; private places and contacts through `templateEligible` toggles and local `templateLinks` (O-4) | 207 | C3, G2 | — |
| **WP-D1** LocationPicker | GS | C-07, parallel search, combobox, rate cap, offline state | 203, 320 | A4 | — |
| **WP-D2** Store chosen location | DM | `locationLabel` item field; preparedness v2 `address` | 304 | D1 | — |
| **WP-E1** Map layer stack | GS | Overview underlay + detail; coverage events | 305 | — | Coordinate with any open map PR |
| **WP-E2** Coverage status | IC | Map pill, remove header chip | 312 | E1 | — |
| **WP-E3** Map sheet and labels | IC | One map button; offline/online groups; terms | 309, 318 | E1, A5 | — |
| **WP-F1** Municipality catalogue | GS | Build script, GC-SRC-009, generated JSON | 308 | — | Yes |
| **WP-F2** Municipality combobox | IC | C-08 | 308 | F1, A4 | — |
| **WP-F3** Source dialog journey | IC | Overview entry, return/focus rules, `useSurfaceStack` | 205, 310 | B4 | — |
| **WP-G1** Phone tab bar | CR | C-15, one bottom bar with five icon tabs (O-2 decided), safe areas, focus-not-obscured test | 313 | A4 | — |
| **WP-G2** Resources consolidation | CR | One view, two groups, remove Plan duplicates | 314, 315 | A4, D2 | — |
| **WP-G3** Overview tidy | IB | DownloadMenu, counts, Useful sources entry | 316 | A3 | — |
| **WP-H1** Journey and a11y test layer | — | `e2e/journeys/*`, `e2e/a11y/*`, screenshot baselines, axe dev dependency | all | Runs alongside every WP | Yes |
| **WP-V1** Device and screen-reader session | DV | Android, iPhone, NVDA, VoiceOver, TalkBack per milestone | 115, 210 | Each milestone | — |
| **WP-V2** Five-person usability test | DV | Tasks above | — | M3 | — |
| **WP-R1** Nationwide detail maps | RD | Detailed maps for all of Norway, downloaded region by region (owner decision 3 Dec 2026); choose region boundaries and measure package size and performance | 209 | E1 | — |
| **WP-X1** Categories, typed contacts, multiple workspaces, community templates | DE | — | — | Demonstrated need | — |

`registers/work-packages.json` holds the same table with files, steps and acceptance for each.

## Milestones

| Milestone | Contains | Entry | Exit evidence |
| --- | --- | --- | --- |
| **M0 Reconcile** | Merge or close PR #148 after its own checks; record the base for this programme | #148 green on its exact head | Main SHA recorded in checkpoint |
| **M1 Trustworthy basics** | A1, A2, A3, A5, G3, H1 (journey scaffolding) | M0 | Journey tests for order, delete focus, status labels; screenshots at 390/1280 |
| **M2 Honest saving** | A4, B1, B2, B3, C1 | M1 | J-1, J-10 pass; old journal migrated on a copied profile; no `dialog[open]` on save |
| **M3 Everyday planning** | C2, C3, C4, G1 | M2 (O-1 and O-2 decided 3 Dec 2026) | J-2, J-3, J-5; five-person test (V2) run and recorded |
| **M4 Places and maps** | D1, D2, E1, E2, E3, G2 | M2 (Field), E1 can start in M1 | J-4, J-8, J-9; offline map test; device session |
| **M5 Sources** | F1, F2, F3, B4 | F1 can start any time | J-6; GC-SRC-009 recorded |

Each milestone is independently useful and releasable under the existing release policy [DOC]. No dates are given; none could be justified.

## Each work package, implementation detail

The JSON register has the full list. The pattern for every package:

1. **Read** the files listed, the relevant handbook part, and current `main`; check open PRs touching the same files.
2. **Write the journey test first** where it is cheap (most are), and watch it fail for the right reason.
3. **Implement** using the components in Part 3. If you need a new component, add it to the inventory in the PR description.
4. **Run** unit, the touched journey tests, and the structure test on three browser projects.
5. **Look** at the screenshots at 390 and 1280 px in both themes. Attach them to the PR.
6. **Record** in the PR: base SHA, head SHA, tests run with outcomes, screenshots, open limits.

Example: **WP-A1 Stable order** (the smallest package; a good first task for a student)

- Files: `apps/web/src/repo.ts` (`liveItems`), `apps/web/src/App.tsx` (every `setItems(xs => [...xs, ...])`), new `apps/web/src/ordering.ts`, `tests/ordering.test.ts`, `e2e/journeys/ordering.spec.ts`.
- Steps: (1) add `compareItems` in `ordering.ts` with unit tests for createdAt ties and missing `sortKey`; (2) sort in `liveItems`; (3) replace appends in `App.tsx` with `insertSorted(xs, rows)` from `ordering.ts`; (4) add the journey test (first half: order survives reload).
- Acceptance: test passes on desktop-chromium, mobile-chromium, mobile-webkit; existing tests that assume DB order are updated with a comment linking GC-UX-302.
- Rollback: revert the commit; no data changes.
- Maintenance: all future lists must use `compareItems` or an explicit sort the user chose.

Example: **WP-E1 Map layer stack**

- Files: `map-core.ts`, `region-catalog.ts`, `offline-basemap.ts`, `App.tsx` (region focus handlers), `e2e/offline-norway.spec.ts`, `e2e/nationwide-map.spec.ts`, `brief-map.ts` (printable export).
- Steps: (1) add overview source/layer during `setupLayers` with visibility none; (2) introduce `overviewReady` set after cache verification of the Norway pack; (3) replace `setOfflineVisibility` with `applyOfflineLayers`; (4) replace `outsideCoverage` boolean with `coverage` enum and update App; (5) keep the existing explicit download and cache verification; (6) update printable export to render both layers and both attributions.
- Privacy: assert in tests that no request leaves the origin in offline mode at the edge.
- Acceptance: EXP-11/12 rerun shows overview context in Oslo at z10 and detail in Lillestrøm at z14 simultaneously; pill text correct; no header layout shift.
- Rollback: feature-flag `VITE_LAYERED_OFFLINE` for one release; default on after device check.

## Parallel-development reconciliation

- PR #148 (open) changes `App.tsx`, `styles.css`, `i18n.ts` and many tests. **Nothing in this programme should start on those files until #148 is merged or closed**, otherwise every WP conflicts. WP-F1 (build script) and WP-E1 (`map-core.ts`, which #148 changes little [INF]) can start immediately on separate branches.
- PR #149 is merged; its assets are the base for WP-E1. Do not reacquire the overview or shelter data.
- The open questions in #148's own record (mobile Save anchoring, physical-device checks) [DOC] are superseded for the editor by WP-B1, but their *device evidence* requirement is not: keep it.
- Avoid two implementations: whoever owns WP-B1 owns the editor; status toggle work (C2) waits for B1 to land in the editor.

---

# Part 14 — AI-assisted development process

## What went wrong in the process

From the checkpoint, design contract and lessons documents [DOC] and the code history [SRC]:

- Owner feedback was implemented **finding by finding**, each fix local to where it was observed. Concepts with several implementations (status, search, dialogs, help) were never consolidated, so the next screen regressed.
- **Documentation volume** grew faster than shared components: the checkpoint is ~9,500 words, design documents ~13,000, agent skills and playbooks ~6,200; `styles.css` was changed in 50 of 559 commits. Agents read a lot of process and still did not look at the rendered screen.
- **Evidence meant CI evidence.** Records carefully say "not acceptance", yet the next step was usually another code change, not a rendered review.
- **No product-level reference** (this handbook's Parts 2–3) existed for agents to check a change against, so each agent made locally reasonable choices.

## The smallest effective changes

1. **Add one file**: `docs/07-design/ui-contract.md` containing only Part 0 decisions, the navigation rules N-1–N-7, the component inventory, the tokens and the terminology table (link the CSV). Agents must read it before UI work. Do not add more process documents.
2. **Add one PR template section** for UI changes: "Journeys affected (J-n) · Screenshots 390/1280 light/dark attached · Components used/added". Nothing else.
3. **Make the structure test (Part 12) required** in CI. It is cheap and catches overflow, collisions, broken ARIA refs and label-in-name drift.
4. **Screenshot baselines** for ~12 key states. A changed baseline must be explained in the PR.
5. **Trim**: archive superseded sections of `docs/07-design/README.md` (UX-03 note-first, green primary, More menu) into a dated "superseded" file so agents stop reading obsolete rules. Keep the original research separate and unchanged, as the brief requires.
6. **Rule for agents**: "Before adding a component or CSS rule, search the inventory. If the concept exists, change the existing component."

## Agent workflow (the twelve steps, compressed)

1. Read `AGENTS.md`, `ui-contract.md`, the checkpoint's current section, open PRs touching your files.
2. `git fetch`; confirm base SHA; check #148-style parallel work.
3. Name the journeys your change affects (J-1…J-10).
4. Find the component(s) in the inventory; reuse them.
5. Read the source you will edit and its tests.
6. Implement the smallest coherent change for the whole journey, not the single screen.
7. Run unit, affected journey tests, structure test.
8. Open the app; look at 390 and 1280 px, both themes, keyboard path. Save screenshots.
9. Fix what you see. Repeat 7–8.
10. Record base/head SHA, commands, outcomes, screenshots, limits in the PR.
11. Merge only with required checks green on the exact head and owner approval where policy requires.
12. After merge, load the deployed revision (when deployed) and repeat the journey once.

## Next development session runbook

1. Read Part 0 and Part 13 of this handbook.
2. Check PR #148 status. If open and green on its head, ask the owner whether to merge it (it contains real improvements, Part 0). If it has moved, re-run the audit script against its new head (`evidence/scripts/audit.cjs`, needs `npm ci` and `VITE_E2E=1 npm run build -w @gc/web` then `npm run preview -w @gc/web`).
3. Start **WP-A1** (stable order) on a fresh branch from `main`: it is small, independent and fixes a P0.
4. In parallel, start **WP-F1** (catalogue build script): it touches no shared files.
5. Then **WP-A2**, **WP-A3**, **WP-A5**, **WP-H1** to complete M1.
6. O-1 to O-7 are decided (Part 0), including "Who to contact" in templates (Part 5).

---

# Appendix A — Owner requirements traceability

Requirement → evidence → implementation → acceptance test. Full machine-readable version: `registers/traceability.csv`.

| # | Owner requirement | Evidence (this research) | Status on `01225e2` | Work package | Acceptance test |
| --- | --- | --- | --- | --- | --- |
| 1 | Square status control: neutral, green, orange | SRC, OBS | Implemented as cycle | C2 | task-status.spec |
| 2 | Status change visually obvious | OBS | Row tint present; vocabulary split | A3, C2 | task-status.spec (text + attribute) |
| 3 | Drag-and-drop ordering with alternatives | EXP-02 | Not implemented; order unstable | A1, C3 | ordering.spec, drag-alternative.spec |
| 4 | Editable reusable templates | SRC | Not implemented (personal) | C4 | templates.spec |
| 5 | Address/place search by default | SRC | Partly; kind selector; address not stored | D1, D2 | location.spec |
| 6 | Coordinates optional, hidden | OBS | Collapsed in picker; also in List and editor | D1, C1 | structure + location.spec |
| 7 | Save is real commitment | EXP-01 | Not met | B1, B2 | form-commit.spec |
| 8 | Label/control spacing and wrapping | EXP-08 | No collisions found; floating help remains | A4 | structure.spec |
| 9 | Ordinary editor without planning/provenance | EXP-05 | Mostly; Reference visible | C1 | editor-fields.spec |
| 10 | Last changed and editor understandable | OBS | "Sist oppdatert / Endret av: Meg" present | C1 (MetaLine) | editor-fields.spec |
| 11 | Source notes preserve context | EXP-07 | Mostly; focus lost | F3 | source-notes.spec |
| 12 | Nationwide municipality search-as-you-type | EXP-06, EXP-13 | 3 of 357 | F1, F2 | municipality.spec |
| 13 | No unnatural map discontinuities | EXP-11, EXP-12 | Grey/blur | E1, E2 | offline-map.spec |
| 14 | Coherent components | SRC (CSS metrics) | Fragmented | A4 + all CR | structure.spec + screenshots |
| 15 | Terminology/navigation do not recur | OBS (production) | Fixed in candidate, not in production | A3, ui-contract.md | i18n catalog test |
| C | No pilot/prototype language; version/date | OBS footer "Versjon 0.1.0 · Sist oppdatert" | Implemented | — | language.spec |
| D | Workspace ownership | DOC | Name implemented | Part 5B items | — |
| E | Resource library | OBS | Fragmented | G2 | resources.spec |
| F | Copy/share | SRC | Copy implemented | A2 (announcer), C-09 | copy.spec |
| G | Ordinary names, not evidence | DOC, OBS | Implemented ("Meg") | C1 | — |
| H | Municipality/cartography reuse #149 | SRC | Overview reused, not layered | E1, F1 | offline-map.spec |

# Appendix B — Annotated wireframes

Phone, 390 × 844, Plan after M3:

```
┌──────────────────────────────────────┐
│ Hytta ✎                    ● ☾ 🗀 ⚙ │  top bar: name, status dot (storage/net), theme, Files, Settings
├──────────────────────────────────────┤
│ Plan                    [＋ Ny ▾]    │  one primary action; ▾ = From template, Save as template
│ Vis: Alle ▾   Sorter: Min rekkefølge ▾│  filters collapse into one row
│ ┌──────────────────────────────────┐ │
│ │⠿ [ ] Sjekk vannlager          ⋯ │ │  empty square = not done
│ │⠿ [✓] Lad radio          Gjort ⋯ │ │  green tint, text "Gjort"
│ │⠿ [✕] Hent ved        Avbrutt ⋯ │ │  orange tint, struck title, text "Avbrutt"
│ │⠿ [•] Pakk sekk       Påbegynt ⋯ │ │  in_progress shown as tag
│ └──────────────────────────────────┘ │
│                                      │
│  ✓ «Lad radio» er gjort.   [Angre]   │  notice: 10 s, pauses on focus
├──────────────────────────────────────┤
│  🗺 Kart  ☰ Liste  ✓ Plan  ◎ Oversikt  ▦ Ressurser │  bottom tab bar, one row
└──────────────────────────────────────┘
```

Phone, task editor (create mode):

```
┌──────────────────────────────────────┐
│ ✕ Avbryt        Ny oppgave     Lagre │  Cancel left, title centre, Save right (primary)
├──────────────────────────────────────┤
│ Tittel                               │
│ [______________________________]     │
│ Notat                                │
│ [______________________________]     │
│ Status   ( Ikke gjort | Gjort | Avbrutt )   ▾ Flere statuser
│ Sted                                 │
│ [🔍 Søk etter adresse eller sted   ] │
│ [Velg i kartet] [Lagret sted ▾] ▸ Koordinater │
│ ▸ Flere detaljer   Frist 5. des · Høy  │  summary shows filled advanced fields
│ Sist endret 3.12.2026 16:40 av meg    │
│                                      │
│ [Slett oppgave]                      │  destructive action separated at the bottom (edit mode only)
└──────────────────────────────────────┘
```

Map, offline beyond detail:

```
┌──────────────────────────────────────┐
│ [🔍 Søk adresse eller sted      ] [+]│
│                                  [−] │
│     (Kartverket overview raster)  [⌂]│
│                                  [▤] │  ▤ = Kart sheet: Bakgrunnskart (Uten nett / På nett), Vis i kartet
│                                      │
│   ⓘ Mindre detaljer her uten nett    │  coverage pill: only when relevant
│     · Bruk nettkart                  │
│                              [＋ Legg til] │
├──────────────────────────────────────┤
│ tab bar                              │
└──────────────────────────────────────┘
```

# Appendix C — Continuation checkpoint

- **Completed:** brief reconciliation; repository state; source review of the files listed in the brief; local build and exploratory audit of `01225e2`; production observation; municipality data feasibility; standards and legal scope (partial); all handbook parts in consolidated form.
- **Inspected revisions:** main `cf0fb8a`; PR #148 head `01225e2`; production (older build, SHA not bound).
- **Unavailable:** owner screenshots and recordings; physical devices; screen readers; online Kartverket map and search from the sandbox; the regjeringen.no EEA note on the European Accessibility Act.
- **Accepted decisions:** O-1 to O-7, answered by the owner on 3 Dec 2026 (Part 0). The rest of D-01 to D-14 remain recommendations until the owner accepts them into `docs/07-design`.
- **Open questions:** Brønnøysund licence wording for GC-SRC-009 (kept for municipality website links, O-7); EAA status in Norway; Kartverket rate limits; region package sizes for nationwide detailed maps (WP-R1).
- **Next tasks:** runbook above.

# Appendix D — References

- Adobe. (n.d.). *Drag and drop* — React Aria. https://react-aria.adobe.com/dnd
- Brønnøysundregistrene. (n.d.). *Enhetsregisteret API documentation*. https://data.brreg.no/enhetsregisteret/api/dokumentasjon/no/index.html
- Davis Wright Tremaine. (2026, September 18). *European Accessibility Act ICT standards update*. https://www.dwt.com/insights/2026/09/european-accessibility-act-ict-standards-update
- Deque Systems. (2026, September 8). *EN 301 549 v4.1.1 is final: What changed, what it means and what you should do*. https://www.deque.com/blog/en-301-549-v4-1-1-is-final-what-changed-what-it-means-and-what-you-should-do/
- Kartverket. (n.d.). *Kommuneinfo API v1*. https://ws.geonorge.no/kommuneinfo/v1/
- Kartverket. (2018). *Kommunenummer* [Code list; NLOD 2.0]. data.norge.no. https://data.norge.no/en/datasets/978a923c-9ab6-3617-8fd6-6622363454e3/kommunenummer
- KS. (n.d.). *Universell utforming av IKT-løsninger*. https://www.ks.no/fagomrader/digitalisering/universell-utforming/universell-utforming-av-ikt-losninger/
- Nielsen, J., & Landauer, T. K. (1993). A mathematical model of the finding of usability problems. *Proceedings of INTERCHI '93*, 206–213. https://doi.org/10.1145/169059.169166
- Norman, D. A. (2013). *The design of everyday things* (Revised ed.). Basic Books.
- Regjeringen. (n.d.). *Endringer i forskrift om universell utforming av IKT-løsninger i offentlig sektor*. https://www.regjeringen.no/no/aktuelt/endringer-i-forskrift-om-universell-utforming-av-ikt-losninger-i-offentlig-sektor/id2895043/
- Rocicorp. (n.d.). *fractional-indexing* [Software]. https://github.com/rocicorp/fractional-indexing
- Uutilsynet. (2026). *Regulations* [Universal design of ICT]. https://www.uutilsynet.no/english/regulations/278
- W3C. (2023). *Web Content Accessibility Guidelines (WCAG) 2.2*. https://www.w3.org/TR/WCAG22/
- W3C. (2025). *WCAG 2.2 approved as ISO/IEC international standard*. https://www.w3.org/news/2025/web-content-accessibility-guidelines-wcag-2-2-approved-as-iso-iec-international-standard
- W3C WAI. (n.d.). *ARIA Authoring Practices Guide: Combobox, Dialog, Grid, Checkbox patterns*. https://www.w3.org/WAI/ARIA/apg/patterns/
- Green Core repository documents at `cf0fb8a` and `01225e2`: `AGENTS.md`, `docs/07-design/README.md`, `docs/07-design/coordinated-ux-milestone.md`, `docs/08-assurance/qualification-register.md`, `docs/08-assurance/lessons-learned.md`. https://github.com/ruishinor/green-core
