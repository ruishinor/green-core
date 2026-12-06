# Milestone: sharing selected map content with a group

Status 6 December 2026 (sixth round, corrective milestone on base `d4599ea`): **stages 1–5 built, the owner decisions of Amendments 4 and 5 implemented, and the corrections of Amendment 6 made; real-device, human and M1 qualification open.** Decisions: [GC-ADR-005 Amendment 2](../04-decisions/GC-ADR-005.md) (A12–A19), Amendment 3 (A20–A28, findings SC-01 to SC-08), Amendment 4 (A29–A32, findings GC-PROD-01 to 03, account deletion, role control, Kopier til Mitt kart) Amendment 5 (A33–A38: ending active help and check-ins with the account, handing a group to a coordinator, private copy origin, findings GC-PROD-04 to 07) and Amendment 6 (A39–A43: deletion consent bound to the list shown and atomic, what ends with every deletion, handover answers bound to the offer, a click on a menu button chooses nothing). Explanation: [handbook §3a–§3b](../06-handbook/communication.md#3b-sharing-map-content-copies-the-map-selector-and-the-groups-map). The collaboration programme is **not** released: real-device and human qualification ([handbook §8](../06-handbook/communication.md#8-device-and-human-qualification) A–F) has not been done, and the production deployment and real-participant activation hold is unchanged; satellite imagery stays disabled.

## Two different things

| | Location in a message, help request or check-in | Shared map content |
| --- | --- | --- |
| What it is | One point, sent once, inside a communication record | Map items (areas, lines, points, notes, tasks, resources) that a group works on together |
| Where it lives | `comm_records` of the group, seen only by the people the record is addressed to | `items` and `ops` of the group's workspace, seen by every member of that group |
| How long | Deleted with the record (owner retention decision, 30 or 90 days) | Kept until a member deletes it; part of the group's export and backup |
| Exists today | Yes ([communication handbook](../06-handbook/communication.md)) | Yes: *Del med gruppe*, the map selector and the group's map |

A position sent with a help request never becomes a map item, and a map item is never sent as a side effect of a message.

## What existed before this milestone

- **Workspaces.** One table with kinds `personal`, `shared` and `exercise`. A communication group *is* a `shared` workspace, with the same memberships, roles, generations and row-level security.
- **Server sync.** `apps/server/src/sync.ts`: `POST /api/workspaces/:ws/push` applies ordered operations with role checks and field conflict detection; `GET …/pull` returns changes after a cursor; `…/conflicts` and `…/export`. Covered by the server and RLS tests (cross-group reads and writes refused).
- **Client sync.** `apps/web/src/sync-client.ts` (`syncOnce`) and `account-db.ts` (a separate browser database per account and workspace). Tested; now used by the group's map.
- **Personal fields stayed personal.** `PERSONAL_PLANNING_FIELDS` (task links, priority, due date, prerequisites, waypoint names, reference name, sort order, place label) were refused by the server in a shared workspace. *Since A20 only the reference name and sort order (`PERSONAL_ONLY_FIELDS`) are refused; the rest are group planning fields. Since A35 the private copy origin (`copiedFrom`) is personal-only too.*
- **`shareableFields()`** in `@gc/domain`: the one list of fields a copy into a group may carry. A test checks that every item field is either shareable or personal, so a new field cannot slip into sharing by default.
- **Not items.** Planned routes (`RoutePlanner`) are computed and shown, and only become content when saved as a line. Exercise plans are local to an exercise workspace. Neither has a shared form yet.

## Rules the milestone must keep

1. **Private by default.** Nothing in the personal workspace is sent anywhere until the person chooses it.
2. **Groups are optional.** Every map feature works with no account and no group.
3. **A deliberate choice each time.** The person picks the items and picks one group; the app shows what will be shared and with whom before anything is sent.
4. **Nothing unrelated comes along.** Only `sharedCopyFields()`; no personal-only fields, no links to unshared items (links are remapped to the copies made in the same share), no draft text, no history, no other group's content. Each optional value can be left out in the preview.
5. **No cross-group access.** A copy belongs to one group. Sharing with a second group makes a second, independent copy.
6. **No silent migration.** Existing personal items are never moved or converted. Sharing makes a copy; the original stays where it was and stays private.
7. **Leaving or removal ends access** the way it does for messages today (membership generation), and the group's copy stays with the group.

## Stages and where they stand

| Stage | Status 5 December 2026, third round | Where |
| --- | --- | --- |
| 1. Share a copy | Done. Group, items, an expandable full preview per item ("Vis alt som deles"), optional values can be left out, "Deles ikke: …" once inside the details, "n elementer deles med G", Del kopi. Outcome per copy: one line each for Delt, Venter, Ikke bekreftet and Ikke delt that occurred, with names and a count, "Åpne G" and "Prøv igjen (N)" (A37); a retry or reload sends the same copy, never a second one (A24). | `ShareDialog.tsx`, `share.ts`, `repo.ts` `createSharedCopies`, `@gc/domain` `sharedCopyFields` |
| 2. See the group's map | Done. Map selector; the group's map with create, edit, move, delete with Angre, export; viewer read-only; role changes and a new membership take effect at once (A21); one account per browser session, also across tabs (A22). | `WorkspaceBar.tsx`, `workspace-context.ts`, `main.tsx`, `App.tsx`, `comm-account.ts` |
| 3. Conflicts and offline | Done. "Velg endring" with Din versjon / Gruppens versjon per field, nothing preselected, "Behold valgt", shapes compared in a small map frame (A25). One connection state; "Sist oppdatert 13:18 · 2 endringer ikke sendt" when offline or failing (A26). Deletions held 11 s at the sync boundary (A23). | `group-sync.ts`, `sync-client.ts`, `RecoveryReviewPanel.tsx`, `geometry-thumb.tsx` |
| 4. Routes and tasks | Done for planning. Deadline, priority, status, dependencies, a task's link to a map item, place name and stop names are shared and editable on a group's map, checked by the server (A20). The group's Plan shows one compact row per task with status, priority and deadline. Kopier til Mitt kart copies selected items back as private items (A32). Not done: a planned (unsaved) route is still not content. | `@gc/domain` `GROUP_PLANNING_FIELDS`, `apps/server/src/sync.ts`, `ItemEditor.tsx`, `route-waypoints.ts`, `CopyToPersonalDialog.tsx`, `repo.ts` `copyGroupItemsToPersonal` |
| 5. Export, recovery and erasure | Decided (A27); partly built. Built: export of the group's items; leaving or removal deletes the group's local copy, queued changes and unsaved drawings at the next contact; a new membership discards the old one's unsent changes with a count; leaving with unsent changes asks first. Decided: server backups are the group's recovery; contributions stay with the group; no erasure on offline devices is claimed. Built since: deleting one's own account (A30), refused while the account owns a group or has active help or check-ins until they are ended or ended with the account on the list the person saw (A33, A39–A41); contributions stay with the group; handing a group to a coordinator (A34, A42). Verified again: export of a group's map, backup and restore through `qual.sh` (third rehearsal), leaving with unsent changes, revocation of the local copy. The owner decisions on handover and active help were made and built (Amendments 5 and 6). | `group-cache.ts`, `AccountSettings.tsx`, `009_account_deletion.sql`, `comm-account.ts`, `qual.sh backup`/`restore` |

## Audit findings (5 December 2026)

| Finding | Resolution |
| --- | --- |
| SC-01 Preview did not show everything that is shared | Expandable details per item with every copied value; optional values can be left out (A24). |
| SC-02 Uncertain and partial outcomes; duplicate copies on retry | Per-copy states and a retry that reuses the fixed copy id (A24). |
| SC-03 Membership generation not enforced in the browser | Generation on every push and pull; 412 at the server; old membership discarded (A21). |
| SC-04 A remembered account could replace a confirmed session offline | Fixed in `main.tsx`; cross-tab sign-out and account change followed (A22). |
| SC-05 Role change not detected until reload | Role and generation compared on each attention poll; a refused push reloads the groups (A21). |
| SC-06 Conflict chooser too technical | "Velg endring" per field, no preselection, visual geometry comparison (A25). |
| SC-07 Deletion hold not enforced at a common boundary | Held in `syncOnce` itself (A23). |
| SC-08 No freshness information | Last successful sync stored and shown (A26). |
| GC-PROD-01 A changed selection might not match the copy already queued | Reproduced red on `67bc2aa` (the second share kept the first values silently). Unsent copy: replaced with the new values, same copy id. Possibly delivered: resent unchanged and said so in the preview and the result (A29b). |
| GC-PROD-01b Two tabs could allocate two copies | Reproduced red on `67bc2aa` (two copies). Ids read and written in one IndexedDB transaction; one copy (A29b). |
| GC-PROD-02 Server accepted a missing generation | Reproduced red on `67bc2aa` (200 without the header). 428 without, 412 malformed or stale; the browser sends nothing without one (A29). |
| GC-PROD-03 Preview did not show every copied value | Colour, source type, confirmation, observed and valid-until added; values read from the copy itself (A29c). |
| GC-PROD-04 "Del kopi" could act on a preview that was no longer current | Confirms only the earlier-share state shown, else refreshes the preview with one line (A36). |
| GC-PROD-05 Mixed share results were not told apart | One line per outcome with names and a count; four-state result captured from a real journey (A37). |
| GC-PROD-06 An accepted check-in set up by someone else did not block deletion | Listed and blocking; red on `9ebc034` (A33). |
| GC-PROD-07 Another device after deletion | Session and offline change refused, remembered access forgotten, Mitt kart kept, no remote erasure claimed (A38). |
| GC-PROD-09 Ending arrangements was not bound to the list shown; refused deletion and unanswered items | Consent names the reviewed list; a refused deletion rolls back; untaken offers and unanswered proposals end with every deletion; red on `d4599ea` (A39–A41). |
| GC-PROD-10 A late handover answer could act on a newer offer | Offers have an identity; answers name it; red on `d4599ea` (A42). |
| Mobile WebKit: a click on "Legg til" started a note drawing | Cause traced in hosted WebKit; a click on a menu button no longer chooses an item; regression test red without the fix (A43). |

## Limits, on purpose or not yet done

- **Not shareable:** personal preparedness (private places and contacts in the "Privat" library, shown with a lock on every map), exercise plans, templates, household places, manual list order and the reference name. Links to items that are not part of the same share are dropped and named.
- **One map at a time.** Personal and group items are never mixed on one map; switching reloads the page. A group's items can be copied back to Mitt kart (A32), with a private, editable note of where they came from (A35).
- **Offline opening** of a group's map relies on the account and groups this browser last confirmed with the server, and never replaces an account the server confirmed; a removal that happened while offline takes effect at the next connection.
- **Changing a member's role** is the owner's control in the group page (A31). Ownership is handed to a coordinator who accepts the offer they saw (A34, A42).
- **Group changes from others** arrive within about 15 seconds while the map is open (polling), not instantly.
- **"Mitt kart" scope.** Reviewed: the selector with its lock icon sits above the five perspectives and is the only switch, so the perspectives always show the chosen map. No change made; a real-person check is in handbook §8 D.
- **Not qualified on real devices:** the map selector, the share dialog, the conflict chooser and the freshness line were checked in headless Chromium (and WebKit in CI) only; real phones and screen readers are part of [handbook §8 D](../06-handbook/communication.md#8-device-and-human-qualification).

Each stage keeps the hosting and release hold. Nothing here changes the communication rules.
