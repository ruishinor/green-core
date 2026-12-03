# Green Core usability implementation handbook

Independent UX, accessibility, information architecture and cartographic research, written as engineering instructions for a software development student and for AI coding agents.

Research date: 3 December 2026. Author: Claude (AI research assistant), working for the owner. This is a self-review by one AI system using several analytical perspectives. No human experts, user study participants or independent reviewers took part.

## How to use this handbook

- **If you are about to change code**, read Part 0 (decisions), then the work package you are implementing in Part 13, then the component contracts it names in Part 3. Each work package lists files, steps, tests and acceptance criteria.
- **If you are a coding agent**, treat Part 0 decisions D-01 to D-14 as the product direction for usability work, subordinate to the repository's `AGENTS.md`, accepted decisions on `main`, and any later explicit owner instruction. Do not start a work package whose prerequisites are open. Do not create a second implementation of something listed in the component inventory.
- **If you are the owner**, Part 0 and the findings register (Part 1) are the short version. Decisions you have made are marked **Decided by the owner**; O-1 to O-7 were answered on 3 December 2026.

### Evidence labels

Every claim carries one of these labels, as the brief requires.

| Label | Meaning |
| --- | --- |
| **[OBS]** | Directly observed by me in the running candidate build, with a script and screenshot in `evidence/` |
| **[SRC]** | Documented implementation behaviour, read in the source at the named revision |
| **[EXP]** | Experimentally demonstrated: a repeatable script produced the result, recorded in `evidence/observations.json` |
| **[DOC]** | Stated in a canonical repository document (owner decision, design contract, checkpoint) |
| **[STD]** | Normative standard or official guidance (WCAG, WAI-ARIA APG, law, vendor documentation) |
| **[RES]** | Published research or established human-factors finding |
| **[INF]** | Reasonable inference from the above |
| **[JDG]** | Professional judgement (mine) |
| **[HYP]** | Hypothesis that needs testing with people |
| **[UNK]** | Unknown; what would resolve it is stated |

### What was inspected

| Object | Revision | How |
| --- | --- | --- |
| Canonical `main` | `cf0fb8aa810d17f25226a29b37bb3f1797677ec1` (includes merged PR #149) | Source and documents read |
| PR #148, integrated UX candidate | head `01225e23a42ab931e2dd61ba173c1cc8eaf09586` (open, not merged) | Source read; built with `VITE_E2E=1` and served locally; exercised with Playwright Chromium at 320, 390 and 1280 CSS px, light and dark, Norwegian; axe-core 4.10.3 scan |
| Production `green-core-web.vercel.app` | Not independently bound to a SHA | Loaded once in the owner's built-in browser: header still shows "Lokal arbeidsflate" and "Mer", four views, no Resources. This matches the brief's statement that production is the older `ea5b5ba` build. |
| Owner preview `d86acc5…` | Not inspected | Not needed: the candidate supersedes it, and the brief says not to assume preview findings persist |
| Owner screenshots and recordings | Not available to me | Only the repository's written summaries of them (GC-UX-119–127, 201–215) were used |
| Kartverket kommuneinfo and Brønnøysund Enhetsregisteret | Live responses, 3 Dec 2026 | Queried read-only from the owner's built-in browser (the cloud sandbox's network proxy refused both hosts) |

**Limits that matter.** I did not test on physical phones, with a screen reader, with real users, or with the online Kartverket map (the sandbox blocks it). The candidate's location search could not reach Kartverket from the sandbox, so suggestion behaviour is assessed from source only. I did not run the repository's test suites; I ran my own exploratory scripts. Nothing in this handbook establishes WCAG conformance or user acceptance.

### Companion files

All in the project folder `green-core-ux-handbook/`:

- `registers/findings.json`: the prioritised findings register, machine-readable
- `registers/work-packages.json`: the remediation programme with dependencies
- `registers/terminology.csv`: the bilingual terminology register
- `registers/traceability.csv`: owner requirement → evidence → implementation → acceptance test
- `evidence/scripts/audit.cjs`, `evidence/scripts/coverage.cjs`: the exact Playwright scripts used
- `evidence/observations.json`: raw output of the audit run
- `evidence/screenshots/`: synthetic-data screenshots of the candidate

---

# Part 0 — Executive assessment and principal decisions

## The short answer

Green Core's problems are not mainly visual. They come from four structural causes, and fixing symptoms one owner comment at a time has not removed them.

