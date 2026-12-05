# Communication audit — dispositions (4 December 2026)

Disposition of the twenty findings in the communication audit ([audit/audit.md](../../research/messaging-alarms-2026-12-04/audit/audit.md), register [findings.json](../../research/messaging-alarms-2026-12-04/audit/findings.json)) against the implementation in GC-ADR-005. The audit judged the research manual and its laboratory; the findings are resolved in the product code, not in the laboratory, which stays historical.

**How the findings were reproduced.** The audit's own probes (`audit/targeted-probes.mjs`, run in a disposable extraction of the manual) were re-run on 4 December 2026 and gave the recorded output (`audit/probe-output.txt`): a delayed answer closes the arrangement, unexpected JSON clears a pending command, a rejoined member accepts an old selection, help cannot be resolved after 20 minutes, eight messages block help, an invited contact sees timing changes after the answer. Static findings (09–16) were checked by reading the laboratory files and the current `app.ts` routes. Each finding now has a test that fails against the laboratory behaviour and passes against the product.

**Commands.** From `reference-slice/`, with a throwaway PostgreSQL (see the [handbook](../06-handbook/communication.md#1-run-it-on-your-machine)):

```sh
npx vitest run tests/comm.test.ts tests/comm-domain.test.ts tests/comm-client.test.ts
npx playwright test -c playwright.comm.config.ts
```

## Dispositions

| Finding | Disposition | Evidence |
| --- | --- | --- |
| **AUD-01** A delay or contact request ended the arrangement | **Resolved.** `ANSWERS` separates answers from completing answers; only Jeg er framme / Jeg er tilbake / Det går bra complete. Moving the time after a delay is allowed and reschedules with a new revision. | `comm.test.ts` "keeps the check open on a delay or a request for contact…", "keeps the agreement open after a delay and moves the time…", "runs the old deadline's jobs as no-ops…"; browser journey (delay then Flytt frist) |
| **AUD-02** Pending retry cleared on any reply; expired commands could be resent | **Resolved.** The client clears only a parsed `CommResult` naming the same op; an expired entry is never POSTed again, only looked up by receipt. The server refuses commands past `validUntil` and too-long validity windows. | `comm-client.test.ts` (all 7); `comm.test.ts` "refuses a command that reached the server after it expired", "answers a retried command from its receipt…" |
| **AUD-03** Recipient generation derived at acceptance | **Resolved.** The command carries `{id, gen}` from the reviewed directory; the server requires an exact match under the workspace lock and refuses with `audience_changed`. Party rows store the generation; RLS hides old records from a new membership. Pending stores are keyed by account and workspace. | "rejects a reviewed selection when a recipient left and rejoined…"; "a removed member loses the group's messages" (browser); "does not push to someone who was removed…" |
| **AUD-04** Help expired with the notification window | **Resolved by decision 7 and amendment 1 (A5).** Command validity (10 min) is separate from the request, which stays open until the sender resolves or cancels. Since 5 December it is never closed by time: after 24 h it is marked aged, moves below newer items, keeps every offer and stays resolvable. | `comm.test.ts` "is never closed by time…" |
| **AUD-05** One shared rate limit blocked help | **Resolved.** Separate windows for routine and help, open-help cap, per-recipient cap, duplicate suppression; values in `LIMITS`. | "keeps help available after ordinary messages hit their limit, and suppresses double sends" |
| **AUD-06** Help composer preselected the wrong person | **Resolved.** From a check the asker is preselected; from an agreement, its accepted contacts; the composer is always shown for review, and the welfare answer and the help request are separate records. | "records a need for help as an answer to the asker only; no help request is created"; `CommPanel.tsx` `openHelpFrom` |
| **AUD-07** Answer set ignored the question | **Resolved.** One question-to-answer table on both sides; the server refuses answers that do not belong. "Trenger du hjelp?" has explicit Nei / Ja. | "accepts only the answers that belong to the question"; `comm-domain.test.ts` "offers each question's own main answer…" |
| **AUD-08** Invited contact saw timing changes after the answer | **Resolved.** Invitation is a database role (`invited`) that can read the record but not party rows; the projection for it omits answers, outcome, place and other parties. Revision bumps on the record remain visible to an invited contact by design (they must see that the invitation changed); answers do not. | "lets the person checking in invite a contact who sees only the invitation", "shows the answer to the contact only after they accept" |
| **AUD-09** Active help could fall outside the newest 50 | **Resolved.** Active items are a separate query (open help/check/agreement and unseen important messages, up to 200, ranked) from paged history. | "keeps open help on top regardless of how many ordinary messages arrive later" (60 messages) |
| **AUD-10** Stale inbox kept after errors; rendering paused while editing | **Resolved.** 403/404 on refresh clears the list and says access ended; a network failure keeps the list with "Sist oppdatert hh:mm". Cards render independently; only the open form keeps its local draft. | `CommPanel.tsx` `refresh`; browser journey "a removed member loses…" |
| **AUD-11** Laboratory palette and bottom Lukk | **Resolved in product.** Uses existing tokens, blue main action, red only for help, top-right × only; light and dark checked. | Browser journey axe pass; screenshots reviewed at 390/1280 px, light and dark |
| **AUD-12** Map-only entry, no global entry | **Resolved.** One envelope next to Settings (Settings stays rightmost), five perspectives unchanged; the map record menu has two shortcuts into the same panel. | Browser journey; existing `perspective-tabs.spec.ts` passes |
| **AUD-13** Too many equal buttons on a due check | **Resolved.** One blue main answer per question, other answers secondary; Flytt frist only on agreements. | `ANSWERS` table; browser journey |
| **AUD-14** Low-contrast borders, fake controls | **Resolved in product.** Native checkboxes/radios and react-aria buttons with canonical borders and focus. | axe checks in browser journey |
| **AUD-15** Raw fixture fields on screen | **Resolved.** Native local date-time field; grace and notify under "Flere valg"; one consequence line naming who is told. | `CommPanel.tsx` plan composer; screenshots |
| **AUD-16** No permission-qualified directory | **Resolved by decision 3 (owner-revisable).** `/comm/people` returns names and generations of current members to members of a shared workspace, never e-mail addresses. The owner-only roster is untouched. | "lists names and membership generations…, never e-mail addresses" |
| **AUD-17** RLS was a SELECT-only teaching script | **Resolved.** Migration 007 with read and write policies, worker functions, and tests run as `gc_app` against real PostgreSQL in CI. | "is filtered by the database itself for the application role (RLS)"; concurrency tests |
| **AUD-18** No real push subscription or delivery | **Partly resolved.** Real VAPID-signed, content-free pushes to a local fake push service, with 410 cleanup and lease fencing. **Open:** delivery on real Android and iPhone devices (handbook §8). | "delivers a signed, empty push…", "drops a subscription the push service reports gone…" |
| **AUD-19** Manual's index and commands out of date | **Resolved by supersession.** The research is marked historical; the one authority is the [handbook](../06-handbook/communication.md), with verified commands. | This record; research README |
| **AUD-20** Cost model only for 25 users | **Open by design.** Nothing measured; the work runs inside the existing server and database. Estimates per scale stay out of scope until a host is chosen (release condition in GC-ADR-005). | — |

## Owner design assessment — 5 December 2026

The owner's brief of 5 December came with a design assessment of the panel as built on 4 December (twelve images). Its findings, and what was done; details and screenshots in the [reference reconciliation record](../07-design/communication-reference-reconciliation-2026-12-05.md).

| Finding | Disposition | Evidence |
| --- | --- | --- |
| **UX-01** The active group was not identified | **Resolved.** The group's icon and name always show; a switcher only with several groups | journeys "groups people join by choice…" (one group: no switcher) |
| **UX-02** The four actions had no icons | **Resolved.** Icons on each; help red | screenshots `*-01-panel-*` |
| **UX-03** Help to answer appeared below the creation actions | **Resolved.** Help that needs the person is the first thing in the panel | journey asserts the first overview child is the help card |
| **UX-04** One check-in took about 424 px; equal buttons | **Resolved.** One primary answer, small answers with icons, red help answer, rare actions under ⋯ | journey asserts the answer buttons and the ⋯ menu |
| **UX-05** Every active record expanded | **Resolved.** Compact rows in Venter på deg / Pågår / Avtalte innsjekker / Tidligere, opened on demand | journeys open rows into cards |
| **UX-06** Sound and sign-in occupied the panel | **Resolved.** Moved to Settings → Konto, Grupper, Varsler | journey uses Settings for groups and invitations |
| **UX-07** Badge only counted the selected group | **Resolved.** Account-wide counts per group (`/api/comm/attention`), red badge for help anywhere, rows for other groups | `comm.test.ts` "attention across groups"; journey "what waits in another group" |
| **UX-08** Existing accounts were added to groups without choosing | **Resolved.** Invitations wait for Godta/Avslå | `groups.test.ts` |
| **UX-09** Opening the panel counted as seeing | **Resolved.** Seen on opening a message, or a fully visible row for one second; important and help need "Sett" | journey asserts the important message stays unseen after opening the panel |
| **UX-10** "Avsluttet uten svar" on help someone had seen or offered | **Resolved.** Help never closes by time | `comm.test.ts` "is never closed by time…" |
| **UX-11** Desktop panel covered the map arbitrarily; phone panel cramped | **Resolved.** Side panel beside the map on wide screens; near-full-width sheet on phones | screenshots at 1280 and 390 px |

## Owner acceptance and corrections — 5 December 2026 (second round)

The owner accepted the visual direction, the interaction order, optional groups and selective communication, and set retention and display-name visibility as decisions ([GC-ADR-005, Owner decisions](../04-decisions/GC-ADR-005.md#owner-decisions)). Corrections asked for, and what was done:

| Finding | Disposition | Evidence |
| --- | --- | --- |
| **UX-12** An ordinary unread message did not count in the envelope | **Resolved.** Counted as `unread`, apart from what needs an answer; one count per item; three badge levels (red help, blue needs an answer, quiet unread); no sound for ordinary messages | `comm.test.ts` "counts an ordinary unread message as new…"; journey: ordinary message in another group gives the quiet badge and "1 ny melding" (Chromium and WebKit) |
| **UX-13** Settings → Grupper grew long with many groups | **Resolved.** One compact row per group; management on the group's own page with Tilbake | journey "groups people join by choice…" (focus back on the row; focus on the joined group after Godta and on the next row after leaving, found by the first CI run of #160 where Escape no longer closed Settings once the pressed button had gone) |
| **UX-14** Dates and times showed US form with AM/PM | **Investigated; native picker kept.** `datetime-local` takes its format from the device or browser language, not the page: headless Chromium shows US form with `--lang nb-NO` too, while the value itself is unaffected. When the device language differs from the app's, a line under the field now shows the chosen time in the app's form. What real phones show goes into owner qualification | handbook §8 B10 |
| **UX-15** Closing or × could lose a started message | **Resolved.** Drafts kept per account, group and form while the page is open; × in a changed form asks "Forkaste endringene?" | journey: Escape, reopen, ×, Fortsett å redigere |

## What remains

- Real-device push (AUD-18), a screen-reader pass on the panel, real-phone date pickers and keyboards, and a usability session (GC-Q15), on a synthetic HTTPS host ([setup](../09-operations/synthetic-qualification-host.md), [procedure](../06-handbook/communication.md#8-device-and-human-qualification)).
- Measured load and cost on the chosen host (AUD-20).
