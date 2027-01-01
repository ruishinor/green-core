# Design principles

> **Start with the [UI contract](ui-contract.md).** It holds the owner decisions O-1 to O-7 and the adopted handbook rules of 3 December 2026, and wins where this page differs (for example, the square no longer cycles through Cancelled, and forms commit only on Save).

## Owner-directed ordinary workflow — 3 December 2026

The [coordinated UX milestone](coordinated-ux-milestone.md) supersedes the old Save-as-acknowledgement contract for editable forms: draft separately and commit deliberately; direct status actions may commit immediately with acknowledgement. Until the transactional form refactor is implemented and tested, label it outstanding; existing autosave is not new acceptance. Default location interaction uses place/address, coordinates only on request. Ordinary tasks have a square status cycle with text/shape and green/done, orange/cancelled, neutral/open. Keep advanced planning/provenance out of ordinary task editing without deleting existing data. Close child workflows to their parent. No new source, map coverage or template claims without qualification.

## Current owner interface contract — 3 December 2026

The [coordinated milestone](coordinated-ux-milestone.md) contains the acceptance dispositions for the latest feedback. It supersedes older note-first and green primary-action direction: title/function comes before notes; primary actions are blue; routine storage labels and explanatory prose are not permanent UI. Keep actionable failures, privacy boundaries, recovery, accessible focus and required attribution. Settings is the rightmost topbar control. Prefer familiar semantic icons and concise purpose-specific labels. Use arbeidsområde for Norwegian workspace and distinguish mixed records from map geometry. Address/place search is the ordinary path, with coordinate entry optional; suggestions require bounded and qualified provider behavior. No change to underlying record identity, persistence or exercise isolation is authorized by these presentation changes.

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

Local workspace loading is independent of map initialization. If the map cannot initialize, Items, Plan and Brief remain available after a successful local read; map-based geographic capture is unavailable until the map is ready. Explicit coordinate capture remains available in List after a successful local read. A failed initial local read is not an empty workspace. Disable new capture and export until the local read succeeds; offer a reload rather than clearing data. Offline cache-access failures must be disclosed as failures, not indefinite checking. This does not qualify every WebGL or storage failure mode.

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

## Local map item visibility (P2 candidate)

More → Show item types on map controls only rendered geographic items for the current session. Hidden types are disclosed in the map status; all records remain available in List, Plan, Brief, export and storage. Explicit Show on map, linked-object focus and committed new drawings restore the applicable type. No persistence schema, source-provider or basemap change; controls are unavailable during selection/drawing to avoid hiding active work. Bokmål/English strings are kept in the existing catalog. Physical-device and integrated contrast acceptance remain separate.

## KML/GPX local interchange (P2 candidate)

The existing conversion library is reused without a new dependency. Import is local-only, bounded to 2 MiB and 500 converted features, rejects XML declarations containing DTD/entities, wrong roots and malformed XML, and uses the same preview, provenance reset and atomic persistence as GeoJSON. Unsupported XML elements may not produce features; the user is warned. KML/GPX export explicitly reports supported/omitted item counts before download; only geometry/name/note are exchanged, GPX omits areas, and neither format is a backup. No network fetch or shared workspace operation is introduced. File picker/device and hosted browser acceptance remain separate.

## Compact source and time information (P2 candidate)

List shows the existing source and user-assessed verification beside item kind. Map card shows observation and validity separately, with an explicit not-recorded state, not substituted creation time. The personal workspace does not authenticate author identity; editor and text brief disclose that rather than inventing a person or exposing an internal identifier. Unknown source/verification display values use an explicit unknown label; strict persisted/domain validation is unchanged, and future-enum round-trip compatibility is not qualified. No data migration or new source provider.

## Geographic notes and resources (P2 candidate)

Map creation offers Note on map and Resource on map, using the existing point mode, stable drawing identity, journal and atomic item/outbox path. A titled geographic note renders a bounded text label with local fonts and a contrasting halo; an untitled note remains a selectable point. Resources use an original briefcase-like marker, distinct from task check and plain point. List, filters, backup and export retain the same records and full text. No new fields, dependency, source request or remote glyphs. The existing P1/P0 renderer candidates require reconciliation; physical-device selection, label density and contrast remain unqualified.

## Compatible local basemap appearance (P2 candidate)