1. **There is no shared editing contract.** The task editor autosaves field by field through `DraftField` timers and blur events, creates a committed blank record the moment you press "Add", then shows a blocking "Saved" dialog when you press Save. The preparedness form uses local state and saves only on Save. The source-note form is a third model. The workspace name is a fourth. Users cannot predict when their information is committed because the application itself has no single answer. [SRC][EXP]
2. **There is no component layer between React Aria primitives and `App.tsx`.** `App.tsx` is 1,186 lines with 67 `useState` hooks and renders every perspective, editor and dialog inline. `styles.css` styles `.perspectives` in six separate places, uses seven border radii and ten gap values, and has been changed by 50 commits. Each owner correction was applied where it was noticed, so the same concept (status, search, help, dialog dismissal, form layout) now has several implementations. [SRC]
3. **The test suite encodes implementation behaviour, not user outcomes.** For example, `e2e/quick-task-status.spec.ts` asserts that typing a title is written to IndexedDB *without pressing Save*. That is exactly the behaviour the owner rejected (GC-UX-206). No test checks list order after reload, screenshot appearance, focus after deletion or source-note save, or label-in-name. 238 browser tests can pass while basic journeys fail. [SRC]
4. **Geographic capability is organised by data source, not by user need.** The local map is *either* a small Lillestrøm vector package *or* a nationwide overview raster, never both. The overview is blurred beyond recognition at street zoom, the detailed package shows grey outside about 8 × 7 km, and preparedness places store coordinates but throw away the address the user chose. [SRC][EXP]

None of these needs a rewrite. The domain model, the outbox and sync design, the exercise isolation, the recovery work and the qualified data sources are sound and should be kept. The remedy is a small number of shared components and contracts, introduced one journey at a time, with tests that check what a person experiences.

## What is good and must be kept

These are established strengths. A change that weakens any of them is a regression, whatever it improves visually. [SRC][DOC][JDG]

- **One transactional write path** (`repo.ts`): every change updates the item and appends an outbox operation in one IndexedDB transaction. Keep it; the new explicit-save model below commits through it.
- **Field-level conflict rule and idempotent operations** in `@gc/domain`. Keep; new fields (`sortKey`) must fit it.
- **Exercise isolation**: a separate database, journal namespace and disabled exports. Keep.
- **Deleted-item recovery** and terminal sync recovery ledger. Keep.
- **Privacy discipline**: no automatic transmission of stored locations; provider requests only on explicit user input; disclosure at the point of action. Keep exactly.
- **Qualified sources with attribution** (Kartverket, DSB shelters, Protomaps/OSM). Keep and reuse.
- **React Aria Components** as the interaction primitive library. Keep; it already contains the combobox, grid list, drag-and-drop, menu and dialog behaviour this handbook needs, so no new UI framework is required.
- **The perspective concept** (Map answers where, List what, Plan what needs doing, Overview what matters now) [DOC]. Keep the concept; change its presentation on phones.
- **Candidate improvements in PR #148** that I could verify: no horizontal overflow at 320 px in any view or the task editor; 44 px controls in the editor; title before note; blue primary actions; gear on the right; purpose-named file menu; zero axe violations in the states I scanned. [OBS] These do not establish accessibility, but they are real progress and should be merged rather than redone.

## Principal decisions

Each decision states what changes, what does not, and whether my recommendation would stand if the owner preferred the opposite. "Would stand" means I would still recommend it and explain why; it does not mean overriding the owner.

