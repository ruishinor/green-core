# shipping

## Route

Use review-checklist, resume-project from [the skill index](../README.md). Read Levels 0 and 1 first.

## Execution

Confirm authorization, conflicts and protection. Merge only eligible work. Required current checks must pass. For optional repeated checks, reuse a prior successful result only when the tested input tree, relevant workflow, dependency lock, generated assets, fixtures, test scope and environment assumptions are unchanged or independently shown equivalent. Compare actual tested merge trees or scoped paths, not just commit messages or patch IDs. Record prior run, tested revision, current revision, exact comparison, exclusions and why they cannot affect that result. A changed test, runtime input, build configuration, dependency or uncertain comparison requires fresh affected validation. Do not substitute equivalence for required checks, fresh security advisories or live release checks. Inspect post-merge tree and applicable checks.

Use [candidate preflight](candidate-preflight.md). Distinguish candidate checks, merge, main checks, provider build, production alias and actual smoke checks. A provider READY state is not proof of alias movement, accessibility, data rights or operational readiness. Do not force promotion or bypass protection. For an ambiguous write response, read the current state before retrying.

## Verification and handoff

Reviewer challenges assumptions and scope; verifier records actual results. Required evidence: Merge revision, post-merge evidence and explicit release disposition.

## Deployment decision

Follow the [release policy](../../docs/09-operations/release-policy.md).
Routine pushes and green checks are not deployment requests. When provider
quota is exhausted, continue GitHub validation and preserve the existing
production alias. Do not retry merely to test the quota. Check approval,
exact source revision, artifact scope, production target and rollback
before a permitted release. Validate the live deployment separately.
