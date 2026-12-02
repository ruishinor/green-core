# Design principles

Map-first, not map-only. Map, Items, Plan and Brief share one information model. Keep drawing and contextual editing non-obtrusive; separate selection and editing; support ordinary controls and accessible alternatives. Create privately, disclose deliberately. Show provenance and uncertainty without clutter. Validate on desktop, narrow screens and real devices.

Supporting conceptual visuals remain to be imported with provenance. They are design inputs, not runtime evidence.

## Shared component contract

The reference slice defines background, foreground, muted text, borders,
accent, danger and radius tokens in `reference-slice/apps/web/src/styles.css`.
Use these existing semantic tokens; do not introduce a competing palette.
Keep primary actions distinguishable, labels persistent, focus visible and
touch controls at least 44 CSS pixels where practical. Use consistent form
labels, validation messages and recovery actions. Preserve map space at narrow
widths; verify with real captures and keyboard navigation. Reference visual
patterns from external projects are inputs, not authority or evidence of
accessibility compliance.

Local workspace loading is independent of map initialization. If the map cannot initialize, Items, Plan and Brief remain available after a successful local read; geographic capture is unavailable until the map is ready. A failed initial local read is not an empty workspace. Disable new capture and export until the local read succeeds; offer a reload rather than clearing data. Offline cache-access failures must be disclosed as failures, not indefinite checking. This does not qualify every WebGL or storage failure mode.

## Isolated local exercise workspace (WP-4.6 candidate)

An explicit More-menu choice opens a single training workspace. The application
shows an exercise label and persistent banner on every perspective. A separate
IndexedDB database and text/completed-drawing journal namespace preserve existing
personal data and draft keys; neither mode copies the other. The internal
personal item identity is reused only inside the separate database and is not
an exercise session identity on a server. Exercise imports, ordinary exports,
archive restore/download, official-source links and sync are disabled; future
exporters must enforce the same boundary. No exercise-to-personal conversion.
Training data remains local without automatic expiry; only ordinary item deletion
is available, not verified whole-workspace erasure. Use synthetic data only.
Shared exercises, separate exercise backup/export format, retention and erasure
controls, multiple exercise sessions, and device/pilot acceptance remain open.

## Plain language and compact views

Use ordinary English or Norwegian Bokmål, suitable for readers who use
English as a second language. Say what happened, what to do and what
matters; avoid audit language, defensive qualifications and jargon in the
main flow. Keep source, sharing and recovery limitations accurate and
available where needed. Copy checks are advisory; functional and accessible
controls still need to work.

Brief is a quick overview, not a transcript of every note. Keep title,
kind, status and source visible; open individual notes on demand. Keep
primary actions reachable and avoid needless scrolling, without hiding
necessary recovery instructions or forbidding normal list scrolling.

Keep editor actions outside the scrolling form body. This retains reachable
close and delete controls without a sticky child in the scroll container.
The original mobile Chromium artifact shows a correct canvas export but
an obstructed composited screenshot. This layout change removes one
plausible paint interaction; it is not proof of root cause or correction.
Inspect the existing benchmark screenshot on the affected browser.

Local mutation acknowledgement follows the committed item transaction, not a
subsequent read. A failed task creation or deletion leaves the existing view
available for retry. A failed undo retains its action; a successful undo
uses the restored row returned by the transaction. Failure to remember a
style preference is distinct from failure to save the object's style.

Explicit Save is an acknowledgement action, not a replacement for automatic
field persistence or draft recovery. Wait for the current text drafts and
in-flight style/status edits to settle; show confirmation only after successful
commit acknowledgement. Keep the editor open after confirmation. A failed save
leaves the draft and retry available. Empty List directs the user to available
Map or Plan actions; selection in List opens the editor without changing the
perspective. Preserve non-map work when map initialization fails.

See [mobile recording audit](mobile-recording-audit-2026-12-02.md) for observed
interaction issues and remaining acceptance work.

Object kind is recognizable through a simple original shape glyph and a
name, not the user's chosen colour. Initial glyphs cover the current six
kinds; this is not a semantic incident-symbol library or map marker taxonomy.
Plan offers a separate per-task status control without opening the editor;
use the same committed update path, prevent duplicate in-flight changes,
and retain the old value and report a rejected write. No task status on
unrelated geometry. A contextual map card, geographic task association,
settings/FAQ, complete language selection and validated light/dark theme
are further additive requirements in the recording audit, not replaced
by this slice.

