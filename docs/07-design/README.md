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
