# GC-ADR-002 — Portable engineering execution layer

Status: accepted direction by owner 2026-12-01; implementation and effectiveness independently tracked. Extends, does not supersede [GC-ADR-001](GC-ADR-001.md).

**Context:** Research identified reusable task workflows, progressive retrieval, review and memory patterns. Existing canonical Markdown, standing rules and CI already cover much of the foundation. Earlier reports asserted nonexistent merged PRs; live refs and revision-bound checks are required.

**Decision:** Use original, compact, repository-owned Agent Skills-format instructions, a composable task index, deterministic local context planning, and existing tests/PRs as enforcement/evidence. Support clarification without routine owner interrogation. Add a separate synthetic graph experiment; no product integration or automatic prompt injection. Prepare disabled environment requirements, not a running service. Maintain one authoritative skill copy and the existing glossary.

**Alternatives:** No change leaves recurring continuity and workflow gaps; full upstream plugin installation adds host coupling and execution permissions; semantic or graph retrieval infrastructure and self-hosted orchestration add maintenance/security cost before demonstrated value. These may be evaluated later, not assumed necessary.

**Consequences:** Portable instructions require a host to load them and cannot enforce model compliance. The context planner is deterministic but not semantic search; checkpoint reconciliation remains essential. Evaluate on actual independent development tasks before expanding or automating further. No production release, real operational data or new runtime dependencies authorized by this decision.

See [audit](../../research/agent-skills-audit.md) and [workflow index](../../agents/README.md).
