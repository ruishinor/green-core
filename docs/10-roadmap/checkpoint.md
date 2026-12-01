# Current checkpoint — GC-M1 local integrity and engineering execution

Observed 2026-12-02 (Norway local date). Verified application-bearing main at time of this record: `da423e3fa16b1ae7c9f41a1b39d2230481084f24`. This is an observed revision, not a claim that this document records its own commit or that remote state has not changed. Reconcile live refs before resuming.

## Verified landed work

- Previous application-bearing main: `6d97563fc5c93deed05ff608f22845e7c1963d24`; post-merge [reference validation 46760505849](https://github.com/ruishinor/green-core/actions/runs/46760505849) succeeded.
- [PR #18](https://github.com/ruishinor/green-core/pull/18) merged at `caae45f9462b98ac698ec2ab6d4edb1e10f37275`; candidate [46766737033](https://github.com/ruishinor/green-core/actions/runs/46766737033) and post-merge [46766857117](https://github.com/ruishinor/green-core/actions/runs/46766857117) passed docs CI.
- [PR #19](https://github.com/ruishinor/green-core/pull/19) merged at `3ffd40c0ebd39d48020be911e815cd0d1fa84d46`; candidate [46767088761](https://github.com/ruishinor/green-core/actions/runs/46767088761) and post-merge [46767159164](https://github.com/ruishinor/green-core/actions/runs/46767159164) passed docs CI. These PRs changed engineering knowledge, tests and research, not application runtime.
- Twelve canonical skills, deterministic context planner, disabled runtime manifest and synthetic graph are present. Do not treat archive reports claiming PRs #21–24 merged as evidence.

## Candidate reconciliation

| PR | Candidate head | Observed validation / disposition |
| --- | --- | --- |
| [12](https://github.com/ruishinor/green-core/pull/12) | 135a5ae0319d8e4c7f5da0dc2f9d683acef836d3 | Merged 778a112e6e34f0c408687bc865c9a6e1cfe45df4; application 46768484853 (46 integration, 18 browser) and post-merge 46769411164 succeeded; docs 46769411170 succeeded. |
| [13](https://github.com/ruishinor/green-core/pull/13) | 1a0d2af0a2a67b6dacfeccb12bbc5ae798756a72 | Merged ab049c159849925007aaa51b773d2a2fead09cdf; equivalent candidate 46768792509 (47 integration, 21 browser) and final candidate 46769482998 succeeded; post-merge docs 46769799877 succeeded; application 46769800015 succeeded. |
| [14](https://github.com/ruishinor/green-core/pull/14) | de2e6e787e4594f1ad6550a56378c367c2143902 | Merged c3942f0cb6c850168478e9df9e2ca5fe368cc328; equivalent candidate 46768810740 (47 integration, 24 browser) and final candidate 46769860562 succeeded; post-merge docs 46769928808 succeeded; application 46769928844 succeeded. |
| [15](https://github.com/ruishinor/green-core/pull/15) | 8abc1c3f038aaedaf49d09fbab0a51d5b8cc9427 | Merged a043d35b87b5f7ca2e69535aa0062e7be356f0ec; integrated app 46769999592 passed; subsequent reconciliation changed only engineering docs/test files; fresh docs 46770894404 passed; post-merge docs 46770993725 passed; application 46770993785 pending at observation. |
| [16](https://github.com/ruishinor/green-core/pull/16) | 8c621679c49e70950bc934d18beac12259a30cbd | Draft experiment only; never merge workflow. Revised run 46768683633 pending; version assertion, installation, probes, typecheck, integration and build steps succeeded; browser and audit qualification outstanding. |
| [17](https://github.com/ruishinor/green-core/pull/17) | 399ee17f4e551f45759eb952ecd1fefdda1d8061 | Merged da423e3fa16b1ae7c9f41a1b39d2230481084f24; combined app 46770078871 passed; subsequent reconciliation changed only engineering docs/test files; docs 46771034817 passed; post-merge application 46771099456 and docs 46771099530 pending at observation. |

PRs 12–14 preserved feature patches and ancestry. For 13 and 14, verified identical trees to successful candidates before integration; exact final candidate application runs subsequently passed. Artifact 15552365325 matched SHA-256 `319787f2d07aea686c87829bd614c06fbe1393f418ddd5c21919569b055ff5a9`; actual tested virtual merge, earlier head and merged #14 share Git tree `47899b54f4852ac6125df28c7cde00189f99e0a8`. Four moderate development-tree audit entries remained. Mobile Chromium benchmark image shows a large white region obscuring the map editor; cause unqualified. This is a visual follow-up, not proof of a functional defect or physical-device acceptance. Dedicated Plan/Brief visual acceptance remains open.

PR #20 merged at 88adef27f650b259cd14bec2b039622d7634444b; initial six deterministic tool tests passed in 46769146292; candidate docs 46770771276 and post-merge docs 46770825005 passed. All five non-experimental app candidates are merged. The only original open candidate is experimental #16; do not merge it. Recheck live refs, merge eligible work through existing protections, and refresh this snapshot when material state changes. No deployment.

## Dependency experiment

[Failed run 46761537849](https://github.com/ruishinor/green-core/actions/runs/46761537849), job 143051125800: 15 browser tests passed, production audit zero findings, full-tree audit failed moderate gate. Downloaded artifact 15547988643 matched SHA-256 `70449d0f162198cb3698df8f1f567e3f517e2ea93e5d95801dcb693fc1e5db26`. Manifest requested glob 14.0.3/minimatch 11.0.8; lock retained glob 11.1.0/minimatch 10.2.6. Four moderate entries remained. Revised experimental workflow targets lock refresh and asserts intended versions before expensive testing; no normal manifest/lock change yet. Inspect actual result and independently qualify any extracted changes.

## Governance and acceptance

Active ruleset [28481248](https://github.com/ruishinor/green-core/rules/28481248) requires PRs, strict up-to-date docs check, thread resolution and prohibits deletion/non-fast-forward on default branch. Application validation is not a required ruleset status; manually require actual successful application CI before app merges. Classic branch protection detail returned 403. No changes to protections. No production deployment or operational data authorized. Physical-device, shared replica, identity/revocation, offline/source and release acceptance remain open.

## Engineering work packages

- E01 reconciliation: live refs and durable candidate snapshot; recheck after integration.
- E02 skill discovery: implemented; ordinary-task selection observed in this session, not independent agent evaluation.
- E03 upstream assets: selective prior adaptation retained; no new upstream imports.
- E04 pilot: resume-project, review-checklist and diagnose-bug applied to live branch reconciliation and artifact-backed dependency diagnosis; no comparative productivity claim.
- E05 fresh-agent evaluation: deterministic procedure in agents/README.md and CLI contract tests (six passed in 46769146292); independent agent test remains outstanding.
- E06 recurring errors: version assertion in experimental branch prevents testing the wrong dependency; revision-bound checkpoint distinguishes historical evidence from live status.
- E07 governance: ruleset retrieved; application check not enforced by ruleset; administrative change not performed.
- E08 synthetic graph: existing isolated SQLite experiment (five fictitious nodes, three edges; one-hop query) retained; no measured advantage over direct JSON/Markdown retrieval; no expansion justified.
- E09 runtime: manifest disabled; no independently qualified unattended runtime, host permissions, cost/privacy approval or operational AI.

## Earlier validated milestones (historical)

- GC-M0-R: [PR #7](https://github.com/ruishinor/green-core/pull/7) merged at a8bdb2b6; exact head d9b63b4 passed [reference intake](https://github.com/ruishinor/green-core/actions/runs/46744095280) and [docs CI](https://github.com/ruishinor/green-core/actions/runs/46744095366). Research reference slice is a development baseline, not a product release or acceptance of all research decisions.
- GC-M1: [PR #8](https://github.com/ruishinor/green-core/pull/8) merged at 376da79a; exact head fa05d458 passed [reference intake](https://github.com/ruishinor/green-core/actions/runs/46744799066) (7 probes, 41 integration tests, 12 browser tests, build and audit gates) and [docs CI](https://github.com/ruishinor/green-core/actions/runs/46744799070). Original tested base and merged #7 had zero file differences. Repeated local delete is idempotent, with undo regression coverage. This was an earlier checkpoint; see later revision-bound evidence above.
- Audit evidence: artifact 15538714340, SHA-256 197709d52e6fdea9ad05b047821b812447b55fbd76b01ff5ebc1357d2aa7e2bb independently matched; production audit 0 findings; full tree 4 moderate package entries, 0 high/critical. Dev-only vite-plugin-pwa -> workbox-build -> glob -> minimatch; three underlying advisories GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4. Do not force downgrade; qualify a compatible correction before external release.
- Research provenance and archived originals: [intake record](../02-research/intake-2026-12-01.md). Source fixture integrity established; external redistribution/attribution visibility and physical-device behaviour remain to qualify.
