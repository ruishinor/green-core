# Engineering and product qualification register

Baseline observed 2 December 2026: PR #25 merged at
[7d6c9db](https://github.com/ruishinor/green-core/commit/7d6c9db5849c6736a5b4322e4a5ad5c777b5c6df);
[engineering CI](https://github.com/ruishinor/green-core/actions/runs/46781838008)
and [docs CI](https://github.com/ruishinor/green-core/actions/runs/46781837993)
passed. The register records unresolved requirements and optional research, not a declaration
that every future experiment is necessary. GC-Q01–Q06 and GC-Q08–Q09 are optional until a real task justifies the corresponding tool, host or source. Do not treat deferred research as a release gate. Reconcile live state first.
Use the [qualification evidence record](../../agents/templates/qualification-evidence.md)
for actual exercises. Close only with evidence and scope.

| ID | Gap and current boundary | Candidate exercise and acceptance | Decision or prerequisite |
| --- | --- | --- | --- |
| GC-Q01 | Context router gates its own requests; external host context is unobserved | Test a host adapter with allowed and denied paths, direct tool bypass attempts and false acknowledgements; audit actual retrieval | Select host; no claim of universal enforcement |
| GC-Q02 | Static skill pilot only; independent effectiveness unknown | Fresh agent on the same revision, with and without skill; compare missed evidence, owner interventions and incorrect actions | Use [field pilot](../../agents/field-pilot.md); no fabricated independence |
| GC-Q03 | No graph database file is written; encryption unqualified | Disposable encrypted store with test keys; verify denied reads without keys, backup, rotation, recovery and deletion | Only if persistence has demonstrated value; qualify engine and host |
| GC-Q04 | Graph CSV fixtures are synthetic, without real coordinates | Synthetic geometry and provenance test, then source-rights and privacy assessment of any proposed real source | No live resource inventory or operational location data in agent memory |
| GC-Q05 | Local scaffold generates folders/templates and label suggestions | Disposable authorized repository; verify labels and templates, repeated execution and no overwrite of existing work | Remote scope and permissions; no automatic creation on existing repos |
| GC-Q06 | Disabled tooling manifest; no qualified autonomous host | Non-root isolated host, scoped tools, denied egress, secret isolation, resource limits, audit and shutdown tests | Model and provider privacy, cost, access and rollback approval |
| GC-Q07 | Desktop and emulated mobile task flows, including 320 CSS px and keyboard use, validated in #42 | Native zoom, assistive technology and physical-device task completion remain | [46801391644](https://github.com/ruishinor/green-core/actions/runs/46801391644), 45 browser passes; no physical-device claim |
| GC-Q08 | Named `insta-glitch` design source not qualified | Resolve exact upstream identity, revision, rights and relevant component patterns | Do not import an unidentified source |
| GC-Q09 | Python minimum compatibility not yet demonstrated | Run existing graph and context tests on Python 3.10 and current supported runner; verify Node requirements | Use a pinned, qualified setup action or local runtime |
| GC-Q10 | Qualified for the current required-gate arrangement | [46800855763](https://github.com/ruishinor/green-core/actions/runs/46800855763) failed application integration, its application aggregate and required docs job; [46801391644](https://github.com/ruishinor/green-core/actions/runs/46801391644) passed after correction | Active ruleset 28481248 requires strict up-to-date docs; negative and positive hosted evidence observed. No attempted bypass; requalify on gate changes. |
| GC-Q11 | Reference slice: ordered replica writes, terminal recovery ledger, owner membership and revocation, draft recovery, local-only network isolation, private HTTP no-store, invitation renewal and case identity, malformed JSON and signed-out session replay | Shared recovery UI, account proof/lifecycle, account-scoped local storage and real-device exercises remain | [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed at integrated #58; legacy invitation collisions fail migration rather than choosing a role. No real account or mixed-client qualification |
| GC-Q12 | Bounded fixture rights/credit, source parser boundaries, cache repair, independently built A/B worker lifecycle exercised across Chromium and emulated WebKit; mobile Chromium probe releases old clients | Bounded network-denied worker transition now exercised by #62; qualify retention on actual devices and varied persistent/ephemeral profiles, regional source coverage/rights and device lifecycle | [46846817324](https://github.com/ruishinor/green-core/actions/runs/46846817324) failed B offline WebKit readiness; [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed all 48 browser tests but B-before-offline WebKit cache was empty. Later [#62](https://github.com/ruishinor/green-core/pull/62) explicitly denied network map repair; [46852102104](https://github.com/ruishinor/green-core/actions/runs/46852102104) passed 77 integration and 48 browser tests, and [46857127518](https://github.com/ruishinor/green-core/actions/runs/46857127518) passed post-merge. This qualifies the bounded emulated scenario, not universal retention |
| GC-Q13 | Four moderate development-tree audit entries historically observed | Exact lock byte-matched; [PR #26](https://github.com/ruishinor/green-core/pull/26) merged after [normal validation](https://github.com/ruishinor/green-core/actions/runs/46784147615): 50 integration and 27 browser tests, zero audit findings at the tested revision | [Post-merge validation](https://github.com/ruishinor/green-core/actions/runs/46785058490) also passed; independently checked artifact 15558687093 reports zero findings in both audits. Later [46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128) logs confirm zero full-tree findings for tested virtual merge e1cb4ede, exact tree 54b3c735 shared with landed 8738b45; recheck on dependency change and release. Experiment PR #16 closed without merge. |
| GC-Q14 | Production-target web deployment exists; operational readiness not established | Confirm provider source SHA, alias, application smoke, data rights, physical device, shared access and rollback | Preview/reference slice is not an operational release |

## Execution priorities

First address demonstrated product regressions, recovery and access
boundaries. Next qualify existing offline and source contracts and the
dependency candidate. Evaluate optional agent-host and persistent graph
expansion only when a bounded exercise shows value over simpler tools.
Unresolved operational acceptance does not prevent safe documentation or
development work, but cannot be relabelled as release readiness.
