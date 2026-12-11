# ELI18 development handbook

Planned volumes: start here; product; reference architecture; data acquisition; geospatial engineering; UX; information and persistence; offline/recovery; collaboration; external awareness; security/licensing/validation; operations; sequential development; AI agent continuity.

Each recipe should explain what, why, prerequisites, exact versioned resources, steps, files, expected outcomes, mistakes, failure recovery, tests and evidence. Distinguish runnable verified examples from untested examples. Link concepts to decisions and actual implementation. Do not generate speculative volumes merely to populate this folder.

The original Perplexity volumes 00–13 are preserved in research-archive/perplexity-2026-12-01/handbook/. They are historical research, not canonical accepted instructions. Reconcile active recipes against actual code and revision-linked evidence when their milestones begin.

## Existing working references

Start with the [reference slice](../../reference-slice/README.md) for implementation and test entry points, the [personal archive contract](../09-operations/local-workspace-archive.md) for local recovery, and [release policy](../09-operations/release-policy.md) for release boundaries. The [delivery register](../10-roadmap/product-milestones.md) maps original work packages to current priorities and acceptance. Use the [checkpoint](../10-roadmap/checkpoint.md) and actual GitHub checks to establish tested revisions; a historical recipe or a proposed acceptance exercise is not evidence of a pass.

- [Personal workspace on real phones](personal-workspace.md): the one owner procedure for M1 (devices, offline restart, recovery, larger text, screen reader, installed app and the week of use).
- [Messages, help and check-ins](communication.md): the one authority for the communication feature (GC-ADR-005): data model, row-level security, command flow, lifecycles, timed work, Web Push, device qualification, tests and troubleshooting. The research handbooks under `research/messaging-alarms-2026-12-04/` are historical.
- [Disposable local validation](disposable-validation.md): reproduce the reference slice on an isolated database and browser profile; Linux/PowerShell commands, destructive-test boundary and evidence requirements (WP-0.3).
