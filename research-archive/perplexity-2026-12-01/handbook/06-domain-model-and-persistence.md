# Volume 06 — Domain Model, Persistence and Data Lifecycle Manual

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · code: `reference-slice/packages/domain/src/index.ts`, `apps/server/migrations/001_core.sql`, `apps/server/src/sync.ts`, `apps/web/src/local-db.ts`, `apps/web/src/repo.ts`

> **ELI18.** Green Core has one main kind of record, the **item**: a shape or a note that someone made. An item is never "just data". It also records who made it, whether it is an observation or a plan, whether anyone has confirmed it, whether it is a task in progress, and when it stops being relevant. Each of these is a **separate dial**. Mixing them into one "status" field ("confirmed task done") is the most common design mistake in this kind of app, and it is very hard to undo later.

## 1. Entities

| Entity | Lives in | Key fields | Implemented? |
|---|---|---|---|
| **Workspace** | Server (PostgreSQL); cached on device | `id`, `name`, `kind` ∈ {personal, shared, exercise}, `created_by` | Server table [O] |
| **Membership** | Server | (`workspace_id`, `user_id`), `role` ∈ {owner, coordinator, member, viewer}, `added_by` | [O] |
| **Invitation** | Server | `workspace_id`, `email`, `role` (not owner), `expires_at` (+14 days), `accepted_at` | [O] |
| **Item** | Both (IndexedDB and PostgreSQL) | `id` (UUID made on the device), `workspaceId`, `version`, `deleted`, user fields (§2), created/updated by/at | [O] |
| **Op** (operation) | Device outbox → server `ops` log | `opId` (idempotency key), `type` ∈ {create, patch, delete}, `itemId`, `baseVersion`, `fields`, `clientTime` | [O] |
| **Conflict** | Server; shown on devices | `item_id`, `op_id`, `actor`, `fields[]`, `proposed`, `server_values`, `server_version`, `resolved_at/by` | Recorded [O]; resolution UI not built (WP-2.5) |
| **ExternalNotice** | Server cache; device cache | See Volume 03 §5 | Parsers [O]; storage table not built (WP-3.1) |
| **User account and session** | Server (better-auth tables) | email, password hash, sessions | [O] |
| **Audit event** | Server | who, what, when, workspace | **Not built**. The op log covers item changes; membership and role changes need their own log (WP-2.3) |

## 2. The item and its orthogonal dials

From `packages/domain` [O]:

```ts
ItemFields = {
  kind:         "area" | "line" | "point" | "note" | "task" | "resource",
  geometry:     Point | LineString | Polygon | MultiPolygon | null,   // GeoJSON, WGS 84
  title:        string ≤ 200,     note: string ≤ 20 000,
  style:        { fill: "#rrggbb", fillOpacity: 0..1, stroke: "#rrggbb", strokeWidth: 1..12 },
  verification: "unverified" | "confirmed" | "disputed" | "retracted",
  sourceType:   "own_observation" | "reported_by_other" | "external_feed" | "inferred" | "plan",
  workStatus:   "none" | "open" | "in_progress" | "done" | "cancelled",
  observedAt:   ISO datetime | null,      validUntil: ISO datetime | null,
}
```

| Dial | Question it answers | Who may change it | Discovery report link |
|---|---|---|---|
| `kind` | What shape of thing is it? | Creator (fixed after creation in practice) | G.1 |
| `sourceType` | How do we know? | Creator | G.1, G.2 provenance |
| `verification` | Has anyone checked? | Coordinators (M2 rule, WP-2.3) | G.1 |
| `workStatus` | Is someone acting on it? | Assignee or coordinator (M4) | G.1, HOT TM lifecycle in spirit |
| `observedAt` / `validUntil` | When was it true, and until when does it matter? | Creator | G.1 freshness, G.4 retention |

**Deliberate deviations from the discovery report (justified reversals).**

