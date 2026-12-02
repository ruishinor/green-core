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

## Map location search (P1.3)

Explicit address and place lookup through [GC-SRC-006](../05-sources/GC-SRC-006-kartverket-place-address.md). Provider sample 46871393137 verified both endpoints, CORS and returned EPSG:4326. Keep search separate from local Items; no autocomplete requests, reverse geocoding, geolocation, automatic import or app-managed search storage. Limit query to 100 characters and first ten results; explicit submit, timeout/abort, bounded response, reject unsupported CRS, distinguish failure/empty/partial result, preserve distinct municipalities. Selection explicitly says View on Norgeskart, focuses only the representation point and chooses online topo when starting from local mode. No user-authored object is created. Browser tests intercept all provider traffic, including tile requests; the separate map exercise tests raster display. Actual live browser and physical-device acceptance remain outstanding.

## Nationwide display reconciliation

Reuse GC-SRC-005’s fixed on-demand Kartverket WMTS templates and GC-SRC-006 explicit search; no app-managed external tile cache, bulk requests, new source rights or automatic location transmission. The local palette continues to change in place even when hidden behind the online layer. Online raster colours remain the provider's own. Returning offline restores the retained local map and attribution, not nationwide offline coverage. Source controls are hidden during graphical/drawing or selected-object workflows. The bounded local package verifier remains unchanged. No regional asset is acquired or declared ready.

The two synthetic provider-routing tests disable service workers only for their own browser contexts, as recommended in [Playwright network interception guidance](https://playwright.dev/docs/network#missing-network-events-and-service-workers). Prior WebKit tests had missing intercepted tile requests and missing search results; the worker is a plausible fixture cause, not established root cause. Assertions on URL, requests, rendering, map focus, no private writes and offline source fallback are preserved. Existing offline restart/worker/cache regressions retain the actual worker. Live provider smoke and physical device qualification remain required.

### Offline region selection and graphical keyboard safeguards (M1 candidate)

The basemap chooser exposes the only currently distributed region, Lillestrøm. Explicit selection rechecks the entire cached archive against its pinned identity before returning to the local map and recentering. A missing or corrupt cache stays failed; it does not imply offline readiness elsewhere. Ordinary switching to the local basemap still preserves the current camera. This is a bounded single-region choice, not multiple qualified regions or national offline coverage. The geometry editor admits unchanged valid simple shapes only, announces the selected vertex, supports Escape and returns focus to the edit control after close. Coordinate correction remains available for supported malformed simple geometry. Browser checks exercise cache loss, outside-coverage return, keyboard cancellation and focus restoration; physical-device checks remain outstanding.

### Printable M1 handover — bounded integration

Retain the existing localized text export and its author/source/verification disclosure. The printable variant selectively integrates the earlier #88 revision `b49eb6ed3ae406ebdceb61fa006845385c4da4e7`, not the later M4 coordination or map-snapshot changes. It reads committed private items, escapes authored markup, excludes tombstones, provides a bounded structured handover and a geometry-only north-up sketch with explicit bounds, references and no basemap, external asset or script. The file is unencrypted; users print it themselves. The later #88 map-snapshot/coordination candidate stays independent and requires reconciliation and rights review. Physical print and full integrated CI remain outstanding.
