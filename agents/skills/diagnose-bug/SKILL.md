---
name: diagnose-bug
description: Investigate a defect or regression and implement the smallest evidence-supported correction.
---

# diagnose bug

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Identify expected versus observed behaviour and revision. Reproduce on the relevant surface using synthetic fixtures. Form competing hypotheses and narrow with observations. Establish a regression test or equivalent observable failure before fixing where practical; record why otherwise. Change only the supported cause. Verify original symptom and relevant negative cases, including save/reload, sync or permissions if touched. Revert unsupported experiments; continue independent tasks if the reproducer is blocked.

Inspect first failed step, run and tested revision before editing. Distinguish an actual product defect from a stale test oracle, generator, asynchronous readiness, environment or permission failure. Before pushing a correction for a failure you cannot reproduce locally (for example WebKit), get an observation that tells the competing hypotheses apart: run the [browser diagnostic](../../../.github/workflows/browser-diagnostic.yml) workflow on the branch for that spec and profile. Search the affected family before another push; after two avoidable failures in that family use [candidate preflight](../../playbooks/candidate-preflight.md). Do not add blind waits or weaken a meaningful assertion.

If a repeated spec passes in isolation but the suite failed, compare on the same runner class with the failing worker count and surrounding suite. Keep traces from failures by default. Where the symptom could arise from an input that never reached the page, assert the input value separately from the resulting application state.

## Completion

Root cause or uncertainty, failing/passing evidence, diff, residual limitations. Never claim unexecuted checks or unavailable artifacts.

Test-first may be skipped when a useful failing test would be disproportionately expensive or unclear. Explain the limitation; verify the corrected behaviour on the affected surface without speculative changes.
