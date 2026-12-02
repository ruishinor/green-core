# Shared conflict review reference

WP-2.5 / M2. The existing terminal recovery ledger preserves the submitted operation and outcome. A terminal acknowledgement is not proof of authoritative item fields: an interrupted pull can leave an optimistic local copy with the last observed version.

A terminal outcome now marks the affected local row as awaiting a fresh pull. Only a subsequently materialised server row clears that marker. The read-only recovery review projects the exact preserved intent and outcome, pending local changes and the last materialised server row if known. An unmarked historical row, pending edit, different workspace, missing row or version below the conflict response is not labelled authoritative. The snapshot can itself become stale and is not a claim about current server state.

This is a reference read model, not a user-facing shared conflict chooser. No operation replay, destructive removal, change to the conflict-resolution policy, new local schema index, network request or personal-workspace export is introduced. Integrate only with verified account binding and approved shared workflow; explicit resolution, fresh version recheck, mixed-device acceptance and rights handling remain open. See [roadmap](../10-roadmap/product-milestones.md) and [qualification register](../08-assurance/qualification-register.md).

## Reference presentation

`RecoveryReviewPanel.tsx` is a read-only Bokmål/English component for an explicitly selected shared workspace. It separates saved intent from the last downloaded snapshot, labels unknown/pending and deleted state, and compares only the disputed fields of a partially applied patch. A native expandable review keeps text out of the main view. Rejected deletions are visible but cannot be retried, discarded or exported. Text is rendered as text, not markup. Tests assert workspace filtering, personal-workspace exclusion, escaping, partial-application disclosure and pending-value suppression.

This component is deliberately not mounted in the current personal-only application. The future verified-account controller must supply correctly scoped data, clear the view on session changes and refresh authorization and authoritative version before any explicit resolution. Browser/keyboard/physical-device acceptance and safe resolution actions remain open; static render tests do not qualify them. Do not introduce a test route in a public build or give a read-only view authority to delete recovery records.


## Explicit local review choice

The optional action controls allow a confirmed account controller to offer two choices for a disputed patch: keep the last downloaded value locally, or select disputed fields and save a new proposal. The latter uses the ordinary patch path and a new operation ID with the reviewed version. It is not an automatic replay or a server-confirmed resolution. The original terminal outcome is retained. A single local choice marker is recorded in the same transaction; another attempt from the same conflict cannot accidentally enqueue a second proposal. The account database, workspace, version, pulled state, pending operations and disputed field set are rechecked at commit. Deletions, rejected permissions, unknown/tombstone/pending values and personal data are not retried by this flow.

The component remains unmounted in the personal application. The action callback must be supplied by a verified authenticated workspace controller with appropriate role checks and lifecycle shutdown. Reference account namespace and request-header binding do not establish human identity or device revocation. Server acknowledgement, shared conflict history reconciliation, actual shared UI and mixed-account device acceptance remain open.
