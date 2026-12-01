# Current checkpoint — GC-M1 local integrity and engineering execution

Observed 2026-12-02 (Norway local date). Verified main at time of this record: `3ffd40c0ebd39d48020be911e815cd0d1fa84d46`. This is an observed revision, not a claim that this document records its own commit or that remote state has not changed. Reconcile live refs before resuming.

## Verified landed work

- Previous application-bearing main: `6d97563fc5c93deed05ff608f22845e7c1963d24`; post-merge [reference validation 46760505849](https://github.com/ruishinor/green-core/actions/runs/46760505849) succeeded.
- [PR #18](https://github.com/ruishinor/green-core/pull/18) merged at `caae45f9462b98ac698ec2ab6d4edb1e10f37275`; candidate [46766737033](https://github.com/ruishinor/green-core/actions/runs/46766737033) and post-merge [46766857117](https://github.com/ruishinor/green-core/actions/runs/46766857117) passed docs CI.
- [PR #19](https://github.com/ruishinor/green-core/pull/19) merged at the observed main above; candidate [46767088761](https://github.com/ruishinor/green-core/actions/runs/46767088761) and post-merge [46767159164](https://github.com/ruishinor/green-core/actions/runs/46767159164) passed docs CI. These PRs changed engineering knowledge, tests and research, not application runtime.
- Twelve canonical skills, deterministic context planner, disabled runtime manifest and synthetic graph are present. Do not treat archive reports claiming PRs #21–24 merged as evidence.

## Candidate reconciliation

| PR | Candidate head | Observed validation / disposition |
| --- | --- | --- |
| [12](https://github.com/ruishinor/green-core/pull/12) | 135a5ae0319d8e4c7f5da0dc2f9d683acef836d3 | Ready; main incorporated by non-force merge commit; docs 46768484891 success; application 46768484853 in progress at observation. |
| [13](https://github.com/ruishinor/green-core/pull/13) | 473f4b33fd410804140135262f16630ac6233e92 | Draft, stacked on 12; docs 46768792613 success; application 46768792509 in progress. |
| [14](https://github.com/ruishinor/green-core/pull/14) | 7b48216d58193f19e5d16b8106ad3a18989117ed | Draft, stacked on 13; docs 46768810605 success; application 46768810740 in progress. |
| [15](https://github.com/ruishinor/green-core/pull/15) | 381625e2d39ebc3d75fc6ecb46430100701ce151 | Draft; original docs 46761223245 and application 46761223107 passed; reconcile latest main and validate before merge. |
| [16](https://github.com/ruishinor/green-core/pull/16) | 8c621679c49e70950bc934d18beac12259a30cbd | Experiment only; never merge workflow. Revised experiment 46768683633 in progress; docs 46768683645 success. |
| [17](https://github.com/ruishinor/green-core/pull/17) | aed2c80aa02ab035e6782801aec4e7a5e104d6cc | Draft; original docs 46761709191 and application 46761709451 passed; reconcile latest main and validate before merge. |

PRs 12–14 preserved original feature files and Git ancestry; the integration delta was only engineering-layer changes. Recheck actual run results, then merge in order and retarget/reconcile downstream candidates. No merge of these six was confirmed at this observation.

## Dependency experiment

[Failed run 46761537849](https://github.com/ruishinor/green-core/actions/runs/46761537849), job 143051125800: 15 browser tests passed, production audit zero findings, full-tree audit failed moderate gate. Downloaded artifact 15547988643 matched SHA-256 `70449d0f162198cb3698df8f1f567e3f517e2ea93e5d95801dcb693fc1e5db26`. Manifest requested glob 14.0.3/minimatch 11.0.8; lock retained glob 11.1.0/minimatch 10.2.6. Four moderate entries remained. Revised experimental workflow targets lock refresh and asserts intended versions before expensive testing; no normal manifest/lock change yet. Inspect actual result and independently qualify any extracted changes.

## Governance and acceptance

Active ruleset [28481248](https://github.com/ruishinor/green-core/rules/28481248) requires PRs, strict up-to-date docs check, thread resolution and prohibits deletion/non-fast-forward on default branch. Application validation is not a required ruleset status; manually require actual successful application CI before app merges. Classic branch protection detail returned 403. No changes to protections. No production deployment or operational data authorized. Physical-device, shared replica, identity/revocation, offline/source and release acceptance remain open.

## Engineering work packages

- E01 reconciliation: live refs and durable candidate snapshot; recheck after integration.
- E02 skill discovery: implemented; ordinary-task selection observed in this session, not independent agent evaluation.
- E03 upstream assets: selective prior adaptation retained; no new upstream imports.
- E04 pilot: resume-project, review-checklist and diagnose-bug applied to live branch reconciliation and artifact-backed dependency diagnosis; no comparative productivity claim.
- E05 fresh-agent evaluation: deterministic procedure in agents/README.md; independent agent test remains outstanding.
- E06 recurring errors: version assertion in experimental branch prevents testing the wrong dependency; revision-bound checkpoint distinguishes historical evidence from live status.
- E07 governance: ruleset retrieved; application check not enforced by ruleset; administrative change not performed.
- E08 synthetic graph: existing tests and isolated experiment retained; no demonstrated advantage over Markdown retrieval.
- E09 runtime: manifest disabled; no independently qualified unattended runtime, host permissions, cost/privacy approval or operational AI.

## Earlier validated milestones (historical)

- GC-M0-R: [PR #7](https://github.com/ruishinor/green-core/pull/7) merged at a8bdb2b6; exact head d9b63b4 passed [reference intake](https://github.com/ruishinor/green-core/actions/runs/46744095280) and [docs CI](https://github.com/ruishinor/green-core/actions/runs/46744095366). Research reference slice is a development baseline, not a product release or acceptance of all research decisions.
- GC-M1: [PR #8](https://github.com/ruishinor/green-core/pull/8) merged at 376da79a; exact head fa05d458 passed [reference intake](https://github.com/ruishinor/green-core/actions/runs/46744799066) (7 probes, 41 integration tests, 12 browser tests, build and audit gates) and [docs CI](https://github.com/ruishinor/green-core/actions/runs/46744799070). Original tested base and merged #7 had zero file differences. Repeated local delete is idempotent, with undo regression coverage. This was an earlier checkpoint; see later revision-bound evidence above.
- Audit evidence: artifact 15538714340, SHA-256 197709d52e6fdea9ad05b047821b812447b55fbd76b01ff5ebc1357d2aa7e2bb independently matched; production audit 0 findings; full tree 4 moderate package entries, 0 high/critical. Dev-only vite-plugin-pwa -> workbox-build -> glob -> minimatch; three underlying advisories GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4. Do not force downgrade; qualify a compatible correction before external release.
- Research provenance and archived originals: [intake record](../02-research/intake-2026-12-01.md). Source fixture integrity established; external redistribution/attribution visibility and physical-device behaviour remain to qualify.