| ID | Decision | Owner preference reversed? |
| --- | --- | --- |
| **D-01** | **Forms commit only on Save.** Ordinary forms (task, note, resource, place, contact, source note, workspace name) keep an uncommitted *draft*, journalled locally for crash recovery, and write one atomic patch on Save. No blank record is created before the first Save. Direct manipulation (status square, reorder, map drag, colour swatch, visibility) still commits immediately with undo. | Would stand. Even if the owner preferred autosave, the current *mixture* is the defect; a consistent autosave model would be acceptable, a mixed one is not. |
| **D-02** | **Save feedback is non-blocking.** Replace the modal "Changes saved / OK" dialog with an inline status next to the Save button plus a polite live announcement. Failures stay visible with Retry until resolved. | Would stand. A modal acknowledgement on every save adds one forced interaction per edit and is not a recognised pattern in GOV.UK, Material or Apple guidance. [STD][JDG] |
| **D-03** | **Task status: one square, three looks, two gestures.** The square toggles *Not done ↔ Done* with one tap (green tick). *Cancelled* (orange, ✕) is set from the row's menu or the editor, and tapping the square on a cancelled task reopens it. The square shows all three states visually, as the owner asked. | **Decided by the owner (O-1, 3 Dec 2026)**, replacing the earlier three-state cycle. Setting Cancelled shows a short Undo notice. |
| **D-04** | **`in_progress` is kept, not migrated.** Existing records keep it. Ordinary rows show it as Not done plus a small "Started" tag; the editor's status control offers it under "More statuses". No data is rewritten. | Would stand. Silent reinterpretation is forbidden by the brief and by `AGENTS.md`. |
| **D-05** | **Persistent manual order via an optional `sortKey`.** Add a fractional-index string to `ItemFields` (optional, like the planning fields). Until a user reorders, lists sort by `createdAt` then `id`. Reordering uses React Aria `GridList` drag-and-drop (already a dependency), plus Move up / Move down in the row menu. | Would stand. Today the order changes on every reload because IndexedDB returns rows by random UUID (EXP-02); this is a correctness defect regardless of preference. |
| **D-06** | **One `LocationPicker`** for every location-bearing form and for map search: a single search box (address and place together), suggestions as you type, a chosen-location summary, "Pick on map", and coordinates in a collapsed section. The chosen address is stored with the record. | Would stand. Duplicated search logic is a maintenance and privacy risk. |
| **D-07** | **Offline maps are layered, not switched.** The nationwide Kartverket overview from PR #149 becomes a permanent underlay in offline mode; detailed packages draw on top inside their bounds. Beyond the overview's useful zoom the app says "Less detail here offline" and offers the online map as an explicit, disclosed choice. | Would stand. This reuses existing assets and removes grey areas without inventing geography or sending the viewport anywhere. |
| **D-08** | **A generated nationwide municipality catalogue.** Build it at release time from Kartverket kommuneinfo (357 municipalities, Norwegian and official Sámi names) joined with Brønnøysund Enhetsregisteret (338 of 357 have a registered website on 3 Dec 2026). Only verified links are shown. The three hand-reviewed "water" links stay as reviewed destinations; nothing else is invented. | Would stand. |
| **D-09** | **Useful sources live where people need them.** Add a compact "Useful sources" section to Overview (the "what matters now" perspective). Keep the Settings › About entry. The source dialog returns to whichever parent opened it. | Would stand if the owner preferred Settings only: the Settings path stays; the Overview entry is additive. |
| **D-10** | **On phones, perspectives become a bottom tab bar.** Five equal tabs with icon and label at the bottom, one row. The current two-row segmented control at the top costs about 100 px of map height at 390 px width. Desktop keeps a top tab row. | **Decided by the owner (O-2, 3 Dec 2026).** |
| **D-11** | **A small component layer, not a new framework.** Extract the components in Part 3 into `apps/web/src/ui/` and `apps/web/src/features/`, consolidate CSS into token-based component files, and move state out of `App.tsx` per feature. Do this incrementally inside the work packages, never as a standalone "refactor everything" PR. | Would stand. |
| **D-12** | **Ordinary vs advanced is a property of the form, not hidden HTML.** The ordinary task editor shows Title, Note, Status, Location (if any) and "Last changed … by Me". Priority, deadline, prerequisites, related item, source type, verification, observed/valid times and the free-text Reference move into one "More details" disclosure that remembers if it is open per user. Records that already have values show a one-line summary so information is never invisible. The Reference field is renamed "Name or reference (optional)" (owner decision O-3). | Would stand; Reference placement **decided by the owner (O-3, 3 Dec 2026)**. |
| **D-13** | **Tests assert user outcomes.** Every work package ships at least one journey test that would have caught the original defect (examples in Part 11), and the PR shows screenshots at 390 and 1280 px. Tests that encode rejected behaviour are rewritten, not deleted. | Would stand. |
| **D-14** | **Accessibility target: WCAG 2.2 AA as an engineering requirement.** Legal applicability to Green Core in its current private, non-commercial form is uncertain (Part 9); the engineering target does not depend on it. | Would stand. |

## Highest-impact findings

The full register is Part 1. The ten that matter most, in priority order:

