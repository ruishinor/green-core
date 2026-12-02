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

Local workspace loading is independent of map initialization. If the map cannot initialize, Items, Plan and Brief remain available after a successful local read; map-based geographic capture is unavailable until the map is ready. Explicit coordinate capture remains available in List after a successful local read. A failed initial local read is not an empty workspace. Disable new capture and export until the local read succeeds; offer a reload rather than clearing data. Offline cache-access failures must be disclosed as failures, not indefinite checking. This does not qualify every WebGL or storage failure mode.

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

## Explicit coordinate entry and correction (WP-1.4 / WP-1.8)

Personal List offers keyboard-accessible creation of a point, line or simple area from decimal WGS84 coordinates. The editor offers explicit correction of an existing supported geometry without changing identity, style, notes or task links. Longitude precedes latitude, one whitespace-separated pair per line; decimal commas and dots are accepted. The area closes automatically; reject duplicate vertices, backtracking, self-intersection, invalid ranges and zero planar area. The bounded editor does not rewrite imported holes, multipolygons, elevation, antimeridian-spanning polygons or more than 200 vertices. These remain unchanged. Correction is one committed mutation with a same-transaction stale-geometry and personal/live check; rejected corrections retain the dialog input, Cancel writes nothing. No provider request or location inference. This is a non-pointer alternative, not map-handle reshaping, native assistive-technology or physical-device acceptance. Unsubmitted coordinate text remains in the open dialog, not journalled across reload. Once submitted for creation, the completed geometry uses the existing durable drawing recovery.

### Storage status and backup reminder (WP-1.11)

The existing storage status details distinguish granted persistence, best-effort/unsupported and unknown protection. On opening, request the browser's origin-wide usage and quota estimate, with an unavailable state rather than invented capacity. These are approximate browser values, not device free space, workspace size or guaranteed retention. Remind users with visible committed objects to keep a separate archive; do not claim a completed download or verified backup. No additional persistent metadata, network transfer or permission prompt. Native browser estimates, scheduled reminder preferences, archive retention and real-device restore acceptance remain open.

### Stored-point location readback (WP-1.12)

The selected point card and editor disclose the stored WGS84 latitude and longitude, without adding precision or requesting the device position. Copy is deliberate and local with selectable fallback. No geometry, outbox or network change. UTM, address and native clipboard acceptance remain separate.

Coordinate creation now hands the parsed shape to the same completed-drawing journal and atomic save path as ordinary map input. The dialog closes after this handoff; the existing pending-drawing view reports failed writes and allows retry or explicit discard. Correction compares a live personal geometry in one transaction, with an unchanged geometry making no write. The generalized point, line and simple polygon editor supersedes the separate point-only UI candidate; graphical editing is described separately below; no full native accessibility claim.

## Graphical geometry correction (WP-1.4, WP-1.8)

The graphical editor adapts the staged overlay from #136 at 82013a20f0bffcb864fff6a1cf55554e599a7aaa. The existing committed geometry remains unchanged until explicit Save. A separate source displays draft vertices and the dashed outline, and only the edit handler receives map taps during the session. A tap on a rendered handle selects it; the labelled vertex selector provides an alternative. Tap elsewhere to move the selected vertex, or use the insertion mode to add a vertex after it. Removal and bounded session undo operate on the draft. The same bounded coordinate validator rejects invalid intermediate shapes and the same transaction rejects stale, foreign or deleted rows. Cancel (including Escape within the editor) writes nothing. Failed writes retain the draft for retry. Close returns to the previous workspace view and restores focus to the edit trigger. Unsubmitted corrections do not survive reload. Continuous pointer dragging is described below. Complex imported geometry, full assistive-technology and physical-device acceptance remain outside this slice.

## Overlapping map items (UX-08/13)

The #123 bounded authored-layer hit query deduplicates stable item IDs within 12 CSS pixels. One hit opens the existing card; multiple hits open an explicit chooser. Geometry correction intercepts these taps and never selects committed items during a draft. Ordinary selection performs no write. Future visibility/annotation layers must preserve these boundaries. Native touch and screen reader acceptance remain outstanding.

The graphical candidate also exercises line insertion/removal/undo with a rejected write and explicit retry, exact offline reload, polygon vertex removal and ring closure, and keyboard Escape with focus return. These tests are authored, not executed. Eligibility is limited to shapes whose validated coordinate round trip is unchanged; invalid or lossy imported shapes do not enter graphical mode.

## Continuous vertex manipulation (WP-1.4)

The existing graphical editor now provides a separate 44 CSS pixel pointer target at each staged vertex. Drag a handle with mouse, touch or pen; a four-pixel movement threshold distinguishes selection from manipulation. The transient handle and dashed outline follow movement with animation-frame coalescing, without persistence or per-movement history. A valid release updates the draft and creates at most one undo step. An invalid release restores the preceding draft and shows the existing validation alert. Pointer cancellation, lost capture, Escape during a gesture, a second pointer, window blur, page hiding, camera movement or release over a covered panel/outside the map cancel only the gesture. The other staged edits remain. Blank-map navigation is not globally disabled. Insertion mode leaves handles inactive, the labelled selector and tap-to-place remain available, and the coordinate dialog remains the non-pointer alternative. Initial fitting leaves space for the edit panel. Save remains explicit and uses the existing atomic stale/live/personal guard; unsubmitted edits are not durable across reload. No new dependency or data source. Native-device drag, multi-touch, performance and assistive technology must still be exercised.

A gesture's compatibility click is suppressed until a new pointer begins, including after cancellation, to prevent an unintended second move. Keep Save and Cancel in a separate non-scrolling footer, suppress competing toast actions while editing, and restore keyboard focus after a handle interaction where appropriate. When hit targets overlap, the selected vertex is above its neighbours; the labelled selector remains a deterministic way to choose a different vertex. These are implementation contracts, not claims of measured mobile usability.

The drag regression uses ordinary mouse input across hosted profiles and Chromium's emulated touch input protocol for the mobile Chromium profile. It checks the 44px target, hit testing, intermediate handle movement, unchanged committed rows/outbox and camera during drag, cancellation, single-step undo, explicit save and exact offline reload. A desktop mouse scenario checks crossing-edge rejection and blank-map panning. Error feedback appears at the start of the scrollable body and the action footer remains separate. WebKit mouse emulation is not native iOS touch qualification. The isolated screen-space helper passed strict local TypeScript and ten Node assertions (Git blob 5b42e086f278547bf76df39ea1e0d1902aaf8c33); no integrated execution is inferred.

Move existing geometry actions directly after the note and title (preserving note-first order) rather than burying them below appearance and task settings. Disable the existing settings trigger during an edit without adding another topbar wrapper. The drag regression includes release over the edit panel. Local syntax-only transpilation of exact gesture blob `a5a8bd12871c0baf8d25b872866e9e71b8fd34eb` and the helper produced no diagnostics. An isolated local Chromium harness with a stub map adapter was blocked at loopback navigation (`ERR_BLOCKED_BY_ADMINISTRATOR`), before any input checks. It is not a passing browser result; do not circumvent the environment restriction.
