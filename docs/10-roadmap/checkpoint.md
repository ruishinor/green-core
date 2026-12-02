# Current checkpoint — GC-M1 local integrity and engineering execution

Observed 2026-12-02 (Norway local date). Verified canonical main before this documentation candidate: `d1b814e3b964192b81d42a8b71b93f34e5fc1d11`; PRs #28 and #29 merged. Reconcile live refs before resuming. This record does not claim to describe its own commit.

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
| [15](https://github.com/ruishinor/green-core/pull/15) | 8abc1c3f038aaedaf49d09fbab0a51d5b8cc9427 | Merged a043d35b87b5f7ca2e69535aa0062e7be356f0ec; integrated app 46769999592 passed; subsequent reconciliation changed only engineering docs/test files; fresh docs 46770894404 passed; post-merge docs 46770993725 passed; application 46770993785 succeeded. |
| [16](https://github.com/ruishinor/green-core/pull/16) | 1b54eaf3d7410049d018e13db39e9c00acb3e2b0 | Closed without merge; superseded by ordinary lock correction #26. Run 46768683633 failed moderate gate; experiment 46773646129 succeeded. |
| [17](https://github.com/ruishinor/green-core/pull/17) | 399ee17f4e551f45759eb952ecd1fefdda1d8061 | Merged da423e3fa16b1ae7c9f41a1b39d2230481084f24; combined app 46770078871 passed; subsequent reconciliation changed only engineering docs/test files; docs 46771034817 passed; post-merge application 46771099456 and docs 46771099530 succeeded. |

PRs 12–14 preserved feature patches and ancestry. For 13 and 14, verified identical trees to successful candidates before integration; exact final candidate application runs subsequently passed. Artifact 15552365325 matched SHA-256 `319787f2d07aea686c87829bd614c06fbe1393f418ddd5c21919569b055ff5a9`; actual tested virtual merge, earlier head and merged #14 share Git tree `47899b54f4852ac6125df28c7cde00189f99e0a8`. Four moderate development-tree audit entries remained. Mobile Chromium benchmark image shows a large white region obscuring the map editor; cause unqualified. This is a visual follow-up, not proof of a functional defect or physical-device acceptance. Dedicated Plan/Brief screenshots subsequently retrieved and inspected for PR #22; comprehensive visual acceptance remains open.

PR #20 merged at 88adef27f650b259cd14bec2b039622d7634444b; initial six deterministic tool tests passed in 46769146292; candidate docs 46770771276 and post-merge docs 46770825005 passed. All five original non-experimental app candidates are merged. PR #21 merged at `06cda8c4a77c20671a0bc4fc1805f45f18d9df3d` (checkpoint only); post-merge docs 46771276221 passed. The original experimental candidate #16 was later closed without merge; #26 is the normal dependency correction. New candidates below. Recheck live refs and exact outcomes before integrating. No operational release established.

## Current continuation candidates

- [PR #22](https://github.com/ruishinor/green-core/pull/22), head `c10259f89d1b0ff75f4fa56b98f5265af92463bd`: map inert outside Map view, focus exclusion/restoration browser assertions, Plan/editor/Brief screenshot capture. Application 46772511022 and docs 46772511066 passed. Artifact 15551194501 SHA-256 independently matched `7766e708e43c296a6c7002e7caea0556ad0da80129179dd6b56f6436ac00f654`; 24 browser tests passed. Merged `20978a0b68e70a60c309888a2db33b88b2c610b0`; tested virtual merge and canonical merge share tree `500a6fd9dba7238851ef225c1afb1c092ea6b96c`; post-merge docs 46773544496 passed. Nine perspective screenshots inspected; not physical-device acceptance.
- [PR #23](https://github.com/ruishinor/green-core/pull/23), original head `f8ad22d7abe8abb9bfc77d2cb8ded8fc43766859`: failed geometry creation retains finished payload in memory for retry/discard; blocks new drawing, perspective and archive actions while pending. Application 46772800134 and docs 46772800358 passed on original base. Reconciled with merged #22 at `84551814aba6e17b585abed78b26e5f04e55774c`, preserving both patches; combined application validation must succeed before merge. Not durable across reload. Reconciled again at `6e3176a19a0364d13d31aa171cacd2df9cf211da`; application 46783271915, docs 46783271971 and engineering 46783271911 succeeded. Merged at `0fddb5acdfdd5e72fa560635b0b3c9f1f161fb54`; merged tree matches tested candidate head. Post-merge application validation 46784079996, docs 46784079952 and engineering 46784079953 succeeded.
- PR #24 merged at `46c9bd88622b5290c57c3b06730f4e9a5d4dce27`; docs 46785256560 and engineering 46785256558 passed.
- Retrieved integrated artifact 15552517189 from run 46771099456. SHA-256 independently matched `6a1dc1237fb1735f73e36a21cc3c8b977f81e19c6f4c58e0439be3d66aaad44c`; revision file confirms `da423e3f`. Six integration test files, 50 tests passed; 24 browser tests passed across three profiles. Production audit zero entries; full-tree audit four moderate entries (glob, minimatch, workbox-build, vite-plugin-pwa). Inspect latest experiment separately.
- Inspected actual benchmark screenshots: mobile Chromium white obstruction persists when editor open; offline map not similarly obscured; WebKit editor does not show same white region. Root cause unknown. Need DOM/layout and focus/compositing evidence before a corrective CSS change. #22 adds perspective screenshots; no physical-device qualification.
- Archive recovery documentation updated on this candidate to distinguish the implemented interface from excluded browser-local drafts and unqualified shared/device recovery. Remaining product gates: identity/revocation and replica causality, offline/source rights and visibility, mobile visual and physical-device acceptance, integrated release qualification. Existing app is a reference slice, not an authorised pilot.

## Dependency experiment

[Failed run 46761537849](https://github.com/ruishinor/green-core/actions/runs/46761537849), job 143051125800: 15 browser tests passed, production audit zero findings, full-tree audit failed moderate gate. Downloaded artifact 15547988643 matched SHA-256 `70449d0f162198cb3698df8f1f567e3f517e2ea93e5d95801dcb693fc1e5db26`. Manifest requested glob 14.0.3/minimatch 11.0.8; lock retained glob 11.1.0/minimatch 10.2.6. Four moderate entries remained. Revised experimental workflow targets lock refresh and asserts intended versions before expensive testing; at that experimental stage no normal manifest/lock change had been made. Run 46768683633 completed: intended glob 14.0.3 and minimatch 11.0.8 actually resolved, 15 browser tests passed, production audit zero, full audit failed with three moderate entries from new glob advisory GHSA-qxr8-q827-836c. Artifact 15553667281 SHA-256 matched `ab38b63127f66c0aed36e447a89327268dece16b3bce8fb5e34361d789fc2692`. New isolated head `1b54eaf3d7410049d018e13db39e9c00acb3e2b0` qualifies glob 14.0.6 against integrated #22 base; run 46773646129 succeeded. The normal manifest and lock subsequently passed validation in PR #26.

## Governance and acceptance

Active ruleset [28481248](https://github.com/ruishinor/green-core/rules/28481248) requires PRs, strict up-to-date docs check, thread resolution and prohibits deletion/non-fast-forward on default branch. Application validation is not a required ruleset status; manually require actual successful application CI before app merges. Classic branch protection detail returned 403. No changes to protections. No operational data authorized; web deployment metadata is separate from operational acceptance. Physical-device, shared replica, identity/revocation, offline/source and release acceptance remain open.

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

## Engineering reconciliation and outstanding qualification

PR #25 merged at `7d6c9db5849c6736a5b4322e4a5ad5c777b5c6df`.
[Engineering validation 46781838008](https://github.com/ruishinor/green-core/actions/runs/46781838008)
and [docs validation 46781837993](https://github.com/ruishinor/green-core/actions/runs/46781837993)
passed after merge. Twelve skills, 22 playbooks, synthetic CSV graph and
context router were verified present. The owner-supplied ProgressPal
lessons are adapted in the [transfer record](../08-assurance/lessons-learned.md).
See the [qualification register](../08-assurance/qualification-register.md)
for open acceptance and the [operations record](../09-operations/README.md)
for observed provider state. Do not infer operational readiness.

The isolated dependency qualification artifact 15554675054 was downloaded
and independently matched SHA-256
`c6852ba9177309a5dc5fe0d69e39e7d10076abedbeac51df1da0cbfb48de1b7b`.
The experimental manifest and lock Git blobs were reconstructed exactly
and proposed in [PR #26](https://github.com/ruishinor/green-core/pull/26).
The artifact reports 50 integration tests, 24 emulated browser tests,
and zero findings in production and full-tree audits for that experiment.
The combined candidate `3322627e5ee471ef7f4a846dc0f5f61fc87c88c6` passed application validation 46784147615 (50 integration and 27 browser tests, zero full-tree audit findings), documentation 46784147535 and engineering 46784147605. PR #26 merged at `7cfac4c35d5e84794a550463d3612f5160c33cdb`; the merged tree matches the tested head. The experimental workflow is superseded, not merged. Post-merge application validation 46785058490 passed; see the continuation evidence below.

## Latest continuation evidence

- The [post-merge application run 46785058490](https://github.com/ruishinor/green-core/actions/runs/46785058490)
  at `7cfac4c35d5e84794a550463d3612f5160c33cdb` passed.
  Downloaded artifact 15558687093 independently matched SHA-256
  `8b8b5bc7c037e2d1b225befc9ca0d72403c55f37d4c3c2bbfb172d17bfe53baf`.
  Seven component probes, 50 integration tests and 27 browser tests passed.
  Both dependency audit reports contained zero findings. The later main
  revision changed only engineering guidance and documentation; the
  application tree is unchanged. The ordinary audit severity threshold
  remains high; inspect actual reports rather than infer zero findings
  from a passing job. GC-Q13 is qualified at this revision, not forever.
- PR #16 is closed without merge; #26 superseded it. No experimental
  workflow is in main. The earlier engineering run 46783639059 failed
  document spelling validation, not the Python or Node checks. Current
  canonical engineering run 46785256558 passed all steps.
- Vercel alias `green-core-web.vercel.app` still points to READY
  production-target deployment `dpl_VSKZ5VrBd65vknYWmknUV5Kcdenp`,
  source `7d6c9db5849c6736a5b4322e4a5ad5c777b5c6df`.
  This is provider metadata, not a runtime smoke test. No promotion or
  protection change was performed. Do not create a share link or expose
  private data merely to establish a smoke test.

### Integrated and active candidates at observation

- [PR #27](https://github.com/ruishinor/green-core/pull/27)
  at `d0946ce37baaa65d73e330757239eddd49a96ae7` separates local data
  loading from map startup; gates capture and export on successful reads,
  preserves list and plan use without a map, and handles cache and
  persistence denial. Application 46785667568, docs 46785667699 and
  engineering 46785667734 passed. Independently checked artifact
  15560091619, SHA-256
  `392ebd8b98764bdc716cc75ec5f9cf90237d49bf1e71640420dc640b6b96d986`:
  50 integration and 33 browser tests, including six new failure
  scenarios; both audits zero. Merged `26600bbf5e965dd4f24aed01512dd12e8cb2e727`;
  tested virtual merge and canonical merge share tree
  `31f9d98f5eec990abfcdf01ec676853661d97669`. Post-merge docs 46786683183
  and engineering 46786683051 passed; application 46786682926 passed.
- [PR #28](https://github.com/ruishinor/green-core/pull/28)
  original `a93c89f2d946ca4ac6a1e573ff086e70f72b5bc8` validates
  operation results and full pull pages before applying them.
  Application 46785886825, docs 46785886809 and engineering 46785886798
  passed. Artifact 15559421661 digest independently matched
  `f8e76e1ee6317c2b62ad9e9ad10082c9cb8c1c1ee334d36327d8cee3c27b8936`:
  52 integration and 27 browser tests; both audits zero.
- [PR #29](https://github.com/ruishinor/green-core/pull/29)
  original `2c626244368b725068624aa8a7161aa518867a6d` adds focused and
  blurred editor screenshots, viewport, layout and hit-test evidence.
  Application 46786167332, docs 46786167254 and engineering 46786167255
  passed. Artifact 15559352541 digest independently matched
  `b2c69926cfc00ccc1242277162ec14543b60859ca39765dc862bad078f719f9a`.
  Mobile Chromium obstruction persists after blur; all three sampled
  upper map points hit the canvas, with unchanged viewport dimensions.
  No cause established. A non-interactive overlay or canvas rendering
  remains possible. No style correction attempted.
- Combined #28 with #29 and merged #27 at
  `a1915510b8804fdc66e208514aea91d979dec062`, preserving both original
  candidate commits and main ancestry. Added canvas capture, paint
  candidate inspection and editor-hidden comparison. Self-review
  corrected hidden editor restoration and bounded the optional canvas
  capture at `870846ab51944cfd2058cede2486ca330c7f4a45`. Combined application 46787168702 and
  engineering 46787168776 and docs 46787168768 passed.
  Both PRs merged at `d1b814e3b964192b81d42a8b71b93f34e5fc1d11`;
  GitHub confirms #29 merged without a separate merge. The candidate,
  virtual merge and canonical merge share tree
  `bbd72de10a88d7aa11ab090062aa419c5b3c6943`. Post-merge docs
  46788648419 and engineering 46788648366 passed; application
  46788648333 was running at observation. Combined artifact metadata
  lists 15558489723; its contents have not yet been inspected in this
  continuation.

PR #31 at `ba2d6a69e15691d96b5bcae2b270adef911788e3` passed application
46787380699, docs 46787380678 and engineering 46787380690 on its
original base. It adds a public build inventory, map digest gate,
source parser boundary tests and release policy. PR #30 at
`acb81fa3b7c574ad0f45cda2504a8111716f8dfe` passed docs 46787295711
and engineering 46787295974. Both candidates have disjoint changes
from each other and merged #28. Preserve their ancestry and require
fresh combined validation. Vercel status reported deployment rate
limiting; no provider build or promotion requested by this session.
Existing release and quota restrictions remain in effect.

Further work: inspect editor diagnostics; address other local mutation
failure paths (task creation acknowledgement, style, delete and undo);
qualify same-account replicas without losing ordered offline edits,
rejected-operation recovery, membership and revocation, offline update
and source integrity, and device acceptance. Existing actor-based
conflict detection does not distinguish devices using the same account.
Do not change that rule without qualifying ordered local edits and
concurrent replica behaviour together. Independent agent and host
qualification remain open; no operational release authorized.

## Consolidation baseline

On 2 December 2026, PR #31 merged at
`a66f68794d6b465fb8a178b37ce548de08f21dca`; its tree matches the
validated candidate `fd1b511a7413f634c4fa157bc6a8e66414af9170`.
Application 46788883281, engineering 46788883286 and docs 46788883231
passed. The integrated #28/#29 post-merge application 46788648333 passed.
PR #30's material documentation was incorporated into #31; live
reconciliation found no remaining open PR before this consolidation.

Owner approved a smaller active workflow and proportional testing:
ordinary Resume, Investigate, Implement, Verify and Ship entry points;
optional specialist tools, advisory editorial checks, targeted graph and
performance runs, scoped application validation and demonstrable revision
equivalence. No application runtime or data-store replacement. The
existing performance and diagnostic code remains available for explicit
runs. The mobile obstruction still needs a demonstrated correction.

The required `docs` status remains the merge control. It now depends on
both scope-aware reusable application and engineering workflows so moving
checks out of the documentation script does not silently drop prior
required coverage. Direct workflow dispatch remains available. The
application scope and gate shell branches were exercised against a
synthetic Git history and success, skip, failure and cancellation states.
Hosted workflow execution is a separate check. No ruleset change.

## Reconciled continuation — 2 December 2026

- PR #32 merged at `09547d029a516784ad06c8d0ddef678195f53fd1`.
  PR #33 closed without merge; its local mutation work was integrated by
  [PR #34](https://github.com/ruishinor/green-core/pull/34) at
  `00d1a4af5e05a3dc336d7cc203c69a6f5502197c`.
  Post-merge [46794215964](https://github.com/ruishinor/green-core/actions/runs/46794215964)
  passed. Artifact 15563052158 was digest-verified in the preceding
  continuation (54 integration, 33 browser tests, both audits zero).
  The prior white obstruction is absent in the sampled mobile browser
  screenshots; device acceptance remains open.
- [PR #35](https://github.com/ruishinor/green-core/pull/35) and
  [PR #36](https://github.com/ruishinor/green-core/pull/36) merged at
  `a28c20087d1c17e9a185087eea016f1d8e7f6d77`.
  [46796360935](https://github.com/ruishinor/green-core/actions/runs/46796360935)
  passed all five jobs; artifact 15564870314 was digest-verified in the
  preceding continuation (57 integration, 36 browser tests, both audits
  zero). Tested virtual merge and landed tree match exactly.
- [PR #37](https://github.com/ruishinor/green-core/pull/37) merged at
  `716c27a25fad3a4fbf2dd65c479b90fd19f84251`.
  [46797397594](https://github.com/ruishinor/green-core/actions/runs/46797397594)
  passed all five jobs. Tested virtual merge and landed tree match.
  The synthetic server test checks sequential role downgrade and removal
  with an existing authenticated session. No in-flight revocation or local
  cache erasure qualification. The non-required Vercel rate-limit status
  is separate from the successful required GitHub checks. Post-merge
  [46798225279](https://github.com/ruishinor/green-core/actions/runs/46798225279)
  was running at observation.
- Remaining: same-account replica causality (do not replace ordered-edit
  semantics without a compatible protocol), interrupted offline generation
  changes, source rights, physical-device acceptance and release review.
  No deployment requested; quota hold remains in force.


## Continuation reconciliation — 2 December 2026

- PR #38 was already merged at `7c52e75add67597b4973bf8ff63d0eca5ab964d7` when this continuation began; its post-merge [run 46799470803](https://github.com/ruishinor/green-core/actions/runs/46799470803) completed successfully.
- [PR #40](https://github.com/ruishinor/green-core/pull/40) passed all five GitHub jobs in [46800175133](https://github.com/ruishinor/green-core/actions/runs/46800175133) at `71bf933e0803f54b09889070b535dda69b474b35`; merged `e3e484a98714c94f06b0fbdf820bc4f33c12fc99`. Both commits point to tree `aebb7551ab3bd1dad94defb87cfd433a5b4fbe6b`. Provider status was quota-limited; no deployment requested. Post-merge run 46801181985 requires reconciliation.
- Candidates #39 (durable queue ordering and missing-cache generation), #41 (queued authorization), #42 (same-account replica and observed version) and #43 (320 CSS px task flow) are being combined preserving all candidate ancestry. The sole overlapping source README change consists of disjoint additions, both retained. See each PR for the original head, scope and test limitations. This integrated candidate requires fresh complete application and docs validation; it is not yet a merge or release claim.
- GC-Q10 negative evidence: [run 46800855763](https://github.com/ruishinor/green-core/actions/runs/46800855763) at `b1c6c289dc42abf8c6b490e9b552a6a251a29cc2` failed one of 62 integration tests (mixed-workspace archive error precedence). Its application aggregation and required docs job failed as designed. Current ruleset 28481248 requires strict up-to-date docs. The first failure was classified and corrected at `62e5e3cc2ed32224f80960c6709de96cea8da8c9` without weakening the archive rejection or test; no merge bypass attempted. Effective failure propagation observed; no separate intentionally failing merge request needed.
- Remaining: actual A-to-B worker deployment lifecycle, real device/native zoom, independent reviewer, source coverage and rights outside bounded fixture, account lifecycle/shared recovery, release qualification. Optional host/graph experiments remain conditional on demonstrated value. Do not equate synthetic tests or emulated browser success with operational acceptance.


## Further reconciliation — 2 December 2026

- Post-merge #40 [46801181985](https://github.com/ruishinor/green-core/actions/runs/46801181985) passed. #42, #41 and #43 merged at `5693660d2662897b1bb9772093105d4973270f8c`; #39 closed with its work retained by #42. Combined head `bdfe740cae50a1beb3c00a58495cdfcff321702c`, actual virtual merge `dd653863a98946c6b6ea8f1d16d3e8aab4ed4f20` and landed tree `66ffa06ceaf7438dca9ff0f3c0109cb988a14fe3` match. [46801391644](https://github.com/ruishinor/green-core/actions/runs/46801391644) and post-merge [46802437298](https://github.com/ruishinor/green-core/actions/runs/46802437298) passed (63 integration, 45 browser in each). GitHub artifact IDs 15566442680 and 15566697909; metadata/logs inspected, not independently downloaded. GC-Q10 current merge-gate failure propagation and recovery qualified; #42 initial failed application and required docs checks are negative evidence.
- [PR #45](https://github.com/ruishinor/green-core/pull/45) owner-only roster, role update and removal with RLS, column privilege and shared writer lock. [46802650519](https://github.com/ruishinor/green-core/actions/runs/46802650519) passed all five jobs, 64 integration and 45 browser. Virtual merge `42b068abcff3f502d6d755d34857515591f16588`, candidate `84756b594900022bcfc0e4e6a54f8169192bd816` and landed `577798c6c94a7826c54f91a0b0b6fb4fb5cc36b4` share tree `1b51c9058bc5f09962417a53ec07ed4e440c96f3`. Post-merge 46803435650 pending at this observation. Owner transfer/removal, verified account identity, cache erasure and real sharing not qualified.
- [PR #44](https://github.com/ruishinor/green-core/pull/44) initial [46801848617](https://github.com/ruishinor/green-core/actions/runs/46801848617) passed 63 integration, 47 browser and one deliberately skipped WebKit worker transition. Virtual merge `723d9e2c79a728ce9201b56f212604c61b517eef` and original candidate share tree `f0f74fd7845e07be72b498f37105d6fcdab434f4`. Reconciled head `f619cb399ea13e5221600feb71a3d6904d256bb3` retains the identical tree; subsequent run 46802890763 was pending before consolidation. Worker transition uses actual emitted shell/worker and synthetic B manifest with same JS/map, not two production builds.
- [PR #46](https://github.com/ruishinor/green-core/pull/46), `c769b676dec7f11712aa8bf27f10c06307de542a`, guards personal workspace network boundary and rehydrates authoritative rows behind the cursor on terminal outcomes. [PR #47](https://github.com/ruishinor/green-core/pull/47), `1c808b20fc30e1cfe8335344b6b8ed2f6fc2f349`, journals completed drawings with stable identity and retry. Standalone checks were pending at observation. Combined with #44 and landed #45; overlap is only disjoint archive documentation additions. Self-review corrected recovery scanning so one inaccessible journal cannot hide other records, and permits discard of memory-only geometry. Fresh integrated validation required. No unfinished-shape, cross-device, or browser-eviction recovery claim.
- Provider alias read back as READY production-target `dpl_56wbCC8wjBCHAegYm3Mbz6Hqve7y`, source `d1b814e3b964192b81d42a8b71b93f34e5fc1d11`. No provider write, promotion or runtime smoke; existing quota hold persists. Do not relabel the reference slice as an operational release.

## Integrated recovery and offline evidence — 2 December 2026

- PRs #44, #46 and #47 merged at `fce52fef3b7d169aaf956da6f4cfd7de01f92235`. [Combined run 46803736313](https://github.com/ruishinor/green-core/actions/runs/46803736313) passed all five jobs (67 integration tests, 47 browser tests, one deliberate WebKit worker skip). Actual virtual merge `5b8810b8ee109717a0f153aafb9812c6ffb331f0` and landed commit share tree `df67ee4cddc88720a8ab2ed2e36ef6a4f4974771`. Artifact 15567981744 reported SHA-256 `9058e7875ba53aac5a37e5bb14608d0b56385dd0e0eaaf135eaa0f11527e578b`; logs and metadata inspected, artifact not independently downloaded. [Post-merge run 46805475090](https://github.com/ruishinor/green-core/actions/runs/46805475090) was still running at observation. Earlier #45 post-merge run 46803435650 passed.
- New candidates: #48 CAP input boundary, #49 partial journal read recovery, #50 private HTTP cache boundary. Their original commits are all ancestors of the integrated #50 head `05d26db6b1ef8d22636e2650cdbc89c70d3a1e19`; [combined run 46806158990](https://github.com/ruishinor/green-core/actions/runs/46806158990) passed typecheck, integration and build steps but browser/audit and required aggregate checks remained incomplete at observation. #51 tests independently built A/B offline generations with a test-only marker; corrected head `72584fae5a1d704319cf7a4aa311c1c3fa260c3a` requires fresh validation. Concurrent #52 proposes disabling automatic Git deployments in the versioned Vercel configuration; provider effectiveness not observed. Reconcile live heads and preserve ancestry before integration.
- Remaining boundaries: account identity and lifecycle, shared recovery UX and cache isolation, independent review, device and WebKit acceptance, source rights/coverage outside the fixture, and operational release. No provider deployment requested or promotion performed by this continuation. Quota hold and release constraints remain.


## Integrated access, offline and source continuation — 2 December 2026

- Main `fabbec719e52e29f7c83871fec9ba8a8c99c4b63`: PRs #48, #49, #50, #51, #52, #54 and #55 are merged per live GitHub readback. [46807772831](https://github.com/ruishinor/green-core/actions/runs/46807772831) passed all five jobs; 74 integration, 47 browser, one deliberate WebKit worker skip, both audit steps passed. Actual checkout `0fcb6c510da607a1eee2975e41ceb9404e830811` and landed main share tree `670addc31e45fe396d516dac7f713bb17b602461`. Post-merge [46846729260](https://github.com/ruishinor/green-core/actions/runs/46846729260) was still running at observation.
- #56: [46808386587](https://github.com/ruishinor/green-core/actions/runs/46808386587) passed 74 integration and 48 browser tests, including the independently built worker-generation lifecycle in desktop/mobile Chromium and emulated WebKit. Actual tested tree `c48fd1d7e95e32925a9a663043ac319d3442f828` is unchanged at reconciled head `a0fdea279609a288b6e0e9150d8beec5e0419253`; refreshed required run 46846817324 was in progress. No real-device acceptance.
- #57 and #58 address malformed request errors, stale session replay after sign-out, and invitation case collisions. The forward-only migration intentionally fails rather than choosing among legacy conflicting rows. Combined head `6132d1ef44802db05213c8f2b3bfe8fd8e187698` retains both original commits; [46847355152](https://github.com/ruishinor/green-core/actions/runs/46847355152) passed integration/build steps, browser and aggregate outcomes pending at observation. #59 (`9ca5a42b18a483b0cacaf517c1e066d8a7a29924`) records matching DSB service-level NLOD 1.0 evidence; layer-specific terms and publication remain deferred. No new data acquired.
- These candidates are being consolidated with all ancestry preserved. Fresh complete hosted validation and exact current-base merge eligibility are required. No local execution or independent reviewer claimed. Remaining: account identity proof, shared recovery UI and local account partition/erasure, physical-device and assistive technology acceptance, source coverage/rights beyond fixtures, independent review and operational release. No provider build requested; quota hold persists.

## Integrated milestone readback — 2 December 2026

- PRs #56, #57, #58 and #59 merged at `ae4045499211008f27f8210773478e8ff92c6bc0`; all four closed as merged in GitHub readback. Candidate `fcf5de1b4dbb8f1cb65668db5733c889a2b8d108`, tested virtual merge `e9f9d7ef7df1c117dfe0cbb301d66652ed7624ae` and landed main share tree `1f9dc19944d45e318f15b6cfc734b7f725407375`. [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed all five jobs, 77 integration and 48 browser tests, both audit steps passed. Artifact 15588810285 metadata reports SHA-256 `c0efdc9cba30a9e00142f4ab6c1f93c13f3330fd72d3dc4fccd10dda1cacf821`; logs and metadata read, not independently downloaded. [Post-merge 46850528847](https://github.com/ruishinor/green-core/actions/runs/46850528847) was in progress at observation.
- The earlier [46846817324](https://github.com/ruishinor/green-core/actions/runs/46846817324) failed WebKit B offline basemap readiness. The integrated run passed the final assertion, but its WebKit B-before-offline diagnostic showed an empty basemap cache and downloading status; B-offline subsequently showed the expected digest. The passing test cannot establish uninterrupted retained cache or exclude an in-flight online repair. Next: tighten the isolated origin to deny basemap network access after A is ready and verify cache/worker state and retained task without repair. Do not attribute the cause to WebKit or application code without reproduction.
- Bounded invitation renewal, case-insensitive identity, malformed request handling and stale signed-out session rejection are validated on the synthetic reference server. Legacy case collisions intentionally block the migration; verified identity, live accounts, shared recovery and local account isolation remain unqualified. DSB service-level licence evidence is not layer-specific publication clearance. No provider deployment requested; hold and release gates remain.

## Focused mobile Chromium worker-transition reconciliation — 2 December 2026

- Original [46806158990](https://github.com/ruishinor/green-core/actions/runs/46806158990) and later main [46846729260](https://github.com/ruishinor/green-core/actions/runs/46846729260) failed the mobile Chromium A-to-B assertion after reopening a client: B expected, A observed. The earlier harness repeatedly reloaded a potentially A-controlled page. That can keep the old worker's client set nonempty and prevent normal waiting activation. This is a supported test-lifecycle hypothesis, not a proven browser-internal root cause. The merged harness closes each unsuccessful probe, then opens a fresh probe; the A-before-close, B-offline, basemap readiness and retained-task assertions remain. No forced skipWaiting, automatic application reload or production runtime change was introduced for this correction.
- [46846817324](https://github.com/ruishinor/green-core/actions/runs/46846817324) passed mobile Chromium but failed emulated WebKit at the separate offline basemap readiness assertion. Do not conflate this with A remaining active. The later integrated [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed all five jobs, 77 integration tests and 48 browser tests with no skipped worker exercise. Worker transition durations: desktop Chromium 10.5 s, mobile Chromium 11.9 s, mobile WebKit 8.8 s. Chromium snapshots show the unchanged expected 4,623,647-byte map and matching SHA-256 before and after the transition, B active and B offline ready. WebKit's B-before-offline snapshot showed an empty map cache and downloading state, but B-offline showed matching bytes and readiness. This positive run does not establish that the intermittent WebKit cache failure has been eliminated.
- Actual tested virtual merge `e9f9d7ef7df1c117dfe0cbb301d66652ed7624ae`, combined head `fcf5de1b4dbb8f1cb65668db5733c889a2b8d108` and canonical main `ae4045499211008f27f8210773478e8ff92c6bc0` share tree `1f9dc19944d45e318f15b6cfc734b7f725407375`. Artifact 15588810285 reported SHA-256 `c0efdc9cba30a9e00142f4ab6c1f93c13f3330fd72d3dc4fccd10dda1cacf821`; logs and Git trees inspected, artifact not independently downloaded. Post-merge [46850528847](https://github.com/ruishinor/green-core/actions/runs/46850528847) status at observation: in_progress. PR #56 merged through the combined candidate. The prior Chromium failure is addressed at the test harness boundary with positive exact-tree evidence; no claim of universal repeatability or physical-device qualification. No new runtime change or deployment requested in this focused continuation.

## Immediate core product milestone — 2 December 2026

Owner requires nationwide mapping and P0–P4 execution now. Canonical
priority and acceptance plan: [product milestones](product-milestones.md).
- #62 merged c1f0f96666f48c95fd9ff4a9a5e53829b6afdbc2; 46852102104
  passed all five jobs, 48 browser tests; 46857127518 post-merge passed.
- #64 merged 0d69f52d4b69e1bef47edcdd2fd763d2bc210279; 46857191025
  passed all five jobs, 48 browser tests; post-merge 46858842829 passed.
- #65 integrated #66 and #67 at 1e85beedee07c9fb3feee5e21484e5e951da364c.
  Tested head 2f6b0304206372870ac66deb5c6813a44c8ec8eb and virtual merge
  9a9475289d3b389db7bf46810bd51fa50db3cc4f have identical tree
  07a4eaeaf1639a837aa82528da2de535e5708b53. Run 46858957857 passed all five
  jobs; post-merge 46869490006 pending at observation.
- #69 initial typecheck corrected; 46860155676 passed at
  3dd22bb3e72bcf6f8a613279ebee7315ab098c1c/tree 05f69042fbc769583d99b7d0fca50dd0444fa9d8.
  Reconciled head 47422fc98f0bcb01b34dee7cd0a67f9a755f0a01 retains exact
  tree and current main ancestry; 46869622727 pending. Require fresh checks.
- #68 run 46858752605 failed three geographic workflow exercises at
  exact accessible name Type on the filter select; 69 browser tests passed.
  Inspect and correct the label association; keep the filter assertion.
- Kartverket WMTS documentation and display-use terms reviewed in
  GC-SRC-005; live service sample retrieval blocked by environment.
  No copied tiles or new dataset; no production release authorization.


## Personal workflow and documentation reconciliation — 2 December 2026

Evidence cut: main `8738b45e91ffba87b5b3e41cab9125573ea81ce2`. Live GitHub readback confirms the following merges. Earlier candidate and pending statements remain historical observations.

- [#83](https://github.com/ruishinor/green-core/pull/83) merged at `8bd7d99f3116b732f6a78b68fe704e0f753fb710`; [46879369067](https://github.com/ruishinor/green-core/actions/runs/46879369067) passed the required docs and engineering checks with application intake correctly skipped for documentation scope.
- [#79](https://github.com/ruishinor/green-core/pull/79) and [#82](https://github.com/ruishinor/green-core/pull/82) merged at `48d5674a991ca0aead09fc7ddc2f78e69085ce4e`. [46879696618](https://github.com/ruishinor/green-core/actions/runs/46879696618) passed all five jobs on #82 head `bb52e739afc17b37d845140e01ae9fa6c54ff4cd`; runner checkout `9ece5f2bfe0dcacda260aad7fb3ab0efbd7ba19c`, 87 integration and 90 browser passes. Personal task relationships, priority, deadlines and acyclic prerequisites landed; shared contract remains separately gated.
- [#80](https://github.com/ruishinor/green-core/pull/80) and [#81](https://github.com/ruishinor/green-core/pull/81) merged at the evidence-cut revision. [46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128) passed all five jobs on #80 head `8189ff29bab7e0ee1e3e3b39c17bd8d7fc21384a`; runner checkout `e1cb4ede8eb5749317a1c2e2cca467b2ce556221`, 91 integration and 96 browser passes, both audit steps successful. GeoJSON preview and atomic import, settings, FAQ and UI appearance landed. Full language parity, basemap palette, remaining interchange formats and physical-device workflow are not accepted.
- #62 post-merge [46857127518](https://github.com/ruishinor/green-core/actions/runs/46857127518) success confirmed; the qualification register now distinguishes the bounded network-denied emulated A/B exercise from unresolved real-device and regional retention.
- Read job metadata and selected logs directly. No independent artifact download, tested-tree equality assertion, fresh application execution or post-merge run for #80 established by this documentation continuation. Pending PRs are not accepted. Continue current-head integration, actual device and owner acceptance, and shared privacy/recovery qualification under the existing roadmap. Production alias has not been independently reread here; no deployment or promotion requested.

### Exact-tree verification and parallel-candidate disposition

The preceding reconciliation did not independently establish tree equality.
Subsequent GitHub readback confirmed the actual runner checkouts:
- #82: `9ece5f2bfe0dcacda260aad7fb3ab0efbd7ba19c` and landed
  `48d5674a991ca0aead09fc7ddc2f78e69085ce4e` share tree
  `13bf70367e6e688918e3e32ab97f93cbdcf1f081`; post-merge
  [46881541854](https://github.com/ruishinor/green-core/actions/runs/46881541854) passed.
- #80: `e1cb4ede8eb5749317a1c2e2cca467b2ce556221` and landed
  `8738b45e91ffba87b5b3e41cab9125573ea81ce2` share tree
  `54b3c7351a9495524a826b20225ac56519e826f7`. Full dependency audit
  reports zero findings. Artifact digest reported by CI: SHA-256
  `85a4f8a82c4fb5d0f2f0105914bc2b8a31d8b0cb612eeffb7b5699554163e1cb`.
  Logs and trees inspected; artifact not independently downloaded.
  Post-merge [46884106630](https://github.com/ruishinor/green-core/actions/runs/46884106630)
  was in progress at observation.
- Parallel candidates overlap: #102/#104 waypoints, #105/#107 activity
  templates and household checklist, #95/#109 map palette, #72/#76/#87/#96/#100
  information/visibility, #85/#86/#90/#93/#99/#101/#103 interaction/recovery.
  Compare exact paths and contracts before integration; do not count duplicate
  implementations as multiple deliverables. #89 native migration exercise
  [46882813609](https://github.com/ruishinor/green-core/actions/runs/46882813609)
  passed on an earlier base; its branch subsequently advanced. #108 live
  production readback candidate 46884483397 failed at observation. Inspect
  the first failure before retry; no live smoke claim. P4 #94/#97/#113,
  storage #112, location #110, M2 #98/#106/#111/#115 and M4 #114 are candidates,
  not landed evidence. Reconcile live state rather than treating this list
  as a competing backlog.
- Concurrent documentation PR #116 landed at
  `b958331378718def7bcb6ab3a3393c2ad4362b4c`. Retain its orientation,
  handbook, roadmap and Q12 updates. The overlapping #117 candidate is
  reconciled to retain only additional evidence and archive-format corrections.
  No release, physical-device acceptance, new source or provider write.


## Release reconciliation — 2 December 2026, 14:52 CET evidence cut

- Live main `363d67b180a98913c58bcb15ea653bc5fe219341`; #121 directly confirmed merged. Its candidate [46885769759](https://github.com/ruishinor/green-core/actions/runs/46885769759) passed docs, scope, engineering and application aggregate; reference intake correctly skipped. This does not establish fresh full application validation. Post-merge application run [46884106630](https://github.com/ruishinor/green-core/actions/runs/46884106630) for earlier #80 completed with scope, engineering and reference-intake success, application and docs failure. Application job 143477935209 has no recorded steps; log retrieval returned 404 BlobNotFound. The connector's commit-run query filters PR events; no current-main post-merge result established.
- Provider readback: `green-core-web.vercel.app` still maps to READY production deployment `dpl_HbrXPT9rZddAqWj7n9R72exyZrpX`, Git SHA `ae4045499211008f27f8210773478e8ff92c6bc0`. Main is 74 commits ahead, zero behind, 66 changed files reported by GitHub compare. Live HTTP/browser smoke not established; local DNS cannot resolve github.com. No provider write; quota hold and release policy retained.
- Open PR inventory: 58 at observation, including overlapping/stacked candidates; 22 selected current heads inspected for workflow status (not full diff/CI review of every PR). All 22 have failed Documentation CI. #75 separately has successful Kartverket source qualification, not a passed aggregate gate. #106 has a prior observed browser failure; do not conflate it with jobs lacking execution records.
- Representative exact current heads and failed runs:

| PR | Head | Run / disposition |
| --- | --- | --- |
| [#127](https://github.com/ruishinor/green-core/pull/127) | c89015ef882583ff376f7e6f3f2ac185a3ececd3 | 46892257718; private workspace integration, blocked |
| [#141](https://github.com/ruishinor/green-core/pull/141) | a5f578ba530d1e5df6c5dfde31c12407ce61b25b | 46894477725; geometry/coordination, blocked |
| [#138](https://github.com/ruishinor/green-core/pull/138) | 0594180d6a8414e057c5d9bedcc86b8911e4d03b | 46894868894; stacked visibility/readback, draft |
| [#137](https://github.com/ruishinor/green-core/pull/137) | c3c882d14f2715a8a75efbb8d90f3ef1e35bbac5 | 46895486338 and 46895486505 failed; no acquired package evidence |
| [#139](https://github.com/ruishinor/green-core/pull/139) | 558ca0bff80444f5841d7416ba9748e60a2e83c5 | 46891647467; recovery chooser, blocked |
| [#126](https://github.com/ruishinor/green-core/pull/126) | 424c9ee35d5d143d5e49c5606ffaef396b6fc814 | 46891186952; external awareness, blocked |
| [#140](https://github.com/ruishinor/green-core/pull/140) | f4f8c2bb34661891ca55cb168a8432a7299763ca | 46892128747; worker diagnostic, blocked |
| [#122](https://github.com/ruishinor/green-core/pull/122) | bdd15e53b7b9ca71b60f3a771c1582fa71bec825 | 46892802367; independent docs, blocked |

- Targeted reruns requested and completed for #122 and #141 without changing candidate revisions. Both again have four failed jobs and skipped reference-intake; #122 scope job 143512173093 returned zero steps; #141 scope job 143512193842 log returned 404 BlobNotFound. Earlier #141 scope job 143507046826 also had zero steps and missing log; regional sample job 143510599980 log missing. Evidence supports a common execution/evidence-availability blocker, not a proven runner allocation, billing or GitHub service root cause. No speculative workflow changes, bypass, merge or production promotion.
- Next: restore a working qualified execution path (inspect Actions settings, runner entitlement and provider incident evidence with authorized owner access if necessary; or use isolated approved checkout and existing runbook without substituting local results for required CI). Stop repetitive identical retries until conditions change. Reconcile the overlapping #127/#136/#138/#141 geometry and personal stacks; #124/#137 regional source acquisition; #106/#125/#139 pilot recovery and authority; #126 P4; #88/#92/#84 portable brief, interchange and localization; #140 worker test and #108 production readback. Preserve independent branches, check exact current heads and base, then run actual gates and read back post-merge before releasing a coherent significant milestone. Physical-device, source rights, shared pilot and live release acceptance remain open. No claim of full review of all 58 PRs or complete milestone clearance.


## Execution recovery after owner visibility change — 2 December 2026

Owner reports GitHub Actions usage exhaustion and changed repository visibility. GitHub repository metadata independently confirms public visibility. Subsequent reruns executed normally; the prior no-step failure pattern is no longer observed on these runs. Billing ledger itself not inspected. Keep credentials, real data and protected logs out of all refs and public artifacts. Earlier secret scan is stale; public access is not equivalent to an open-source licence or permission to redistribute third-party material.

- #122 merged at `1a7031a1c99b358dccab739d5b7f6df4840bfb09` after [46892802367](https://github.com/ruishinor/green-core/actions/runs/46892802367) passed scope, engineering, application aggregate and docs with reference intake correctly skipped. Actual docs log confirms link check and both success predicates; compare against tested head bdd15e53b7b9ca71b60f3a771c1582fa71bec825 reports no file difference. Handbook procedure not independently executed on Windows or local Linux. #142 original 46896373113 also passed after rerun; new current-base documentation candidate requires fresh checks.
- [46895486505](https://github.com/ruishinor/green-core/actions/runs/46895486505) succeeded on #137 head c3c882d14f2715a8a75efbb8d90f3ef1e35bbac5. Source cutouts: mainland overview 52,728,043 bytes z0–8; Svalbard overview 1,052,223 bytes z0–8; Jan Mayen overview 226,947 bytes z0–8; Bergen detail 3,721,423 bytes z0–14. Artifact [15615658379](https://github.com/ruishinor/green-core/actions/runs/46895486505/artifacts/15615658379), 57,735,427 bytes; reported ZIP SHA-256 311d6dabde4ebf409cd081fd9ef83e435e037f020395f8f87f041799480c811a. Logs and artifact metadata inspected, actual ZIP not independently downloaded. Acquisition is now demonstrated in hosted staging; source rights, actual renderer/coverage and physical-device readiness, runtime installation and release remain unqualified. No map package added to public application.
- #141 original rerun 46894477725 failed at typecheck: apps/web/src/main.tsx(42,53) TS2339 persisted on Event. Corrected candidate 5cc36249abe24e5a390edc28a078c0f41520172e uses WindowEventMap via window.addEventListener, retains bfcache reload and lease release. Require new hosted validation, no test bypass. #127 latest head 18513167ff54f4a93b2495162b81c2b2e68b0c19, #140, #126, #124 were running browser suites at observation. Local git DNS still fails. Preserve other candidates, reconcile current base and avoid counting overlapping work twice.
- Production policy unchanged: GitHub visibility/usage recovery does not lift separate Vercel quota hold or qualify production. No deployment requested.

## Civilian coordination integration candidate — 2 December 2026

Reconciled #102/#104 (routes), #105/#107 (templates), #114 (scoped overview and server exercise boundary) and #118 (isolated local exercise). Base `363d67b180a98913c58bcb15ea653bc5fe219341`; retain all candidate ancestry while using one route and one template UI. Retain route text export, 100-vertex editing bound, selected template tasks, normalized duplicate matching, atomic rollback, archive tests and exercise transfer restrictions. Existing roadmap statuses are not accepted merely because candidates exist. Required integrated hosted validation, current-base merge eligibility and physical-device acceptance remain outstanding. Shared board and guest/presence require M2 qualification; assignment notifications remain deferred pending pilot evidence. No provider deployment requested.

Validation readback: integrated head `58bb67b4f2716e159a909b1cabc65113619a0738`, tree `9af2b1a16d0841005510540e1d994d39c380fc06`, zero behind main at comparison. [46886538948](https://github.com/ruishinor/green-core/actions/runs/46886538948) failed twice before the reference-intake job (skipped); scope and engineering jobs expose no steps and logs return BlobNotFound/404. Cause unestablished; not an observed application-test failure. Earlier [46884464222](https://github.com/ruishinor/green-core/actions/runs/46884464222) reference-intake succeeded, but application aggregate and required docs failed. Do not substitute earlier narrower runs for full integrated checks. Local checkout attempt returned DNS resolution failure. New candidate includes cross-feature browser tests for filter-independent counts, exercise route transfer guard and exercise template isolation. WP-1.4/WP-1.8 #119 already proposes explicit coordinate insertion/removal/correction for bounded 2D lines; reconcile that workflow rather than introducing a competing coordinate editor. Named waypoint metadata and shared presence/notifications remain distinct. No deployment.


## P3 / civilian follow-up candidate #129 — 2 December 2026

Parent integration #104 at `ab4cf545ccca8ae16625ff031f273408629a95ea`;
canonical main last observed `363d67b180a98913c58bcb15ea653bc5fe219341`.
Parent [46887138812](https://github.com/ruishinor/green-core/actions/runs/46887138812)
failed before reference application execution; scope/engineering job logs
returned BlobNotFound (404), with no reported steps. Do not attribute a
specific provider cause without evidence. Follow-up #129 added stable
template seed identities (`08f87ad07f95c09849e9de9d2b5690de914bbf21`),
separate exercise recovery archive/explicit erasure
(`b429211d7da7198d44525283cbf3ac0f589d88ab`), and personal household
point associations (`eee72c05db9c69c78d87ad49dfd77e3e1eab33c3`).
[46887761210](https://github.com/ruishinor/green-core/actions/runs/46887761210),
[46888534811](https://github.com/ruishinor/green-core/actions/runs/46888534811)
and [46888889538](https://github.com/ruishinor/green-core/actions/runs/46888889538)
failed before reference-intake (skipped); no passing application run on
these exact revisions. Local git checkout independently returned
DNS resolution failure; Node 22.16.0 does not match the pinned CI runtime.
No local application run or independent reviewer. Added offline integrated
exercise regression for route editing, template rename/reapply, aggregate
counts and personal/exercise separation; separate lifecycle tests cover
exclusive browser lease, archive boundaries and scoped erasure. Not executed
on the follow-up candidate at this record.

Decisions: retain #119 coordinate editing and #101 deleted-item recovery
rather than duplicate them; reconcile #88 printable and #92 interchange
export surfaces against exercise mode before integrating. Keep template
identity in existing local item UUIDs, no separate store. Distinct
exercise-only recovery copy is explicit and unencrypted; ordinary personal
transfer remains blocked. Exercise retention is user-controlled, no automatic
expiry; actual browser lifecycle and storage failure acceptance required.
Shared board/volunteer guest/presence require M2 account, server, role,
privacy and pilot qualification. Do not collect third-party contact data
without a governed policy. M2 candidates #98/#106/#111/#115/#120/#125
are not qualified solely by existence. Assignment notifications deferred.
Reconcile current main and parent; no merge, release, or production request
claimed here. Retry hosted validation only when useful new runner evidence
is available; preserve required checks and all concurrent work.

## Preparedness and lifecycle integration

Reconciled #129 observed head `95a99e25e6efdc7f4743e9e1fe681cb3d7f67ed3` and #131 `b23e29a4a8fa323a0343933391e6cde8ce983e15`: retain one exclusive exercise tab lease, distinct exercise archive and ordinary household task-point links. Separate private place/contact CRUD and optional geometry overlays retained. Retention date stored separately to preserve archive compatibility; exercise erasure includes separate records and retention. Actual #131 run 46889431102 failed before reference-intake (skipped); exact integrated tests not executed locally (DNS). No merge or deployment; preserve both branch ancestors. Custom templates and synthetic assignments remain separate work.

Custom exercise planning follow-up: bounded custom template CRUD, explicit atomic application, synthetic assignment CRUD and scoped erasure. The exercise-only rehearsal uses existing task identities and fictional roles; actual shared assignments and pilot feedback remain gated. The exercise archive excludes these separate planning definitions. Reconcile the integrated parent and required checks before merge.

## Civilian geometry integration — 2 December 2026

Candidate `civilian/geometry-coordination-integrated`, implementation through `1e864c445f66bf0c335ab43ea8b87577ba4b1a5c`. Main observed `363d67b180a98913c58bcb15ea653bc5fe219341`. Integrates #136 geometry head `2aaab92bb13ac705d48cf68590c9bd15a3f4d081` (including #119) and #134 civilian head `2b3bfb6e10c8e58bc8bd59440da388109271e898` (including #129/#131), with their ancestry retained. Later independent #136 mapping work is not included. Reuses #88 printable HTML/sketch from `fb72e49f43351cb9521b709bcd9b2c967e1f2f5d`; later attributed raster snapshot remains separate. Named waypoint metadata is personal/exercise-local only, attached to unique full coordinates; reordering preserves it, removal/movement requires explicit name removal, duplicate-position naming rejected. Native GeoJSON, committed text/HTML and versioned archives retain names; XML exchange discloses loss. Shared create/patch rejection, stale naming, language-stable built-in seed application, HTML escaping and exercise export boundaries have regression cases. Exercise erasure/mode switch guards include pending preparedness writes. No real participant data or shared coordination activation. Parent runs 46890790144 and 46891939117 failed before application execution; new integrated validation required. Local checkout DNS failure precludes local application verification. No merge or deployment claimed. See PR for exact-head validation and disposition.

## P0 graphical correction and hosted execution investigation — 2 December 2026

Canonical base inspected `363d67b180a98913c58bcb15ea653bc5fe219341`; #127 prior head `e5f84b9793e6eed6cfb079a122f5ccc2b6e37654`. #136 at `82013a20f0bffcb864fff6a1cf55554e599a7aaa` implements staged graphical editing on a broader parallel stack. The #127 continuation selectively adapts its graphical component and overlay to the single coordinate editor and preserves #123 overlap-selection ancestry. It does not claim the broader #136 stack or later #119 point/shape alternative merged. Preserve their branches and reconcile other parallel work before final integration. New scope: explicit map-handle selection, labelled vertex selection, bounded insert/remove/undo, stage-only geometry, atomic stale/live/personal guarded save, cancellation and focus return, and line/area tests including write failure and offline reload. Self-review and source comparison only; native drag, assistive technology and actual mobile device exercise outstanding.

Hosted runner failure boundary is confirmed by raw GitHub job metadata, not a red test. See [incident and recovery procedure](../09-operations/README.md#hosted-validation-execution-incident--2-december-2026). Required ruleset 28481248 remains active, strict up-to-date `docs` status and no bypass. No deploy or cost changes. Do not close P0 or merge until current candidate and required checks actually pass.

### P0 continuous pointer editing continuation

Base remains `363d67b180a98913c58bcb15ea653bc5fe219341`; prior #127 `c89015ef882583ff376f7e6f3f2ac185a3ececd3`. Parallel #136 advanced to `9cf148f2d3bb64368fa5246a6b2da41fecbe1812` with regional/offline and related UX work; preserve that branch. Its comparable keyboard safeguards are already represented in #127. New work extends the same staged map editor rather than replacing it: explicit 44px pointer targets, capture-scoped gesture, animation-frame preview, single undo per valid release, invalid/cancelled release restoration, compatibility-click guard, scoped focus and reachable actions, and blank-map navigation. No new persistence protocol, dependency or workflow. Isolated `geometry-drag.ts` exact blob `5b42e086f278547bf76df39ea1e0d1902aaf8c33` passed `tsc --noEmit --strict --target ES2023` and ten Node assertions using Node 22.16; not full repository Node 24+ qualification. Browser regressions authored; native pointer/touch/pen and actual device results remain outstanding. Prior #136 run 46893949577 and #127 46892257718 still show zero executed steps and no assigned runner. Preserve strict required checks; no deployment.

Final self-review: preserve topbar structure, move geometry actions after note/title, test covered-panel release. The exact pointer-handler blob `a5a8bd12871c0baf8d25b872866e9e71b8fd34eb` transpiled without syntax diagnostics; local isolated Chromium adapter run could not start due to administrator-blocked loopback navigation. No browser gestures or full app tests were executed locally. See PR evidence for exact hosted outcome.


### Restored browser failure investigation

Run [46895995186](https://github.com/ruishinor/green-core/actions/runs/46895995186) on 18513167ff54f4a93b2495162b81c2b2e68b0c19: 106 integration, 140 browser passes, 8 browser failures. Six geometry failures used ambiguous native selectOption string matching zero-based values and one-based labels; changed tests to explicit value plus value assertions, preserving exact geometry and atomic-save assertions. Two mobile overlap failures: downloaded artifact 15616432391 and independently matched ZIP SHA-256 55bba3c2fc10a3e3d10fd85469c7c0e4f44d9dff66fe3ef17028a3d503f90ebe; inspected error-context, screenshots and trace actions/frames. Chromium same-position map touches were 392ms apart; frames show zoom, not second chooser. WebKit also had under-500ms taps. Pinned [MapLibre 6.20.0 tap recognizer](https://github.com/maplibre/maplibre-gl-js/blob/v6.20.0/src/ui/handler/tap_recognizer.ts) treats taps under 500ms as a multi-tap; [zoom handler](https://github.com/maplibre/maplibre-gl-js/blob/v6.20.0/src/ui/handler/tap_zoom.ts) zooms and prevents default. Separate synthetic map gestures by that documented interval, assert card closure and chooser visibility; no disabling zoom, no forced locator or removal of persistence assertions. Rapid real-user reselection/zoom ambiguity remains a UX consideration. Corrected tests not yet executed; require integrated hosted validation on current base.

### Combined personal and civilian acceptance candidate

Reconciled the current #127 branch with #141 and the offline milestone at
`02ad5646443432769acc409cc1131eaaef5e6243`. The combined editor keeps one
staged drag/tap flow with keyboard selection, undo, cancellation and explicit
atomic save. Point coordinates use their labelled latitude and longitude form,
and lines and areas share the shape form. Cross-tab draft discovery and
exercise-scoped recovery coexist. Named waypoints, versioned archives, private
preparedness and isolated exercise planning remain in scope. Shared assignments,
actual participant data and operational use remain gated.

### Offline and community-pilot milestones

The offline integrity and regional measurement candidate #137 landed at
`02ad5646443432769acc409cc1131eaaef5e6243`, including #124 and #140.
The tested virtual merge `389e667c2a8a05b9f9d92a5acc15bf60f42a8383`
and landed revision share tree `4b95487640adaf931387217f2236715f9d8988f2`.
[Candidate application CI](https://github.com/ruishinor/green-core/actions/runs/46901589860)
and [post-merge application CI](https://github.com/ruishinor/green-core/actions/runs/46904702556)
passed. The [public regional acquisition run](https://github.com/ruishinor/green-core/actions/runs/46901589762)
succeeded and published the measurement metadata and notice. Regional files
remain outside the application publication inventory.

The community-pilot reference candidate #106 landed at
`d63a4087e30c3619ab5b0466ea132fa0c46330d8`, following exact-head
[application validation](https://github.com/ruishinor/green-core/actions/runs/46905838612)
and a passing [disposable restore rehearsal](https://github.com/ruishinor/green-core/actions/runs/46905838678).
Account scope, recovery review, retention review and the bilingual draft notice
are reference and review features. Operator approval, shared participant
enrolment and qualification on actual devices remain open.

The remaining combined personal candidate includes #127 and #126 ancestry.
It keeps the manual source directory available in the personal workspace, with
explicit local note creation in both languages and generic scheduler and cache
contracts exercised using fixtures. Live source polling remains unwired.
[Restored geometry CI](https://github.com/ruishinor/green-core/actions/runs/46900366757)
and [restored P4 CI](https://github.com/ruishinor/green-core/actions/runs/46904883858)
exposed overlapping test selectors, repeated map taps recognized as zoom,
duplicate accessible field names and an empty-list button that moved when the
map became ready. The tests continue to check geometry identity and writes,
the actual zoom control, offline recovery, and the disabled transfer controls
in exercise mode. Record final hosted and release outcomes on the PR.
