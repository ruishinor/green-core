---
name: domain-modeling
description: Clarify domain terminology, contracts and architectural choices without unnecessary abstractions.
---

# domain modeling

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Read scope, glossary, accepted decisions and actual domain types. Identify conflicting meanings, ownership, identity, invariants and lifecycle. Use concrete examples and counterexamples; distinguish geometry from records, warnings from impact, local save from backup, shared from public. Choose a simple model; document material accepted changes in existing glossary/ADR and tests. Avoid a parallel ontology unless justified.

## Completion

Terminology and invariants, decision rationale, affected contracts and test plan. Never claim unexecuted checks or unavailable artifacts.
