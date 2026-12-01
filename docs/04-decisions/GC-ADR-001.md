# GC-ADR-001 — Canonical knowledge in Git

Status: accepted for initial knowledge organisation (owner-directed architecture, 2026-12-01).

Context: Green Core requires portable knowledge for humans and multiple agents, revision traceability and independent recovery.

Decision: keep canonical project Markdown, decisions, schemas and tests alongside implementation in the private repository. Use Obsidian optionally on the local docs folder, Space for oversight, Perplexity for research. Do not duplicate authority.

Alternatives: Space-only (platform/context dependence); standalone wiki or docs repository (extra revision coordination); Obsidian-only (local/agent-access fragmentation).

Consequences: Git review and conflict resolution are necessary; backups and access control still required. No custom RAG or synchronisation infrastructure initially. Validate retrieval, local reading and recovery before expanding. Application stack remains undecided.
