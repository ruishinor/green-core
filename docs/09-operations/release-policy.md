# Release and deployment policy

Owner decision, 2 December 2026. GitHub is the routine development and
validation path; a provider build is a distinct release activity.

| Event | Default action |
| --- | --- |
| Routine commit, docs edit or test fix | GitHub CI only; no requested deployment |
| Consolidated review milestone | Request one useful preview if quota and access allow |
| Validated milestone or significant application change | Production eligible after applicable checks and release review |
| Routine production request without clear approval | Ask the owner explicitly |
| Explicit approved production release | Verify scope, target, revision, checks and rollback first |
| Provider quota or billing restriction | Stop deployment requests; continue other work and retain current alias |

## Current quota hold

The preceding session observed Vercel HTTP 402,
`api-deployments-free-per-day`, when requesting production.
The owner instructed a further 20-hour hold on 2 December 2026.
Do not infer an exact reset time from this document or retry during the
hold. After the hold, check current quota and deployment eligibility;
do not resume automatic promotion merely because time elapsed.
No billing changes, alternate accounts, repeated preview requests or
quota bypass.

Later on 2 December 2026 the owner expressly authorized one production
attempt. That exception was consumed successfully; see the [observed
provider state](README.md#authorized-production-deployment--2-december-2026).
It does not authorize automatic builds, additional retries or a change to
the routine release policy.

A subsequent explicit owner approval on 2 December authorized one further
production attempt for main `98175969`. It succeeded; see the [second release
record](README.md#second-explicitly-authorized-production-release--2-december-2026).
This exception is also consumed. The standing hold remains applicable to
unapproved attempts; no quota bypass, billing changes or automatic builds.

## Repository control

The web application's Vercel configuration disables automatic Git deployments
for all branches, matching the GitHub-first development policy. Preview and
production builds remain explicit, separately approved activities. This is a
versioned intended control; confirm the configured project root and effective
provider behavior before claiming it is enforced. Do not request a build solely
to test this control during the quota hold. Vercel's
[Git configuration documentation](https://vercel.com/docs/project-configuration/git-configuration)
describes branch-specific deployment settings. An ignored build can still
consume quota; do not treat cancellation as a free preview.

## Release checklist

Use applicable application CI and the [shipping procedure](../../agents/playbooks/shipping.md) for revision-bound verification or carefully demonstrated equivalence. Run the required checks, relevant release benchmarks and live acceptance; never waive required checks.
Inspect the public build inventory, asset identity, source rights and
disclosure scope. Record the provider project, target, source SHA,
deployment ID, ready state and alias. Confirm the alias maps to the
intended revision; verify the actual site, relevant HTTP headers and
offline asset response. Record the rollback deployment and any untested
surfaces. Do not enable a server, operational sharing or a new data source
as part of a web-only release. Do not claim operational readiness from
a successful provider build.