| # | ID | Finding | Evidence | Severity |
| --- | --- | --- | --- | --- |
| 1 | GC-UX-301 | Pressing Add creates a committed blank record; typing commits without Save | [EXP] | P0 integrity |
| 2 | GC-UX-302 | List and task order changes on every reload | [EXP] | P0 integrity |
| 3 | GC-UX-303 | Deleting moves keyboard focus to the page body; the Undo notice disappears after about 1.4 s | [EXP] | P1 accessibility |
| 4 | GC-UX-304 | Preparedness place discards the address the user selected; only coordinates are saved | [SRC] | P1 data loss of user intent |
| 5 | GC-UX-305 | Offline map is grey outside a small area, and the nationwide overview is an unreadable blur at street zoom | [EXP] | P1 |
| 6 | GC-UX-306 | Two vocabularies for task status (Ikke gjort/Gjort vs Åpen/Ferdig/Pågår) on the same screen | [OBS] | P1 |
| 7 | GC-UX-307 | Every Save opens a blocking modal that must be dismissed with OK | [EXP] | P1 friction |
| 8 | GC-UX-308 | Municipality search covers 3 of 357 municipalities and cannot find Sámi names | [EXP] | P1 |
| 9 | GC-UX-309 | Map basemap button's accessible name does not contain its visible text ("Velg kartgrunnlag" vs "Lokalt kart"), and "Kartlag" means something else | [SRC][OBS] | P1 accessibility |
| 10 | GC-UX-310 | After saving a source note, focus is lost to the page body | [EXP] | P1 accessibility |

## Owner decisions (decided 3 Dec 2026)

The owner answered O-1 to O-7 on 3 December 2026 in the project thread [DOC]. These are now product decisions. Agents implement them as written and do not reopen them without a new owner instruction.

| # | Question | Owner decision | Where it is implemented |
| --- | --- | --- | --- |
| **O-1** | Task status gesture | Tapping the square switches a task between *Not done* and *Done* (green tick). *Cancelled* (orange ✕) is set from the row menu or the editor, with a short Undo notice. | D-03, Part 5 status control, WP-C2 |
| **O-2** | Phone navigation | On phones, the two-row tab strip at the top becomes one bottom bar with five icon tabs. | D-10, C-15, WP-G1 |
| **O-3** | Reference field | Move "Reference" out of the ordinary task editor into "More details", renamed "Name or reference (optional)". If nobody uses it later, it can be removed without losing exported data. | D-12, Part 5B names, WP-C1 |
| **O-4** | Location in templates | A template may include map areas, lines and points, but only the ones the user ticks. Preparedness places and contacts can be included only through toggles in the resource library: per item, plus Select all / Deselect all. Follow-up: each task entry may have an optional "Who to contact" list of none, one or several contacts, saved with the template and editable later. | Part 5 templates, Part 5B resource library, WP-C4 |
| **O-5** | Nationwide detailed maps | Available for all of Norway, but loaded or downloaded by region at first. | Part 7, WP-R1 |
| **O-6** | Contacts | Contact information is typed in by hand, never fetched from a register. An address uses the address search or a free-text label or nickname. | Part 5B, WP-G2, WP-D2 |
| **O-7** | Municipality website links | Keep Brønnøysundregistrene as the build-time source of official municipality website links. | Part 8, WP-F1 |

O-4 changes the earlier recommendation, which excluded preparedness places and contacts from templates entirely. Part 5 now specifies how to include them without breaking the private, device-only boundary.

---

# Part 1 — Revision-bound current-state audit and findings register

New findings use IDs **GC-UX-301 onwards** so they do not collide with the existing GC-UX-101–127 and 201–215. Where a new finding extends an existing one, the link is given. All findings were observed on PR #148 head `01225e2` unless stated. Experiments are numbered EXP-01 to EXP-13 and are reproducible with `evidence/scripts/`.

Severity scale (consequence, not appearance):

- **P0** loses, corrupts or misrepresents user data, or makes an essential journey impossible
- **P1** essential journey works but with a material accessibility barrier, high error risk or high friction in frequent use
- **P2** consistency, comprehension or efficiency defect in less frequent use
- **P3** refinement

## Experiments performed

