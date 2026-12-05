---
name: create-test
description: Design and execute proportionate behaviour and regression tests; use for defects, new functionality and risky changes.
---

# create test

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Identify observable seam and independent expected result. Prefer existing harness and synthetic inputs. Demonstrate a relevant failure before correction when practical. Explicitly skip test-first when reproduction or a test would be disproportionately expensive or unclear; state why and use the best available targeted verification. Cover invalid/denied/edge cases that matter, not arbitrary coverage targets. Avoid assertions that duplicate implementation or mock away the failure. Run targeted tests then necessary integration checks. Report actual commands, revision and results; distinguish fixtures from production.

Identify all affected consumers and test oracles before the first push. Keep functional, accessible-name, data integrity, permission and recovery assertions; do not turn them into mere element existence checks. Exact approved prose is not by itself a behaviour oracle. When a rule changes, test it at each consumer that enforces it, not only at the definition. A browser test that routes or aborts the app's own requests blocks service workers for that context (`npm run probes` checks this) and asserts that the route was reached before asserting the product's reaction. Await observable readiness rather than fixed delays. For generated assets verify identity, manifests and cache compatibility where relevant.

## Completion

Tests, red/green evidence or stated limits, scope and gaps. Never claim unexecuted checks or unavailable artifacts.
