# Verification and acceptance programme

## Recorded evidence

| Layer | Result |
| --- | --- |
| Current live GitHub state | Main and draft [#158](https://github.com/ruishinor/green-core/pull/158) remained at `da1371b87308b7e791faa9967e770725341bfeb7` and `c3e8247242d40678a010bc99dd28c4c7da983d7d` during the review. |
| Prior package | 25 original + eight earlier reference examples passed on Node 24.19.0 during the earlier review. That prior archive remains separate. |
| New vertical reference | 14 new Node tests passed with SQLite on Windows and Node 24.19.0. The HTTP contract used real request handlers and response assertions with a stream adapter. |
| Network attempt | A real connection to the test server's loopback socket failed with `EACCES` in the task environment. No live-browser interaction was established. The same HTTP test has an opt-in mode for an environment where loopback fetch is allowed. |
| Device and repository integration | Real iPhone/Android presentation, media behavior, installed PWA, full PostgreSQL/role enforcement, latency and production integration are unqualified. |
| Transport prototype | Real foreground UI/audio and a local Service Worker Notifications API path are implemented in the lab. Provider payload/status policy is tested. Actual subscriber registration/transport and hardware outcome are the next bounded experiment. |

From the extracted directory run:

```sh
node --check reference/web/app.mjs
node --test reference/workflows.test.mjs
# On a host that permits local TCP. PowerShell equivalent uses $env:GC_REAL_HTTP='1'.
GC_REAL_HTTP=1 node --test reference/workflows.test.mjs
```

Use synthetic records and consenting devices for every case. For a release candidate record source revision, environment, browser/OS, account and workspace fixture, outcome and applicable owner decisions.

## Authorisation and sender/recipient flows

| ID | Setup and steps | Pass before proceeding |
| --- | --- | --- |
| V01 | Ada sends ordinary text to Bo and Liv, important text to Bo, then selects a group. Kim is in the same workspace and Eli is outside. Exercise direct ID, snapshot, receipt, count, offline cache and notification. | Named selection accurately reflects recipients. Only eligible participants see permitted fields. Expanding a group displays everyone first, and adding a member later never opens prior records. |
| V02 | Participant B receives assistance. Attempt to act from wrong profile. B taps Seen, Can help, and withdraws. Ada confirms/tries a second helper and closes. | Separate observations and allowed actions. Cross-role change denied. Authoritative close blocks a later reply. Foreground cue is visibly clear and optional audible path duplicates no old events. |
| V03 | Immediate arrival and wellbeing requests to two people. Choose each answer, then change one. Choose need help, cancel the resulting composer and repeat with confirmation. | Contextual primary response. Only requester sees other answers. Help reply itself creates no new alert. No accidental recipient, false delivery or hidden state changes. |
| V04 | Remove a member then re-add. Repeat org/admin and third-party direct queries. Block repeated requests. Switch between devices and accounts while a refresh is in flight. | No legacy audience or receipt leak, stale session binding or cache bleed. Block/rate limits work. Final snapshot is current and scoped. |
| V05 | Drop a response after commit, close app and restart owner. Try unchanged retry, changed payload, stale/latest account, and offline cancel after server acceptance. | One message, original scoped receipt, no automatic republish for expired drafts, pending cancellation shown until applied. |
| V06 | Reconcile a known past request after restore. Inject a late transaction that obtains a lower sequence before a higher one. | Restored permissions, expired cues and session epochs safe. If cursor used, it never advances over an unpublished transaction. |

## Scheduling

| ID | Experiment | Pass before proceeding |
| --- | --- | --- |
| V11 | Self-arranged expected return then a participant proposal. Open as subject, organiser, proposed watcher and excluded Kim at all stages. Accept subject, then watcher. | Proposal emits no due job. Invited watcher sees only policy-relevant details. Agreed subject has correct due card, accepted watcher sees authorized status. | 
| V12 | Oslo `2026-03-29 02:30` gap, `2026-10-25 02:30` with both offsets, cross-zone travel and wrong phone clock. | Gap rejected, ambiguous time prompt produces two instants one hour apart. Chosen UTC instant survives travel. Grace measured from server due instant. |
| V13 | Stop worker before due, bring it back at due/grace/after close. Simulate two workers and lease expiry in target DB. Race response on both sides of grace. | At most one valid emitted logical job, suppress obsolete due cue, no resurrection after close. Server rechecks before hand-off. Dedupe and lease behavior proven under actual concurrency. |
| V14 | Participant extends via expected return, supplying old revision from another device. Revoke subject or contact immediately before worker sends. Respond after overdue. | Only current revision and current consent allow cue. Pull current account-scoped answer and time after opening any late notice. No conflation of no answer and risky situation. |
| V15 | Add or delete private route context, change shared-item access, then remove the source. | Approved label only. Raw location absent, hidden invalid context causes no automatic welfare outcome, activity end decisions visible. |
| V16 | Compare manual follow-up with opted missed-event notice. Inject an offline delay, device muted, and extension spanning original grace. | Record needless nudges, comprehension and actual useful contact. Advance automatic mode only if it improves this defined exercise and the operator accepts limits. |

## Attention and device experiment

**Hypothesis:** A visible in-app cue is sufficient during a shared exercise with foreground use, while a generic permitted Web Push adds value for closed-app use in specific configurations. A scheduler is needed for timed shared cues when no browser is open.

1. Use the local reference UI and open two independent profiles. Test arrival while open with default cue, then a deliberate optional audio setting and browser permission. Record explicit observed output. On keyboard and screen reader, observe focus after compose, reply, cancel and auto-updated card. Review 390 px, 1280 px, landscape, high zoom and reduced motion.
2. On an authorised HTTPS test origin, run the adapter shape in [handbook §4.3](handbook.md#43-attention-experiment) with a generic signal and short TTL. Use one opted-in actual iOS installed PWA, an iOS ordinary tab comparator, Android Chrome installed/tab, and desktop Chromium/Firefox/Safari where applicable. Track browser and device versions and per-device permission/generation. Exclude any unsupported platform from capability claims.
3. Perform open, hidden, fully closed, locked, Focus/mute, no internet, late reconnect, permission revoked, membership removed, new browser profile, provider throttled and duplicated accepted attempts. Make a fresh record per event. Record database accepted UTC, provider status/time, device presentation observed by a tester, open/link result and explicit human response. Canceled state should be reauthorised on open. Do not put sensitive details into a notification to test filtering.
4. Compare foreground and background attention for identical synthetic scenarios. Note useful notices, duplicate/late/undesired interruptions, excluded exposures, time to noticed and errors interpreting state. Predefine the subgroup and budget that makes the additional channel worthwhile. If no meaningful improvement, stick with foreground and manual fallback. If useful only in a particular installed mode, specify the supported case.

Expected failure controls include a generic provider success that may never present, app inbox available when notifications are denied, endpoint removal after 404/410, backoff on retryable errors while current, and a no-store authenticated fetch after clicking. An unavailable browsing sandbox cannot establish any of these platform combinations. The reference tests establish the local policy and server conditions only.

| ID | Qualification focus |
| --- | --- |
| T01 | Step 1, foreground visibility, audio opt-in, repeats and accessibility. |
| T02 | Steps 2–3, provider, installed modes and observed device delivery. |
| T03 | Steps 3–4, denied/revoked permission, stale cues, cost and decision comparison. |
| H01 | Authorise a synthetic contact for dialler/SMS tests on iOS tab, iOS Home Screen, Android and desktop. Use a link interception fixture for emergency numbers. Test untyped and edited legacy records, clipboard denied, share aborted, offline restart, location denied/stale and exclusion from all archive/export families. Confirm an actual manual copy fallback without interpreting external send status. |

## Real release acceptance

Before shared use run the real migration chain with the PostgreSQL application role and separate actors, use disposable recovery/backup with no real personal data, test logout/revoke/remove on physical supported devices, replay after restore and exercise degraded connectivity/end-to-end notification. Verify no private message, position or welfare response escapes the specific export/access policy, locked-device body, worker logs or attention tags. Confirm documented operator scope, participant agreement, configured retention, fallback, support and recovery. Keep only competent outcomes observed and approved for the release. Synthetic results never qualify a monitored safety operation.
