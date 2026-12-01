# Volume 05 — User Interface, Interaction and Experience Manual

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · code: `reference-slice/apps/web/src/App.tsx`, `DraftField.tsx`, `i18n.ts`, `styles.css` · screenshots: `evidence/e2e-screenshots/`

> **ELI18.** The test of Green Core's interface is not how it looks in a screenshot. It is whether a tired person on a phone in the rain can **draw an area, make it semi-transparent, write a note and carry on using the map** without thinking about the software. Every rule below serves that, and every rule has a test or a review step that can show it is being kept.

## 1. Interaction principles

| ID | Principle | Concretely | How it is checked |
|---|---|---|---|
| UX-1 | **The map is never taken hostage.** | Sheets and bars are non-modal. The map pans and zooms while the item sheet is open. No dialog appears after drawing | Benchmark step 6 zooms the map with the sheet open and asserts the sheet is still visible [O] |
| UX-2 | **Saving is not an action.** | Every change is written locally at once (debounced 400 ms for typing). There is no "Lagre" button | Benchmark reloads the page and finds the note [O] |
| UX-3 | **Undo instead of "Are you sure?"** | Delete is immediate, with a toast "Slettet · Angre" | Implemented [O]. No E2E assertion on undo yet (WP-1.5) |
| UX-4 | **One obvious next step.** | One floating "＋ Legg til" button. While drawing, a bar with the hint, a point counter, "Angre punkt", "Ferdig" and "Avbryt" | Visual review [O] |
| UX-5 | **Status is visible but quiet.** | A small chip in the header: "Lagret lokalt" / "Frakoblet" / "kart mangler". Details in a popover | Visual review, plus the offline screenshot showing "Frakoblet" [O] |
| UX-6 | **Thumb reach and target size.** | Every control is at least 44 × 44 CSS px (`min-height/min-width: 44px`). Primary actions sit at the bottom on phones | CSS [O]. Real-thumb testing not done [U] |
| UX-7 | **Plain Norwegian.** | Bokmål by default. Verbs on buttons ("Legg til", "Ferdig", "Lukk"). No jargon such as "sync", "feature" or "layer" in the main flow | All strings in `i18n.ts` [O]. A lint for hard-coded strings is WP-1.9 |
| UX-8 | **Official and community information never look alike.** | External notices use dashed outlines, the provider name and "Offisiell kilde"; community items use solid outlines | Planned M2 (WP-2.4) |
| UX-9 | **No dark patterns, no gamification of emergencies.** | No streaks, badges or urgency colours for ordinary notes. Red is reserved for official red-level warnings and for destructive actions | Design review [J] |

## 2. The benchmark flow, step by step

This is the canonical interaction. It is automated in `e2e/benchmark.spec.ts` and passed in desktop Chromium, Pixel 7 emulation and iPhone 15 emulation in Playwright WebKit [O].

| Step | Person does | Interface responds | Assertion in the E2E test |
|---|---|---|---|
| 1 | Taps **＋ Legg til** → **Område** | Menu closes; draw bar shows "Trykk på kartet for å sette hjørner. Du kan flytte og zoome underveis." and "0 punkter" | Draw bar visible |
| 2 | Taps 3 points, **pans the map mid-drawing**, taps a 4th | Counter updates ("4 punkter"); "Ferdig" is enabled from 3 points | Map centre changed during drawing; counter text |
| 3 | Taps **Ferdig** | Shape saved (IndexedDB item + outbox op in one transaction); sheet opens with the new item selected and its outline thickened | One stored polygon, ring of 5 positions (4 corners + closing), fill opacity strictly between 0 and 1 |
| 4 | Taps the **Blå** swatch, then **Svak** | Shape repaints at once | Stored style `#1971c2`, 0.15, **both** kept (regression for F-W10) |
| 5 | Types a title and a note | Text appears as typed; saved after 400 ms or on blur | Stored note equals what was typed |
| 6 | Zooms the map with the sheet open | Map zooms; sheet stays; shape still rendered blue | Rendered feature has the new style; "Lukk" and "Slett" are in the viewport |
| 7 | **Mer** → **Eksporter GeoJSON** | A `.geojson` file downloads | Download event; file has 1 feature with the typed title |
| 8 | Reloads | Everything is still there | Title, note and style intact; outbox holds exactly **one** coalesced create op |
| 9 | Goes offline and reloads | App starts from the service worker; basemap from the cached PMTiles; chip says "Frakoblet" | Item present and rendered; more than 100 basemap features decoded offline (observed: desktop 1192, phones 757) |

