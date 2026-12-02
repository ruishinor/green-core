# shipping

## Route

Use review-checklist, resume-project from [the skill index](../README.md). Read Levels 0 and 1 first.

## Execution

Confirm authorization and applicable CI on current head; verify conflicts and protection; merge only eligible work; inspect post-merge tree and checks.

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
