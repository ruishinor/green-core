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
