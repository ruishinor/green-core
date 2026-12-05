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

Starting point: the PR #162 corrective iterations and their seven follow-up
actions (recorded on that PR's branch), plus the failed hosted runs of
3–5 December. Measurements, the worker decision and the test-family audit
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

Not transferred into new written rules: these controls replace prose.
Remaining limits: the agent environment still cannot download Playwright
WebKit (`cdn.playwright.dev`, `playwright.download.prss.microsoft.com`) or
Actions artifacts (Azure blob storage); the hosted diagnostic workflow and
step summaries are the working route. The three-agent comparison is one
small same-provider sample on one change, not independent qualification
(GC-Q02 stays open).