**What the timing numbers mean.** Commit-to-sheet was 340–998 ms across profiles in headless runs [O]. Playwright's polling interval sets the floor of that measurement, so it is an upper bound, not the real latency [O]. A target of ≤ 150 ms from "Ferdig" to a visible sheet on the reference phone is a professional judgement to be measured in WP-1.1 [J].

## 3. Screen inventory (M1)

```
┌─────────────────────────────────────────────┐
│ Mitt område  (Lagret lokalt)    Liste   Mer │  header: workspace · status chip/popover · view toggle · menu
├─────────────────────────────────────────────┤
│                                   [+]       │  map (role="application", aria-label="Kart")
│              ▢ saved shapes       [−]       │  zoom control top-right
│                                             │
│ ┌─ sheet (non-modal; side panel ≥ 900 px) ┐ │  sticky head: Lukk · kind · Slett
│ │ Lukk        Område             Slett    │ │
│ │ Tittel [_____________]                  │ │
│ │ Farge  ● ● ● ● ● ●                      │ │  radio group, each swatch has a name
│ │ Gjennomsiktighet  Svak Middels Sterk    │ │
│ │ Notat  [_____________]                  │ │
│ └─────────────────────────────────────────┘ │
│                          [＋ Legg til]       │  FAB (hidden while drawing)
│ © OpenStreetMap-bidragsytere · Protomaps ⓘ  │  compact attribution
└─────────────────────────────────────────────┘
```

Planned additions by milestone (each a work package in Volume 12):

