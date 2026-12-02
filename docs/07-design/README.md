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