| Exp | What was done | Result |
| --- | --- | --- |
| EXP-01 | Plan › Add task; inspect IndexedDB before typing; type a title; wait 0.8 s; close without Save | A task row with empty title exists immediately after Add. The typed title is in IndexedDB without Save. Add + Close leaves a committed "Oppgave uten navn". |
| EXP-02 | Create tasks A, B, C, D in order with Save; read Plan order; reload; read again. Run twice. | Run 1 after reload: A, B, *[earlier]*, *[blank]*, C, D. Run 2 after reload: A, B, D, *[blank]*, *[earlier]*, C. Order differs before/after reload and between runs. |
| EXP-03 | Select a task, press Delete; time the notice; read `document.activeElement` | Notice "Slettet · Angre" visible ≈1.4 s (1,421 and 1,456 ms; code sets 1,000 ms). Focus lands on `BODY`. |
| EXP-04 | Save four tasks with the Save button | Each Save opens a modal: "Endringene er lagret · Lagret på denne enheten · OK". |
| EXP-05 | Editor field order and labels | Lukk, Lagre, Slett, Tittel, Notat, Oppgavestatus [Åpen, Pågår, Ferdig, Avbrutt], Sist oppdatert, Endret av, Referanse (valgfritt), advanced icon |
| EXP-06 | Settings › Om › Offisielle kilder › Kommunal informasjon; type Tromsø, Lil, Kautokeino, Guovdageaidnu, xyz | Only "Lil" → Lillestrøm. Input has no combobox role, no `aria-expanded`, no `aria-controls`. |
| EXP-07 | Source note: choose source, fill title and summary, Save; repeat; press Escape | Dialog stays open after each save (correct). Status "Notatet er lagret på denne enheten." Focus goes to `BODY` both times. Escape closes the whole stack (matches owner rule). |
| EXP-08 | Overflow, small targets, label/control collision at 320 and 390 px in five views and the editor | No horizontal overflow; no label/control overlap detected; editor controls 44 px; checkboxes 20 px; attribution links 15 px tall. |
| EXP-09 | Broken `aria-labelledby` / `aria-describedby` / `for` references in map, plan, settings and sources states | None found in those states. The owner-reported DevTools warning (GC-UX-210) was **not reproduced**; its source remains unknown. |
| EXP-10 | axe-core 4.10.3 (WCAG 2.0–2.2 A/AA rules) on map, plan, settings, sources, phone editor | 0 violations. This is a screening result, not conformance. |
| EXP-11 | Default offline map; jump to the edge of Lillestrøm package at z13 and to Oslo at z12 | Inside: detailed vector map. Oslo: entirely grey, with "utenfor kartutsnitt" chip added to the header (layout shifts down ≈48 px) and a warning on the map. |
| EXP-12 | Choose "Last ned eller vis Fastlands-Norge"; view Oslo z12 and Lillestrøm z14 | Map becomes an unreadable blur at both. The detailed Lillestrøm package is hidden while the overview is active. Label shown: "Fastlands-Norge (offline)" (English word in Norwegian UI). |
| EXP-13 | Kartverket kommuneinfo and Brønnøysund KOMM units, live | 357 municipalities; 12 have an official name different from the Norwegian name (Sámi or Kven/Sámi forms, e.g. Guovdageaidnu/Kautokeino); 2 duplicate names (Våler 3419/3114, Herøy 1818/1515). Brønnøysund: 357 KOMM units, one per municipality number; 338 have `hjemmeside`; 19 do not (including Lillestrøm). |

## Findings register

Each entry: journey · evidence · observed → expected · consequence · cause · convention · fix (work package) · acceptance.

### GC-UX-301 — Add creates a committed blank record; edits commit without Save (P0)

- **Extends** GC-UX-206. **Journey:** create a task, note or resource; edit any of them. **Users:** everyone.
- **Evidence:** EXP-01 [EXP]; `App.tsx` `addLocalItem` calls `createItem()` before the editor opens [SRC]; `DraftField` flushes on 400 ms timer, blur, `visibilitychange`, `pagehide` and unmount unless `manualSave` [SRC].
- **Observed:** Add → blank committed record; typing → committed after 400 ms; Close → kept. Save only acknowledges.
- **Expected:** nothing exists until Save; Cancel/Close with changes asks Keep editing / Discard; Save commits all fields at once.
- **Consequence:** blank "Untitled task" rows accumulate; half-typed text enters exports and future sync; users cannot back out of an edit; the Save button misleads.
- **Cause:** design decision UX-03/"Save as acknowledgement" (now superseded) [DOC], implemented per field rather than per form.
- **Convention:** explicit-commit forms with draft recovery: GOV.UK pattern of saving on Continue, iOS edit sheets with Cancel/Done, Google Contacts edit with Save/Cancel. [STD][JDG]
- **Fix:** WP-B1 (form transaction), WP-B2 (create-on-save).
- **Acceptance:** Add + Close with no input creates no record; typing then closing prompts and Discard leaves the stored record byte-identical; Save writes one outbox `patch` (or one `create`) containing all changed fields; killing the tab mid-edit and reopening offers "Restore unsaved changes" without having committed them.

