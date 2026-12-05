# Milestone: sharing selected map content with a group

Status 5 December 2026 (second round): **stages 1–3 implemented** as working functionality, decided in [GC-ADR-005 Amendment 2](../04-decisions/GC-ADR-005.md) (A12–A17) and explained in [handbook §3b](../06-handbook/communication.md#3b-sharing-map-content-copies-the-map-selector-and-the-groups-map). Stages 4–5 are partly done; limits are listed below. This page keeps the reconciliation, the rules and what remains. It reuses the shared-workspace sync that already exists ([GC-ADR-005](../04-decisions/GC-ADR-005.md) A10). It does not add a second collaboration model. Roadmap rows: WP-2.5, WP-2.7, WP-2.8 and WP-4.1 in [product milestones](product-milestones.md).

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
- **Personal fields stay personal.** `PERSONAL_PLANNING_FIELDS` (task links, priority, due date, prerequisites, waypoint names, reference name, sort order, place label) are refused by the server in a shared workspace.
- **`shareableFields()`** in `@gc/domain`: the one list of fields a copy into a group may carry. A test checks that every item field is either shareable or personal, so a new field cannot slip into sharing by default.
- **Not items.** Planned routes (`RoutePlanner`) are computed and shown, and only become content when saved as a line. Exercise plans are local to an exercise workspace. Neither has a shared form yet.

## Rules the milestone must keep

1. **Private by default.** Nothing in the personal workspace is sent anywhere until the person chooses it.
2. **Groups are optional.** Every map feature works with no account and no group.
3. **A deliberate choice each time.** The person picks the items and picks one group; the app shows what will be shared and with whom before anything is sent.
4. **Nothing unrelated comes along.** Only `shareableFields()`; no personal planning fields, no links to unshared items, no draft text, no history, no other group's content.
5. **No cross-group access.** A copy belongs to one group. Sharing with a second group makes a second, independent copy.
6. **No silent migration.** Existing personal items are never moved or converted. Sharing makes a copy; the original stays where it was and stays private.
7. **Leaving or removal ends access** the way it does for messages today (membership generation), and the group's copy stays with the group.

## Stages and where they stand

| Stage | Status 5 December 2026 | Where |
| --- | --- | --- |
| 1. Share a copy | Done. *Del med gruppe* from the map card, List and the folder menu: group, items, preview with "Deles ikke: …", "n elementer deles med G", Del kopi; feedback from the actual sync outcome; refused copies removed; queued copies sent later from Mitt kart. | `ShareDialog.tsx`, `share.ts`, `repo.ts` `createSharedCopies` |
| 2. See the group's map | Done. Map selector under the header; a group's map in the account database with create, edit, move, delete with Angre, export; viewer read-only; personal-only tools hidden. | `WorkspaceBar.tsx`, `workspace-context.ts`, `main.tsx`, `App.tsx` |
| 3. Conflicts and offline | Done for field conflicts and refused changes: a plain chooser and OK; sync state in the bar (Oppdatert, not sent, offline, failed); deletions held 11 s for Angre. "Last updated at" time is not shown. | `group-sync.ts`, `RecoveryReviewPanel.tsx`, `recovery-choice.ts` |
| 4. Routes and tasks | Partly. Saved routes share as lines without stop names; tasks share title, note, status and position without priority, deadline, dependencies or link. Typing a stop name for the shared copy is not offered. | `shareableFields()` |
| 5. Export and erasure | Partly. A group's map exports its own items under the group's name. Leaving or removal deletes the group's local copy, queued changes and unsaved drawings. Account deletion of shared copies and a group backup prompt remain open (WP-2.7, WP-2.8). | `group-cache.ts` |

## Limits, on purpose or not yet done

- **Not shareable:** personal preparedness (private places and contacts in the "Privat" library, shown with a lock on every map), exercise plans, templates, household places, manual list order, a task's link to another item, priority, deadline, dependencies, stop names, reference name and place name. The preview names the personal values that stay behind.
- **One map at a time.** Personal and group items are never mixed on one map; switching reloads the page. A group's items cannot be copied back to Mitt kart yet.
- **Offline opening** of a group's map relies on the account and groups this browser last confirmed with the server; a removal that happened while offline takes effect at the next connection.
- **Group changes from others** arrive within about 15 seconds while the map is open (polling), not instantly.
- **Not qualified on real devices:** the map selector, the share dialog and the conflict window were checked in headless Chromium and WebKit only; real phones and screen readers are part of [handbook §8 D](../06-handbook/communication.md#8-device-and-human-qualification).

Each stage keeps the hosting and release hold. Nothing here changes the communication rules.
