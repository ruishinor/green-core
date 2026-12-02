# Assurance baseline

Documentation CI checks that key files exist and relative Markdown links resolve. It does not establish application correctness, security, accessibility or field suitability. Inspect GitHub Actions results before merging; record the revision and actual outcome.

Future tests should cover geographic validity, reload/undo/export round-trip, mobile usability, offline restart, stale/unavailable sources, workspace isolation and interrupted concurrent changes. Use synthetic fixtures. No operational readiness claim is justified at this stage.

Repository settings, collaborator permissions, branch protection, secret scanning and Dependabot activation require independent settings verification. A configuration file alone is not proof of enforcement.

The [qualification register](qualification-register.md) tracks unclosed
engineering and product acceptance. The
[lessons-learned transfer](lessons-learned.md) records reusable controls
without importing another product's release policy.

Sync clients validate the complete push acknowledgement and pull response using shared runtime schemas before applying them. An invalid acknowledgement retains queued operations; an invalid pull page cannot advance the durable cursor or partially apply valid-looking rows. This is a protocol-boundary check, not proof of server authenticity or distributed causality. The dependency-light fixture probes do not exercise Zod; the real-schema tests cover malformed responses.

Terminal rejected or conflicting push acknowledgements preserve the exact
submitted operation and outcome in a workspace-indexed local recovery store
in the same transaction that removes the outbox entry. Subsequent pulls
may update the visible server state without erasing that intent. Recovery
records do not re-enter the outbox automatically. This is a storage and
protocol boundary, not an account-isolated recovery interface, retention
policy, shared backup or completed conflict resolution workflow. No real
operational data is authorized; these checks use synthetic records.