### GC-UX-302 — Order changes after reload (P0)

- **Journey:** Plan, List, Resources, templates. **Users:** everyone with more than a few items.
- **Evidence:** EXP-02 [EXP]; `repo.ts` `liveItems` uses `where("workspaceId").equals(...)` with no sort, so Dexie returns rows ordered by the compound of index value then primary key, a random UUID [SRC][INF].
- **Observed:** new items appear at the end until reload, then jump to a pseudo-random position.
- **Expected:** stable order: manual if the user has reordered, otherwise creation order.
- **Consequence:** users lose their place, cannot rely on sequence for checklists, and see the app as unreliable.
- **Fix:** WP-A1 (immediate: sort by `createdAt`, `id`), WP-C3 (manual order).
- **Acceptance:** test in Part 12 (ordering.spec) passes on all three browser projects.

### GC-UX-303 — Delete loses focus and the undo window is ≈1.4 seconds (P1)

- **Extends** GC-UX-111. **Evidence:** EXP-03; `App.tsx` toast timer 1,000 ms; focus is not moved after the editor unmounts [SRC][EXP].
- **Observed:** focus on `BODY`; keyboard and screen-reader users must start from the top of the page; Undo vanishes before most people can reach it.
- **Expected:** focus moves to the next row (or the list heading if none); the notice stays until dismissed or for at least 10 seconds and pauses on hover/focus; Deleted Items remains the durable recovery.
- **Standards:** WCAG 2.2 SC 2.4.3 Focus Order, 2.2.1 Timing Adjustable [STD]; Material Design's snackbar guidance uses a 4–10 second display range, which is still short for an undo that keyboard users must reach [STD][JDG].
- **Fix:** WP-A2. **Acceptance:** after Delete, `document.activeElement` is the next row's main button; the Undo button is reachable by Tab and still present after 8 s.

### GC-UX-304 — Preparedness place throws away the chosen address (P1)

- **Extends** GC-UX-203. **Evidence:** `PreparednessPanel.tsx` keeps `placeText` only in component state; `PreparednessRecord` place schema is `{id,label,longitude,latitude,updatedAt}` (strict) [SRC].
- **Observed:** user searches "Storgata 1", picks it, saves; the saved row says only "Sted". Reopening shows coordinates, not the address.
- **Expected:** the row shows "Storgata 1, 2000 Lillestrøm"; the record remembers the address and how the location was chosen.
- **Consequence:** the address-first requirement is met at entry but lost at storage, so every later view falls back to coordinates.
- **Fix:** WP-D2 (preparedness v2 schema with `address`). **Acceptance:** Part 6 tests.

### GC-UX-305 — Offline map discontinuity and unusable overview zoom (P1)

- **Extends** GC-UX-209. **Evidence:** EXP-11, EXP-12; `map-core.ts setOfflineVisibility()` shows vector layers *or* the Norway raster, never both; Norway raster `maxzoom` is the pack's z9 and MapLibre over-zooms it without limit [SRC][EXP].
- **Expected:** continuous geography at all zooms; honest "less detail here" when only the overview exists; no automatic online request.
- **Fix:** WP-E1 (layer stack), WP-E2 (coverage status), WP-E3 (labels). **Acceptance:** Part 7.

### GC-UX-306 — Two vocabularies for task status (P1)

- **Evidence:** `i18n.ts` has `taskCycleLabels` (Ikke gjort, Pågår, Gjort, Avbrutt) and `workStatuses` (Ingen status, Åpen, Pågår, Ferdig, Avbrutt). The Plan row uses the first, the editor select, filters, List and Overview use the second [SRC][OBS].
- **Consequence:** the same state is "Ikke gjort" on the row and "Åpen" in the editor beside it. Users must learn that they are the same.
- **Fix:** WP-A3 (one vocabulary, Part 10). **Acceptance:** a unit test asserts every status label used in UI comes from one catalog key per state.

