# Usability, device and screen-reader sessions (prepared, not run)

Status: **prepared only.** None of these sessions has been run. Nothing in this file is a result.
Record results only after a person has run a session, with the date, the deployed revision, the device
and who ran it. Do not paraphrase a planned task as an observation.

Source: [usability handbook, 3 December 2026](../../research/ux-handbook-2026-12-03/README.md), Part 12
("Structured usability evaluation") and WP-V1 / WP-V2 in Part 13. Journeys J-1 to J-10 are in handbook Part 2.

## Before any session

- Use a named revision. Write down the commit SHA and the URL. A local preview is fine for WP-V1; WP-V2
  should use the same revision for all five people.
- Use synthetic data only. Start each person in a fresh browser profile or private window, so no earlier
  workspace is visible. Do not ask anyone to enter their real address, family names or contacts; give them
  the made-up details below.
- Explain that the app is being tested, not them, and that they can stop at any time.
- Do not help unless the person is stuck for two minutes or asks. Note every hint you give.

Synthetic details to hand out: "Hytteturen" (cabin trip), tasks "Pakk vann", "Lad hodelykt", "Sjekk veimeldinger";
meeting place "Storgata 1, Lillestrøm"; municipality "Lillestrøm".

## WP-V1: device and screen-reader session (each milestone)

Who: a developer or the owner. Time: about 45 minutes per device.

| Device and assistive technology | Journeys | What to check |
| --- | --- | --- |
| Android phone, Chrome, TalkBack | J-1, J-2, J-10 | Add task, Save, row is focused and read; status square read as an action; Undo reachable before it disappears |
| iPhone, Safari, VoiceOver | J-1, J-2, J-10 | Same as above; the sheet does not hide the focused field behind the keyboard |
| Windows, Firefox, NVDA | J-1, J-3 (after M3), J-10 | "«X» er lagt til" is announced once; discard prompt focus starts on "Fortsett å redigere"; Escape returns to the opener |
| Desktop browser at 200 % and 400 % zoom | J-1, J-5 | No horizontal scrolling at 320 CSS px; More details opens and its summary line is readable |

For each row write: device and OS version, browser version, assistive technology version, revision, what
happened at each step, and any defect as a new GC-UX ID with a link.

## WP-V2: five-person usability test (after M3)

Participants: two everyday users without map or GIS background, one older adult, one person who uses a
screen reader or magnification, one preparedness volunteer. Their own phone where possible.

Tasks (read aloud, one at a time):

1. Add three tasks for the cabin trip and mark one done.
2. Undo marking it done.
3. Put the tasks in the order you would do them, and check the order is still there after closing the app.
4. Save your family's meeting place using its address. *(Needs M4 address search; skip before M4.)*
5. Find your municipality's website from the app and write a note about what you found. *(Full journey after M5.)*
6. Without network, look at the map around another town and add a point there. *(Needs M4 layered maps.)*

Measure per task: completed (yes / with help / no), errors, time, hesitations over five seconds, and one
ease question ("How easy was that?" 1 to 5). Report counts, not percentages: five people find most severe
problems but do not give precise rates.

### Result sheet (copy once per participant)

| Field | Value |
| --- | --- |
| Participant code (no names) | P1 |
| Group | |
| Device, browser, assistive technology | |
| Revision and URL | |
| Date and facilitator | |

| Task | Completed | Errors | Time | Hesitations | Ease 1–5 | Notes (what they did and said) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |

Findings go into the checkpoint as GC-UX IDs with "[USR]" evidence and a disposition (fix, defer with reason,
or no change with reason).