1. The discovery report lists a `corroborated` verification state between `unverified` and `confirmed`. The slice **omits** it. Reason [J]: in a small, trusted community "two people saw it" is better shown as **two linked observations** than as a status that someone must remember to set. Reconsider if pilots ask for it. Adding an enum value later is a non-breaking schema change (§5).
2. The discovery report has separate `scope` and `classification` axes. The slice has **workspace kind** (personal/shared/exercise) instead of a per-item scope. Per-item classification (for example "only coordinators may see") is **not** implemented. Reason: per-item visibility makes sync, RLS and export much harder. The workspace is the sharing boundary until a pilot shows a concrete need [J]. Would this change if the owner preferred fine-grained sharing? It would not change the M1–M2 order. It would add WP-4.x "restricted items", designed as **separate restricted workspaces** rather than per-row flags, because that reuses the existing isolation tests [J].
3. Person-free geometry (discovery G.3). Items never store a person's live position, and the model has no "track me" field. A check-in (M4) records "I am OK / I need help" with a coarse, chosen place (a named area), not GPS by default [R].

## 3. Write path on the device

Every user change is **one IndexedDB transaction** that updates the item and appends to the outbox (`repo.ts`) [O]:

| Function | Does | Coalescing |
|---|---|---|
| `createItem` | add item (`version 0`, `syncState "pending"`) + `create` op | — |
| `patchItem(id, patch)` | read current item, merge, write item + op | (a) If the create has not been sent, the patch is **folded into the create**. (b) Consecutive unsent patches to the same item with the same `baseVersion` are **merged into one op**. A typing burst becomes 1 op, not 13 [O] |
| `deleteItem` | mark `deleted`, add `delete` op | — |

`patch.style` may be **partial** and is merged against the stored row **inside the transaction** (F-W10 fix) [O]. This makes two quick, independent edits commute regardless of React render timing. Test: "two rapid partial style patches issued without awaiting both survive, locally and in the outbox". Its negative control fails when the merge is removed [O].

**Local schema (Dexie) [O]:**

```ts
this.version(1).stores({ items: "id, workspaceId, updatedAt", outbox: "opId, createdAt", meta: "key" });
this.version(2).stores({ items: "id, workspaceId, updatedAt, [workspaceId+syncState]",
                         outbox: "opId, workspaceId, createdAt", meta: "key" })
  .upgrade(tx => { /* derive syncState from outbox + version; backfill outbox.workspaceId */ });
```