### GC-UX-307 — Blocking modal on every Save (P1)

- **Evidence:** EXP-04; `saveSelected()` calls `saveDialog.showModal()` [SRC].
- **Consequence:** one extra forced interaction per save; on the map the dialog's close also closes the selection, which differs from other views.
- **Fix:** WP-B1 (inline save status). **Acceptance:** Save leaves focus on Save (or returns to the parent per journey rules), shows "Saved" inline, announces it politely, and no `dialog[open]` appears.

### GC-UX-308 — Municipality catalogue: 3 of 357; no Sámi names; no combobox semantics (P1)

- **Extends** GC-UX-208. **Evidence:** EXP-06, EXP-13; `reference-data/municipal-sources.json` [SRC][EXP].
- **Fix:** WP-F1 (generated catalogue), WP-F2 (combobox). **Acceptance:** Part 8.

### GC-UX-309 — Map controls: name mismatch and overloaded "layers" (P1)

- **Evidence:** basemap button has visible text "Lokalt kart" (or the current map name) with a layers icon, but `aria-label="Velg kartgrunnlag"`; the separate visibility button is visibly "Kartlag" [SRC][OBS].
- **Standard:** WCAG 2.2 SC 2.5.3 Label in Name: the accessible name must contain the visible text, so speech-input users can say what they see [STD].
- **Consequence:** two buttons both mean "layers"; voice users cannot activate the first by its label.
- **Fix:** WP-E3: one "Kart" (map) button with icon opens one sheet containing *Background map* (radio list) and *Show on map* (checkboxes). Accessible name = visible text.

### GC-UX-310 — Focus lost after saving a source note (P1)

- **Extends** GC-UX-205. **Evidence:** EXP-07; the submit button becomes disabled while busy and the fields clear, so the focused element disappears [SRC][INF].
- **Expected:** after "Saved", focus moves to the Title field, ready for the next note, and the status is announced.
- **Fix:** WP-F3.

### GC-UX-311 — Ordinary task editor still shows "Referanse (valgfritt)" and a copy button on the field being edited (P2)

- **Extends** GC-UX-204, 214. **Evidence:** EXP-05, `d-task-editor.png` [OBS]. The Reference field is visible by default; the title and note inputs each carry a Copy button although the user is typing in them.
- **Fix:** WP-C1 (D-12). Copy buttons belong on read-only presentations (selection card, resource row), not on inputs.

### GC-UX-312 — Status chip in the header causes layout shift when panning (P2)

- **Evidence:** EXP-11: entering "outside coverage" adds a text chip to the top bar, pushing navigation and map down ≈48 px on a 390 px phone [OBS].
- **Consequence:** the map jumps while the user is panning; repeated shifts are disorienting.
- **Fix:** WP-E2: map coverage status belongs on the map (overlay pill), not in the global header. The header status icon keeps storage/connection/update.

### GC-UX-313 — Two-row perspective navigation on phones (P2)

- **Evidence:** `contact-390.png`: five perspectives wrap into 3 + 2 rows; header + navigation + two-line footer take ≈205 of 844 px [OBS].
- **Fix:** WP-G1 (D-10). **Acceptance:** at 390 × 844, the map canvas visible height ≥ 640 px with no overlays open.

### GC-UX-314 — Resources perspective opens on a form, with flush button and search (P2)

- **Evidence:** `contact-390.png` (Ressurser): the "Legg til ressurs" button touches the search input with no gap; the preparedness add-form and two paragraphs of explanation render above the list [OBS].
- **Fix:** WP-G2: list first, single "Add" button opening a sheet; shared `Stack` spacing.

### GC-UX-315 — Two near-identical preparedness sections in Plan (P2)

- **Evidence:** Plan shows "Beredskapssteder og kontaktpersoner" and "Mine steder – egenberedskap" as separate disclosures (`d-task-editor.png`) [OBS]. The first is the private preparedness store; the second links tasks to map points [SRC].
- **Consequence:** users cannot tell which to use. **Fix:** WP-G2: preparedness places and contacts live in Resources; the task-to-place link moves into the task editor's Location field.

### GC-UX-316 — Overview shows an "In progress" count and three primary-blue download buttons (P2)

- **Evidence:** `contact-390.png` (Oversikt) [OBS]. "Pågår" is not part of the ordinary status model; the export buttons use the primary style three times.
- **Fix:** WP-G3: show "Started" count only if > 0; export as one "Download" menu button (secondary style) with three choices.

