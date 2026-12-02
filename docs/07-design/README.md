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

Local mutation acknowledgement follows the committed item transaction, not a
subsequent read. A failed task creation or deletion leaves the existing view
available for retry. A failed undo retains its action; a successful undo
uses the restored row returned by the transaction. Failure to remember a
style preference is distinct from failure to save the object's style.
