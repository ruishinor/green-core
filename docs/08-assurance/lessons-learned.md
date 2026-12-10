# Transferable engineering lessons

Source: owner-supplied ProgressPal Lessons Learned v1.4, 13 November 2026.
Archive SHA-256:
`e50bcfb88d49792a90a46eed57dfbb359738f4f096a1d6de59d6a4304ac3e702`.
All 21 Markdown file checksums matched the supplied manifest when inspected.
This confirms package integrity, not independent verification of historical
ProgressPal runs. The original package remains with the owner; only
transferable controls are adapted here. No private historical evidence,
local paths or unrelated product data is copied into Green Core.

## Source-to-control mapping

| Source chapter | Lesson retained | Green Core implementation |
| --- | --- | --- |
| 00 and 16 | Source authority, version and supersession; no automatic policy change | Existing knowledge authority, current checkpoint |
| 04 and 05 | Truthful UI labels, user task, observed versus inferred defects | Verify UI skill and design contract |
| 06 and 20 (LL-V4-01 to 05) | Canonical source, full dependency chain, stable IDs, generated assets and all related test oracles | Candidate preflight |
| 07 and 08 | Exact repo/worktree, shell exit checks, narrow staging and recovery before retry | Standing rules and session pickup |
| 09 and 20 (LL-V4-06 to 10) | Relevant test families, asynchronous observable state, preserve behaviour assertions, stop repeated speculative patches | Create test and diagnose bug |
| 10 and 20 (LL-V4-11) | Exact candidate, truthful review, separate merge and provider evidence | Shipping and candidate evidence template |
| 11 | Distinguish read, write, restore, destructive and remote operations | Data contract and qualification register |
| 12 | Separate warm/cold offline and interrupted generation transition | Offline qualification candidate |
| 13 | Stable finding identity, evidence, mechanism, closure and proportional review | Qualification record and retrospective |

Chapters 01 to 03, 14 and 15 concern ProgressPal learning, activities,
reward and search contracts. Do not import them as Green Core requirements.
Chapter 04's exact editorial rules and the ProgressPal release-review
schema are likewise product-specific. Chapters 17 to 19 clarify historical
owner decisions in that product, not Green Core policy. Transfer the
principle, not a historical command, test count or CI mode.

## Concrete lessons from the previous Green Core change

PR #25 had a generated syntax failure at candidate `23da9a0`; a later
candidate `f9578aa` failed spelling checks. The final head `4e5f0e8`
passed and merged. The failures support earlier syntax and whole-document
checks where execution is available; they do not justify a new permanent
full application test for every documentation edit.

The source PR #92 retrospective describes incomplete exporter and test
oracle mapping, then a wider test-source sweep. Its useful intervention
is a single complete affected-contract preflight, not a compulsory extra
full suite. If tests fail repeatedly in the same family, inspect all
affected sources and helpers, including generated assets and workflow
files. A tracked file inventory can be more complete than an archive
that respects export exclusions. Exclude secrets and private records.

## PR #162 corrective iterations (5 December 2026)

Self-review of the shared-content audit PR against the candidate preflight. Four candidates failed or needed correction; three findings share one family (consumers of a changed field-scope contract, `PERSONAL_PLANNING_FIELDS` narrowed to `PERSONAL_ONLY_FIELDS`, GC-ADR-005 A20) and one is a test-fixture defect.

