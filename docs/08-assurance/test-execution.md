# Test execution: cost, workers and test families

Measured 5 December 2026 for the engineering effectiveness milestone.
This record holds the measurements behind the CI layout in
[reference intake](../../.github/workflows/reference-intake.yml). It adds
no procedure. Re-measure when the suite or the runner changes materially.

## Baseline before the change

Hosted runner: `ubuntu-latest`, 4 vCPU, 16 GB (public repository; Intel Xeon
Platinum 8573C observed). One job ran everything in series:

| Run | Revision | Whole job | Browser e2e step | Communication step | Everything else |
| --- | --- | --- | --- | --- | --- |
| [47510866771](https://github.com/ruishinor/green-core/actions/runs/47510866771) (main) | `3cafd88` | 27.8 min | 21.2 min | 5.5 min | 1.1 min |
| [47507662116](https://github.com/ruishinor/green-core/actions/runs/47507662116) (PR) | `7df3af7` | 36.6 min | 28.9 min | 6.4 min | 1.3 min |

Hosted PR runs on 4–5 December took 25–37 minutes. Install, probes,
typecheck, 345 integration tests, build and audits took about a minute
together. The browser suites were 95 % of the time. They ran with one
Playwright worker (sum of test durations equals wall time).

Of 13 failed runs on 4–5 December, 11 failed in a browser step and
2 in the probes. Every failed browser run included a WebKit failure.
WebKit cannot be downloaded in the agent environment, so none of those
failures could be reproduced there.

## Why `workers: 1`, and what replaced it

`workers: 1` came with the first imported tree (PR #17, `da423e3`) and was
copied into the communication configuration (`61dbdf6`). No commit, decision,
failure or measurement records a reason. Each e2e test has its own browser
context; spec servers and browser profiles use free ports and temporary
folders. No spec writes shared state outside `e2e-artifacts/<project>`.

Hosted benchmark (temporary workflow on this branch, one runner per cell,
runs [47553521985](https://github.com/ruishinor/green-core/actions/runs/47553521985),
[47554189522](https://github.com/ruishinor/green-core/actions/runs/47554189522) and
[47555028395](https://github.com/ruishinor/green-core/actions/runs/47555028395)).
Wall time of the Playwright run in seconds; two values are two repetitions:

| Profile | 1 worker | 2 workers | 3 workers | 4 workers |
| --- | --- | --- | --- | --- |
| desktop-chromium (117 tests) | 537 | 353, 414 | 422, 343 | 469 |
| mobile-chromium (108) | 477 | 527, 432 | 301, 376 | 414 |
| mobile-webkit (108) | 440 | 317, 432 | 294, 428 | 444 |
| communication, 4 profiles (16 + setup) | 357, 334 | 230 | 155 | 159 |

- Different runners vary by about ±25 %, so single cells are not
  comparable to the second. The pattern held across both repetitions.
- At 2 or more workers the CPU is saturated: 2–9 % idle, run queue 8–20.
  The map renders through software WebGL. Memory was never short
  (at least 3.3 GB free).
- 4 workers was slower than 3 in every e2e profile. The slowest test
  reached 55 s of its 60 s budget (`geometry-drag.spec.ts:44`), so
  contention timeouts would follow. At 3 workers the slowest e2e test
  took 38 s and the slowest communication test 48 s of 90 s.
- Local check (this container, 4 CPUs, Chromium 158; desktop and mobile
  Chromium in one run, 225 tests): 4 workers 400 s, 3 workers 427 s,
  2 workers 530 s, 1 worker 905 s. All runs passed.

**Serial dependency found and fixed.** With 2–4 workers, the first
communication journeys failed in about 0.3 s with `FAILED_TO_CREATE_USER`.
Each journey signed up the shared owner account if it was missing, so the
first journeys in each worker raced. A setup project now creates that
account once ([`owner.setup.ts`](../../reference-slice/e2e-comm/owner.setup.ts)).
After the fix, all 17 passed at 1–4 workers. No other serial dependency
was observed. `fullyParallel` stays off, so tests within one file still run
in order.

**Decision.** CI uses 3 workers for the Chromium profiles and the communication suite, and 2 for mobile WebKit (`GC_PW_WORKERS`; WebKit changed after merge, see [worker comparison](#mobile-webkit-worker-comparison-after-164)). Locally, Playwright's
default is half the CPU cores, and `GC_PW_WORKERS` overrides it.
ProgressPal measured the same shape on a 2-vCPU runner: three workers gave
the best throughput and each test ran up to 1.4× slower (`docs/ci.md` at
`0e8ab4c`). Green Core keeps its own measured value, not that number.

Most of the gain comes from sharding, not workers. Each browser profile
and the communication suite run as separate jobs, in parallel with the
fast checks. Workers add 1.2–2.2× within a job.

## After the change

PR #163, merged tree with main `e91628c`, run
[47557643967](https://github.com/ruishinor/green-core/actions/runs/47557643967):

| Job | Wall time | Content |
| --- | --- | --- |
| checks | 1.2 min | probes and conventions, typecheck, 359 integration tests, build, audits |
| e2e (desktop-chromium) | 6.6 min, 5.6 min of tests | 117 passed, 2 skipped |
| e2e (mobile-chromium) | 6.3 min, 5.8 min of tests | 108 passed, 11 skipped |
| e2e (mobile-webkit) | 6.2 min, 5.5 min of tests | 108 passed, 11 skipped |
| comm | 6.2 min, 4.7 min of tests | 21 passed (20 journeys and the owner setup) |
| **Whole required run (`docs`)** | **6.9 min** | was 27.8–36.6 min |

Coverage is unchanged: the same 357 e2e results (333 passed, 24 skipped)
in the same three profiles, and every integration test and journey. Setup
per browser job (checkout, Node, fixture, install, browser) takes 0.5–1.5 min.
That is the price of the parallel jobs. A failure now shows in its own job,
with its first error in the step summary.

## Post-merge readback and WebKit diagnosis

PR #163's [latest PR run](https://github.com/ruishinor/green-core/actions/runs/47558437829) passed on virtual merge `62f0cd2`. Its tracked tree equals landed `46d9e1e` (`4448b7c5`). Both WebKit jobs reported runner `2.338.2` and image `20261129.15.1`. The [push run #509](https://github.com/ruishinor/green-core/actions/runs/47559482754) finished in 9.1 min and 31.3 summed job minutes, versus 10.0 and 30.0 for the latest PR run, and 36.0 and 36.1 for the [serial #162 push](https://github.com/ruishinor/green-core/actions/runs/47554645999). Job minutes are summed wall times, excluding queue time and billing rounding. Different runs sample different runner contention.

- [The failed job](https://github.com/ruishinor/green-core/actions/runs/47559482754/job/145797270122) reported 107 passes, 11 skips and one failure. After `fill("unmatched")`, `workspace-ownership.spec.ts:43` still found one `Testressurs` button after 5 s. Checks, communication and both Chromium jobs passed. Application and `docs` failed as required. The retained trace was retrieved from [artifact 15949142990](https://github.com/ruishinor/green-core/actions/runs/47559482754/artifacts/15949142990) using a fresh download reference after earlier requests returned HTTP 503.
- [Same landed revision, isolated](https://github.com/ruishinor/green-core/actions/runs/47560743624): 30/30 passes at one worker. [Diagnostic-only successor `08e81c5`](https://github.com/ruishinor/green-core/actions/runs/47560848673): two whole mobile WebKit repetitions at three workers, 214 passed, 22 skipped, two failures in `item-visibility` and `route-waypoints`, and both resource-library repetitions passed. The 1.48 GB artifact is a cost of tracing every test. Earlier mobile WebKit map interaction failures existed before the CI split, including #152. These observations cannot isolate a worker-count effect from suite composition, trace overhead or runner variation.
- The trace shows the second fill returned without error and the input still held `Testressurs` immediately afterward and at failure. The saved resource row was focused at failure. `App.tsx` restores focus to that row after two animation frames following Save. This supports a race between the test's next search action and the scheduled focus handoff. The trace does not capture the focus event at the instant of text insertion. The test now waits for post-save focus, checks the unmatched value and excludes the resource, then verifies that restoring the matching query returns it. The product and its existing focus behaviour are untouched. Local WebKit 27.2 ran on Debian 13 with extracted host libraries; the hosted runner uses a different OS image.

Keep the split jobs, profile coverage, zero retries and required aggregate. The diagnostic workflow can match the failing worker count and keeps traces only on failure unless explicitly requested for a small run. If the symptom recurs, compare the same suite and runner class at one and three workers and capture focus, input value and list state. Repeated runs in isolation alone cannot clear a failed full gate.

PR #164's [required run #511](https://github.com/ruishinor/green-core/actions/runs/47565790465) on candidate `2c4c4831` passed the resource-library test but failed the historical overlapping-items journey. The [trace and error context](https://github.com/ruishinor/green-core/actions/runs/47565790465/artifacts/15951484331) show the Add button received a mouse click in phone emulation and note drawing began before any intended task menu item action. The retries waited for a trigger intentionally absent while drawing. The installed React Aria trigger opens on mouse down and on touch completion, and its menu supports releasing the mouse over an item after pressing down on the trigger. This supports an unintended menu action during the mouse click. The shared test helper now uses ordinary touch taps in touch profiles and ordinary clicks on desktop. Workspace search and overlap assertions, product interaction and browser coverage stay in place.

## Mobile WebKit worker comparison after #164

The failure came back after #164 at 3 workers, with #164's fixes in
place. PR #166's [run 47572532404](https://github.com/ruishinor/green-core/actions/runs/47572532404)
at `a8ad52e` (main `67bc2aa` plus the job-summary change) failed
`item-visibility.spec.ts:86`. A tap on "Punkt" in the Add menu started note
drawing (page snapshot: "Trykk på kartet der notatet hører til", 0 points),
and the helper then waited for an Add button that drawing hides. The touch
taps from #164 did not prevent this choice of the wrong menu item.

Full mobile WebKit suite, two passes (216 test runs) per row, with the
[browser diagnostic](../../.github/workflows/browser-diagnostic.yml):

| Code | Workers | Failed | Time | Run |
| --- | --- | --- | --- | --- |
| main `67bc2aa` (with #164) | 1 | 0 | 1176 s | [47570282715](https://github.com/ruishinor/green-core/actions/runs/47570282715) |
| main `67bc2aa` (with #164) | 3 | 0 | 749 s | [47572483312](https://github.com/ruishinor/green-core/actions/runs/47572483312) |
| `859aade` (before #164) | 2 | 0 | 994 s | [47570284971](https://github.com/ruishinor/green-core/actions/runs/47570284971) |
| `decb0bd` (this change, with #164) | 2 | 0 | 748 s | [47573940271](https://github.com/ruishinor/green-core/actions/runs/47573940271) |
| `08e81c5` (before #164) | 3 | 2 | 975 s | [47560848673](https://github.com/ruishinor/green-core/actions/runs/47560848673) |

`859aade` and its 3-worker run 47568530817 (3 failures) used an Add-menu
change that accepted any drawing. That change was withdrawn, because it
would also accept the wrong kind. The 2-worker row is still valid: a wrong
kind would have failed the next selection step, and none did.

Since #164, 3 workers gave 1 failure in 432 WebKit test runs. Single jobs
run 108 tests with no retries, so that rate fails about one WebKit job in
five. Every wrong-item choice and the focus race occurred at 3 workers.
None occurred in 216 runs at 1 worker or in 540 at 2 workers (the rows
above and the required run [47573944363](https://github.com/ruishinor/green-core/actions/runs/47573944363)).
These samples cannot prove that 2 workers removes the failure, but 2 is
the fastest setting without an observed failure. It cost no measurable time
here: 748 s against 749 s at 3, and the WebKit job (6.4 min) finished before
desktop Chromium (8.4 min). Mobile WebKit therefore uses 2 workers. Chromium and the communication
suite stay at 3, with no failure in any hosted run.

Open question for the owner: whether a tap that opens the Add menu can
also choose an item on a real touch device, or only in WebKit's phone
emulation under load. That needs a device check and is a product
question, outside this engineering change.

## Test families: what each protects, where it runs, what it costs

Hosted cost is the serial baseline (run 47510866771), per profile.

| Family | Protects | Overlap | Profiles | Tier | Cost |
| --- | --- | --- | --- | --- | --- |
| Component probes and browser-test conventions (`npm run probes`) | Sync cursor and conflict invariants, CAP cancellation, production config fails closed, server version guard and idempotency; routed specs block service workers | Partly covered by integration tests through real schemas; the probes isolate the guard order cheaply | none | every application change, local preflight | 1 s |
| Typecheck, build, publication inventory | Compile errors, the published file set and map identity | none | none | every application change | 5 s |
| Integration (Vitest, 75 files, 345 tests, disposable PostGIS) | Server, RLS and roles, auth, communication, sync protocol, recovery, exports | Unique: only layer with the real database | none | every application change | 20–30 s |
| Dependency audits | Known high advisories, production and full tree | none | none | every application change and release (fresh) | 2 s |
| Browser e2e (`e2e/`, 79 tests per profile) | Map editing and drawing, recovery (drafts, deleted, drawings), offline and worker lifecycle, import and export, privacy of the source directory, keyboard and focus journeys, accessibility structure and contrast | Desktop and mobile Chromium share an engine. Width-only checks already run on desktop only | desktop and mobile Chromium, mobile WebKit | changes the web app can see (server-only changes skip it) | 7–9 min per profile serial; 5–7 min per job now |
| Communication journeys (`e2e-comm/`, 4 tests) | Messages, help, checks, check-ins, removal, groups, sharing to a group's map, with three real accounts and the API | Unique end-to-end path through the API | 4 (adds desktop WebKit) | application changes | 5.5 min serial; 2.5 min now |
| Rendering benchmarks (`perf.spec.ts`) | Indicative timings | none | opt-in input | targeted | off by default |
| County and regional package specs | Dedicated package builds | none | own workflows, path-scoped | targeted | skipped in the main suite |
| Specialist workflows (restore rehearsal, regional runtime, county packages, source probes, production readback) | Their own inputs | none | none | path-scoped or dispatch | only when their paths change |

**Profiles.** No browser profile was removed. Every failed browser run on
4–5 December included a WebKit failure. Desktop and mobile Chromium
overlap for checks that do not depend on viewport or touch, but no per-spec
equivalence has been shown. Each profile now runs on its own runner, so the
overlap costs runner minutes, not waiting time.

**Removed or consolidated.** Nothing: no family was shown to be redundant
by equivalent meaningful protection.

**Fixed waits.** Seven `waitForTimeout` sites, about 19 s per profile.
They prove time-based behaviour, such as the Undo notice lasting 10 s and
pausing on focus, or a journal delay. They are not readiness guesses.
They could use Playwright's clock instead. That was not done here.

**Repeated validation.** A newer push to a pull request now cancels the
older run. Pushes to main still run the full suite: that run is the
post-merge evidence the shipping playbook asks for. It costs runner time,
and nobody waits for it.

**Caching.** `npm ci` takes 4–9 s and needs no cache. Browser download and
system dependencies take about 30–40 s per job. A cache would still need
the system packages, so it is not worth the extra moving part.

## Preserved diagnostic evidence (branch `claude/diag-webkit-route`)

The temporary branch (head `9b4bf8d`, on top of PR #162's `d402be2`) added
request logging to the shared-map lost-answer journey. It ran it with
service workers allowed and blocked in
[run 47550429142](https://github.com/ruishinor/green-core/actions/runs/47550429142).
Condensed log:

```text
allow  desktop-chromium  controller sw.js; route handler drop; fetched 200; aborted; reached true; server copies 3; retry continue 200
allow  mobile-webkit     controller sw.js; push finished 200 (no route handler); reached false; server copies 3
allow  desktop-webkit    controller sw.js; push finished 200 (no route handler); reached false; server copies 3
block  all three         controller null; route handler drop; fetched 200; aborted; reached true; server copies 3; retry 200; journey passed
```

The [browser diagnostic](../../.github/workflows/browser-diagnostic.yml)
workflow now does this kind of run without a temporary branch.

## GC-PROD-11 timing-oracle qualification – 8 December 2026

All three archived failed traces contained the actual Undo notice and passed focus transfer/announcement. Diagnostic repetition 6 sampled Undo at 93034.940 ms and began the visibility assertion at 103194.285 ms, 10.159 s later, outside the accepted ten-second lifetime. The old oracle waited eight seconds after sequential asynchronous assertions rather than from notice creation. The other two traces are consistent with this mechanism, not conclusive timer-origin evidence. Classification: invalid elapsed-time test oracle under runner scheduling; no demonstrated production timing defect. Historical failures remain valid evidence of the old test failure, not proof of a product defect.

The exact candidate `244f66a35254dca6204204bc99eeb9a16734a86b`, virtual merge `b373d1d730a633c1d535f643e6b2788cc7c479e3` against `6fb727c7c5b15e215e47eb1eaacca5f0b4ae4718`, passed [48117631239](https://github.com/ruishinor/green-core/actions/runs/48117631239): 48/48 targeted mobile Chromium executions (24 each of real-pointer delete/focus/restore and controlled focus timing, three workers, no failures/flaky/skips; job 147659783623, artifact 16193362587), 111 mobile Chromium, 120 desktop Chromium, 111 mobile WebKit, 33 communication, 378 unit/integration and 11 probes. Normal browser skips: 11/2/11 respectively for mobile Chromium/desktop Chromium/mobile WebKit. Hosted typecheck, build, inventory, audits, consumer sweep (zero touched exports) and aggregate/docs passed.

The focused job ran 48 tests in 202 seconds under three workers; normal mobile Chromium ran in 579 s, desktop Chromium 328 s, mobile WebKit 496 s and communication 450 s. Artifacts: normal mobile Chromium 16193283700, desktop 16194966057, WebKit 16195545697, communication 16194422753, checks 16193578629. The earlier 24/24 WebKit/one-worker diagnostic is not equivalent to mobile Chromium/three workers. No change to the normal matrix. The only durable executable change is `reference-slice/e2e/journeys/delete-focus.spec.ts` (blob `6edb91676e276f244e77e548177767d80c108d62`). Real pointer deletion, next-row/heading focus, announcements, keyboard Undo and ordering remain covered. Controlled browser time begins before deletion; pointer is outside the notice. Separate focus-pause and unpaused expiry/recovery checks passed across all three browser profiles. This complementary control rules out a perpetually frozen/suspended timer in the tested path; no deliberate mutant executed. No application, timer duration, synchronization, retry, timeout, worker or gate change. Adversarial self-review only; no independent reviewer available. The focused test observes survival past the original deadline, not an arbitrarily long hold; the unpaused test brackets the accepted duration, not exact timer-origin instrumentation. Hover handling remains unchanged and is not newly qualified.

Temporary diagnostic workflow restored byte-for-byte to base; normal clean-head required CI and post-merge verification must be observed before declaring closure. Local checkout/gh/DNS unavailable; local preflight and consumer sweep not run, hosted sweep passed. No deployment, physical-device, M1/M2 or operational qualification claim. Other PRs and independent issue #165 unchanged.

## GC-PROD-11 clean and post-merge readback – 8 December 2026

**GC-PROD-11 closed (automated deletion/Undo regression qualification).** [PR #176](https://github.com/ruishinor/green-core/pull/176) merged on 8 December at `936b84ace3c8522325d790a5304d2aeaa0a122f7`; clean head `a945e6a15dca6051a7434e30b13aa90156bcdcce`, tested virtual merge `bf6c8decb2045bc03320208d1c14d470a9859955`. The actual merged tree and tested virtual merge tree are identical: `e0cf10bc826ac8835ff309a404c5602277f9ae19`. Both clean required CI [48173039076](https://github.com/ruishinor/green-core/actions/runs/48173039076) and exact-main post-merge CI [48175117645](https://github.com/ruishinor/green-core/actions/runs/48175117645) completed all nine jobs successfully. Each passed 111 mobile Chromium (three workers), 120 desktop Chromium, 111 mobile WebKit, 33 communication, 378 unit/integration and 11 probes, with 24 normal browser skips and zero failures/flakes. All four deletion/Undo scenarios passed on every normal browser profile. Post-merge mobile Chromium job 147863050171, artifact 16226305587. Focused diagnostic [48117631239](https://github.com/ruishinor/green-core/actions/runs/48117631239) passed 48/48 (24 per scenario, three workers); downloaded artifact 16193362587, SHA-256 `f976b407b32567ee80ae500aab394fc53a3657089586e5e9a59c1ac90388c5ed`, JSON independently checked: all 48 first attempts passed, no retries/flakes/skips, exact revision `b373d1d730a633c1d535f643e6b2788cc7c479e3`. The corrected test blob is identical across diagnostic, clean candidate and main.

Clean candidate browser artifacts: mobile Chromium 16222549425, desktop Chromium 16223753149, mobile WebKit 16223004020, communication 16223783177, checks 16221259516. Main artifacts: mobile Chromium 16226305587, desktop Chromium 16225915720, mobile WebKit 16223794994, communication 16226345244, checks 16222399718. Main browser durations 500/382/349 s respectively; communication 337 s. Actual job logs read, not inferred from aggregate status. Disposition: invalid elapsed-time test oracle under runner scheduling; no demonstrated production defect. Earlier failures remain recorded. Exact timer origin in every historical failure is unknown; focus survival past the original deadline and unpaused expiry/recovery are verified, not an unlimited hold or an exact millisecond boundary. No production code, 10 s timer, hover/focus implementation, shared-deletion hold, retry, timeout, worker count or protection changed; all temporary diagnostic configuration removed. Adversarial self-review, not independent reviewer approval; no deliberate mutation run. Local checkout/preflight unavailable; hosted checks and clean-candidate consumer sweep succeeded. This closes only GC-PROD-11, not GC-Q07/Q11/Q15 in full, physical-device/assistive-tech, M1/M2, operational, privacy or release gates. No deployment requested or performed.
