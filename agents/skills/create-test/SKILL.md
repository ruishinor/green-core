---
name: create-test
description: Design and execute proportionate behaviour and regression tests; use for defects, new functionality and risky changes.
---

# create test

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

## Procedure

Identify observable seam and independent expected result. Prefer existing harness and synthetic inputs. Demonstrate a relevant failure before correction when practical. Cover invalid/denied/edge cases that matter, not arbitrary coverage targets. Avoid assertions that duplicate implementation or mock away the failure. Run targeted tests then necessary integration checks. Report actual commands, revision and results; distinguish fixtures from production.

## Completion

Tests, red/green evidence or stated limits, scope and gaps. Never claim unexecuted checks or unavailable artifacts.