| Candidate | First failure | Demonstrated cause | Procedure gap |
| --- | --- | --- | --- |
| `91d7886` | Component regression probes: `applyOp` read `undefined.some` | `scripts/intake-probes.cjs` stubs `@gc/domain` by name and still named the old export | Preflight step 3 (search every consumer of the old value before the first push) covered `apps/` and `tests/` but not `scripts/`; the probes were not run locally although they need no database |
| `2f9d909` | Shared-map journey, desktop and mobile WebKit, `shared-map.spec.ts:325`: "Delt med …" instead of "3 elementer ikke bekreftet" | **Test fixture.** The app's service worker controls the page in the production preview build. In WebKit, Playwright's `page.route` is not called for a request that a service worker sees ([Playwright issue 1090](https://github.com/microsoft/playwright/issues/1090)), so the push was never intercepted: it completed with 200, the server stored the three copies once, and "Delt med" was the true outcome. The simulated lost answer was never established in WebKit. In Chromium the route was called. | The repository already uses `serviceWorkers: "block"` for every routed spec in `e2e/` (for example `route-planning.spec.ts`, `location-search.spec.ts`); the new e2e-comm journey did not follow that convention, and the failure was classified before it was observed (the correction assumed a resent request) |
| `d402be2` | Same assertion, both WebKit profiles | The speculative correction (drop every push until the retry) could not help: the route handler was never invoked | Speculative patch followed by a full 40-minute cycle, against diagnose-bug ("form competing hypotheses and narrow with observations") |
| `d402be2` review | `saveRecoveryChoice` refused "Din versjon" for a disputed priority or deadline on a group's task | `recovery-choice.ts` still filtered the old list; the browser journey's conflict uses a note | Same consumer gap as `91d7886`; found by the complete inventory the preflight requires after a second failure in a family. Red/green unit test added |

**Evidence for the WebKit cause.** A bounded hosted diagnostic (temporary branch `claude/diag-webkit-route`, run 47550429142, not part of the PR) ran the journey with request logging, service workers allowed and blocked, in desktop and mobile WebKit and desktop Chromium. Allowed: in both WebKit profiles the page saw `POST …/push`, the route handler was never called (`reached false`), the request finished with 200, the server held exactly 3 copies, and the dialog said "Delt med …". Chromium called the handler. Blocked: the handler was called in all three profiles, the server answered (copies applied), the abort reached the page, and the whole journey passed in all three (including the later `**/api/workspaces` and `*.pmtiles` routes, which would have been bypassed in the same way). Product requirements held in every run: one copy per item on the server, no duplicate after retry, truthful confirmation. **Correction:** the journey's two contexts that intercept requests are created with `serviceWorkers: "block"` (Playwright's documented recommendation); the earlier single-loss handler is restored, and an `expect.poll` that the route was actually reached runs before the outcome assertion, so a bypassed simulation now fails with that message instead of a misleading product assertion.

Follow-up work (actionable, not done in PR #162):

1. **Environment parity.** The agent environment cannot download Playwright WebKit or CI artifacts (both blocked by the agent proxy), so WebKit-only failures cannot be reproduced locally or inspected through traces. Either allow those hosts, or add a documented `workflow_dispatch` diagnostic workflow on main that runs one named spec and project with logging, instead of an ad hoc branch.
2. **CI architecture.** In `reference-intake.yml` the communication journeys run after a failed earlier step (`!cancelled()`) without the database bootstrap, so one probe failure also reports a misleading `role "gc_owner" does not exist`. Gate that step on the database step's success.
3. **Fast local preflight.** Add the component probes (`node --test scripts/intake-probes.cjs` with TypeScript 5.8) to the documented local preflight; they run in under a second.
4. **Probe harness coupling.** `intake-probes.cjs` replaces `@gc/domain` with a hand-written stub, so a renamed export breaks it only in CI. Load the real domain package, or assert the stub's keys against the real exports.
5. **Test determinism.** Make the existing `e2e/` convention explicit in the create-test skill or a shared helper: a browser test that routes or aborts the app's own requests blocks service workers for that context and asserts that the route was reached before asserting on the product's reaction. Check the remaining routed specs in `e2e/` (for example `m1-browser-migration.spec.ts`) against it.
6. **Skill effectiveness.** The preflight's consumer search should name `scripts/`, workflow files and test helpers explicitly; diagnose-bug should require an observation that distinguishes the competing hypotheses before a CI-only correction is pushed; create-test should ask for one test per changed rule at each consumer.
7. **Housekeeping.** Delete the inert branch `claude/diag-webkit-route` (it only runs on pushes to itself); the agent could not delete it through the proxy.

## Review perspectives

Use relevant product, engineering, test, security, operations and
adversarial perspectives, with retrospective review when a recurring
failure is evidenced. These are perspectives in a self-review unless
separate people or agents actually participated. Stop when additional
passes produce no material findings. Do not invent independent reviewers,
test results, risk counts or release certificates.

See [candidate preflight](../../agents/playbooks/candidate-preflight.md)
and the [qualification register](qualification-register.md).

## Engineering effectiveness milestone (5 December 2026)

Starting point: the [PR #162 corrective iterations](#pr-162-corrective-iterations-5-december-2026)
and their seven follow-up actions, plus the failed hosted runs of
4–5 December. All seven are addressed below or in
[test execution](test-execution.md). Measurements, the worker decision and the test-family audit
are in [test execution](test-execution.md).

| Recurring failure | Guidance before | Classification | Control now |
| --- | --- | --- | --- |
| Unchanged consumer of a changed contract (PR #162: probe stub in `scripts/`, `recovery-choice.ts`) | Preflight step 3 | Existed, not followed under implementation load; not enforceable. Three fresh agents given only a review task on `91d7886`: with the playbook 2/2 consumers found, without it 1/2 (missed `scripts/`), with playbook and sweep 2/2 | `npm run sweep` (local and CI step summary) lists unchanged users of touched exports; replayed on `91d7886` it lists both |
| Hand-written stub drifts from the real module | None | Missing | Probes load the real `@gc/domain` exports and fail with the missing name |
| WebKit `page.route` bypassed by the service worker | Followed by convention in `e2e/`, unwritten | Unwritten convention, not enforceable | Static check in `npm run probes`; one more routed spec (`source-directory`) now blocks service workers |
| Speculative CI-only correction (`d402be2`) | diagnose-bug: hypotheses narrowed by observation | Existed, ineffective without a cheap way to observe WebKit | `browser-diagnostic` workflow (dispatch) replaces ad hoc branches |
| Misleading second failure (communication journeys after a probe failure, no database) | None | Missing | Communication journeys run in their own job with their own database bootstrap |
| Failure detail only in artifacts the agent cannot download | None | Missing | Step summary per job (failed test, first error, slowest tests) and `github` reporter annotations |
| Superseded PR runs kept running (two 33-minute runs in parallel on 5 December) | None | Missing | `concurrency` cancels a PR's older run |
| Worker count chosen from one or two runs per setting; WebKit at 3 workers then failed intermittently after merge | Benchmark compared time and timeout headroom | Ineffective: too few runs to see a failure in about 1 of 400 test runs | Before changing concurrency, repeat the whole suite per setting with the diagnostic workflow's `workers` input. Mobile WebKit now uses 2 ([comparison](test-execution.md#mobile-webkit-worker-comparison-after-164)) |

Not transferred into new written rules: these controls replace prose.
Remaining limits: the agent environment still cannot download Playwright
WebKit (`cdn.playwright.dev`, `playwright.download.prss.microsoft.com`) or
Actions artifacts (Azure blob storage); the hosted diagnostic workflow and
step summaries are the working route. The three-agent comparison is one
small same-provider sample on one change, not independent qualification
(GC-Q02 stays open).

## Cross-repository recurrence prevention, 5 December 2026

The [upstream audit](../../research/agent-skills-audit.md), [GC-ADR-002](../04-decisions/GC-ADR-002.md) and [historical archive](../../research-archive/agent-skills-2026-12-01/README.md) retain the original source versions and exclusions. This review used the active implementation at Green Core `46d9e1e` and engineering-template `76ded8b` as its baseline. The [template change](https://github.com/ruishinor/engineering-template/pull/2) extends existing instructions and transfers practices in original text.

| Pattern and source | Finding and disposition |
| --- | --- |
| Pstack task routing, pickup and autonomous work | Both projects already route through Resume, Investigate, Implement, Verify and Ship. Green Core retains optional specialist playbooks including `autonomous-run` and `babysit`; the template covers these through Resume, Ship and recurring failure. Live readback exposed a stale checkpoint after #163. Template routing stays lean; project context and permission checks stay with each host. |
| Agent Skills progressive retrieval and Glitch walkthroughs | Format, task descriptions and progressive reading are implemented. Green Core's `code-walk` and trace forensics follow real behaviour; the template covers source walkthroughs in Investigate. The [pilot](../../agents/field-pilot.md#recurrence-prevention-pilot-5-december-2026) observed correct retrieval on two tasks. Router output does not enforce host access. Keep Graph Memory Starter ideas in the synthetic in-memory experiment and keep automated session harvesting and autonomous deployment deferred. |
| Pocock clarification, modelling and implementation | `grill-mission`, `domain-modeling` and `implement-feature` cover acceptance, shared terminology, lifecycles and rights; template Investigate and Implement already cover them. #162's field-scope decision reached the shared contract but missed two enforcement consumers. Keep canonical domain ownership and the real-export probe and advisory sweep rather than add a second schema or another approval stage. The sweep can miss indirect consumers and old values. |
| Pocock feedback, tests and independent review | `create-test`, `diagnose-bug`, `review-checklist`, candidate preflight and field pilot already cover ordinary red/green, applicable test families and evidence limits. The #162 mock reproduced the failure only through the real domain change, and hosted diagnostics proved the lost-response simulation was bypassed. The portable additions address these two mechanisms. Keep meaningful assertions and separate review provenance. |
| Pstack performance and forensics | `perf-issue`, runtime and trace forensics cover comparable workloads and redacted observations. PR #163 measured throughput, exposed a shared-account race and made the gate faster. Run #509 shows the remaining environmental and suite uncertainty. Transfer the measurement and failure-isolation method without Green Core's browser matrix, PWA check or worker count. |
| Owner UX and UI acceptance, with Samvev and ProgressPal language precedents | `verify-ui` and the UI contract already cover actual flows, focus, responsive layout, accessible names, empty/error/recovery and ordinary language. Owner feedback on copy and discoverability needs task walkthroughs and real-device evidence. Preserve advisory editorial checks. Automated screenshots and emulation remain partial evidence; do not add a subjective blocking gate. |
| Data, privacy and recovery, with Samvev, CoRe Awareness and Beredskap101 precedents | The [cross-project assessment](../02-research/cross-project-transfer.md) covers source semantics, positive public inventory, digests, provenance and degraded operation. Retain those checks, shared field access tests and synthetic release rehearsals. Preserve current data, projection and licensing boundaries. Physical devices, recovery in the field and shared release remain qualification items. No sibling source data, product UI or runtime is imported. |
| Shipping, current checks and rollback, with ProgressPal | ProgressPal `0e8ab4c` provides a working exact-tree certificate and evidence-verification model. Its existing rules are project-specific and the separate Plan and Final elections can disagree if evidence availability changes between jobs. A fresh failed required check takes precedence. Green Core's Ship rules already preserve required checks, live acceptance and rollback. Keep fresh post-merge validation after the observed same-tree failure; do not import certificate machinery or proprietary code. |

The changes primarily improve time to first useful evidence. No longitudinal reduction in recurrence, owner interventions or escape rate has been measured. The independent replay, revised test and run timings are bounded observations. The architecture, UI and release controls above retain their existing acceptance boundaries.

## Interrupted virtual-world research (8 December 2026)

[Research intake](../02-research/virtual-world-intake-2026-12-08.md). A broad external research and implementation assignment exhausted its allowance before delivery; the initial project sync preceded the new working directory. Preserve substantive intermediate findings and generated files in an accessible artifact at each bounded stage, before allocating more work. Record provenance, scope, raw outputs and unresolved evidence; do not represent transcript recovery as an original filesystem export or successful test. Choose a decision-relevant next experiment rather than repeating the broad programme. This is a resource and recovery lesson, not an additional engineering ritual or release gate.

## Expiring UI notice oracles under contended browser execution (8 December 2026)

GC-PROD-11: distinguish the UI timer's time origin from the time at which a test starts waiting. A sequence of valid asynchronous focus and announcement checks can consume the notice lifetime before a subsequent elapsed-time assertion begins. Inspect actual failure traces and sampled DOM before classifying an absent notice as a runtime defect. Preserve a real-input journey; qualify time-dependent behavior with a controlled browser clock before the interaction and a complementary unpaused expiry/recovery case. Match the failing browser and worker count, retain accessibility and durable recovery assertions, and do not conceal scheduling sensitivity with retries or longer waits. The historical traces support this classification; they do not instrument the exact timer origin in every failure. See [test execution](test-execution.md) and [qualification register](qualification-register.md). This is a test-design lesson within existing procedures, not a new release gate.

## Hosted CI jobs that never start (10 December 2026)

Owner experience, 10 December 2026: about 19 of 20 recurring GitHub Actions failures in this project were caused by the repository being private and the account's Actions usage limit being exhausted. Making the repository public fixed that (public repositories use standard GitHub-hosted runners without consuming the private-repository allowance). Recognize the pattern before diagnosing anything else: every job fails within seconds with zero steps and no logs (logs may return BlobNotFound). Read the check-run annotation (`gh api repos/{owner}/{repo}/check-runs/{id}/annotations`); it names a payment or spending-limit block. Do not retry, patch tests or change workflows for this; report it once to the owner. Changing visibility, budgets or payment is an owner decision; agents only record and verify it. See the [runbook](../06-handbook/disposable-validation.md#recovery-order).
