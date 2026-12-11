# Personal workspace on real phones (M1 owner check)

This is the one owner procedure for the M1 personal workspace. It covers what automated browsers cannot: a real Android phone and a real iPhone, the phone's own keyboard, larger text, a screen reader, the installed app, and a week of ordinary use. Communication and group steps are in [handbook §8](communication.md#8-device-and-human-qualification) and are not part of M1.

Automated runs already do the same journey in emulated browsers (`reference-slice/e2e/m1-integrated.spec.ts`: Tromsø, offline, point, line, area, notes, task, brief, restart, Undo, backup and restore). They do not count for any step below.

## Before you start

- **Which version.** Use the address and version given in the latest [checkpoint](../10-roadmap/checkpoint.md) entry. The footer of the app shows "Versjon … · Sist oppdatert …"; write it down. If the footer date is older than the checkpoint's candidate, you are on an old build: stop and report.
- **Devices.** One Android phone with Chrome, one iPhone with Safari (iOS 16.4 or newer), and optionally a Windows computer.
- **Data.** Only made-up places and text. No real names, addresses of people, health details or private plans. You may use a real town (for example Tromsø or Bergen).
- **Recording.** Copy the table at the end into a private note. For each step: result **pass**, **differs** (works but not as described), **fails**, or **skipped: reason**. Write what was unclear in your own words. A step you could not do is *skipped*, never pass.

## A. First use on each phone (about 15 minutes per phone)

1. Open the address in Chrome (Android) or Safari (iPhone). Expected: a map, "Legg til" at the bottom right and five tabs at the bottom.
2. Open **Kartlag** (bottom left) and press **Last ned kart**. Expected: the button changes to "Kartet er lastet ned". This stores the Norway overview map on the phone (about 9 MB).
3. Open **Innstillinger** (gear). Under **Sett som hovedfokus**, open "Søk med koordinater" and enter a place outside Lillestrøm (for Tromsø: 69,6492 and 18,9553), then **Velg posisjon**. Close Settings and press the house button on the map. Expected: the map goes to that place.
4. **Point.** Legg til → Punkt, tap the map once. Expected: a dot appears where you tapped, with no form opening. Tap the dot: a small card with Rediger, Slett and Skjul. Rediger → write a title and a note → **Lagre**. Expected: the form closes and the card shows the title.
5. **Line.** Legg til → Linje, tap three places, then **Ferdig**. Give it a title as in step 4.
6. **Area.** Legg til → Område, tap four corners, then **Ferdig**. Expected: a see-through filled area; the map is still visible under it. Give it a title.
7. **Correct a position.** Open the point (Liste → the point's row) → "Endre punktets koordinater", change the last decimal, Lagre. Expected: the dot moves; the title and note stay.
8. **Note and resource.** Liste → Legg til notat: title, note text, then open the details and choose a **Kilde** and an **Observert** time; Lagre. Then Legg til ressurs with a title; Lagre.
9. **Find.** Liste → "Søk i listen": type a word from one note. Expected: only that row.
10. **Task.** Plan → Legg til oppgave: title; in the details choose the area under "Tilknyttet kartelement"; Lagre. Press the square in front of the task. Expected: it shows as done; "Angre" is offered briefly.
11. **Brief.** Oversikt → Last ned → text (.txt). Open the file. Expected: your titles, the task as done and its linked area are readable without the app.
12. **Phone keyboard.** During steps 4–10: the keyboard must not hide the field you type in or the Lagre button. Record any field you could not see while typing.

## B. Offline and restart (about 10 minutes per phone)

1. Turn on flight mode. Close the browser tab (or the app) completely, then open the address again. Expected: the app opens, shows "Frakoblet", and the map opens at your chosen place with the overview map. Everything from part A is still there.
2. Still offline, add one more point with a title. Expected: it saves as before.
3. Zoom in on your place. Expected at street level: "Mindre detaljer her uten nett." The overview map is not a street map; that message is correct.
4. Turn flight mode off. Expected: the online map returns; nothing is lost or duplicated.

## C. Mistakes and recovery (about 10 minutes, one phone is enough)

1. Open the line → Slett, then press **Angre** in the notice. Expected: the line is back.
2. Delete the line again and do not press Angre. Then open the folder button → **Slettede elementer** → restore it. Expected: back with its title.
3. Folder button → **Sikkerhetskopi av arbeidsområdet** → **Last ned sikkerhetskopi**. Keep the file. Expected: "Sikkerhetskopien er klar."
4. In the same browser, try **Gjenopprett fra valgt fil** with that file. Expected: it is refused with "… dette arbeidsområdet allerede har innhold. Ingenting er endret." Nothing changes.
5. On the computer (or a second browser that has never opened Green Core), open the address, go to the same dialog and restore the file. Expected: "Arbeidsområdet er gjenopprettet." and all your items appear.

## D. Larger text, screen reader and installed app (about 20 minutes)

1. Set the phone's text size to the largest normal setting (Android: Settings → Display → Font size; iPhone: Settings → Display & Brightness → Text Size). Repeat A4, A8 and A10. Record anything cut off or impossible to reach.
2. Turn on TalkBack (Android) or VoiceOver (iPhone). Move through the bottom tabs, open Liste and one item, and save it. Record whether each button is read with a sensible name and whether you could save. Turn the screen reader off afterwards.
3. Add the app to the Home Screen (Android: Chrome menu → Add to Home screen or Install; iPhone: Share → Add to Home Screen). Open it from the icon. On iPhone the Home Screen app keeps its own storage, separate from Safari: your Safari items are not there, so do A2 and a few steps of A inside it first. Then repeat B1 in the installed app. Expected: its items and the offline map are there after the offline restart.
4. Optional, Windows computer: repeat A4–A11 with only the keyboard (Tab, Enter, Space, arrow keys, Escape). Record any step you could not complete.

## E. A week of ordinary use

Use the installed app on one phone for at least seven days for something real but not sensitive (a trip, a hike, errands, a small event). Open it at least every other day, sometimes offline. At the end:

1. Check that everything you saved is still there, including after the phone restarted.
2. Make a final backup (C3).
3. Record: days used, anything lost or duplicated, anything you could not find or did not understand, and whether you accept the personal workspace for your own use (yes / not yet, with reasons).

Only you can give this acceptance. A test run cannot replace it.

## If something fails

- Nothing is lost by stopping. Take a screenshot (no private content), note the step, device and footer version, and report it in the project.
- If items seem to be missing after a failure, do not clear the browser's data. Open **Slettede elementer** first; then restore from your latest backup in a fresh browser (C5).
- If the map stays blank offline, check that A2 was done in that same browser or installed app (each one keeps its own copy).

## Results table

| Step | Phone / OS / browser or installed | Result | Notes in your own words |
| --- | --- | --- | --- |
| A1 | | | |
| … | | | |
| E3 | | | |
