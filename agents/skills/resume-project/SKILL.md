---
name: resume-project
description: Resume interrupted development, reconcile outstanding PRs and avoid duplicating completed work.
---

# resume project

## Required context

Read [standing rules](../../../AGENTS.md), [knowledge authority](../../../docs/03-architecture/knowledge-authority.md) and task-relevant current evidence. Follow the [workflow index](../../README.md).

For a full repository and project-state reconciliation requested by the owner, use the [comprehensive reconciliation assignment](../../templates/reconciliation.md). Routine continuation remains scoped to the task; the template does not create new merge or release authorization.

## Procedure

Read current checkpoint and actual main/open PR refs; inspect branch ancestry, CI runs and artifacts. Treat historical reports as claims. Separate landed work from pending and stacked dependencies. Inspect current diffs, do not overwrite independent changes, reconcile compatible work and continue independent tasks if blocked. Merge only authorized, validated, eligible heads through existing protections; verify merged state and post-merge evidence. Record durable next action without relying on chat history.

If a previous write timed out, inspect the actual ref or provider state before retrying. Preserve untracked user work and inspect worktree ownership before cleanup. Use the [qualification register](../../../docs/08-assurance/qualification-register.md) to revisit blocked work without treating proposals as implemented.

## Completion

Current main, per-PR disposition, checks, remaining conflicts, release state and next work. Never claim unexecuted checks or unavailable artifacts.
