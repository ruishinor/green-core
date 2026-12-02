---
name: review-checklist
description: Review an implementation, patch, PR or architecture change for correctness and unintended effects.
---

# review checklist

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Inspect actual base/head diff and current contract. Check regression, data loss, permissions, source rights, accessibility, dependency drift, migration/rollback and test adequacy as applicable. Prioritize confirmed defects over style; cite paths and reproduction. Independently verify critical behaviour where tools allow; otherwise label review limits. Check CI runs for exact head and merge eligibility; do not approve your own work as independent review. Never bypass failed gates.

Use [candidate preflight](../../playbooks/candidate-preflight.md) and the [candidate evidence record](../../templates/candidate-evidence.md) for consequential changes. Label self-review accurately. Challenge the strongest credible alternative and check that a fix preserves working contracts. Record no findings if none are supported; do not invent a defect.

## Completion

Findings by severity with evidence, disposition and explicit limits. Never claim unexecuted checks or unavailable artifacts.
