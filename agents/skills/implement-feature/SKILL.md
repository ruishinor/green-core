---
name: implement-feature
description: Implement an accepted feature or bounded vertical slice with observable acceptance criteria.
---

# implement feature

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Retrieve relevant product contract and decisions. Clarify material ambiguity via grill-mission; otherwise choose a reversible approach. Identify data shape, access, migrations, offline and UI implications where relevant. Build the smallest end-to-end slice, with behaviour tests at the relevant public boundary. Inspect diff and run proportionate checks. Update contracts and glossary only when changed. Use review-checklist before merge.

## Completion

Acceptance criteria mapped to implementation and actual test evidence. Never claim unexecuted checks or unavailable artifacts.