### GC-UX-317 — Help icons alone on empty rows (P2)

- **Extends** GC-UX-202. **Evidence:** `contact-coverage.png` basemap sheet: two "i" buttons on their own rows with no visible relation to any option [OBS]; `HelpHint` renders a `div.help-line` wrapper with `help-alone` when it has no children [SRC].
- **Fix:** WP-A4: `HelpHint` must be attached to a label (`<Field help=…>` slot) or replaced by a one-line description under the option.

### GC-UX-318 — Mixed language in Norwegian UI (P3)

- **Evidence:** "Fastlands-Norge (offline)" [OBS]. **Fix:** Part 10 term "uten nett".

### GC-UX-319 — Copy feedback live region is created at the same time as its message (P3)

- **Evidence:** `CopyContent.tsx` mounts `<span role="status">` only when state changes [SRC]. Several screen readers do not announce content inserted together with a new live region. [STD: WAI-ARIA live region guidance][INF]
- **Fix:** WP-A4: one persistent app-level announcer (`useAnnounce`) used by copy, save, delete and template actions.

### GC-UX-320 — Location search requires choosing "Address" or "Place name" first (P2)

- **Evidence:** `LocationSearch.tsx` `<select>` of kind; results list is plain buttons, not a combobox; debounce 650 ms; minimum 3 characters [SRC].
- **Consequence:** users must know Kartverket's data model; typing a landmark in "Address" mode returns nothing.
- **Fix:** WP-D1 (unified picker). **Acceptance:** Part 6.

### GC-UX-321 — `App.tsx` and `styles.css` structure prevents consistency (P2, root cause)

- **Evidence:** 1,186 lines, 67 `useState`; CSS: 451 rules, `.perspectives` defined in 6 places, 7 radii, 10 gap values, 27 hard-coded hex colours outside `:root`, 50 commits to `styles.css` [SRC].
- **Fix:** D-11, executed incrementally inside WP-A to WP-G.

### GC-UX-322 — Status select in the map selection card duplicates the square (P3)

- The selection card on the map offers a full four-value `<select>`. With D-03 the card shows the same square used in rows. [SRC]

### Owner findings reconciled

| Owner ID | State on candidate `01225e2` | Disposition |
| --- | --- | --- |
| GC-UX-201 status square | Implemented as cycle, with labels; vocabulary inconsistent (301/306) | Revise per D-03, WP-C2 |
| GC-UX-202 spacing/collisions | No collision or overflow detected in inspected states [EXP]; floating help icons persist (317) | Partly fixed; finish with WP-A4 |
| GC-UX-203 address-first places | Search present; address discarded on save (304); coordinates collapsed | Partly; WP-D1/D2 |
| GC-UX-204 ordinary task editor | Advanced hidden behind icon; Reference still visible (311) | Partly; WP-C1 |
| GC-UX-205 source-note return | Save keeps dialog; Close returns to Settings; focus lost (310) | Mostly; WP-F3 |
| GC-UX-206 premature commit | Still present (301) | Open; WP-B1/B2 |
| GC-UX-207 templates and ordering | Not implemented; order unstable (302) | Open; WP-C3/C4 |
| GC-UX-208 nationwide municipalities | 3 entries (308) | Open; WP-F1 |
| GC-UX-209 grey map | Present; overview exists but is switched, not layered (305) | Open; WP-E1 |
| GC-UX-210 ARIA warning | Not reproduced (EXP-09) | Keep open with the method in Part 9 |
| GC-UX-211–213 workspace name, resources, copy | Implemented; issues 314, 315, 319 | Refine |
| GC-UX-214–215 actor language, About, version | "Endret av: Meg" and version in footer observed [OBS] | Accept after device check |
| "No arbeidsflate / Mer" (owner) | Fixed in candidate; **still present in production** | Ship with the next release |


### GC-UX-323 — Dark theme selected-tab accent contrast about 2.8:1 (P2)

- **Evidence:** computed from the dark-theme tokens in `styles.css` (Part 3 contrast table) [SRC][INF]; not checked on a device.
- **Standard:** WCAG 2.2 SC 1.4.11 Non-text Contrast requires 3:1 for state indicators [STD].
- **Fix:** WP-A4 (tokens). **Acceptance:** a token-pair contrast unit test passes for light and dark.
