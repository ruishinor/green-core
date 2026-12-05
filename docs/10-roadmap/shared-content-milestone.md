# Next milestone: sharing selected map content with a group

Status 5 December 2026: **not started as a feature**. This page reconciles what exists, what the milestone must add and the rules it must keep. It reuses the shared-workspace sync that already exists ([GC-ADR-005](../04-decisions/GC-ADR-005.md) A10). It does not add a second collaboration model. Roadmap rows: WP-2.5, WP-2.7, WP-2.8 and WP-4.1 in [product milestones](product-milestones.md).

## Two different things

| | Location in a message, help request or check-in | Shared map content |
| --- | --- | --- |
| What it is | One point, sent once, inside a communication record | Map items (areas, lines, points, notes, tasks, resources) that a group works on together |
| Where it lives | `comm_records` of the group, seen only by the people the record is addressed to | `items` and `ops` of the group's workspace, seen by every member of that group |
| How long | Deleted with the record (owner retention decision, 30 or 90 days) | Kept until a member deletes it; part of the group's export and backup |
| Exists today | Yes ([communication handbook](../06-handbook/communication.md)) | Server side only, no screen to use it |

A position sent with a help request never becomes a map item, and a map item is never sent as a side effect of a message.

## What exists now

- **Workspaces.** One table with kinds `personal`, `shared` and `exercise`. A communication group *is* a `shared` workspace, with the same memberships, roles, generations and row-level security.
- **Server sync.** `apps/server/src/sync.ts`: `POST /api/workspaces/:ws/push` applies ordered operations with role checks and field conflict detection; `GET …/pull` returns changes after a cursor; `…/conflicts` and `…/export`. Covered by the server and RLS tests (cross-group reads and writes refused).
- **Client sync.** `apps/web/src/sync-client.ts` (`syncOnce`) and `account-db.ts` (a separate browser database per account and workspace). Tested, but no screen imports them.
- **Personal fields stay personal.** `PERSONAL_PLANNING_FIELDS` (task links, priority, due date, prerequisites, waypoint names, reference name, sort order, place label) are refused by the server in a shared workspace.
- **`shareableFields()`** in `@gc/domain` (added in this round): the one list of fields a copy into a group may carry. A test checks that every item field is either shareable or personal, so a new field cannot slip into sharing by default.
- **Not items.** Planned routes (`RoutePlanner`) are computed and shown, and only become content when saved as a line. Exercise plans are local to an exercise workspace. Neither has a shared form yet.

## Rules the milestone must keep

1. **Private by default.** Nothing in the personal workspace is sent anywhere until the person chooses it.
2. **Groups are optional.** Every map feature works with no account and no group.
3. **A deliberate choice each time.** The person picks the items and picks one group; the app shows what will be shared and with whom before anything is sent.
4. **Nothing unrelated comes along.** Only `shareableFields()`; no personal planning fields, no links to unshared items, no draft text, no history, no other group's content.
5. **No cross-group access.** A copy belongs to one group. Sharing with a second group makes a second, independent copy.
6. **No silent migration.** Existing personal items are never moved or converted. Sharing makes a copy; the original stays where it was and stays private.
7. **Leaving or removal ends access** the way it does for messages today (membership generation), and the group's copy stays with the group.

## Staged plan

1. **Share a copy.** "Del med gruppe" on one or more selected items: choose group, preview list with names and kinds, confirm. The client builds `create` operations with fresh ids from `shareableFields()` and sends them through the existing push. Tests: personal fields never in the payload, viewer refused, removed member refused, nothing sent on cancel.
2. **See the group's map.** Switch the map between "Mitt kart" and a group, using `account-db.ts` and `syncOnce`. Group items look different from personal ones; editing follows roles.
3. **Conflicts and offline.** Use the existing conflict records with a plain chooser (WP-2.5); show when the group map was last brought up to date.
4. **Routes and tasks.** A saved route shares as a line without waypoint names unless the person types a name for the shared copy; tasks share title, status and place, not personal priority or due date.
5. **Export and erasure.** A group export separate from the personal archive; account deletion handles shared copies (WP-2.7, WP-2.8).

Each stage keeps the hosting and release hold. Nothing here changes the communication rules.
