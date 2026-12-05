# Assurance baseline

Documentation CI checks that key files exist and relative Markdown links resolve. It does not establish application correctness, security, accessibility or field suitability. Inspect GitHub Actions results before merging; record the revision and actual outcome.

The reference suite now exercises geographic capture, persistence and undo, personal archive/import, emulated mobile interaction, offline restart, workspace isolation and interrupted synchronization with synthetic fixtures. The [checkpoint](../10-roadmap/checkpoint.md) records actual runs; for example [46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128) passed 91 integration and 96 browser tests on the integrated personal planning/import/appearance candidate. This is not full coverage or real-device acceptance. The required docs job aggregates applicable application and engineering checks; a documentation-only change can legitimately skip application intake, as in [46879369067](https://github.com/ruishinor/green-core/actions/runs/46879369067). Do not confuse that scope decision with a new runtime test pass. Remaining acceptance includes actual device usability, qualified live-source freshness, shared recovery and operational readiness.

Repository settings, collaborator permissions, branch protection, secret scanning and Dependabot activation require independent settings verification. A configuration file alone is not proof of enforcement.

The [qualification register](qualification-register.md) tracks unclosed
engineering and product acceptance. The
[lessons-learned transfer](lessons-learned.md) records reusable controls
without importing another product's release policy.
[Test execution](test-execution.md) records what each test family costs and
protects, and the measured worker counts behind the CI layout.
The [usability, device and screen-reader session pack](ux-sessions-2026-12.md)
prepares the human sessions the December 2026 usability handbook requires; it
holds no results until people run them.

Sync clients validate the complete push acknowledgement and pull response using shared runtime schemas before applying them. An invalid acknowledgement retains queued operations; an invalid pull page cannot advance the durable cursor or partially apply valid-looking rows. This is a protocol-boundary check, not proof of server authenticity or distributed causality. The dependency-light fixture probes do not exercise Zod; the real-schema tests cover malformed responses.

Terminal rejected or conflicting push acknowledgements preserve the exact
submitted operation and outcome in a workspace-indexed local recovery store
in the same transaction that removes the outbox entry. Subsequent pulls
may update the visible server state without erasing that intent. Recovery
records do not re-enter the outbox automatically. This is a storage and
protocol boundary, not an account-isolated recovery interface, retention
policy, shared backup or completed conflict resolution workflow. No real
operational data is authorized; these checks use synthetic records.
