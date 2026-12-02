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

The graphical editor adapts the staged overlay from #136 at 82013a20f0bffcb864fff6a1cf55554e599a7aaa. The existing committed geometry remains unchanged until explicit Save. A separate source displays draft vertices and the dashed outline, and only the edit handler receives map taps during the session. A tap on a rendered handle selects it; the labelled vertex selector provides an alternative. Tap elsewhere to move the selected vertex, or use the insertion mode to add a vertex after it. Removal and bounded session undo operate on the draft. The same bounded coordinate validator rejects invalid intermediate shapes and the same transaction rejects stale, foreign or deleted rows. Cancel (including Escape within the editor) writes nothing. Failed writes retain the draft for retry. Close returns to the previous workspace view and restores focus to the edit trigger. Unsubmitted corrections do not survive reload. Native pointer dragging, complex imported geometry, full assistive-technology and physical-device acceptance remain outside this slice.

## Overlapping map items (UX-08/13)

The #123 bounded authored-layer hit query deduplicates stable item IDs within 12 CSS pixels. One hit opens the existing card; multiple hits open an explicit chooser. Geometry correction intercepts these taps and never selects committed items during a draft. Ordinary selection performs no write. Future visibility/annotation layers must preserve these boundaries. Native touch and screen reader acceptance remain outstanding.

The graphical candidate also exercises line insertion/removal/undo with a rejected write and explicit retry, exact offline reload, polygon vertex removal and ring closure, and keyboard Escape with focus return. These tests are authored, not executed. Eligibility is limited to shapes whose validated coordinate round trip is unchanged; invalid or lossy imported shapes do not enter graphical mode.

### WGS84 UTM readback (WP-1.12)

For a selected stored point, display a second read-only/copyable coordinate representation using the existing pinned Proj4 2.23.0 dependency (now declared directly by the web workspace; no new resolved version). WGS84 remains canonical; no source coordinates or metadata change. Select the usual northern UTM zone, including Norway/Svalbard exceptions, and include zone, EPSG code and easting/northing metres in the copied value. Restrict to 0–84 degrees north; do not invent a projection for other points, lines or areas. A rounded metre value is not source-position accuracy. This is WGS84, not an EUREF89/ETRS89 survey conversion or a forced national UTM33 coordinate. [PROJ UTM documentation](https://proj.org/en/stable/operations/projections/utm.html), [EPSG:32632](https://epsg.io/32632) and [EPSG:32633](https://epsg.io/32633) describe the coordinate definitions (standard zone exceptions may extend the nominal longitude range). Independent reference vectors were computed using pyproj 3.7.2 / PROJ 9.5.1, always_xy; tests require less than 0.1 m difference in unrounded projected values. Browser tests retain WGS84 copy and rejected clipboard fallback and add explicit UTM copy. No provider, geolocation, automatic address lookup or additional persistence. Physical clipboard and full hosted/browser qualification remain open.

### Explicit nearby-address lookup (WP-1.12)

The stored point details offer an explicit lookup after disclosing that its coordinates and IP address are sent to Kartverket. The [address API 1.2.0 schema](https://api.kartverket.no/adresser/v1/openapi.json) documents /punktsok, its input and output CRS fields, radius, field selection, the adresser envelope and meterDistanseTilPunkt. Request EPSG:4326 explicitly, only address text, municipality and provider distance; maximum five results within 100 m, 64 KiB UTF-8 response, eight-second timeout, cancel and discard on close/selection change. No automatic lookup, geolocation, history, automatic save, sharing, access or exact-address claim. The local coordinates remain available offline. Credit Kartverket. This is a development candidate: live point-search field selection, schema/CORS and native-browser acceptance remain unverified (direct host DNS unavailable); tests use synthetic responses only. Do not release before qualification.

### Personal map visibility and independent shelter reference (WP-1.6 / WP-1.13)

Adapt the session-only filter and focus behavior from #87 at 16361ce1a9d721288aa3a1e3820110a75dce0814 onto the integrated graphical workspace, preserving the original branch. Map display filtering does not affect List, Plan, Brief, export, archives or committed records. Explicit focus, linked-item focus, drawing and graphical correction reveal the relevant authored type. The reference-layer checkbox is independent of authored filters (Show all only restores authored types). A separate non-selectable map source/layers render public shelter reference points below authored data; the symbol S and source/date disclosure distinguish them from authored observations. Default off. The production snapshot registry is deliberately empty: an unavailable layer is disclosed, not an empty register or clearance to publish. The E2E-only fixture injection is not a runtime source or a production public dataset. The strict normalized snapshot contract requires unique identities, WGS84 positions, source/date and SHA-256 metadata, nullable nominal capacity. Metadata presence does not verify provenance or digest: actual release qualification, transformation, positive inventory and source approval remain required per GC-SRC-004 and #135. No new public asset or external requests. Physical interaction, accessibility, selected reference details and live dataset integration remain outstanding.
