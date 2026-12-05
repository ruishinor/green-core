# Messages and groups — owner references against the implementation (5 December 2026)

The owner's brief of 5 December 2026 ("Autonomous Engineering Completion, Communication, Collaboration and UX Qualification") came with twelve reference screenshots and declared them the binding visual specification for the messages panel. This record maps each reference to what was built, where it is in the code, and which rendered screenshot shows it. Decisions: [GC-ADR-005 amendment 1](../04-decisions/GC-ADR-005.md#amendment-1--groups-attention-across-groups-and-the-approved-visual-specification-5-december-2026). Implementation: [communication handbook](../06-handbook/communication.md).

**Evidence.** Screenshots come from `e2e-comm/journeys.spec.ts` with `GC_COMM_SHOTS` set: synthetic accounts, desktop Chromium at 1280 × 800 and phone Chromium at 390 × 844, each in light and dark. File names below are `<project>-<step>-<theme>.png`; the set reviewed for this record is in the project files folder `green-core-comm-2026-12-05/`. Local run, not CI. This is a self-review against the references, not an independent design review.

## Reference by reference

| # | Reference (owner's image) | What it asks for | Implementation | Screenshot | State |
| --- | --- | --- | --- | --- | --- |
| R1 | "Intended sharing model" (Personal workspace, Family, Polaris Rucking Crew, Preparedness group, Create or join) | Private use first; groups optional and separate; each group with icon and member count; create or join is optional | Settings → Grupper lists "Personlig / Bare deg" first, then each group with its icon and "n medlemmer", then "Opprett gruppe". Icons: Gruppe, Hjem, Beredskap (`people`, `home`, `shield`). Membership of one group gives nothing in another (RLS, per-group directory) | `*-12-settings-groups-*`, `*-11-settings-create-group-*` | Built |
| R2 | "Ny melding" with Gruppe, Til, Velg alle, Viktig, "Synlig for Anna, Thomas" | Choose one, several or all; see the audience before sending | `Recipients` in `CommPanel.tsx`: Velg alle / Fjern alle as a quiet link button, search above eight people, and a line with a lock icon "Synlig for …" that names up to three people and then "og n til", or "alle i {gruppe}" when everyone is chosen in a larger group. Nothing is added after the person chooses | `*-02-compose-message-*` | Built |
| R3 | "What who can see whom actually means" table | Visibility rules in plain words | Server rules, each with a test: personal use is never on the server; group members see display names only (`/api/workspaces/:ws/people`, `/comm/people`); invitations show the group name, icon and inviter's name only; other memberships are never shown; a message is readable only by the sender and the people named; leaving or removal ends access (generations). Table reproduced in the [handbook §3a](../06-handbook/communication.md#3a-groups-who-is-in-them-and-who-sees-what) | `tests/groups.test.ts`, `tests/comm.test.ts` | Built |
| R4 | "Screenshot-specific assessment" (generally sound; useful but crowded; one check-in took ~424 px) | Identify the group, icons on actions, move account and notification settings out, compact the check-in | All four addressed below (R5, R7, R8, R10) | — | Built |
| R5 | Current vs Proposed (Familie as a dropdown, icons on the four actions) | The group name always visible; the actions identifiable by icon | `GroupBar`: the group's icon and name always; a native select only when the person is in several groups and no form is open. The four actions carry icons (speech bubble, list check, calendar clock, alarm bell in red) | `*-01-panel-*`, `*-14-other-group-waiting-*` | Built |
| R6 | "3.2 Incoming assistance should take visual precedence" | Help to answer sits above the four actions; "Jeg kan hjelpe" wide, "Sett" beside it | `Overview`: help that needs me and my own due check-in are expanded cards above the actions; the help card has "Jeg kan hjelpe" (wide, blue) and "Sett". After "Sett" it reads "Du har sett den" and moves into the list | `*-05-recipient-help-*` | Built |
| R7 | "3.3 Scheduled check-in response — excessive vertical space" (proposed hierarchy) | One main answer with a check icon; Forsinket and Kontakt meg small with icons; "Jeg trenger hjelp" red outline; Flytt frist and Avlys in a ⋯ menu; "Avtale med Bo" | `AnswerButtons` and `Plan`: primary "Jeg er framme" with a check icon, a two-column row of small answers with clock and phone icons, red-outlined help answer with the bell; `MoreMenu` (⋯, "Flere valg") holds Flytt frist, Avlys and Trekk meg; the line under the title says "Avtale med …". Welfare checks use the same hierarchy | `*-09-subject-plan-*`, `*-07-recipient-check-*` | Built |
| R8 | "3.4 Not every active check-in needs an expanded card" | Compact rows grouped as Venter på deg, Avtalte innsjekker, Tidligere; expand when opened | `Row` and `Section`: one row per record with a kind icon, title, one line of state or text, the relevant time and a chevron; sections Venter på deg, Pågår, Avtalte innsjekker, Tidligere, then "Vis eldre". Opening a row shows the full card; × returns to the list | `*-03-recipient-overview-*`, `*-10-*-history-*` | Built. "Pågår" added for my own open requests, which wait for others rather than for me |
| R9 | "4. Separate communication from account and device settings" | "Lyd ved hjelp …" and "Logget inn som … · Logg ut" leave the panel; Settings gets Varsler and Konto | `AccountSettings.tsx`: Settings has Konto (name, Logg ut), Grupper and Varsler (device notifications when the server has push, sound). The panel shows only communication | `*-12-settings-groups-*`, `*-13-settings-invitation-*` | Built |
| R10 | Mobile and desktop wireframes | Near-full-width sheet on phones; side panel keeping the map on desktop | `styles.css` `.comm-popover`: at 700 px and wider a 420 px panel at full height under the header, the map visible beside it; below 700 px a sheet from 6 px to 6 px across, between the header and the tab bar | all `mobile-*` and `desktop-*` | Built |
| R11 | "Notifications across multiple groups" (Familie / Polaris 1 assistance request / Beredskapsgruppe 1 check-in) | The envelope draws attention to anything in any group without merging groups | `GET /api/comm/attention` returns, per group the account is in, only counts (help, checks, important messages, ordinary unread, total) and the first item's id. The badge sums all groups; red when any group has help waiting, blue when something needs an answer, quiet when only ordinary messages are unread. In the panel, each other group with something new is a row ("Hytta · 1 venter", "Hytta · 1 ny melding", red "1 ber om hjelp"); pressing it switches to that group | `*-14-other-group-waiting-*` | Built |
| R12 | (the twelfth image is the second half of R4/R5's comparison, dark theme) | Same as R5 in dark | Same as R5 | `*-01-panel-dark` | Built |

## Deliberate differences

| Where | Reference | Built | Why |
| --- | --- | --- | --- |
| Group switcher | A styled dropdown with a chevron | A native `select` with the group icon beside it | A native select is keyboard, screen-reader and phone friendly without extra code; it looks like the reference within the existing control tokens |
| Sections | Venter på deg, Avtalte innsjekker, Tidligere | Also "Pågår" | My own open help requests and checks would otherwise appear under "Venter på deg", which would be wrong |
| Help card | "Sett" stays visible | After "Sett", the card collapses into the list and shows "Du har sett den" | Seen is an answer; the person is not asked again. The sender sees "Sett" beside the name |
| Sound | "Lyd ved viktige meldinger" | "Lyd ved hjelp og viktige meldinger" | Help also sounds, with a different tone |

## Not reproducible from the references alone

- Real phones: the sheet is checked in Chromium at 390 px and in WebKit with the iPhone 15 profile (CI). Neither shows an iOS or Android keyboard, date picker or push.
- Screen reader and usability sessions: not done (GC-Q15).

## Second round — owner acceptance, 5 December 2026

Accepted as built: visual direction, interaction order, optional groups, selective communication. Corrections (audit UX-12 to UX-15):

| Change | Built | Screenshot |
| --- | --- | --- |
| Ordinary unread messages count | `unread` in `/api/comm/attention`; quiet badge (`.comm-badge.quiet`) when nothing else waits; "Hytta · 1 ny melding" row; the message sits in Venter på deg after what needs an answer until seen; no sound | `*-14-other-group-waiting-*` (now an ordinary message: quiet badge, "1 ny melding") |
| Settings with many groups | `button.settings-group-row` per group (icon, name, people, chevron) and a `GroupPage` with Tilbake, members, Inviter, leave or delete | `*-12-settings-groups-*`, `*-12b-settings-group-page-*` |
| Dates and times | Native picker kept (follows the device language); readback line under the field when that language differs from the app's | none: the test browsers use the app's language, so the line does not appear; checked on real phones in owner qualification |
| Drafts and × | Kept per account, group and form while the page is open; "Forkaste endringene?" on × in a changed form | `*-15-discard-draft-*` |

Unchanged on purpose: the order of the panel, the answer hierarchy, compact rows, the side panel and sheet, and the four actions.
