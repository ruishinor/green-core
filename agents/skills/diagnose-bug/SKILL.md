---
name: diagnose-bug
description: Investigate a defect or regression and implement the smallest evidence-supported correction.
---

# diagnose bug

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Identify expected versus observed behaviour and revision. Reproduce on the relevant surface using synthetic fixtures. Form competing hypotheses and narrow with observations. Establish a regression test or equivalent observable failure before fixing where practical; record why otherwise. Change only the supported cause. Verify original symptom and relevant negative cases, including save/reload, sync or permissions if touched. Revert unsupported experiments; continue independent tasks if the reproducer is blocked.

Inspect first failed step, run and tested revision before editing. Distinguish an actual product defect from a stale test oracle, generator, asynchronous readiness, environment or permission failure. Search the affected family before another push; after two avoidable failures in that family use [candidate preflight](../../playbooks/candidate-preflight.md). Do not add blind waits or weaken a meaningful assertion.

## Completion

Root cause or uncertainty, failing/passing evidence, diff, residual limitations. Never claim unexecuted checks or unavailable artifacts.

Test-first may be skipped when a useful failing test would be disproportionately expensive or unclear. Explain the limitation; verify the corrected behaviour on the affected surface without speculative changes.