Rule: **never edit a released version block**. Add a new version with an `upgrade` function [V]([Dexie.version()](https://dexie.org/docs/Dexie/Dexie.version())). The v1→v2 upgrade is tested with real v1 data (`local schema migration v1 -> v2`) [O].

## 4. Server persistence

### 4.1 Tables and why they look like this

- `items.fields` is **JSONB** holding exactly the `ItemFields` object. `field_versions` records the item version at which each field last changed. `field_actors` records who changed it. This lets the conflict rule work per field without a column per field [O].
- `items.geom` is a **generated column** computed from `fields->'geometry'` with a GiST index. Spatial queries are fast and the GeoJSON stays the single truth [O].
- `ops` is **append-only**: `gc_app` has no UPDATE right on it. Finding from the backend work [O]: an UPDATE that RLS did not permit silently affected 0 rows instead of failing, so results were lost. The fix was to write each op row **once**, with its final result.
- `ops.seq` is the pull cursor. Writers in one workspace are serialised with `pg_advisory_xact_lock(hashtextextended(ws, 0))`. Without the lock, concurrent transactions can commit sequence numbers out of order, and a puller whose cursor has passed the later number never sees the earlier one. The negative control (lock removed) missed changes in 3 of 5 runs; with the lock, the 40-parallel-writer test passes [O].

### 4.2 The conflict rule (pure function, shared)

```ts
conflictingFields(patchFields, baseVersion, fieldVersions, fieldActors, actor)
  = patchFields.filter(f => (fieldVersions[f] ?? 0) > baseVersion && fieldActors[f] !== actor)
```

- Non-overlapping concurrent edits merge silently [O, test "non-overlapping concurrent edits both survive"].
- Overlapping edits by different people become a `conflicts` row. The server keeps its value and stores the proposal [O, "overlapping edits are recorded as a conflict, never silently overwritten"].
- One person's own queued edits apply in order, so you are never in conflict with yourself [O]. This was a finding: the first version flagged false conflicts when one person made several offline edits.
- A delete based on a stale version after someone else's edit becomes a conflict [O].

### 4.3 Row-level security (defence in depth)

The API checks membership and role first; PostgreSQL checks again [O]:

- The app connects as `gc_app`, which does not own the tables and is therefore subject to RLS. Migrations run as `gc_owner`.
- Each request runs in a transaction that sets `app.user_id` (`set_config('app.user_id', $1, true)`) through `db.asUser()`.
- `gc_is_member(ws)` and `gc_role(ws)` are `SECURITY DEFINER` functions, which avoids recursive policies on `memberships`.
- Test "database: RLS hides other workspaces even with a query that forgets WHERE" runs a bare `select * from items` as a non-member and gets nothing [O].

## 5. Schema evolution rules

| Change | Allowed? | How |
|---|---|---|
| Add an optional field to `ItemFields` | Yes | Add it with `.default(...)` in zod; old clients ignore it; the server keeps it in JSONB |
| Add an enum value | Yes, carefully | Old clients must treat unknown values as "other". Add a test that parses an item with an unknown value (WP-1.9) |
| Rename or remove a field | **No** in place | Add the new field, migrate on read, stop writing the old one, remove after all clients have updated (two releases) |
| Change geometry encoding | **No** | Foundational (ADR-013) |
| Server SQL migration | Yes | New file `00N_*.sql`; `migrate.ts` records a sha256 of each applied file and refuses to run if an applied file has changed [O] |

## 6. Data lifecycle and retention

| Data | Default retention [R] | Rationale | Implemented? |
|---|---|---|---|
| Items in personal workspaces | Until the person deletes them | Their notebook | Yes (on device) |
| Items in shared workspaces | Until deleted. **Prompt** owners to archive items whose `validUntil` passed more than 90 days ago | Old observations mislead; silent auto-deletion surprises | No (WP-2.8) |
| Deleted items | Tombstone kept 30 days (so offline devices learn of the deletion), then hard-deleted along with their op payloads | Sync needs tombstones; privacy needs eventual removal | Tombstones yes; purge no |
| Op log | Keep 180 days, then compact into item snapshots | Audit and debugging versus minimisation | No |
| Exercise workspaces | Delete 30 days after the exercise ends unless the owner keeps them | Exercises generate realistic but fake data | No |
| Accounts | Delete on request; remove memberships; keep authored items attributed to "tidligere medlem" | GDPR erasure versus the community's record | No (WP-2.7) |
| External notice cache | Keep while active + 7 days | Display only | No |

The discovery report mentions a 14-day retention ("FAKS") for some emergency data. **Not adopted**: we could not verify its source or applicability to a civilian community tool [U]. The numbers above are professional judgements to be reviewed with the pilot community and against the legal analysis in Volume 10 [J].

## 7. Backup and export (data ownership)

- **Personal:** "Mer → Eksporter GeoJSON" produces a lossless file (`green-core/items@1`) [O]. A reminder appears if storage is "best-effort" (Volume 07).
- **Server:** nightly `pg_dump --format=custom` to off-site object storage, encrypted with `age` before upload, plus a restore test every month (Volume 11) [R]. **Not executed** (no deployment exists) [U].
- **Workspace export (M2):** owners can export the whole workspace as GeoJSON plus a CSV of conflicts and members (WP-2.8).
