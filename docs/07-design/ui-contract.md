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
| C-04 | Task status square (O-1): one button toggles Not done ↔ Done, reopens Cancelled; status word beside it; Cancelled from the row menu, map card or editor with Undo | `ui/TaskStatusToggle.tsx`, `task-status.ts` |
| C-15 | Perspective tabs (O-2): `tablist` in the navigation landmark, manual activation, arrow keys; phones one bottom bar of five icon tabs | `ui/PerspectiveTabs.tsx` |
| — | Row menu (⋯): Edit, Move up / down / to top (whole list only), Mark as cancelled or Reopen | `App.tsx` Plan |
| — | Manual order (D-05): base-62 fractional keys; first move keys the whole list in one transaction | `sort-key.ts`, `repo.ts` `moveInOrder` |
| C-06 | Sortable Plan list: React Aria `GridList` with drag by the handle (mouse, touch, keyboard Enter → arrows → Enter); handles and drag only for the whole, unfiltered list; Move up / down stays as the single-pointer alternative (SC 2.5.7) | `App.tsx` Plan |
| C-07 | Location search (first part): one combobox searches addresses and place names in parallel, five each, addresses first; 300 ms pause from 3 characters; only the latest request renders; 20 searches a minute per tab; stays usable without network and sends nothing | `LocationSearch.tsx`, `location-search.ts` `searchBoth` |
| C-16 | Coverage pill on the map (not in the header): "Mindre detaljer her uten nett" or "Utenfor det lokale kartutsnittet", with "Bruk nettkart" opening the Map sheet at the Online group; never switches by itself | `App.tsx`, `region-catalog.ts` `coverageFor` |
| — | Offline layer stack (WP-E1): once loaded, the Norway overview stays directly above the background and below the detailed vector layers | `map-core.ts` |
| — | **Kartlag** opens backgrounds and available references. **Vis i kartet** switches to markings and other layers. **Tilbake** restores the previous choices, including an open library. | `App.tsx`, `reference/ReferenceMap.tsx` |
| — | Icon actions have a full accessible name, a focus and hover label and a 44 px target. Copy uses the same two overlapping squares for clipboard actions and copying group items. Keep the destination and count in the transfer dialog. | `ui/ActionButton.tsx`, `CopyContent.tsx` |
| — | Location in words (WP-D2): optional "Sted" on personal map items, edited in the item editor and saved with Save; a nearby address can be used as "Nær …"; moving a point clears it; Plan, List and the map card show it | `ItemEditor.tsx`, `repo.ts` `patchItem` |
| C-07 | Editor location (owner decision 3 Dec 2026, "move on Save"): on a personal point, "Søk sted eller adresse" and "Velg på kartet" set a new position and the words; nothing moves until Save, which writes position and fields in one operation; "Behold gammel plassering" undoes it. "Velg på kartet" shows the map for one tap, then returns to the view the person came from | `ItemEditor.tsx`, `map-core.ts` `pointPick` |
| — | Date and time fields stay native `datetime-local` so each browser shows its own calendar picker; checked by `e2e/date-pickers.spec.ts` | `ItemEditor.tsx` |
| — | Source notes (WP-F3): after Save the form stays open with the source kept; "N notater er lagret fra denne kilden" with "Vis i listen" | `SourceDirectory.tsx` |
| — | Resources (G2): "Ting og steder" and the private group "Private steder og kontakter" with lock; Plan links there instead of a second copy | `App.tsx`, `PreparednessPanel.tsx` |
| — | Personal templates (O-4): list, apply preview, editor; private places and contacts only through device-only links | `TemplatesDialog.tsx`, `personal-templates.ts`, `TaskPrivateLinks.tsx` |
| C-05 | Rows: the main button carries `data-item-row` for focus restoration | `ui/row-focus.ts` |
| C-10 | Persistent announcer (`announce`, `<Announcer/>`); notices never move focus | `ui/announce.tsx` |
| C-17 | One secondary Download menu in Overview | `App.tsx` Overview |
| — | Stable ordering: `compareItems`, `sortItems`, `upsertSorted` | `ordering.ts` |
| C-02 | Record form: Save-only editor with Close, Delete and Save in the head, inline status line | `ItemEditor.tsx` |
| C-03 | More details disclosure with a summary line; open state remembered per kind | `ItemEditor.tsx`, `ui/tokens.css` |
| — | Form drafts: journalled locally in the `drafts` table, never exported or synced; committed only by `commitItemForm` | `form-drafts.ts`, `repo.ts` |
| — | Discard prompt (N-5): alert dialog with Keep editing (default) and Discard | `App.tsx` |
| — | Messages (GC-ADR-005, amendment 1 A9; [reference record](communication-reference-reconciliation-2026-12-05.md)): one envelope button left of Settings (Settings stays rightmost; on phones the icon columns have no gap); badge sums every group; red when help waits anywhere, blue when something else needs an answer, quiet (text colour) when only ordinary messages are unread. Opens one panel with the heading band and one × (in a form or an opened item it returns to the list): a 420 px side panel at full height beside the map from 700 px, a near-full-width sheet below. Group icon and name always; a native select only with several groups; rows for other groups with something new ("1 venter", "1 ny melding", red "1 ber om hjelp"). Then help that needs the person and their own due check-in as cards; the four actions with icons in a 2×2 grid; compact rows in Venter på deg, Pågår, Avtalte innsjekker, Tidligere. Answers: primary with check icon, small Forsinket / Kontakt meg with icons, red-outlined "Jeg trenger hjelp"; rare actions under ⋯ "Flere valg". Recipients: Velg alle / Fjern alle and "Synlig for …" before sending. Started forms are kept while the panel is closed; × in a changed form asks "Forkaste endringene?". Date and time use the native picker, with a readback line of the chosen day and time in the app's words, always (GC-ADR-005 A18). Map card menu has "Avtal innsjekk" and "Be om hjelp" shortcuts. Only when the build has `VITE_COMM=1` and the server says messages are on; never in the exercise area | `CommPanel.tsx`, `comm-icons.tsx`, `comm-i18n.ts`, `App.tsx` |
| — | Settings → Konto (name, Logg ut), Grupper (invitations with Godta/Avslå, Personlig "Bare deg", one compact row per group with icon, name, member count and chevron; the row opens the group's page with Tilbake, members, remove, Inviter revealing the e-mail field, Forlat gruppen or Slett gruppen with a confirmation; Opprett gruppe with name and icon), Varsler (device notifications, sound). Shown only when a server answers | `AccountSettings.tsx`, `SettingsPanel.tsx` |
| — | Map selector (GC-ADR-005 A14): a thin bar under the header, shown only to a signed-in person in a group (or on a group's map). One button with lock + "Mitt kart" or the group's icon + name and a chevron opens a menu of Mitt kart and each group (radio items, current one marked); choosing reloads with `?gc-group=<id>` after the unsaved-changes check. On a group's map the bar is tinted and shows "Bare lesing" for a viewer, "n endringer trenger valg" (opens the choice window) and the sync state as a quiet chip ("Oppdatert", "n endringer ikke sendt", "Uten nett", "Får ikke oppdatert"; pressing it updates now). After leaving a group its notice shows once in the bar | `WorkspaceBar.tsx`, `group-sync.ts`, `workspace-context.ts` |
| — | Del med gruppe (A12–A13, superseded in preview and outcome by A24, A29–A32 and A36–A37): from the map card (Mitt kart only), List and folder menu; choose group and items, review what will be copied, confirm or cancel. For the full expandable preview and per-copy result, use [Shared content](#shared-content-owner-illustrations-5-december-2026) and [Compact composition](#compact-composition), not the original truncated preview. | `ShareDialog.tsx`, `share.ts`, `share-i18n.ts` |
| — | Changes that need a choice (A25, superseding A15): "Velg endring" lists each item with its icon and name; per disputed field "Din versjon" and "Gruppens versjon" as radio cards with nothing chosen; "Behold valgt" sends the fields where you chose your version (planning fields included) and keeps the group's for the rest; shapes are compared in one small frame; refused changes close with OK | `RecoveryReviewPanel.tsx`, `recovery-choice.ts`, `geometry-thumb.tsx` |
| — | Contact actions: Ring, Send SMS, Send e-post links under a private contact when the method is a phone number (8–15 digits) or e-mail address | `contact-actions.ts`, `PreparednessPanel.tsx` |
| — | Design tokens and layout primitives (`gc-stack`, `gc-cluster`, `gc-field`) | `ui/tokens.css` |

The remaining inventory (Field, SortableList with drag and drop, LocationPicker, SearchCombobox, Sheet and
surface stack, InfoTip, MetaLine, map controls) is specified in handbook Part 3 and is
added here as each work package lands.

## Owner feedback, 4 December 2026 (declutter pass)

- **Close is a small square × in the top-right corner** of every dialog, sheet, card, popover and notice
  (`ui/CloseButton.tsx`). There is no "Lukk" button at the bottom of anything. Its accessible name stays
  "Lukk"/"Close". Native dialogs also close on Escape and on a press that starts and ends on the backdrop,
  unless work is in progress or there are unsaved template edits.
- **Edit is a pencil** with the tooltip "Rediger"/"Edit": on every Plan task row (the row menu no longer
  repeats Edit), on personal templates and on built-in suggestions. Editing a suggestion and saving makes it
  one of "Mine maler"; the suggestion with the same name is then hidden.
- **One place per feature.** Built-in suggestions live only in Plan › Maler (the separate Aktivitetsmaler
  panel stays only in the exercise area, which has no Maler menu). Plan no longer links to Resources; the
  Ressurser tab is the entry.
- **Sections have a subdued heading band** (`--color-section-head`, `--color-section-bg`, brand accent
  `--color-brand`) in Plan, Overview, Resources and dialogs.
- **Explanations go in the (i) tooltip.** Visible text is one or two short sentences at most; privacy and
  irreversible-action warnings stay visible in short form.
- **Small forms keep the field and its button on one row** (for example the review date and Lagre).
  Irreversible deletes are one button followed by a confirmation with Slett / Avbryt.
- **The task status notice stays 5 seconds** (deletion Undo keeps 10 s) and appears beside or just under the
  task it is about.
- Resources: search and "Legg til ressurs" share one row; "Ting og steder" and "Private steder og kontakter"
  are separate sections, and private places and contacts take an optional note.

## Shared content (owner illustrations, 5 December 2026)

Binding illustrations from the shared-content audit; decisions in GC-ADR-005 A20–A32. Reference-by-reference dispositions: [reconciliation, third round](communication-reference-reconciliation-2026-12-05.md#third-round--product-completion-5-december-2026).

- **Connection is shown once.** On a group's map the bar's chip is the only connection state: Oppdatert, Uten nett, Får ikke oppdatert, or "N endringer ikke sendt". The header's offline chip is not repeated there. The time of the last successful update is in the chip's tooltip and accessible name; only when offline or failing does one line appear under the bar: "Sist oppdatert 13:18 · 2 endringer ikke sendt" (the unsent part only when there are any).
- **Map loading is one short line** with a spinner, "Kartet lastes …", and on failure "Kartet er ikke tilgjengelig." with Prøv igjen. No explanation, no second list button.
- **Sharing preview.** Each item row: tick box, kind icon, title, one summary line, and a chevron "Vis alt som deles: …" that opens every value that will be copied. Optional values (note, deadline, priority, place name, stop names) have their own tick box; a left-out value is struck through. "Deles ikke: …" appears once inside the details, never under every row. The audience line and Avbryt / Del kopi are unchanged.
- **Sharing outcome names what happened:** one line per outcome that occurred, icon, label and names with the count on the right — "N elementer delt", "Venter", "Ikke bekreftet", "Ikke delt" — then "Åpne G" on the left and "Prøv igjen (N)" on the right when a retry can help (GC-ADR-005 A37). All shared is the short "Delt med G."
- **Velg endring.** One card per item: kind icon, name, the fields in question. Per field two radio cards, "Din versjon" and "Gruppens versjon", nothing chosen in advance; one primary button "Behold valgt", enabled when every field has a choice. Values in words; shapes drawn together in one small frame with the distance between them ("22 m fra hverandre"). The dialog's × postpones the choice.
- **A task card on a group's map** shows deadline, priority and status like on Mitt kart.
- **Product completion (GC-ADR-005 Amendment 4).** The sharing details also show colour (a swatch), source, confirmation and times when they differ from the default; a copy waiting for an earlier, unconfirmed share shows "Forrige deling er ikke bekreftet ennå. Den sendes på nytt slik den var." and its tick boxes are fixed. The group's Plan is the compact task overview (status, priority, deadline with weekday and no seconds); the editor opens from a row. Kopier til Mitt kart uses the copy icon in List and beside Del med gruppe on a selected item. Role is a native select "Rolle for …" beside each member, 44 px high. Account deletion is an inline confirmation inside Settings (`role="alertdialog"`), not a modal over it, so the Settings panel stays where it was; it lists what happens, what is not erased and any reason it is refused, and asks for the password.
- **File choice is the app's own control.** A file input is a visually hidden `input type=file` inside a label styled as a button, with the chosen file's name or "Ingen fil valgt" beside it in the app's language (`ui/FileChoice.tsx`); the native chooser that opens is the device's.
- **Deviations recorded:** no Avbryt inside each conflict card (the dialog's × does that); the geometry comparison is a thumbnail in the card, not drawn on the main map; in normal use the last-update time is in the tooltip rather than visible text; a sent copy without an answer is "ikke bekreftet", kept apart from "ikke delt" (refused).

## Compact composition

Owner requirement, 6 December 2026, with the owner's revised illustrations (GC-ADR-005 Amendment 5). It applies to every surface and is checked with the [verify-ui](../../agents/skills/verify-ui/SKILL.md) procedure and the [visual parity](../../agents/playbooks/visual-parity.md) comparison; it is not a separate checklist. Optimise for the clearest, most natural interaction, not for the fewest rows.

- **Horizontal first.** Related information and actions sit on the same row when they fit naturally; a new row is for distinct information, long content or a real separation. No decorative containers; spacing shows what belongs together.
- **Local, not spread.** Actions sit beside what they act on, close to it, not pushed to the far edge. A member row reads "Ida [Koordinator ▾] Fjern"; repeated rows line their roles and actions up when the row has room for it.
- **Content-sized controls.** Buttons and selects are as wide as their content; no full-width buttons in rows, dialogs or forms unless the control is the surface's single action on a narrow screen.
- **Names stay whole.** A person's name is never broken over two lines while the row has room for it: the role, selects and actions move to the next line first. Only a name longer than the whole row wraps.
- **Confirmations.** The answers of a confirmation dialog (Avbryt / Godta, Behold / Slett, Avbryt / Se aktive avtaler) are centred on its last row; cancel first, the confirming action second. Where they cannot fit on one row they wrap, each line centred. A confirmation opened from inside Settings sits above the Settings panel.
- **Short confirmations are centred as a whole.** A short confirmation (handing over a group, leaving or deleting a group, deleting the account) centres its question, its few short lines and its answers, with one consequence per line. Fields, lists of rows and longer text inside it keep their start alignment; ordinary forms, settings, lists and longer prose are never centred. Detail a person may want but does not need to decide (what is not deleted) sits behind one short text link.
- **Text grows with the person's setting.** Text sizes are in rem, so a larger default text size enlarges every line of a surface alike. A label that no longer fits breaks at a syllable with a hyphen, never cut off with "…" (the perspective tabs).
- **A click opens, it does not choose.** A click on a menu button opens the menu and never chooses an item in it, even when the menu appears under the pointer; press, drag to an item and release still chooses it (`menu-press.ts`).
- **Wrap, don't squeeze.** Wrap when necessary; never shrink a control below 44 × 44 px, truncate a name or consequential value, or scroll sideways to force one row. Check at 320 px and with enlarged text.
- **One explanation.** Explanations are consolidated into one short line or an ⓘ hint; ordinary, never clinical, legalistic or audit language.
- **Applied, 6 December 2026:** Settings member rows (name, role select and Fjern grouped, the owner shown as a muted "Eier" beside the name), invitations and ownership offers (name and answers on one row when they fit), account deletion (arrangement rows with chevrons, one line of explanation, Avbryt / Se aktive avtaler centred), the share result (one line per outcome with names and a count on the right, "Åpne G" left and "Prøv igjen (N)" right), and every confirmation dialog's last row. Corrective round, later on 6 December: short confirmations centred as a whole (owner illustration GC-UX-01), the deletion dialog with its consequences grouped line by line and "Hva blir ikke slettet?" (GC-UX-02), the share result's actions held at start and end when they wrap, "Delt" with names like the other lines, perspective tab labels that break instead of being cut off, and rem text sizes in Settings, Plan rows and the map card.

## Words

Use the [terminology register](../../research/ux-handbook-2026-12-03/registers/terminology.csv).
Task status is always Ikke gjort / Gjort / Avbrutt / Påbegynt (Not done / Done / Cancelled / Started).
Norwegian text says "uten nett", never "offline".

## Phone screens and repeated actions

Owner clarification, 1 January 2027. Applies across the app, including groups and exercise mode.

- Fit the ordinary task on one screen. At 320 × 568 and 390 × 844 the five starting views, saved point editor, position readout and main layer choices should work without scrolling. Put related actions beside their content. Page longer collections or separate steps where useful. Preserve access to longer user content, errors and enlarged text with vertical reflow. Never clip it to make a test pass.
- Keep all five tab icons on a common 24-unit grid and a shared baseline, with equal touch areas. Show the complete captions on one line at ordinary phone sizes. With enlarged text and too little space for all five, show the current or keyboard-focused caption using the bar width. Preserve all five accessible names.
- Use the disk for **Lagre**, the map pin for **Vis på kart** and the crosshair for **Velg på kartet**. Use the overlapping squares for all **Kopier** buttons, including confirmations. Keep specific actions such as saving a template or downloading a file distinct. A copied value stays selectable if clipboard access fails.
- Put six colours in one row where they fit. Keep the selected colour discernible without hue. Pair each ⓘ with the relevant value or heading. Avoid empty rows, unsupported assumptions about prior activity and descriptions of the implementation. Source details belong in context. Keep map attribution, active warnings, dates needed for comparison and recovery actions available when they matter.

## Checks for every user-interface change

- Name the journeys affected (J-1 to J-10, handbook Part 2).
- Run the unit tests, the affected journey tests and `e2e/a11y/structure.spec.ts` (overflow,
  broken ARIA references, label collisions, label in name, axe screening).
- Look at the result at 390 and 1280 px in light and dark themes, and with the keyboard; at 320 px and
  with enlarged text, check [compact composition](#compact-composition) (grouping, names whole,
  centred confirmations, no sideways scroll).
- Record base and head revisions, commands, outcomes and remaining limits in the pull request.
- Device, screen-reader and usability sessions need people. Prepare them; never report them as done
  unless a person ran them.