Line drawing progress uses the pinned Terra Draw 1.40.0 line geometry snapshot
(minus its one provisional trailing coordinate; insertion is disabled), not
the polygon-only committedCoordinateCount property. See the upstream
[versioned line implementation](https://github.com/JamesLMilner/terra-draw/blob/terra-draw%401.40.0/packages/terra-draw/src/modes/linestring/linestring.mode.ts).
The original [first-tap regression](https://github.com/ruishinor/green-core/actions/runs/46853639547)
failed at two line vertices across all three browser profiles. The previous
fallback remained at one, disabling Finish; repeated taps were not a valid
workaround. Independently test point capture, and line count, undo, Finish
and the exact stored coordinates. The owner's physical-device symptom still
requires device verification; no claim about every missed tap or latency.

Local map tasks use the ordinary point drawing mode but keep task identity,
plan provenance, status and stable completed-drawing journal. No schema
migration or automatic location lookup. The task's geographic location is
an independent authored point, not a relationship to another item or a route.
Ordinary selection of an existing map object opens a compact non-modal card;
newly created objects still open the editor. Only task objects have task
status. List supports local title/note/kind search and kind filtering; a
geographic editor can explicitly show its geometry on Map. The task glyph
is generated from original local primitives, not a reused symbol library.
The local fixture's recorded coverage and acquisition date are disclosed;
centre outside the recorded extraction bounds is not a surveyed absence of
all tiles. Manual official-source links in More do not retrieve or display
warnings, send authored coordinates or imply that no reports exist. Live
provider ingestion remains behind GC-SRC-002/003 qualification gates.

## Offline geographic labels (P1 candidate)

MapLibre GL JS 6.20.0 generates local font glyphs when the style has no glyph URL. The existing Protomaps road/place text layers can therefore use the browser's sans-serif font without downloading font PBFs or sprites. Preserve provider zoom and feature filters, existing tile attribution, and user geometry. Exclude sprite-only symbols and unrelated label categories. The benchmark must demonstrate named rendered road and place features after offline reload, not merely populated vector tiles. See the [pinned renderer source](https://github.com/maplibre/maplibre-gl-js/blob/v6.20.0/src/render/glyph_manager.ts). This is not a new geographic dataset, wider coverage, or a qualified real-device cartographic review. Browser font and placement differences remain subject to visual acceptance.

## Local notes, resources and provenance (P2 candidate)

List creates non-geographic notes and resources using the same committed item/outbox write as tasks. Failed creation leaves no phantom row; existing local work is unaffected. Source type and verification are explicitly user-entered assessments; an external-feed origin cannot be manufactured by selecting it. Creation and update times describe the record, not the observation. An absent observation time remains unknown. No new schema, source link, observed-time editor, resource inventory, geographic association, or shared workspace is introduced. Brief includes the observation time or an explicit missing value. Existing explicit Save retains its transaction acknowledgment contract.

## Portable personal brief (P3 candidate)

A user-initiated plain-text download from Brief reads committed personal rows and excludes tombstones, drafts and external map data. It labels the export time, user-recorded source type, verification, status, observation/validity times, update time, note and position or approximate bounds. Full geometry remains in GeoJSON, not the human-readable summary. No automated sharing, external request, operational validation or backup equivalence. The UI warns that the file is unencrypted and contains potentially private information. The format is intentionally simple and human-readable.

## Independent P2/P3 delivery

The local information/brief slice is independently deliverable against the landed geographic-workflow baseline. It contains no online provider, location-search, network or storage-schema changes. List and Plan have separate session status filters; a task status selection excludes non-task items in List. Filters do not change the underlying workspace or exported brief. The online map/visibility integration remains on the parallel branch. Reconcile the final P1/P2 interface after each independently validated merge.

## Explicit observation and validity timestamps (P2 candidate)

Observation and validity times use the existing nullable ISO timestamp fields. The native minute-precision UTC fields are explicitly saved through the existing acknowledged Save path; no automatic timestamp is invented and no device-local conversion is applied. Empty input is unrecorded. Untouched existing precision/offset is retained; changed values are canonical UTC minute instants. Manual fields journal drafts and recover them without saving on blur, hiding the page or unmount. Explicit recovery can apply a journal. Brief displays committed observation/validity times; validity is not task deadline. Existing title/note autosave remains unchanged. Physical-device date picker acceptance remains outstanding.

## Personal task-to-object links (P3 candidate)

A task can reference one existing geographic non-task record in the same local personal workspace. A stable item UUID is stored, not a duplicate title or geometry. Plan, map task card and Brief resolve the current record; explicit map focus selects the target. Deletion/unavailable geometry leaves an unresolved reference, never an invented location; undo restores the relationship. A user can clear or replace the reference. No dependency graph, deadline, shared task linkage or automatic geographic copying is implied. Shared server writes containing this optional field are rejected. GeoJSON export contains the reference, but import reports it as unresolved because interchange does not restore item IDs; personal backup preserves it in a versioned archive.

## Personal task planning (P3 candidate)

Optional priority, deadline and up to twenty prerequisite tasks extend the existing personal item model. Deadline is independent of validity and uses the explicit UTC save/journal path. Prerequisites are stable IDs checked in the same transaction, with an acyclic graph including tombstones. Missing/deleted/cancelled/not-done targets remain unresolved; no automatic work status or safety decision. Plan and Brief expose priority, deadline and unmet prerequisites. Shared API rejects explicit planning fields until a separately qualified collaboration contract. GeoJSON interchange strips identity references and reports them unresolved. No scheduling engine or automated assignments.

## Personal GeoJSON import (P2 candidate)

Explicit local file selection, bounded 2 MiB / 500 feature preview, count and examples of accepted and skipped records. Only WGS84 GeoJSON Feature/FeatureCollection; legacy CRS rejected. Confirm imports the accepted subset in one item/outbox transaction with fresh identities and ordered create operations. Imported content is reported by others and unverified; no shared or remote write, no backup overwrite or identity recovery. Invalid features are skipped and shown before confirmation; long text follows the existing interchange limits. Cancel makes no write; a rejected transaction retains preview for retry. KML/GPX UI and physical-device file picker qualification remain separate.

Integrated import drops identity-bearing relationships and reports unresolved counts before confirmation. It retains non-identity planning metadata on valid task records, resets provenance, and enforces fresh IDs at the transaction boundary. Batch import respects the archive record ceiling; byte-size limit remains separate.

## Local appearance and FAQ (P2 candidate)

A one-tap appearance switch and gear open a compact settings/FAQ interface. Default follows system, explicit light/dark persisted in a separate localStorage preference; a write failure is disclosed. Preferences neither alter IndexedDB nor join archive metadata. Semantic UI tokens and native form color scheme change without remounting the map/editor, filtering the canvas or recoloring authored objects. Basemap remains unchanged and is explicitly disclosed; dark cartography, complete bilingual localization, visual contrast and physical-device qualification remain outstanding. No new dependencies or provider calls.

## Personal ordered waypoints (WP-4.8 candidate)

A line's existing GeoJSON coordinates are the sole ordered waypoint source. Personal line editors expose numbered coordinates and explicit earlier/later controls for lines of at most 100 vertices. Each action commits atomically through the existing item/outbox transaction, rejecting changed geometry, deleted items and foreign workspaces. No new field, migration, routing engine, duplicate point records or navigation guarantee. Brief text includes the ordered coordinates; GeoJSON and personal backups retain geometry as before. Larger lines remain exportable. Coordinate insertion, named stops, accessibility/device acceptance and shared routes remain outstanding.

## Personal activity templates (WP-4.4 / WP-4.7 candidate)

Plan offers a preview and individual selection of editable ordinary task seeds for cleanup, search exercise planning, events, shelter checks and household preparedness. Only explicitly selected titles are created in one personal item/outbox transaction. Existing live tasks with matching normalized titles are skipped without changing their status or contents; renamed or deleted tasks are not a persistent template identity. Repeated applications and concurrent attempts cannot duplicate matching live titles through this operation. Templates do not create memberships, assignments, exercise isolation or a household registry. They are suggestions, not an official procedure or readiness certification. Existing backup and export semantics apply. Household places, checklist grouping, trusted contacts, exercise workspace isolation and pilot acceptance remain outstanding.

## Coordination snapshot and exercise boundary (WP-4.3 / WP-4.6 candidate)

The personal Plan exposes a read-only count of all local live tasks by explicit status, independent of view filters. The same pure projection rejects cross-workspace rows and duplicate identities. It does not infer assignment, acknowledgement, attendance, availability or synchronization. The reference server already has a separate exercise workspace kind. A synthetic API test checks workspace-kind readback, membership, record isolation and denial of an exercise member's live workspace writes; this does not qualify integrated client-side exercise separation, retention or operational exercise sharing. The shared coordinator board remains gated on the account lifecycle and pilot qualification.

The consolidated waypoint editor retains a standalone committed route text export only in personal mode. Exercise mode permits local waypoint edits and task templates but blocks the standalone route download along with ordinary archive and export controls. Template apply uses the same busy guard as ordinary task creation. Title matching trims, normalizes NFC and compares case-insensitively. Renamed or deleted tasks are not persistent template identities.

Cross-feature acceptance must verify that a personal task filter does not change aggregate status counts and that exercise-mode template and route operations remain in the exercise database, with route transfer unavailable. Coordinate insertion/removal/correction should use the common coordinate-edit workflow from WP-1.4/WP-1.8 rather than another editor. Named stops require a separately defined identity and portable representation. No notification permission request or delivery is justified before the pilot feedback trigger.


## Language-independent personal template identity (follow-up candidate)

The template registry reserves a UUIDv5 per immutable semantic seed, separate
from its translated title. Existing local task/item IDs carry the seed identity
through rename, archive restore and deletion without an additional schema or
archive migration. Deleted seeds are skipped, not resurrected automatically;
ordinary same-title tasks are still skipped without claiming them as template
seeds. GeoJSON import retains its fresh-ID semantics and is not a backup.
Each workspace is local-only and separately stored; these reserved identities
must not be reused for shared records or different seed meanings. Existing
translation slots must remain aligned with the registry; additional variants
require new stable identities. Repeated independent occurrences of one activity
in a single workspace are not a supported template-instance model.


## Explicit exercise retention, recovery and erasure (follow-up candidate)

Ordinary personal transfer and synchronization remain disabled. An explicit
training-only archive (`green-core/exercise-local@1`) uses the same strict
committed snapshot validation but is rejected by personal restoration; the
exercise restore accepts only its own format, empty database and no remaining
exercise drafts. It includes tombstones and unsent operations, excludes drafts
and maps, and is unencrypted. It does not prevent deliberate file rewriting.
An exclusive browser Web Lock is held for the mounted exercise document;
unsupported or occupied contexts do not mount an editable exercise workspace.
The lock is released on page hide after unmount and database close; restored
history documents reload before reuse. Personal mode is unaffected.

Retention is deliberately user-controlled, not automatic expiry. Explicit
confirmation erases only the named exercise database's known local stores
and its exact draft namespace. It rejects foreign data and unknown metadata,
never clears origin-wide browser storage or external backups, and discloses
partial draft removal when browser storage or database writes fail. Storage
APIs are not one atomic transaction and this is not forensic secure erasure.
Existing exercise data recovery, real browser lifecycle, narrow UI and
integrated offline acceptance still require actual execution. Shared exercise
retention, pilot policy and physical-device qualification remain separate.


## Personal preparedness places (follow-up candidate)

Plan derives a private household-place view from explicitly seeded household
tasks and existing personal point records. A selected point is a stable
task-to-object link, not a copied address or location. Missing/deleted/nonpoint
targets are shown as unavailable; a user may deliberately replace or clear
the association. The write rechecks the expected link, task and point within
the same transaction; the existing task editor, archive and GeoJSON-loss
contracts remain applicable. Normal personal exports may contain these
records, so the interface discloses this. The household panel is excluded from
exercise mode. No person registry, contact permission, phone/address lookup
or automated contact is introduced. A dedicated preparedness-friend contact
workflow requires an agreed privacy and retention policy before collecting
third-party data. Physical-device and integrated offline acceptance remain.

## Integrated local preparedness and exercise lifecycle candidate

Retain the stable built-in seed identities, household task-to-existing-point links and exercise-specific archive from #129. Distinguish ordinary linked geographic items (which may enter ordinary exports) from optional separately stored preparedness places and contact labels/methods (never ordinary item records, exports or sync). The latter are not identity verification or a member registry. The exercise-only archive explicitly excludes separate preparedness records and the review date. The exercise dialog now uses one exclusive session lease and one scoped erase action, including the preparedness database and review date. No automatic purge; erasure across stores is not atomic, and failures must be reported. The independent map overlays are default-off, read-only geometry, with no record titles or contacts. Exercise data is visibly distinguished. Reconcile style reload and general visibility candidates, confirm browser/device behavior, and do not claim shared authorization.

## Custom exercise planning candidate

Exercise-only custom templates have stable definition identity, revision comparison, bounded task lists and three categories (household, community, activity). Applying a template creates only missing ordinary live task titles in one item/outbox transaction; deletion of a definition leaves instantiated tasks intact. This is distinct from the reserved built-in seed identity model: renamed/deleted ordinary task titles can be added again on deliberate application. Synthetic assignment metadata refers to an existing exercise task ID and one of four fixed fictional roles, never a contact or real participant. No status duplication or sharing; missing/deleted task references are unavailable and removable. The opt-in exercise map layer projects geometry from ordinary task records, not names or assignment metadata. Exercise erasure clears templates and assignments alongside the other separate records; ordinary exercise archive excludes them. No live shared assignment authorization.
