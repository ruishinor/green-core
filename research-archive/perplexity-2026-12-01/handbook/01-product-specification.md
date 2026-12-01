# Volume 01 — Product Specification and Capability Architecture

Labels: [V] verified · [O] observed · [D] documented · [I] inference · [A] assumption · [H] hypothesis · [J] judgement · [R] recommendation · [U] unknown (Volume 00 §1).
Upstream IDs (J01–J15, N01–N08, CAP-01…CAP-30, WF-01…WF-19) refer to the discovery report `CoRe Awareness — Independent Deep Research.md` in the Project files. They are kept so that every Green Core requirement can be traced back to the user need it serves.

## 1. What Green Core is

**One sentence.** A private, map-first workspace in which a closed community records what it knows about places, sees official warnings and service disruptions next to its own observations, plans and coordinates simple activities, and keeps working without a network.

**ELI18.** Think of a shared paper map on a kitchen wall, where neighbours draw the flooded field, pin "generator available here" and write "road closed since 14:00 (I saw it)". Green Core is that map, plus: it remembers who wrote what and when, shows the official MET/NVE warnings on top, works on a phone in the rain without coverage, and syncs when the network returns.

### 1.1 What it is not (scope boundaries that protect users)

| Not | Why it matters | Consequence in design |
|---|---|---|
| An official warning channel | Official warnings come from MET, NVE, the police, municipalities and Nødvarsel. A community tool that looks official can mislead [J] | Official content is shown as a **read-only mirror** with its source, issue time and a link to the original. Green Core never rewrites or re-issues a warning |
| An emergency service or dispatcher | Emergencies go to 112/110/113 | A permanent "Ring 112/110/113 i nødsituasjoner" entry. No feature implies Green Core will alert authorities |
| A system of record for person data | Norwegian voluntary search-and-rescue (SAR) guidance keeps personal information out of shared map objects (discovery G.3, FORF) [V via discovery] | Geometry carries no personal data. Person data is out of scope until a deliberate decision (Volume 10 §4) |
| A replacement for institutional tools (FAKS, CIM, SARTopo in organised SAR) | Those tools hold the formal record and their own access rules | Export to open formats; no attempt to integrate with restricted government systems [R] |

### 1.2 Programme context