| Milestone | Screen or element |
|---|---|
| M1 | Shape editing (WP-1.4) · search box with Kartverket address/place results (WP-1.6) · basemap switch (WP-1.7) · "Punkt her" crosshair creation (WP-1.8) · import file (WP-1.10) · storage status with an "export backup" reminder (Volume 07) |
| M2 | Sign-in and invitation acceptance · workspace switcher in the header · member list with roles · "Offisielle varsler" layer toggle and notice detail sheet · conflict banner on an item ("To versjoner – velg") · item history |
| M3 | Region pack manager (download, size, update, delete) · sync detail page (queued changes, last success, retry) |
| M4 | Tasks and assignments on items (status: åpen / tatt / ferdig, after HOT Tasking Manager's lifecycle in spirit) · check-ins · coordinator board |

## 4. Layout lessons from the visual review

The first mobile build passed the functional tests and still looked broken. These defects were found **by looking at screenshots**, not by tests [O]:

| Defect (F-W7) | Fix | Now guarded by |
|---|---|---|
| Header wrapped to about 4 lines on a Pixel 7 width; "Eksporter" fell to a second row | Status text became a chip with a popover; export moved into the "Mer" menu | Visual review only |
| Sheet actions ("Lukk", "Slett") scrolled off-screen | Sticky sheet head | E2E asserts both buttons are in the viewport [O] |
| Attribution overlapped the note field | z-index and bottom offset | Visual review |
| FAB overlapped the attribution | FAB raised above the attribution (`bottom: 40px`); hidden while drawing | Visual review |
| On desktop the sheet covered the zoom control | From 900 px wide the sheet is a 380 px panel at the top right, offset 56 px to clear the zoom control | Visual review |

**Rule [R]:** every UI work package ends with screenshots at 1280×800 and Pixel 7 size (and iPhone size when WebKit runs). A human or an agent with image input reviews them against this checklist:

1. Nothing wraps unexpectedly; no word is split; no text is clipped.
2. All primary actions are visible without scrolling.
3. Nothing overlaps (especially attribution, FAB, zoom control, sheet).
4. Text contrast ≥ 4.5:1; component boundaries ≥ 3:1 (see §6).
5. The map is still visibly usable (at least a third of the screen height on phones).

## 5. Text input: the DraftField pattern

Finding F-W4 [O]: a controlled React Aria `TextField` whose `value` came straight from the IndexedDB live query **dropped keystrokes**. The keyboard E2E test typed "Samlingspunkt" and stored "Samlingspunkt)" with characters missing or reordered under load. Cause: each keystroke round-tripped through the database and re-rendered with a stale value.

Fix (`DraftField.tsx`) [O]: the field keeps a **local draft**; it commits after 400 ms of no typing and **flushes on blur, unmount, `visibilitychange` and `pagehide`**, so closing the sheet or the app mid-sentence does not lose text. It is keyed by item ID so switching items never writes one item's text into another. Use this pattern for every free-text field.

Finding F-W10 [O] is the sibling bug for discrete controls. Two quick taps on style controls each wrote a full style object from a stale copy, and the second silently reverted the first. It showed up only in WebKit's timing. Fix: **controls send only what they change** (`{ style: { fillOpacity } }`) and the repository merges inside the write transaction (Volume 06 §3). General rule: a UI event handler must never write a value it did not change.

## 6. Accessibility

**Target:** WCAG 2.2 level AA for everything except freehand map drawing, which has an equivalent alternative (list perspective plus non-pointer creation paths, Volume 04 §3.5) [R]. Whether Norwegian universal-design regulation formally applies to a private, closed, non-commercial community service is **unknown** (Volume 10 §2) [U]. We recommend meeting AA regardless, because the target users include older and stressed people [J].

What is in place [O]:

- React Aria Components supply keyboard behaviour, focus management and ARIA roles for buttons, menus, radio groups, popovers and text fields (ADR-003).
- The status text is in a `role="status"` `aria-live="polite"` element; toasts use `role="status"`.
- The sheet and draw bar are labelled regions. The colour radios have names ("Blå", "Grønn" …), so colour is never the only cue.
- `benchmark.spec.ts › accessible alternative` reaches and edits items through the list with the keyboard only.

**Contrast, computed from `styles.css` against white (#ffffff) [O]:**

| Token | Colour | Ratio | WCAG 2.2 requirement | Result |
|---|---|---|---|---|
| `--fg` text | #1b1f23 | 16.58:1 | 4.5:1 text | Pass |
| `--muted` secondary text | #57606a | 6.39:1 | 4.5:1 | Pass |
| `--accent` (white text on green buttons) | #1f6f43 | 6.15:1 | 4.5:1 | Pass |
| `--danger` "Slett" text | #b42318 | 6.57:1 | 4.5:1 | Pass |
| Focus ring | #0969da | 5.19:1 | 3:1 non-text | Pass |
| **`--line` input and button borders** | #d0d7de | **1.45:1** | **3:1 non-text (SC 1.4.11) where the border is what identifies the control** | **Fail: finding F-W11** |
| Swatch Oransje / Grønn | #d9480f / #2f9e44 | 4.30 / 3.45:1 | 3:1 non-text | Pass |

F-W11 fix (WP-1.9) [R]: give input borders and outlined buttons a boundary colour of at least 3:1 (for example `#6e7781`, to be computed and verified), keep `--line` for decorative dividers only, and add an automated contrast check to the test suite (axe-core through `@axe-core/playwright`, licence to be recorded first) [I].

**Not yet done [U]:** screen-reader testing (VoiceOver on iOS, TalkBack on Android, NVDA on Windows); 200 % text zoom; reduced-motion; the map canvas announcing anything meaningful. Plan: announce counts and the selected item in the live region ("3 objekter i kartutsnittet", "Valgt: Oversvømt jorde"), and keep the list as the primary non-visual route.

## 7. Wording guide

| Situation | Say | Do not say |
|---|---|---|
| External warning overlaps an item | "Området overlapper et farevarsel (gult nivå) fra MET, gyldig til 18:00" | "Området er rammet" / "Fare her" |
| Community observation | "Observert av Anna kl. 14:05 · ikke bekreftet" | "Bekreftet flom" (unless verified status says so) |
| Offline | "Frakoblet – endringer lagres på denne enheten" | "Feil" / "Ingen tilkobling!" |
| Sync failed repeatedly | "Endringer venter på å bli sendt (3). Sist sendt 14:02. Prøv igjen" | "Synkroniseringsfeil 500" |
| Conflict | "Anna endret tittelen mens du var frakoblet. Velg hvilken som skal gjelde" | "Konflikt oppdaget" |
| Data may be evicted | "Nettleseren kan slette lokale data ved plassmangel. Ta en sikkerhetskopi (Mer → Eksporter)" | Silence |
| Emergencies | Persistent footer in the about page and onboarding: "Green Core er ikke en nødtjeneste. Ring 112, 110 eller 113 ved fare." | Any suggestion that coordinators or the app summon help |

## 8. Onboarding (M1–M2)

1. First launch: a single card that says what Green Core is and is not (the emergency disclaimer above), where data is stored ("på denne enheten"), and one button: "Tegn ditt første område".
2. After the first item: a one-line tip about the list and export.
3. Invitation link (M2): shows who invited you and to which workspace, what members can see, then account creation. No public sign-up (ADR-011).

## 9. Notifications

Push notifications are **not** part of M1–M3 [R]. Reasons: iOS web push requires the app to be installed to the Home Screen [D, discovery H.2]; a community notebook should not compete with official alerting (Nødvarsel/cell broadcast); and notification fatigue undermines trust [J]. In M4, consider opt-in notifications for assignments only, after pilot feedback.
