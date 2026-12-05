# Bounded skill application

Observed on main revision `20978a0b68e70a60c309888a2db33b88b2c610b0`, 2 December 2026.
This is a repository inspection by one assistant, not an independent host
evaluation or comparative study.

## Mission clarification

Question: should creating a task be treated as a distinct operational
record from map items? The domain module
`reference-slice/packages/domain/src/index.ts` defines ItemKind with task
and resource alongside geometry kinds. The design principles require one
shared information model across Map, Items, Plan and Brief.
Resolve the decision from those sources: retain the shared item model;
do not create a second task store. Acceptance: a task appears in appropriate
views with consistent identity, persistence and edit state. Unknown:
real-device interaction and field acceptance. No owner interrogation needed.

## Code walkthrough

The inspected `reference-slice/apps/web/src/App.tsx` invokes createItem
for task creation with null geometry. In `repo.ts`, createItem constructs
a local item with a workspace ID and pending sync state, then writes item
and outbox in one IndexedDB transaction. The domain module supplies shared
field contracts. `local-db.ts` defines the items and outbox stores and
workspace indexes. This is a static path trace, not a captured browser
session or proof that all error cases work. The existing client and
perspectives tests are relevant, and the original main validation passed.

## Next qualification

Repeat the same bounded tasks with a separately initialized agent and
without the skill instructions. Compare missed context, incorrect claims,
owner questions and validation results. Do not use operational data.

## Recurrence-prevention pilot (5 December 2026)

Two fresh OpenAI agents started with separate contexts and read-only assignments. Both found the project rules and applicable instructions, distinguished checks from acceptance and completed without owner questions.

| Task and base | Observed result | Limits |
| --- | --- | --- |
| Preflight replay on historical PR #162 candidate `91d7886` against `3cafd88` | Found both known omitted consumers before reading later fixes. Replayed the stale probe mock and reproduced a disputed planning field rejection with zero queued writes. Typecheck passed at both refs; 50 scoped tests, fixture assembly, build and publication check passed on the candidate. | The current wrappers did not exist at that candidate; agent used exact-ref diffs and search. Tests used synthetic IndexedDB without PostgreSQL setup. The native full legacy probe, browser, release and device checks were outside the observation. |
| Release-evidence reuse on Green Core `46d9e1e`, template `76ded8b`, ProgressPal `0e8ab4c` | Independently matched the passing PR and failed main trees, identified the failing required gate, preserved fresh validation, and passed 77 ProgressPal evidence-reuse and stage tests. | Read-only review and local tests. Provider promotion and the conditional disagreement between ProgressPal Plan and Final selection were not exercised. |

These tasks extend the prior Claude-provider observations but do not form a matched cross-provider or with/without comparison. They do not measure owner-intervention reduction or establish general effectiveness. GC-Q01, GC-Q02 and GC-Q06 remain open. The router is advisory, and no autonomous host boundary was qualified.