- Initially a **private, closed, non-commercial community programme** (owner in Lillestrøm, Akershus [A]: the owner's stated location; pilot geography is assumed to be Lillestrøm municipality until the owner says otherwise).
- Future options to preserve, not to optimise for: commercial operation, transfer to an association or municipality, open-sourcing. Concretely, this means: permissive-licence dependencies only (Volume 10), documented data provenance, no lock-in to a single hosting vendor, clean export of everything (Volume 06 §7).
- **Opposite-preference test** (assignment requirement). If the owner preferred a commercial product from day one, would the recommendations change? Mostly no: the same architecture works. The differences would be (a) a sooner need for a formal DPIA and data-processing agreements, (b) Kartverket's Geovekst tile restrictions would matter more, and (c) accessibility law would more clearly apply. These are flagged in Volume 10 rather than assumed away. If the owner preferred native apps over a web app, the recommendation would still be web-first for M0–M3 (ADR-002); the native shell is a reversible later step.

## 2. Users and their situations

| Segment | Typical situation | Primary jobs (discovery IDs) | Device reality [A] |
|---|---|---|---|
| Household / individual | Preparing, checking warnings, marking own places | J01, J03, J05, J11 | Personal phone, sometimes laptop |
| Neighbourhood volunteer | Helping during an event, reporting what they see | J02, J03, J06, J07 | Phone outdoors, gloves, poor coverage |
| Activity coordinator | Running a cleanup, search, shelter check, event | J04, J08, J09, J12, J14 | Laptop + phone; needs overview and handover |
| Observer / viewer | Kept informed; not editing | J05, J08 | Phone |
| Exercise organiser | Rehearsing a scenario without polluting real data | J09 | Laptop |

Negative needs (things that must not happen) are binding constraints: overload (N01), personal data on shared maps (N02), tool failure after the old method was removed (N03), confident machine suggestions (N04), exposure by crowd content (N05), double work (N06), lost detail at boundaries (N07), blocked by login or install (N08).

## 3. Design principles (each one is testable)

| ID | Principle | How to recognise a violation |
|---|---|---|
| P-1 | **Commit first.** Anything drawn or typed is saved locally at once; there is no "Save" button | Reload during editing loses data (test: `e2e/benchmark.spec.ts` step 7) |
| P-2 | **Map stays usable.** Panels never block panning/zooming unless the user asked for a full-screen view | Map centre cannot change while the sheet is open (benchmark step 6) |
| P-3 | **Object first.** Every capability (verification, task, export, history) attaches to an item or a workspace, not to a separate module page | A new top-level navigation entry appears for a feature that belongs to an item |
| P-4 | **Show where data came from.** Every item shows source type and age; official mirrors show issuer and validity | An item renders without "who/when/source" in its details |
| P-5 | **Honest status.** The app shows what is only on this device, what is waiting to sync and what failed | Outbox has entries but the UI says "synced" |
| P-6 | **Every map action has a non-map path.** List view, keyboard, coordinates entry | A task can only be done by pointer on the canvas |
| P-7 | **Geography means what the source says.** A warning polygon is a "provider-defined warning area", not "the flooded area" | UI text says "affected" for an area that is only a warning polygon |
| P-8 | **Person-free geometry.** | A shared item's free text contains a phone number with no hint shown (M3+) |
| P-9 | **Degrade, don't fail.** Each external source can be down without breaking the app | One adapter's HTTP 500 shows an error banner for the whole app |

## 4. Capability architecture

Green Core has **five layers of capability**. Each depends only on layers above it in this list.

```
1. Core canvas        map, drawing, items, styles, selection, undo              (M0–M1)
2. Local resilience   local database, outbox, offline basemap, import/export    (M1)
3. Awareness          official warnings, disruptions, reference layers, search   (M1–M2)
4. Collaboration      accounts, workspaces, roles, sync, conflicts, history      (M2–M3)
5. Coordination       tasks, activities, volunteers, briefs, handover, exercises (M4)
   Conditional        native shell, location sharing, tracks, routing, mesh, institutional interop (M5)
```

### 4.1 Perspectives (views of the same workspace)

Four perspectives show the **same items**; they are views, not separate data.

| Perspective | Shows | First milestone | Reference |
|---|---|---|---|
| **Map** | Items and layers on the map; drawing | M0 | WF-03, WF-04, WF-05 |
| **Items** (Liste) | Searchable, filterable, keyboard-friendly list of items; the accessible alternative to the map | M0 (basic) / M1 (search, filter) | CAP-30 |
| **Plan** | Items that are tasks or plan steps, grouped by status or time | M4 | CAP-11, CAP-29 |
| **Brief** | Generated summary: what / so what / next; changes since last look; printable | M3 (changes) / M4 (brief) | CAP-13, CAP-14, CAP-25 |

### 4.2 Workspace types

| Type | Purpose | Visibility | Milestone |
|---|---|---|---|
| Personal | My own places and notes | Only me | M0 (local) / M2 (synced) |
| Shared | A community, group or activity | Members with roles owner/coordinator/member/viewer | M2 |
| Exercise | Rehearsal; clearly marked, never mixed with real data | Members; banner "ØVELSE" on every screen and export | M4 |

## 5. Requirement catalogue

Status column describes the reference slice on 2026-12-01: **Impl+Test** = implemented and covered by an executed automated test; **Partial** = some of it implemented; **Design** = designed in this handbook, not implemented; **Deferred** = conditional (M5).

| ID | Requirement (what the user can do) | Upstream | Milestone | Slice status | Volume |
|---|---|---|---|---|---|
| GC-R01 | Have a personal workspace that works without an account | J01, N08 | M0 | Impl+Test (local only) | 06 |
| GC-R02 | Create points, lines and areas; annotations (text labels) and routes (ordered lines with waypoints) | CAP-01 | M0 (point/line/area), M1 (annotation), M4 (route) | Partial (point/line/area) | 04 |
| GC-R03 | Draw with tap/click per vertex while panning/zooming; finish, cancel, undo last vertex | WF-04, CAP-03 | M0 | Impl+Test | 04, 05 |
| GC-R04 | Select an item; edit title, note, colour, transparency; move/reshape geometry | WF-05 | M0 (fields), M1 (geometry edit) | Partial (fields) | 04, 05 |
| GC-R05 | Delete with undo; recently-deleted list | CAP-03, WF-12 | M0 (undo toast), M1 (list) | Partial (toast) | 05 |
| GC-R06 | Classify items: note, observation, resource, hazard, plan step, task | CAP-02, G.1 | M1 | Design | 06 |
| GC-R07 | Record provenance: author, created/updated time, source type (own/relayed/official/imported), verification state | CAP-10, G.2 | M1 (source, times), M3 (verification) | Partial (times, author) | 06 |
| GC-R08 | Search my items and Norwegian place names/addresses | WF-02 | M2 (revised, see note) | Design (APIs verified, Volume 03) | 03, 05 |
| GC-R09 | See items as Map and as Items list with full parity of essential actions | CAP-30 | M0 | Impl+Test (list open/edit) | 05 |
| GC-R10 | Work fully offline for an area prepared in advance; see what is stored and how large | CAP-04, CAP-05 | M1 | Partial (one fixed region) | 07 |
| GC-R11 | See official MET and NVE warnings as read-only layers with issuer, validity and link | CAP-06 | M2 (revised, see note) | Partial (parsers tested; no UI) | 03, 09 |
| GC-R12 | Know whether my items overlap a warning area, worded as "overlaps provider-defined warning area" | CAP-06, P-7 | M2 (revised, see note) | Partial (relation function tested) | 09 |
| GC-R13 | Import GeoJSON/KML/GPX; export GeoJSON (lossless), KML/GPX (lossy, with warning) | CAP-24 | M1 | Impl+Test | 06 |
| GC-R14 | Print or save a portable brief (PDF/HTML) with "valid as of" and attribution | CAP-25 | M3 | Design | 05, 09 |
| GC-R15 | Create an account only by invitation; sign in; sign out | N08 (balanced) | M2 | Impl+Test (server) | 08 |
| GC-R16 | Create a shared workspace; invite by e-mail with a role; remove members | CAP-07, CAP-09 | M2 | Partial (create, invite; no removal) | 08 |
| GC-R17 | Edits sync between devices; offline edits arrive exactly once | J06 | M2 | Impl+Test | 07, 08 |
| GC-R18 | Concurrent edits to the same field are shown as a conflict, never silently overwritten | G.2 | M2 (detect), M3 (resolve UI) | Partial (detect + record) | 08 |
| GC-R19 | Members cannot read or write workspaces they do not belong to, even through bugs in the API layer | CAP-07 | M2 | Impl+Test (API + RLS) | 10 |
| GC-R20 | See "changes since I last looked" | CAP-13 | M3 | Design | 08 |
| GC-R21 | Per-item history (who changed what, when) | G.2 | M3 | Partial (ops log stored; no UI) | 06 |
| GC-R22 | Reference layers: DSB public shelters, Kartverket topographic map (online), address points | CAP-16, CAP-26 | M1 (shelter snapshot, Kartverket topo), M2 (address points, live shelter source) | Partial (shelter parser tested) | 03, 09 |
| GC-R23 | Transport and road disruptions (Entur, Statens vegvesen) on the map | CAP-23 | M3 | Design (Entur verified; Vegvesen needs account) | 03, 09 |
| GC-R24 | Household preparedness: my places, checklist, preparedness friends | CAP-20 | M4 | Design | 01 §6 |
| GC-R25 | Geographic tasks: area → task with status, claim, review | CAP-11 | M4 | Design | 08 |
| GC-R26 | Volunteer coordination: join an activity by link/QR as a guest; pause presence | CAP-09 | M4 | Design | 08 |
| GC-R27 | Activity planning with templates (cleanup, search, event, shelter check) | CAP-29 | M4 | Design | 08 |
| GC-R28 | Handover and summaries: brief (what/so what/next), acknowledgement | CAP-14 | M4 | Design | 08 |
| GC-R29 | Exercise workspaces clearly separated from real ones | — | M4 | Design | 08 |
| GC-R30 | Location readback card (address, decimal degrees, UTM 32/33) | CAP-19 | M1 | Design | 04 |
| GC-R31 | Accessibility: WCAG 2.2 AA target, 44 px targets, screen-reader announcements, keyboard drawing alternative | CAP-30 | M0 (targets) → M3 (audit) | Partial | 05, 10 |
| GC-R32 | Public-service disruption items (power, water, mobile coverage) entered by members, with source type | CAP-23 | M3 | Design (no open source found, Volume 03 DS-17) | 03 |
| GC-A01 | Native app shell (Capacitor) for background location, push and Bluetooth | CAP-27, H.3 | M5 | Deferred | 02 ADR-002 |
| GC-A02 | Location sharing with expiry and one-tap stop | J10 | M5 | Deferred | 10 §4 |
| GC-A03 | Track recording (battery-aware) | CAP-28 | M5 | Deferred | — |
| GC-A04 | Routing | WF-06 | M5 | Deferred (licence notes in OSS register) | — |
| GC-A05 | Mesh radio (Meshtastic) / TAK bridge | CAP-27 | M5 | Deferred (GPL; native only) | — |
| GC-A06 | Institutional interoperability (EDXL-SitRep-shaped export, CAP consumption beyond MET/NVE) | CAP-24 | M5 | Deferred | 09 |

**Revision note (2026-12-01, while writing Volume 12).** GC-R08, GC-R11 and GC-R12 moved from M1 to M2. Reason: rule S-1 (Volume 03) requires the server to fetch third-party APIs, and no server is deployed until M2 [J]. Search would also need a proxy (Volume 03 DS-08). If the owner wants warnings in the personal milestone, pull WP-2.1 (a server without accounts) and WP-3.1 into M1; the rest of the sequence is unchanged.

Acceptance tests for every requirement: `registers/requirements-acceptance-matrix.csv`. Implementation locations: `registers/requirements-traceability-matrix.csv`.

## 6. Small specifications that later volumes rely on

### 6.1 The benchmark interaction (GC-R03/R04, WF-04)

Starting state: map visible, nothing selected.
1. User presses **Legg til** (bottom-right) → menu **Område / Linje / Punkt**.
2. User selects **Område**. A bar at the top says "Trykk på kartet for å sette hjørner. Du kan flytte og zoome underveis." with **Angre punkt**, **Ferdig** (disabled below 3 points) and **Avbryt**.
3. Each tap adds a vertex. Pan and pinch-zoom continue to work between taps.
4. **Ferdig** (tested) or Enter on a keyboard (this is what Ferdig dispatches internally) closes the polygon. Tapping the closing point is Terra Draw's built-in behaviour ("closing points" in its polygon mode, within `pointerDistance: 30` px) [D, not tested].
5. The item is saved **immediately** with the last-used style (default: orange `#d9480f`, fill opacity 0.3, solid 2 px outline) and the sheet opens, non-modal.
6. Colour swatches (6) and transparency (Svak 0.15 / Middels 0.3 / Sterk 0.5) apply instantly and become the new default.
7. Title and note save as you type (debounced 400 ms, flushed on blur, close and app switch).
8. The map remains pannable and zoomable with the sheet open.
9. **Lukk** closes the sheet; **Slett** deletes with an "Angre" toast.

Acceptance: `e2e/benchmark.spec.ts` (executed: Chromium desktop, Pixel 7 emulation, and Playwright WebKit with an iPhone 15 profile) [O]. Still unverified: real touch devices, real iOS Safari, screen readers (Volume 05 §6).

### 6.2 Household preparedness (GC-R24) — minimal shape

- A personal workspace template with three item groups: **Mine steder** (home, work, school, meeting place), **Beredskapsvenner** (names stored only on this device unless the user shares them), **Sjekkliste** (based on DSB's public self-preparedness advice; text must be paraphrased or linked, and DSB's content licence checked before copying [U]).
- No push notifications in the web-only phase for iOS unless the app is installed to the Home Screen [D]; the M4 design uses in-app "since you last looked" first.

## 7. Success measures for the pilot (M2) [A — to be agreed with the owner]

| Measure | Target | How measured |
|---|---|---|
| Benchmark task success on own phone without help | ≥ 8 of 10 pilot users | Moderated test script (`docs/device-test-protocol.md`, written in Volume 12 WP-1.1) |
| Edits lost in normal use | 0 reported | Outbox counts + user reports |
| Time from finishing a shape to editable sheet | ≤ 150 ms on the reference phone [J] (Volume 05 §2); above 300 ms users are expected to perceive delay [H] | Performance trace on a mid-range Android (experiment EXP-03) |
| Members who return in a non-emergency week | tracked, no target yet | Sign-in counts (no third-party analytics) |

## 8. Unknowns that affect the product (see `registers/open-questions-and-experiments.md`)

- [U] Pilot size, composition and the owner's preferred first use case (preparedness vs. events vs. search).
- [U] Whether any municipality or volunteer organisation intends to use exports.
- [U] Whether the missing "Independent Research Assessment and Greenfield Product Strategy" changes priorities.
