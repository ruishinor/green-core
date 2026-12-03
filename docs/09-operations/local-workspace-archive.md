# Personal workspace recovery — formats v1–v3

The implemented archive interface is limited to the current private, local-only personal workspace. GeoJSON remains geographic exchange, not a backup. A saved archive can restore committed data into an empty browser profile after device/browser-profile loss; it is not a shared-workspace recovery protocol.

- Format: `green-core/personal-local@1` to `@9` according to committed fields (see the sections below); UTF-8 JSON. Contains stable item IDs, complete committed item fields and metadata, deleted-item tombstones, exact unsent operation IDs and contents, and last-used style.
- Source read is one IndexedDB transaction. Restore validates the format, schema, workspace, local actor, identities, zero versions/attempts, and item-to-operation consistency before writing. It requires a completely empty destination database and uses one transaction; it never clears or overwrites records.
- Current scope: at most 5,000 items and 10 MiB encoded archive (provisional prototype limits, not device-performance measurements). Unsupported data is rejected rather than silently omitted. No credentials, arbitrary metadata, cursor, server membership, shared or attempted operations, or base map are included. Uncommitted text in a field is not captured.
- This is plaintext private user data. Keep it in owner-controlled storage, do not upload to GitHub, and do not treat imported content as authenticated or verified. Schema validation does not prove authenticity or polygon topology.
- The interface in PR #12 uses the same personal workspace ID as the App, discloses plaintext and archive scope, and requires an empty destination without overwriting records. PR #13 separately adds browser-local recovery of uncommitted text drafts; these drafts are not included in the archive. Recovery across profile/device loss requires a previously saved archive and does not restore excluded drafts. Physical-device and interruption acceptance remain outstanding. Shared-workspace restoration needs a separate versioned protocol and must never replay stale operations blindly.

