# Personal workspace recovery — proposed format v1

This candidate is limited to the current private, local-only personal workspace. GeoJSON remains geographic exchange, not a backup. The archive is intended to restore committed data from the current prototype after a device/browser-profile loss. It is not yet a user-facing feature or a shared-workspace recovery protocol.

- Format: `green-core/personal-local@1`; UTF-8 JSON. Contains stable item IDs, complete committed item fields and metadata, deleted-item tombstones, exact unsent operation IDs and contents, and last-used style.
- Source read is one IndexedDB transaction. Restore validates the format, schema, workspace, local actor, identities, zero versions/attempts, and item-to-operation consistency before writing. It requires a completely empty destination database and uses one transaction; it never clears or overwrites records.
- Current scope: at most 5,000 items and 10 MiB encoded archive (provisional prototype limits, not device-performance measurements). Unsupported data is rejected rather than silently omitted. No credentials, arbitrary metadata, cursor, server membership, shared or attempted operations, or basemap are included. Uncommitted text in a field is not captured.
- This is plaintext private user data. Keep it in owner-controlled storage, do not upload to GitHub, and do not treat imported content as authenticated or verified. Schema validation does not prove authenticity or polygon topology.
- No UI integration yet. Before exposing export/restore, add an explicit disclosure and non-destructive restore flow, unify the personal workspace ID with the App, test empty-browser-profile recovery and interruption on physical devices, and reconcile durable drafts. Shared-workspace restoration needs a separate versioned protocol and must never replay stale operations blindly.

Tests: exact committed round trip, tombstone undo, malformed/foreign/duplicate/inconsistent records, nonempty destination, transaction rollback, unsupported metadata. These are candidate tests; check the actual revision-linked CI before claiming completion.
