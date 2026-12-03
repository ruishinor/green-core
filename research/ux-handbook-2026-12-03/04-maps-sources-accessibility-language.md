# Part 7 — Cartographic design and offline map experience

## What actually causes the grey areas

Confirmed in source and by experiment (EXP-11, EXP-12): [SRC][EXP]

1. Offline mode has one active package at a time. `MapCore.setOfflineVisibility()` shows the Protomaps vector layers when the active region is Lillestrøm or Bergen, and the Norway raster when the active region is the nationwide overview, never both.
2. The default package covers bounds `[10.98, 59.93, 11.12, 59.99]`, roughly 8 × 7 km. Outside it there are no tiles, so MapLibre draws only the style background (grey).
3. The nationwide overview (PR #149) is a 9.2 MB Kartverket raster at z3–9 [DOC]. MapLibre over-zooms raster tiles beyond the source `maxzoom`, so at z12–14 one z9 tile is stretched 8–32 times into a blur. Nothing limits zoom or tells the user.
4. The coverage message ("utenfor kartutsnitt") is added to the global header and the map overlay, shifting the layout (312).

So the problem is composition, not missing data. The assets to fix it are already on `main`.

## Options compared

| Option | Continuity | Honesty | Size | Privacy | Fits current architecture | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| A. Layer stack: overview always underneath, detail packages on top (recommended) | Continuous at all zooms | Detail edge visible as a change in style, plus status pill | No new data | No requests | Yes: both sources already load in the same style | **Adopt now** |
| B. Parent-tile fallback inside one source | Continuous | Same | Needs a combined pyramid | None | Requires rebuilding packages | Later, if A shows seams |
| C. Nationwide detailed vector package | Best | Best | Hundreds of MB or more for Norway at street zoom [UNK: measure with the existing package tooling] | None | Same PMTiles pipeline | **Owner decision (3 Dec 2026): detailed offline maps are available for all of Norway, but downloaded by region.** Package boundaries and sizes still need measuring (WP-R1) |
| D. Auto-switch to online map at the edge | Continuous | Hides that data leaves the device | — | **Sends viewport to Kartverket without a deliberate act** | — | Rejected (owner rule and privacy) |
| E. Hatched "no data" mask | Honest | Honest | — | — | Easy | Use for areas outside the *overview* (sea far out, abroad) |

## Implementation (WP-E1)

In `map-core.ts`:

1. Add the Norway raster source and layer at style setup time (not only on `setOfflineRegion`), placed directly above the background and below all Protomaps layers. Set `minzoom` of the layer to 0 and keep the source `maxzoom` = pack max zoom (9).
2. Change `setOfflineVisibility(visible)` to: overview raster visible whenever offline mode is on; vector detail layers visible whenever offline mode is on and a detail package is loaded. Remove the either/or branch.
3. Change "active region" semantics into two things: `overview` (always the nationwide pack once installed) and `detail` (zero or one detailed package; later several).
4. Let the detail package hide the overview inside its own bounds: the Protomaps style draws opaque land and water fills, so where detail tiles exist they cover the raster, and where they end the raster shows through. MapLibre cannot fade a layer per area, so do not try; a visible change of style at the detail edge is acceptable and honest. Verify that the theme's `earth` and `water` layers are opaque (`basemap-palette.ts`) [INF].
5. Limit over-zoom where only the overview exists: compute `inDetail = detail && regionContains(detail, center)`. If `!inDetail && zoom > overviewMax + 3` (z12), show the pill "Less detail here offline · Use online map" (C-16). Do **not** clamp zoom, because users may need to place a point precisely; the pill explains the blur.
6. Emit `coverage` events with three values: `detail`, `overview-only`, `none`. Replace `outsideCoverage: boolean`.
7. Move coverage messages out of the header status chip (312).

```ts
// map-core.ts — sketch of the new visibility rule (untested proposal)
private applyOfflineLayers() {
  const offline = this.basemapMode === "local";
  if (this.map.getLayer(NORWAY_RASTER)) this.map.setLayoutProperty(NORWAY_RASTER, "visibility", offline && this.overviewReady ? "visible" : "none");
  for (const layer of this.localLayers) this.map.setLayoutProperty(layer.id, "visibility", offline && this.detail ? layer.visibility : "none");
}
private coverageAt(lng: number, lat: number, zoom: number): "detail" | "overview-only" | "none" {
  if (this.detail && regionContains(this.detail, lng, lat) && zoom <= this.detail.maxZoom + 2) return "detail";
  if (this.overviewReady && regionContains(NORWAY_REGION, lng, lat)) return zoom > NORWAY_REGION.maxZoom + 3 ? "overview-only" : "detail";
  return "none";
}
```

**Installation:** the overview (9.2 MB) is offered once, on first use, with size and source: "Download a basic map of Norway for offline use (9 MB, Kartverket)". Keep opt-in [DOC]. Detailed regional packages appear in a "Offline maps" list in the map sheet with size, date and coverage, each with Download/Remove.

**Labels (WP-E3):** see the terminology register: "Norgeskart, enkel (uten nett)" / "Basic map of Norway (offline)"; "Detaljkart Lillestrøm (uten nett)" / "Detailed map: Lillestrøm (offline)"; "Norgeskart (på nett)" / "Norway topographic map (online)"; "Gråtonekart (på nett)" / "Grey map (online)". The map sheet groups them: **Offline** (no data sent) and **Online** (with the existing disclosure "Online maps send your IP address and the map area you view to Kartverket" shown once above the group) [DOC].

**Online alternative:** the pill's "Use online map" opens the map sheet with the Online group focused; it never switches by itself. When the user is offline the pill says only "Less detail here offline".

## Map visual hierarchy

- Basemap stays muted so user data reads first: the existing compatible-appearance work keeps Protomaps light/dark themes [DOC]. Kartverket raster cannot be re-themed; in dark mode apply `raster-brightness-max: 0.75` and `raster-saturation: -0.3` to the overview so it does not glare (verify readability by eye; this is a judgement [JDG]).
- User geometry: 2–3 px strokes with a 1 px white (light) or dark (dark theme) casing for contrast against any basemap; fill opacity default 0.3 (current) [SRC].
- Points: task/resource symbols ≥ 24 px; note glyphs distinct by shape, not only colour (current kind glyphs exist [SRC]).
- Selection: thicker stroke + halo + the card; never colour change alone.
- Overlaps: keep the existing overlap chooser (UX-08/13) [DOC].
- Reference layers (shelters, preparedness, exercise): distinct symbol shapes and a compact legend line in the map sheet, not a separate floating legend.

## Map controls and drawing on touch

- Zoom buttons, reset, layers: right column, 44 px each (existing sizes) [SRC].
- Drawing: keep the drawbar with Undo point / Finish / Cancel; on phones dock it at the bottom above the safe area and hide the Add button and tab bar while drawing (more map, fewer mis-taps).
- Vertex editing: keep the existing graphical editor and coordinate alternative (accessibility alternative for dragging, SC 2.5.7) [DOC].
- Non-map equivalent: every geographic item is reachable in List with "Show on map", a text location label, and copyable coordinates on request [SRC].

## Printable/offline export

The candidate binds printable HTML maps to the selected trusted offline region [DOC]. With the layer stack, render the export from the *composed* map (overview + detail) using the same layer rules, and print the source date and attribution for each layer used. If the export area is overview-only at the requested scale, say so on the printout ("Basic map, less detail").

---

# Part 8 — Official information and municipal search

## Evidence (EXP-13, live, 3 Dec 2026)

- `https://ws.geonorge.no/kommuneinfo/v1/kommuner` returns 357 municipalities with `kommunenummer`, `kommunenavn` (official name, which for 12 municipalities is the Sámi or Kven/Sámi name, e.g. Guovdageaidnu, Kárášjohka, Deatnu, Unjárga, Snåase, Rosse, Aarborte, Hábmer, Loabák, Dielddanuorri, Raarvihke, Gáivuotna) and `kommunenavnNorsk`. [EXP]
- Two names occur twice: Våler (3419, 3114) and Herøy (1818, 1515). Disambiguation by county is required. [EXP]
- `https://data.brreg.no/enhetsregisteret/api/enheter?organisasjonsform=KOMM&size=500` returns 357 units; `forretningsadresse.kommunenummer` is unique per unit and covers all 357; 338 have `hjemmeside`; 19 do not, including Lillestrøm. [EXP]
- Scope note (3 Dec 2026): Brønnøysund is used here only for municipality website links, never for personal contacts. The owner decided that contacts are always typed in by hand (Part 5B). The owner decided on 3 Dec 2026 to keep Brønnøysund as the source of municipality website links (O-7).
- Kartverket's kommuneinfo and kommunenummer register is published under NLOD 2.0 [STD: data.norge.no]. Brønnøysund open data is also under NLOD 2.0 [UNK: confirm on the Brønnøysund licence page during source qualification].
- Kartverket kommuneinfo gives one alternative name. Tromsø's Sámi name Romsa is not in these fields; full multilingual names would need the stedsnavn register. [EXP][INF]

Comparison with the brief's assumption: a nationwide list of municipalities *and their main websites* is obtainable from official registers today. A nationwide list of *water, power or disruption pages* is not; those must stay manual and reviewed. [INF]

## Catalogue design (WP-F1)

A build-time script, not a runtime dependency:

```
tools/build-municipality-catalogue.mjs
  1. GET kommuneinfo /kommuner           → number, official name, Norwegian name
  2. GET kommuneinfo /fylker             → county number → county name
  3. GET brreg enheter?organisasjonsform=KOMM&size=500 → org number, hjemmeside, kommunenummer
  4. Join on kommunenummer; county = first two digits → county name
  5. Normalise website: add https://, lowercase host, strip trailing slash; DO NOT guess any URL
  6. Optional verification pass: HEAD/GET each website, record final URL and HTTP status; never auto-replace
  7. Merge reviewed destinations from reference-data/municipal-destinations.reviewed.json
  8. Write reference-data/municipalities.json with sourceDate, sources, licences, counts
```

Output row:

```json
{ "number": "5612", "name": "Kautokeino", "officialName": "Guovdageaidnu",
  "county": "Finnmark", "orgNumber": "…",
  "website": { "url": "https://www.kautokeino.kommune.no/", "source": "brreg", "checkedAt": "2026-12-03", "status": 200 },
  "reviewed": [] }
```

- Size: 357 rows × ~250 bytes ≈ 90 KB uncompressed, well under 20 KB gzipped [INF]. Bundle it; search locally; works offline.
- Missing website (19 municipalities on 3 Dec 2026): show only the factual sentence "No website registered in Brønnøysundregistrene". Do not construct a likely URL or a search link.
- Reviewed destinations: keep the three current water/disruption links as `reviewed` entries with `reviewedAt` and reviewer, and a re-check date. The UI label says what it is ("Water and sewage (reviewed 3 Dec 2026)").
- Administrative change: store `sourceDate`; the build fails if the count changes by more than ±5 from the previous catalogue without a confirming flag (catches municipal reform surprises).
- Qualification: add GC-SRC-009 (municipality catalogue) with URLs, licences, semantics ("main website as registered with Brønnøysund, not verified content") and limits.

## Search and selection (WP-F2)

Use C-08. Matching on `name`, `officialName`, county and number ("5612"). Folding handles Sámi letters. Results show "Kautokeino – Guovdageaidnu (Finnmark)" when names differ, and "Våler (Innlandet)" for duplicates. Up to 8 suggestions. Remember the last chosen municipality locally (preference, not shared).

## Source dialog and notes (WP-F3)

- Entry points: Overview › Useful sources (new) and Settings › About › Official sources (existing).
- Return: explicit Close returns to the opener; Escape/outside dismisses the stack (owner rule) [DOC]; active save blocks dismissal (N-6).
- After Save: stay open, clear Title and Note, keep the chosen source, focus Title, announce "Note saved". Show "2 notes saved from this source" with "Show in List".
- The note form uses Field (C-02) and the same explicit-save rules (it already saves only on submit [SRC]).

---

# Part 9 — Universal design, accessibility and human factors

## Legal applicability (as far as I could establish)

| Instrument | Status relevant to Green Core | Confidence |
| --- | --- | --- |
| Norwegian regulation on universal design of ICT (forskrift om universell utforming av IKT-løsninger) | Applies to public *and* private businesses and organisations for websites, apps and kiosks aimed at the public in Norway that are a main channel for their activity, regardless of size [STD: KS; Uutilsynet]. The original private-sector baseline is WCAG 2.0 AA minus three media criteria [STD: Uutilsynet]. The 2023 amendment brought WCAG 2.1 to the public sector [STD: regjeringen.no]. | Medium. Whether a private, non-commercial personal tool counts as a solution "aimed at the public" that is a main channel for an organisation's activity is a legal judgement I cannot make. **Do not claim exemption or compliance.** |
| EU Web Accessibility Directive | Implemented for the public sector in Norway; not applicable to a private actor [STD: KS] | Medium-high |
| European Accessibility Act (2019/882) | Applies in the EU from 28 June 2025 to specified consumer products and services. Its status in Norwegian law (EEA incorporation and implementing act) could not be verified: the regjeringen.no EEA note failed to load. | Low: **[UNK]** check regjeringen.no EØS-notatbasen before any commercial or public offering |
| EN 301 549 V4.1.1 | Published 2 Sept 2026, based on WCAG 2.2 A/AA; not yet cited in the EU Official Journal at the time of the sources I read (expected early 2027) [STD: Deque; DWT] | Medium-high |
| WCAG 2.2 | W3C Recommendation; approved as ISO/IEC standard in 2025 [STD: W3C news] | High |

**Engineering requirement (D-14):** WCAG 2.2 AA for all new and changed UI, plus the project's 44 px target. This exceeds the likely legal baseline and matches the incoming EN 301 549.

## Accessibility acceptance matrix

Criteria most affected by Green Core's interaction patterns. "How to verify" separates automation that *establishes* a property from checks that only *screen*.

| SC | Requirement | Where it bites | Automated check | Manual check |
| --- | --- | --- | --- | --- |
| 1.3.1 Info and relationships | Labels, groups, lists, headings programmatic | Forms, task rows, map sheet | Accessibility-tree snapshot test per surface (establishes) | Screen reader read-through |
| 1.4.1 Use of colour | Status not by colour alone | Task rows, map selection | Assert visible text/mark per status (establishes) | Greyscale screenshot review |
| 1.4.3 / 1.4.11 Contrast | 4.5:1 text, 3:1 controls and focus | Tokens, dark mode tabs | Computed-style contrast test (establishes for tested pairs) | Sunlight phone check |
| 1.4.4 / 1.4.10 Resize and reflow | 200 % text, 320 px | All views | Overflow test at 320 px and at 1280 px with 400 % zoom (screens) | Real device text-size max |
| 1.4.13 Content on hover/focus | Tooltips dismissible, hoverable, persistent | `InfoTip` | Keyboard test: Escape closes tip, not dialog (establishes) | — |
| 2.1.1 Keyboard | Everything operable | Map drawing alternative, DnD, combobox | Keyboard-only journey tests (establishes for scripted paths) | Full keyboard walkthrough |
| 2.2.1 Timing adjustable | Undo notice not 1 s | Delete | Notice present after 8 s (establishes) | — |
| 2.4.3 Focus order / restoration | Focus returns to opener or next logical element | Delete, save, dialogs | `activeElement` assertions (establishes) | — |
| 2.4.7 / 2.4.11 Focus visible, not obscured | Focus not hidden by sheets, sticky bars, keyboard | Bottom tab bar, sheets | Bounding-box overlap test of focused element vs fixed elements (screens) | Phone with on-screen keyboard |
| 2.5.3 Label in name | Accessible name contains visible text | Map buttons (309) | Compare `innerText` with accessible name for all buttons (establishes) | Voice Control / Voice Access |
| 2.5.7 Dragging movements | Single-pointer alternative | Reorder, vertex editing | Assert Move up/down exists and works (establishes) | — |
| 2.5.8 Target size | ≥ 24 px (project 44) | Checkboxes (20 px), attribution links (15 px, inline exception likely applies) | Bounding-box test with spacing rule (screens) | — |
| 3.2.6 Consistent help | Help in same place | Settings › Help | — | Review |
| 3.3.1/3.3.3 Error identification and suggestion | Field errors with fixes | Forms, coordinates | Assert `aria-invalid` + described error (establishes) | — |
| 3.3.7 Redundant entry | Don't ask again for entered info | Source note reuses chosen source; templates | Journey test | — |
| 4.1.2 Name, role, value | Correct roles (tabs, combobox, gridlist) | Perspectives (`aria-pressed` today), municipality list | Role assertions (establishes) | Screen reader |
| 4.1.3 Status messages | Announced without focus | Save, copy, delete, search results count | Assert live-region text (establishes the DOM, not the announcement) | NVDA + Firefox, VoiceOver iOS, TalkBack |

## The `aria-labelledby` warning (GC-UX-210)

Not reproduced in the states I scanned (EXP-09). Method to find it rather than guess:

1. In the build that showed the warning, run in DevTools console:
   `[...document.querySelectorAll('[aria-labelledby],[aria-describedby],[aria-controls]')].flatMap(el => ['aria-labelledby','aria-describedby','aria-controls'].flatMap(a => (el.getAttribute(a)||'').split(/\s+/).filter(id => id && !document.getElementById(id)).map(id => ({a, id, el}))))`
2. Repeat with each dialog, popover and menu open (the warning appears only while a referencing element is mounted and its target is not, or vice versa).
3. Likely candidates to check first [HYP]: native `<dialog aria-labelledby>` elements whose heading is conditionally rendered; React Aria `Popover`/`Dialog` mounted inside a component that renders the heading in a portal; `HelpHint` bubbles (portal) referenced by `aria-describedby` only while open (current code guards this [SRC]).
4. Add the scan from `evidence/scripts/audit.cjs` (`brokenRefs`) to the journey tests so any future occurrence fails a test.

## Human factors: what matters here and why

Grounded in established findings, applied to this product. [RES][JDG]

- **Recognition over recall:** people recognise familiar controls (square to tick, search box, bottom tabs) faster than they recall app-specific ones (cycle meanings, "Kartlag" vs layers icon). Prefer convention.
- **Mode errors** (Norman): the status cycle and the autosave/acknowledge Save are modes users cannot see. Remove hidden modes or make them visible.
- **Interruption recovery:** preparedness use happens under stress and distraction; drafts must survive interruptions without committing (Part 4).
- **Feedback latency:** local writes complete within tens of milliseconds; show the result, not a dialog.
- **Information scent:** labels must say what the user gets ("Download overview as web page"), not the format ("HTML").
- **Cognitive load under stress:** at most one primary action per screen; secondary information in "More details".
- **Situational impairment:** sunlight (contrast ≥ 4.5:1 even for secondary text), gloves/cold (44 px targets, no precision drags required), one-handed use (primary actions within thumb reach at the bottom on phones).
- On heuristics: Nielsen's heuristics are useful as an inspection vocabulary but are not empirical guarantees; use them to *find* candidate issues and confirm with task-based testing (Part 11).

---

# Part 10 — Bilingual content design and terminology

## Editorial rules

1. Say what happened and what to do. One sentence where possible.
2. Name things by what users do with them, not by storage or GIS concepts.
3. No pilot, prototype, test or phase language in the UI [DOC]. Real limitations stay ("Address search needs a connection").
4. Warnings appear once, at the action they concern, not as standing paragraphs.
5. Explanations live in InfoTips or Help, not in view introductions.
6. Norwegian: Bokmål, everyday words, sentence case, "du"-form, no anglicisms where a normal Norwegian word exists ("uten nett", not "offline").
7. English: plain international English, British spelling (existing locale en-GB [SRC]).
8. Labels on buttons are verbs or verb phrases; headings are nouns.
9. Numbers: "1 oppgave / 2 oppgaver"; never "oppgave(r)". Use the existing plural functions [SRC].
10. Dates: local time, `nb-NO` / `en-GB` formats, no "UTC" in labels.

## Terminology register (core)

The complete register with context and rejected forms is `registers/terminology.csv`. Core entries:

| Concept | Norsk (approved) | English (approved) | Rejected | Note |
| --- | --- | --- | --- | --- |
| The user's data space | arbeidsområde | workspace | arbeidsflate | Owner decision [DOC] |
| Mixed records | elementer | items | objekter | Owner decision |
| Map geometry export | kartdata | map data | — | KML/GPX |
| Task not done | Ikke gjort | Not done | Åpen, Open | One vocabulary (306) |
| Task done | Gjort | Done | Ferdig | Owner's word on the square |
| Task cancelled | Avbrutt | Cancelled | Kansellert | |
| Task started | Påbegynt | Started | Pågår, In progress | Shorter tag; maps to `in_progress` |
| Save | Lagre | Save | Bekreft | |
| Unsaved changes | Ulagrede endringer | Unsaved changes | Utkast (alone) | |
| Discard changes | Forkast endringer | Discard changes | Slett utkast | |
| Keep editing | Fortsett å redigere | Keep editing | Avbryt (ambiguous) | |
| Last changed | Sist endret | Last changed | Sist oppdatert | "endret" pairs with "Endret av" |
| Changed by | Endret av | Changed by | Edited by | |
| Me | meg | me | lokal bruker, local user | |
| More details | Flere detaljer | More details | Planlegging og kilder, Avansert | |
| Location | Sted | Location | Posisjon, Koordinater | |
| Search address or place | Søk etter adresse eller sted | Search address or place | — | |
| Pick on map | Velg i kartet | Pick on map | — | |
| Enter coordinates | Skriv inn koordinater | Enter coordinates | Søk med koordinater | |
| Map (layers sheet) | Kart | Map | Kartlag, Velg kartgrunnlag | One button (309) |
| Background map | Bakgrunnskart | Background map | Kartgrunnlag | |
| Show on map | Vis i kartet | Show on map | Vis på kart | Norwegian preposition |
| Offline | uten nett | offline | offline (in nb) | 318 |
| Online | på nett | online | (nett) | |
| Basic map of Norway | Norgeskart, enkelt | Basic map of Norway | Fastlands-Norge (offline) | |
| Less detail here offline | Mindre detaljer her uten nett | Less detail here offline | Utenfor det lokale kartutsnittet | |
| Useful sources | Nyttige kilder | Useful sources | Offisielle kilder (in Overview) | Keep "Offisielle kilder" in Settings › About |
| Your municipality | Din kommune | Your municipality | Velg kommune | |
| Resources | Ressurser | Resources | Bibliotek | |
| Preparedness place | Beredskapssted | Preparedness place | Mine steder – egenberedskap | |
| Contact | Kontakt | Contact | Kontaktperson | |
| Download | Last ned | Download | Eksporter (for overview) | |
| Files menu | Filer | Files | Arbeidsområde og filer, Mer | |
| Deleted items | Slettede elementer | Deleted items | Papirkurv | |
| Template | Mal | Template | Aktivitetsmal (generic) | |
| Exercise workspace | Øvingsområde | Exercise workspace | Øvingsarbeidsflate | |

## About text

English (owner-approved, unchanged): "Built for community response and situational awareness, the vision of Green Core is increased community resilience and community independence. See what is happening, organize and share information, plan together and coordinate activities. Be better prepared." [DOC]

Norwegian (proposed natural equivalent; the candidate has its own translation [DOC], compare and choose): "Green Core er laget for lokal beredskap og oversikt. Målet er sterkere og mer selvstendige lokalsamfunn. Se hva som skjer, organiser og del informasjon, planlegg sammen og samordn aktiviteter. Vær bedre forberedt."