Tests: exact committed round trip, tombstone undo, malformed/foreign/duplicate/inconsistent records, nonempty destination, transaction rollback, unsupported metadata. The merged archive tests and fresh-browser-profile restore/overwrite-refusal browser scenario passed in [integrated validation 46771099456](https://github.com/ruishinor/green-core/actions/runs/46771099456) at application revision `da423e3fa16b1ae7c9f41a1b39d2230481084f24`. This is emulated-browser evidence, not physical-device acceptance.

The local database may also contain terminal shared-sync recovery records.
Personal archive v1 refuses export or restore when such records are present,
rather than silently omitting them or treating the destination as empty.
Shared recovery requires its own authorization and portable format.

Unreadable text-draft journal entries remain stored; they must not prevent
recovery of other valid drafts for the same field. The editor discloses
partial recovery and refreshes the recovery list after applying or discarding
a draft, including when a newer revision replaced the recovered entry during
a save. An open editor also refreshes its scoped recovery choices when another
browser tab changes or removes a matching journal record. It never applies the
other tab's text automatically or replaces the current editable value. The
journal still does not provide atomic cross-tab coordination or cross-device
restoration.

The pending-operation timestamp is a local ordering key allocated in the
same write transaction, not the item observation time. Newly queued
operations remain ordered across clock ties and backwards clock changes.
Older archives with tied create and delete operations can be read without
changing their format; the push orders the creation first. Historical ties
between patches cannot be reconstructed from the stored timestamps alone.

## Shared replica candidate boundary

Shared writes carry a durable, workspace-scoped replica UUID, allocated in the same IndexedDB transaction as the write. The UUID is not an authorization credential. The server tracks last actor and replica per field; the stale same-writer exception requires both identities to match. Historical untagged operations retain their original retry semantics; tagged/untagged field origins do not match. Existing operation IDs and attempted payloads are not rewritten. A push acknowledgement advances server version but not the separately recorded observation version, which advances only when a complete pulled item is materialized. Unknown legacy observation defaults to zero, so a legacy transition may conservatively report a conflict rather than overwrite unseen data. Personal archive v1 excludes replica metadata. Mixed client/server versions, copied databases, shared recovery UX and real-device/account lifecycle are not qualified by this candidate.

Completed personal drawings are journalled separately from committed workspace archives, using a fixed random item identity before the first database write. Explicit retry after reload reuses that identity, preserving later edits and tombstones and avoiding a duplicate create after lost acknowledgement. Unfinished shapes and browser-storage eviction are still excluded. A damaged journal is preserved with a warning; the current session retains a drawing in memory when journal writes fail. Cross-device recovery remains outside the personal archive contract.

The sync entry point refuses the local-only personal workspace before credentials or the network are accessed. Shared terminal acknowledgements preserve the exact recovery entry and rewind the workspace pull cursor in the same transaction, allowing unchanged authoritative rows to be read again even after an interrupted pull. This is a bounded prototype full reread, not a shared recovery UI or automatic replay. Rejected creates with no server counterpart retain their local conflict record.

A partial journal scan also preserves accessible drafts if reading an individual storage key or value fails. If enumeration itself is denied, it reports unreadable recovery without deleting any records. This does not provide an atomic snapshot across tabs or guarantee recovery when browser storage is unavailable.

For the synthetic reference API, an authorized explicit reissue of an expired unused invitation to the same email renews the existing expiry interval and records the reissuing actor. Reissue does not reset an accepted invitation or alter an existing membership through the invitation route. This does not establish email ownership, identity proof, real account use or the full invitation lifecycle.

Invitation identity in the synthetic reference database is case-insensitive within a workspace, matching the existing account lookup and acceptance functions. Reissue updates one invitation rather than creating competing roles for case variants. The forward migration rejects a legacy database containing case-colliding invitations instead of choosing a role or deleting records. Such a database requires explicit data reconciliation before migration. Existing memberships are not altered by reissue.

The reference sync client refuses a present invalid durable cursor before marking queued operations attempted or contacting the server. A missing cursor still starts a fresh pull at zero. Pull pages must contain unique item UUIDs as well as correctly ordered sequence numbers and matching workspace identity; a repeated identity rejects the complete page before rows or cursor are committed. Corrupt local metadata requires explicit recovery rather than silent reset. This does not qualify shared storage isolation or authorize real sharing.

## Personal task links — format v2 (merged)

The same exact committed snapshot and atomic empty-destination restore contract applies. A snapshot containing an explicit optional `relatedItemId` field uses `green-core/personal-local@2`; snapshots without it still use v1. Current readers accept v1, v2 and v3; v1 cannot contain the new field. Linked tasks retain their stable IDs and references across restore, including unresolved/deleted targets. Non-task, self and task-to-task links are rejected. No shared data, attempted operation, new metadata or cross-workspace reference resolution is introduced. GeoJSON is not an identity-preserving backup; imported links are reported unresolved rather than rebound.

## Personal planning fields — format v3 (merged)

Archives containing optional priority, dueAt or prerequisiteTaskIds use `green-core/personal-local@3`. New reader accepts v1/v2 exactly and validates task-only fields, identity boundaries, bounded unique prerequisites, and acyclicity including tombstones before any write. Missing or deleted targets remain unresolved; only explicitly completed live prerequisites count as fulfilled. New writes validate live target identities atomically. Existing archive semantics and older fields are retained. Device preferences are excluded. #79/#82 merged at 48d5674 with exact-tree validation [46879696618](https://github.com/ruishinor/green-core/actions/runs/46879696618); #80/#81 integration [46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128) passed on the tree landed at 8738b45. Physical-device recovery and migration acceptance remain open.

## M1 physical-device recovery and personal-use acceptance

Follow the integrated benchmark in [the canonical roadmap](../10-roadmap/product-milestones.md#milestone-order-and-exit-decisions) and record actual outcomes under GC-Q07 and GC-Q12. This is a proposed execution procedure, not evidence that acceptance happened. Use disposable synthetic data and a separate test profile; never clear a real workspace to conduct this exercise.

1. Record the tested deployment/source SHA, phone model, OS/browser version, available storage, browser versus installed mode, network conditions and permission decisions. Start in Norwegian; use an ordinary phone keyboard and native zoom. Record initial region bounds, package identifier, freshness and readiness rather than assuming the Lillestrøm fixture qualifies a regional pack.
2. Create a point, line and area, annotate and save; check the saved data after closing/reopening. Correct a geometry, find it in Items, link a task, change status, and export the Brief. Use the actual installed and browser modes on Android and iPhone. Record inaccessible controls, clipped or hidden text, focus return, first-tap misses and screen-reader results; emulation does not substitute for these observations.
3. Switch off network access only after verified region readiness. Cold-start again, inspect the same location and records, make a new change, restart and confirm the exact change. Confirm no provider request is needed for the offline task. If storage is denied or a map package is unavailable, verify the reported failure and retained non-map work; do not call the region ready.
4. Download the committed personal backup and keep it in owner-controlled storage. Compare a synthetic item checklist (titles, notes, geometry, links, status, dates and deleted records) against the restored workspace in a genuinely empty separate profile. Check rejected nonempty restoration without modifying existing records. Record the excluded drafts, map packages, preferences and shared records; a brief or GeoJSON is not a substitute. Test local draft recovery and accidental deletion separately.
5. Repeat ordinary personal use for seven consecutive days if adopting the archived proposed observation period. Record dates, tested revision(s), expected saved changes, cold/offline restarts, observed discrepancies and recovery results; retain backups without sending their contents to GitHub or an agent. Report data loss or failed recovery immediately. A successful laboratory test, elapsed time alone or a green badge does not establish seven days of personal use without data loss.

The native-browser migration regression exercises an independently seeded legacy v1 IndexedDB schema followed by the current app upgrade, offline restart and an exported committed snapshot. The fixture uses a never-synced task with its existing workspace ID and outbox operation; it is not a test of all historical record shapes, eviction, real iOS Safari, or installation lifecycle. Record the hosted run and tested revision only after execution. Owner acceptance remains a separate decision after the observed exercises.

After a successful restore, the native file selection and the pending restore state both reset, allowing the same file to be selected deliberately again. A rejected restore retains the selection for an explicit retry; choosing another file clears the prior error. The nonempty-destination rejection remains unchanged.

Historical automated evidence: [run 46882813609](https://github.com/ruishinor/green-core/actions/runs/46882813609) passed 87 integration and 93 browser tests on PR #89 head `bd3f975ae4c9dabc2a91723e1e587f47cb79c00b` before subsequent integration. This does not validate the combined candidate, physical-device acceptance, or seven-day observation.

## Named waypoint candidate formats

The civilian integration adds `green-core/personal-local@4` and `green-core/exercise-local@2` when named waypoint metadata is present. Prior supported formats remain readable; names must match unique full route positions and the corresponding unsent operations. The separate exercise recovery copy remains explicit, plaintext and scoped; separately stored preparedness records, custom templates, synthetic assignments and review date are excluded. Normal personal exports cannot be invoked in exercise mode. Native GeoJSON preserves waypoint names but not backup semantics; XML interchange discloses name loss. Exact-revision archive and browser qualification remain required.

## Manual order and personal templates (handbook WP-C3, WP-C4, December 2026)

- `green-core/personal-local@7` and `green-core/exercise-local@4` are written when any item has a manual-order `sortKey` (handbook D-05). Older formats reject `sortKey` rather than drop the order.
- `green-core/personal-local@8` is written when the personal workspace has personal templates (owner decision O-4). The optional `templates` array holds each template's name, version, entries (title, note, kind, and geometry and style only when the person ticked "Include map location") and dates. Status, references, times, verification and links are never in a template.
- `green-core/personal-local@9` is written when any personal map item has a `locationLabel` (WP-D2): the person's own words for where the item is, at most 200 characters. It is not a verified address. Older formats reject it, and it is rejected on items without a map position. Exercise archives do not carry it (the field is not offered in the exercise workspace).
- Templates in an archive never carry `privateRef` or `contactRefs`. The links from a template to preparedness places and contacts, and the "Who to contact" links on tasks, live only in the device-only preparedness database (`templateLinks`, `taskLinks`), like the places and contacts themselves. A restored template keeps its tasks and map items but has no private entries.
- Restore still requires an empty destination, now including the `templates` table. Exercise archives cannot carry personal templates; exercise erasure also clears the template and link tables.
- A single template can be saved as a file (`green-core/template@1`, media type `application/vnd.green-core.template+json`). Private entries are left out and the person is told how many. Opening a file never overwrites: an existing id becomes a copy named "(importert)".
