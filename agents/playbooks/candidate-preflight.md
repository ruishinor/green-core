# Candidate preflight

Use review-checklist, create-test and resume-project as needed. Read
[standing rules](../../AGENTS.md) and the current checkpoint first.
This is one scoped preflight before the existing hosted checks, not an
additional release gate.

## Steps

1. Establish the actual repo, base, branch, working status and current
   accepted contract. Identify any untracked work before mutation.
2. State the allowed change and classify it: docs, UI copy, domain,
   generated asset, persistence, offline, dependency or deployment.
   For mixed changes use the affected contracts, not a convenient label.
3. Trace canonical input to generator, schema, identity, asset, manifest,
   consumers, cache and tests where applicable. Search active consumers
   for old values and related assertions before the first push, including
   `scripts/`, test helpers and stubs, fixtures and workflow files.
   `npm run sweep` (in `reference-slice/`) lists unchanged files that use
   an export the change touches; read each one. Preserve existing IDs,
   hashes, rights and user data unless deliberately changed.
4. Run `npm run preflight` (add `-- --e2e <spec>` for affected browser
   specs in Chromium). It runs the fast hosted checks and lists what it
   did not run. Inspect the full scoped diff. If local execution is
   unavailable, explicitly record what was not run and use the existing
   hosted validation; do not claim a pass.
5. Record the exact candidate, self-review scope and checks. Stage only
   intended additions, edits and deletions. Verify CI against the actual
   candidate and virtual merge where applicable.
6. On red, obtain the first failed step and classify its cause before
   editing (the job's step summary lists each failed test and its first
   error). Search for related failures. After two avoidable failures in
   the same family, stop one-at-a-time patches; inspect the complete
   affected source and test inventory, including fixtures and helpers.
   Run a wider non-aborting suite only when this materially reduces risk.
7. Reconcile ambiguous remote writes before retrying. Merge and verify
   deployment using the [shipping playbook](shipping.md).

## Evidence

Use the [candidate evidence template](../templates/candidate-evidence.md).
Record actual results and missing evidence. Preserve functional and
security assertions; do not weaken them to achieve green CI. Review
approved prose separately from runtime behaviour and accessible semantics.
