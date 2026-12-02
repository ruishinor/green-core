# Assurance baseline

Documentation CI checks that key files exist and relative Markdown links resolve. It does not establish application correctness, security, accessibility or field suitability. Inspect GitHub Actions results before merging; record the revision and actual outcome.

Future tests should cover geographic validity, reload/undo/export round-trip, mobile usability, offline restart, stale/unavailable sources, workspace isolation and interrupted concurrent changes. Use synthetic fixtures. No operational readiness claim is justified at this stage.

Repository settings, collaborator permissions, branch protection, secret scanning and Dependabot activation require independent settings verification. A configuration file alone is not proof of enforcement.

The [qualification register](qualification-register.md) tracks unclosed
engineering and product acceptance. The
[lessons-learned transfer](lessons-learned.md) records reusable controls
without importing another product's release policy.
