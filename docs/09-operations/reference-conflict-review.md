# Shared conflict review reference

WP-2.5 / M2. The existing terminal recovery ledger preserves the submitted operation and outcome. A terminal acknowledgement is not proof of authoritative item fields: an interrupted pull can leave an optimistic local copy with the last observed version.

A terminal outcome now marks the affected local row as awaiting a fresh pull. Only a subsequently materialised server row clears that marker. The read-only recovery review projects the exact preserved intent and outcome, pending local changes and the last materialised server row if known. An unmarked historical row, pending edit, different workspace, missing row or version below the conflict response is not labelled authoritative. The snapshot can itself become stale and is not a claim about current server state.

This is a reference read model, not a user-facing shared conflict chooser. No operation replay, destructive removal, change to the conflict-resolution policy, new local schema index, network request or personal-workspace export is introduced. Integrate only with verified account binding and approved shared workflow; explicit resolution, fresh version recheck, mixed-device acceptance and rights handling remain open. See [roadmap](../10-roadmap/product-milestones.md) and [qualification register](../08-assurance/qualification-register.md).