The existing Protomaps light/dark flavours are applied only as paint changes to the identical local basemap layer structure. Incompatible structure or a failed change is disclosed; no replacement style, provider request, map remount, authored layer modification or drawing-adapter reconstruction is introduced. Browser regression compares the actual map instance, base paint, sources, authored layers, camera and restoration. Online provider compatibility, visual contrast, live drawing and physical-device qualification remain separate gates.

## Control boundary and focus contrast (P2 candidate)

Control borders are separate from decorative dividers. The light/dark control-border tokens are #6e7781/#8898a8 against #ffffff/#171e25 (calculated 4.55:1 and 5.69:1); native keyboard focus uses the theme-specific focus token. Native selects, text fields and dialog actions share these tokens. The regression measures computed text, boundary and keyboard focus contrast on an actual editor field in both themes; the retained alternative palette tests qualify the same paint planner and active drawing. This does not establish full WCAG conformance, contrast of arbitrary user-authored colours, or physical device acceptance.

### Interchange integrity follow-up

Declared Green Core GeoJSON items with unsupported known-field values are reported as skipped, not silently reinterpreted as foreign features. The strict item schema and the imported/unverified reset remain unchanged. This is fail-closed compatibility, not unknown-enum round-trip support. KML/GPX export explicitly discloses that only longitude and latitude survive, not elevation or extra coordinates. XML 1.0-invalid characters cause a visible export failure with GeoJSON as an alternative; do not silently discard text. Escaping preserves carriage returns as references. Both actual XML downloads and existing two-dimensional round trips remain regression oracles.

## Personal deleted-item recovery (WP-1.5)

The More menu opens a personal deleted-items dialog, including after reload.
The snapshot reads local tombstones and their pending delete operations in a
single read transaction. Only a delete with zero delivery attempts is offered
for restore; the existing atomic undo transaction rechecks eligibility before
changing anything. Identity and prior committed fields are retained; failed
writes remain retryable. Shared tombstones and synced undelete remain outside
this UI; this is not a retention or browser-eviction guarantee.


## Note-first editor (UX-03)

The editable note precedes title, task details and appearance in the selected
object editor, preserving stable draft keys and the existing committed-write
acknowledgement. The geographic benchmark asserts that the note is reachable
without scrolling immediately after Finish and persists before styling. Native
keyboard, real-device map occupancy and assistive technology remain separate
acceptance checks. No schema, recovery, map or style contract changes.


## Map control targets (UX-12)

Keep the native MapLibre zoom controls; set their actual button dimensions to
44 CSS pixels and retain a visible keyboard focus indicator. The desktop
editor reserves a separate control lane. Verify target dimensions and ordinary
zoom actions across the hosted browser profiles. Physical touch, native zoom,
contrast and covered controls during drawing remain separate acceptance work.


## Invalid area feedback (UX-07)

