# Candidate evidence record

Complete in the PR or existing checkpoint, rather than creating a second
review database. Use unknown or not run when evidence is unavailable.

| Field | Evidence to record |
| --- | --- |
| Identity | Repository, base, candidate head, tested checkout or tree |
| Scope | Intended delta, preserved contracts, exclusions |
| Impact | Canonical inputs, derived assets, consumers, tests and cache |
| Preflight | Commands and actual results; unavailable checks and why |
| Review | Actual reviewer identity, self-review or independent review, findings and limits |
| Hosted checks | Run, attempt, job, tested revision, result and artifact references |
| Failure recovery | First failed step, cause classification, related checks and correction |
| Merge | Authorization, current base/head, required checks, merge revision and read-back |
| Deployment | Provider, deployment ID, source revision, state, alias and smoke evidence |
| Qualification | Open register IDs, release boundaries and next actionable step |

A passing check proves its exercised contract, not overall safety.
If the payload changes, review the delta and obtain appropriate fresh
evidence; never reuse a green run for an unrelated revision.