The existing polygon self-intersection validator remains authoritative. Its
commit/finish rejection now produces an actionable alert in the drawing bar;
valid input and undo clear it. Rejected vertices do not become persisted
geometry, and valid preceding vertices remain available. The ordinary-input
regression attempts a crossing area, checks that no record was written,
corrects it with undo and finishes exactly one triangle. The pinned
[polygon mode](https://github.com/JamesLMilner/terra-draw/blob/terra-draw%401.40.0/packages/terra-draw/src/modes/polygon/polygon.mode.ts)
returns without updating when validation rejects. This changes feedback, not
validation rules, renderer, schema or persistence. Actual phone interaction
and complete language parity remain separately qualified.


A non-empty late editor patch to a deleted item is rejected before changing
its tombstone or outbox. The existing field journal retains a rejected draft;
restore the item before applying that draft. Empty patches remain no-ops,
and the shared server conflict contract is unchanged.

### Stored-point location readback (WP-1.12)

The selected point card and editor disclose the stored WGS84 latitude and longitude, in that explicit order, without adding precision or requesting the device position. Copy is deliberate, local and reports failure with a selectable read-only fallback. No geometry, outbox or workspace change; no external lookup. Lines, areas and items without a point do not acquire an invented location. Qualified UTM 32/33 transformations, address readback, non-point readback semantics, bilingual integration and native mobile clipboard acceptance remain outstanding. This is the first bounded slice, not complete WP-1.12 acceptance.

### Non-pointer point capture and correction (WP-1.4 / WP-1.8)

Items offers explicit latitude and longitude entry in decimal degrees, including Norwegian decimal commas, without depending on map readiness or querying a service. A valid new point hands off to the same completed-drawing journal and atomic save path. The existing point editor offers coordinate correction for 2D points only: compare the original coordinates and live personal scope inside the write transaction, preserve identity and unrelated fields, and reject a stale, deleted or foreign target. Cancel does not write. Unsupported geometry and higher-dimensional points are not silently flattened. This provides a keyboard-accessible point alternative, not graphical move/reshape, line/area vertex editing, radius capture, qualified address lookup, or native accessibility acceptance.

### Storage status and backup reminder (WP-1.11)

The existing storage status details distinguish granted persistence, best-effort/unsupported and unknown protection. On opening, request the browser's origin-wide usage and quota estimate, with an unavailable state rather than invented capacity. These are approximate browser values, not device free space, workspace size or guaranteed retention. Remind users with visible committed objects to keep a separate archive; do not claim a completed download or verified backup. No additional persistent metadata, network transfer or permission prompt. Native browser estimates, scheduled reminder preferences, archive retention and real-device restore acceptance remain open.

## Explicit line/area coordinate entry and correction (WP-1.4 / WP-1.8)

The point-specific coordinate form and its location readback are retained; List additionally offers keyboard-accessible creation of a line or simple area from decimal WGS84 coordinates. New geometry uses the existing stable-identity completed-drawing journal and retry path. The editor offers explicit correction of supported line/area geometry without changing identity, style, notes or task links. Longitude precedes latitude, one whitespace-separated pair per line; decimal commas and dots are accepted. The area closes automatically; reject duplicate vertices, backtracking, self-intersection, invalid ranges and zero planar area. Do not rewrite holes, multipolygons, elevation, antimeridian-spanning polygons or more than 200 vertices. Save uses one committed mutation with a same-transaction stale-geometry and personal/live check; rejected corrections retain the dialog input, Cancel writes nothing. No provider request or location inference. Correction text is held in the open dialog, not journalled across reload. This is a non-pointer alternative, not map-handle reshaping, native assistive-technology or physical-device acceptance.

## Overlapping map items (UX-08/13)

A map click or tap queries only rendered authored item layers within 12 CSS px
of the input position and deduplicates by stable item ID. One hit keeps the
existing compact card; multiple hits show a non-modal chooser with kind glyph,
title and kind name. Selecting an entry opens the ordinary card, not a new
record. No selection write or geometry modification. Draw mode remains isolated.
The browser regression creates a point and task at the same position, selects
both through ordinary controls and compares unchanged committed rows. Physical
touch, screen reader and map label/online-provider interactions remain separate
acceptance checks.

## Integrated personal UX candidate

This candidate joins #103, #119 (including #110/#112/#124), #109 and #123. The note field retains its existing stable draft key and first position in the editor. Recovery, coordinate forms, storage readback and overlap selection are available in both app-owned catalogs. Map hits use only rendered authored layers (including labels and marker glyphs); hidden kinds cannot reappear through the chooser. Compatible local palette changes retain the map identity, authored layers and drawing adapter. No new provider or regional package is introduced. Geometry correction is explicit coordinate editing, not interactive vertex-handle editing. Hosted integration and native-device acceptance are required.

## Graphical geometry correction candidate — WP-1.8

Select an existing supported point, line or simple area in the editor and choose Edit on map. A separate staged overlay shows vertices and a dashed outline; select a vertex using the labelled control, then place it on the map. Lines and areas also offer insertion, removal and bounded session undo. A map click during editing does not select another item. Cancel writes nothing; Save reuses the atomic personal/live/stale-geometry guard and preserves other committed fields. Invalid geometry is rejected before the draft changes, and failed commits retain the session draft. The coordinate form remains the non-pointer alternative. Complex imported geometry and reload recovery of uncommitted corrections are not covered. Real device touch, zoom, focus and integrated accessibility remain to be observed; no acceptance claim from source inspection.


Map handles can also be selected directly within a 12 CSS-pixel tolerance; handle selection does not change draft coordinates or write records. In insertion mode the next map tap places a new vertex instead. The labelled selector remains available for precise or non-map vertex selection. A line regression covers direct handle selection, insertion, undo, a rejected commit and retry without changing record identity. This is tap-to-select/tap-to-place editing, not drag-handle or complex multipolygon support.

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

## Integrated waypoint and portable handover candidate

Reuse the bounded #119/#136 coordinate and graphical editor for insertion, deletion and correction; waypoint order uses the same transactional geometry replacement for supported two-dimensional routes. Existing ordinate-preserving reorder remains available for imported higher-dimensional lines. Names belong to unique full coordinates, not list indices: duplicate coordinates cannot be named; remove a name explicitly before moving/deleting its position. A stale naming snapshot or geometry edit is rejected. No route calculation, turn-by-turn navigation or geographic accuracy assertion. Native GeoJSON, personal text and self-contained printable HTML retain ordered coordinates and names; KML/GPX exchange is lossy and disclosed. The printable geometry sketch is not a basemap. Exercise recovery archives retain names but ordinary transfer (including HTML) remains disabled. Shared operations reject waypoint metadata. No shared authorization, manual print or physical-device acceptance is inferred from implementation.
## Continuous vertex manipulation (WP-1.4)

The existing graphical editor now provides a separate 44 CSS pixel pointer target at each staged vertex. Drag a handle with mouse, touch or pen; a four-pixel movement threshold distinguishes selection from manipulation. The transient handle and dashed outline follow movement with animation-frame coalescing, without persistence or per-movement history. A valid release updates the draft and creates at most one undo step. An invalid release restores the preceding draft and shows the existing validation alert. Pointer cancellation, lost capture, Escape during a gesture, a second pointer, window blur, page hiding, camera movement or release over a covered panel/outside the map cancel only the gesture. The other staged edits remain. Blank-map navigation is not globally disabled. Insertion mode leaves handles inactive, the labelled selector and tap-to-place remain available, and the coordinate dialog remains the non-pointer alternative. Initial fitting leaves space for the edit panel. Save remains explicit and uses the existing atomic stale/live/personal guard; unsubmitted edits are not durable across reload. No new dependency or data source. Native-device drag, multi-touch, performance and assistive technology must still be exercised.

A gesture's compatibility click is suppressed until a new pointer begins, including after cancellation, to prevent an unintended second move. Keep Save and Cancel in a separate non-scrolling footer, suppress competing toast actions while editing, and restore keyboard focus after a handle interaction where appropriate. When hit targets overlap, the selected vertex is above its neighbours; the labelled selector remains a deterministic way to choose a different vertex. These are implementation contracts, not claims of measured mobile usability.

The drag regression uses ordinary mouse input across hosted profiles and Chromium's emulated touch input protocol for the mobile Chromium profile. It checks the 44px target, hit testing, intermediate handle movement, unchanged committed rows/outbox and camera during drag, cancellation, single-step undo, explicit save and exact offline reload. A desktop mouse scenario checks crossing-edge rejection and blank-map panning. Error feedback appears at the start of the scrollable body and the action footer remains separate. WebKit mouse emulation is not native iOS touch qualification. The isolated screen-space helper passed strict local TypeScript and ten Node assertions (Git blob 5b42e086f278547bf76df39ea1e0d1902aaf8c33); no integrated execution is inferred.

Move existing geometry actions directly after the note and title (preserving note-first order) rather than burying them below appearance and task settings. Disable the existing settings trigger during an edit without adding another topbar wrapper. The drag regression includes release over the edit panel. Local syntax-only transpilation of exact gesture blob `a5a8bd12871c0baf8d25b872866e9e71b8fd34eb` and the helper produced no diagnostics. An isolated local Chromium harness with a stub map adapter was blocked at loopback navigation (`ERR_BLOCKED_BY_ADMINISTRATOR`), before any input checks. It is not a passing browser result; do not circumvent the environment restriction.


### Explicit online map and place search

P1.2/P1.3: keep local default and current camera, map instance, appearance, authored features and editing. Source selection in the personal map is explicit and session-only; provider sees IP and viewed tile extent; no app-managed cache or bulk download. Offline reverts to local and shows outside-coverage disclosure. Colour and grey topography are not distinct street datasets. Search submits only the entered phrase; selecting a result focuses its representation point before enabling the online map so initial requests do not target the previous private extent. No automatic import; no exercise-mode network lookup. Retain source-specific credit, bounded results, cancellation and distinct failure. See [GC-SRC-005](../05-sources/GC-SRC-005-kartverket-online-basemap.md) and [GC-SRC-006](../05-sources/GC-SRC-006-kartverket-place-address.md). Live browser and physical-device acceptance pending.

- Offline-region focus reconciled from #136: explicitly recheck the pinned Lillestrøm archive before switching/focusing; stale ready state cannot override missing bytes. No additional regional package claim. Original cache-loss and record-integrity scenario transferred.



### Explicit cached map for printable personal brief

An optional separate HTML download renders only the pinned local fixture with the exact committed personal records. Preserve the existing geometry sketch, all named waypoints, provenance, private/exercise transfer restrictions and plain HTML option. No live canvas screenshot, tile fetch or cache repair; missing/corrupt cache, unsupported bounds or render error yields a visible omission message and unchanged text/sketch. Attribution, source date and extent accompany the static raster; physical print and live device acceptance remain open. See [GC-SRC-001](../05-sources/GC-SRC-001-protomaps-basemap.md). Current-base regression is required before merge.



### Location readback and separate reference visibility

WP-1.12: WGS84 stored point and copied UTM metres are distinct from live position or survey accuracy. Use the already locked proj4 version. Nearby-address search is an explicit personal-workspace action: disclose transfer of stored coordinates and IP to Kartverket before submitting; limit radius/results/response, no history or auto-persistence; cancellation and failure do not change records. Exercise mode retains offline coordinate readback only. Live API/browser acceptance remains outstanding. WP-1.13: independently controlled default-off reference layer; no qualified shelter snapshot is registered, so control is disabled and official information remains linked. Synthetic test injection only in E2E build, no dataset publication or operational availability inference. Authored visibility, preparation overlays and editing remain independent.


## Owner mobile feedback — 2 December 2026

The supplied production screenshots show a persistent deletion notice obscuring the selected-object card and other perspectives. Success feedback belongs above the active work panel, not on top of its controls; dismiss successful deletion after one second without requiring a close action. A short undo shortcut is not the sole recovery mechanism: keep Deleted Items and failed-restore retry. Do not auto-dismiss errors. Explicit map reset returns to the current local region's reference view without modifying records; ordinary map shortcuts select their exact geographic target, reveal its kind and switch perspective before fitting it in the uncovered map area. List, Plan and Brief offer direct map shortcuts for geographic rows (and linked geographic targets where applicable); retain editor entry and do not silently turn on a network provider. Validate on the three emulated profiles and recheck physical device. No screenshot or personal record stored in public repository.


Saved preparedness places have the same direct Map shortcut as authored geographic rows. Fit the stored coordinates and enable the read-only overlay of the active workspace. Keep the action disabled during unfinished preparedness edits, pending writes and unavailable map interaction. Keep exercise and private overlays separate. Do not create authored objects or pass names and contact methods to the map renderer.

Before centring a private place, switch to the local map, retain local overlays and stop live imagery, boundary and address requests. Reconnecting must keep this view local. The saved basemap preference stays unchanged. Users can explicitly choose an online map or reference layer again.

## Coordinated cross-application UX milestone

See [assessment and acceptance programme](coordinated-ux-milestone.md) for the owner-authorized work packages and evidence limitations. The candidate groups the More menu by purpose, brings visibility to the map, places the overview summary and outstanding tasks before downloads, and uses the existing palette with semantic headings, row and metadata hierarchy. Transfer actions open a format choice with an explicit privacy or loss disclosure; the existing GeoJSON and KML/GPX workflows and their guards remain unchanged. Preserve the option to cancel and the existing exercise transfer boundary. No new storage or source model. Full runtime, physical-device and accessibility acceptance is still required.

## Owner language requirement and second mobile review

Every ordinary screen, dialog, warning, help text and export uses familiar language. No clinical or audit/documentation-style wording, including language that sounds like the app is defending an implementation or writing an assessment report. This applies to both English and Norwegian, not only the first screen. Keep the substance: say who added the information, what has not been checked, whether a date has passed, where data stays and what the user can do. Keep specialist coordinate inputs available as an alternative with explanation, not as the default route. Apply the same principle to onboarding and pilot information, without misrepresenting planned sharing as available.


### Owner clarification — 2 December 2026

Default interface: actual content and actions, not explanations of the obvious. Delete unnecessary prose instead of simplifying it. Optional explanations are brief, hidden by default and accessible through hover, keyboard focus or click/touch help. Necessary actionable warnings remain visible. Use `Markeringer` for the authored map layer and type-specific labels elsewhere. Ordinary personal task and map work is not an evidence assessment: source, time and confirmation metadata remain available in explicit details and actual briefings; do not invent signatures. Where actual source citations are pertinent, use APA 7 author/year and linked URL, without inventing dates. Map placement leaves the map clear; selecting a marking shows a compact Edit/Hide/Delete card. The editor opens only through Edit in the normal map flow and may temporarily obscure the map. Explicit coordinate entry and retry of a recovered drawing retain their existing separate flows. Hide changes only session map visibility; Show on map and Show all markings restore visibility. No external code or shared-task authority is imported. See the coordinated milestone for cross-project research references and acceptance.
