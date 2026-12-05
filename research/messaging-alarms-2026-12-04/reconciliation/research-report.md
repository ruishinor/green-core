# Green Core selective communication

Targeted reconciliation, 4 December 2026. Decision basis is Green Core main `da1371b87308b7e791faa9967e770725341bfeb7`, the original research and audit assignments, draft [PR #158](https://github.com/ruishinor/green-core/pull/158), and the earlier delivered package. Findings describe a proposal. Current product decisions remain on main.

## Recommendation

Build a **synthetic in-app inbox** first. Pair a short message to named people with an optional **Viktig** flag, one **Be om hjelp** flow, and one **Be om innsjekk** flow from predefined prompts. Add a real foreground attention mechanism to the experiment. Run a bounded hardware Web Push exercise alongside it so the research can answer whether closed-app attention provides enough value. Use a separate one-time schedule experiment and make **Tilbake innen** and **Framme innen** the two presets for the same deadline model. Sequence product integration independently of these experiments.

Retain private contacts, the native phone hand-off and emergency-number navigation as useful independent actions and as fallbacks. They address a different channel. The in-app message directly answers the original audience requirement. The help request addresses the original personal-alarm idea via a high-priority addressed record and platform-dependent attention. A notification opening or an acknowledgement cannot establish that anyone is on the way.

Real participants and production remain subject to the applicable M2 authority, data and operator gates. Reusable presets and one optional activity summary are supportable in an experiment. Recurrence, general chat, route tracking, push by default, SMS escalation and automated contact with emergency services have no near-term implementation case.

## 1. What changed and why

| Question | Earlier position | Reconciled disposition |
| --- | --- | --- |
| Original in-app messaging objective | External phone/share first, internal free-text deferred | **Prototype now.** One small text field, explicitly named recipients and one inbox. Retain the rejection of a general messenger. |
| Selective civilian alarm | Structured allowed after M2, notification later | **Prototype now.** A help record must be noticeable in the foreground and the closed-app channel must be evaluated separately. Keep official emergency services and staffed response outside the design. |
| Welfare checks | Broad checks deferred or treated as a phase after collaboration | **Prototype immediate predefined first.** Independently test one-time agreement and durable scheduling. Use measured behavior before recurring or unattended follow-up. |
| Physical devices | Required at release | **Pull forward a hardware experiment.** Preserve actual-device acceptance and production gates. |
| Private contacts | Near-term low-risk hand-off | **Retain.** Permit parallel development after product acceptance rather than treating it as an implementation dependency for addressed communication. |
| Draft SQL and browser hand-off claims | Original sample proposed sequence, broad helper functions and SMS variants | **Retain corrections.** Recipient-only documented SMS form plus copy; no speculative delivered state. Safe snapshot/projections, transaction-local role and explicit order if a cursor is ever warranted. |

The original prompt sought sending to chosen users or groups and direct attention. Earlier production sequencing was reasonable. The unsupported inference was that it should also constrain isolated design and feasibility experiments. The earlier audit summary favoured external hand-off and identified handbook and qualification gaps. The operative independent audit **assignment** was read in full. A separate full audit result could not be identified independently. The duplicate titled ZIP in the supplied context has the same reported size as the earlier package, which is insufficient to establish its contents without an independent read. See the [manifest](decision-manifest.md) for evidence status. The current report makes its own findings from the package, revision and source checks.

## 2. Repository and candidate boundaries

The connected GitHub read confirms main `da1371b8…` and research draft #158 at `c3e82472…`. The previous provider lookup bound the public alias to that main SHA. This pass did not requalify a public runtime or a handset. The state relevant to development is:

| Current component | Reuse | Keep separate |
| --- | --- | --- |
| Private preparedness contacts, Dexie and hand-off | Local contact actions and capture of an optional one-shot position. Reuse the earlier hand-off verification and keyboard conventions. | Contact numbers remain private data. An addressed account is selected from an authorised membership roster. |
| Shared reference server, auth and sync | `asUser`, actor/role context, invitation/auth, transaction locks, ordered replay and current membership checks. | Per-recipient inbox and separate retention/visibility. Never put private messages in shared geometry ops. |
| Task, activity and route functionality | `task-links.ts`, `task-planning.ts`, `activity-templates.ts`, `route-waypoints.ts` and `RoutePlanner.tsx`. Use safe context links and explicit small projections. | Separate consent and response. A task assignment, route selection and archive export do not start a welfare arrangement. A private route remains private by default. |
| Workbox worker and UI announce | Preserve install/offline map paths. Use focus and screen-reader announcements for material changes only. | Add notification transport as a dedicated boundary and avoid cross-account caching. |
| Canonical roadmap | WP-2.1/2.2/2.3/2.5/2.7–2.9 for shared deployment, identity, membership, sync, rights, retention and privacy. WP-4.2 is open and WP-4.9 deferred. | Evidence from a fixture changes neither work-package status nor release authority. |

Historical CoRe Awareness remains a useful counterexample. Its early SOS looked backed by dispatch but was local audio and simulated response. Later the high-consequence control explicitly became a local test. A separate loopback shared workspace did use a real message transport. Reuse the separation of actor, command, receipt and state. The new synthetic engine implements its own data and event contracts. [Repository and historical sources G1–G9](sources.md#repository)

## 3. Scope of the in-app experiment

| Need | First vertical slice | Why this is enough to test value |
| --- | --- | --- |
| Ordinary direct or small-group message | One bounded short message, selected list, persistent inbox, no threads/media/read tracking. Use manually selected group results as snapshots of named members, and show the resulting list before sending. | Tests whether Green Core context offsets channel duplication without a messenger commitment. |
| Draw attention | A message marked Important uses the same composer, a prominent labelled card, skip-duplicate foreground notice and optional, user-enabled sound. | A separate generic alarm object would duplicate message severity. Main difference is attention, with no implied human response contract. |
| Ask for help | Short optional text, prominent action, named recipients, explicit Seen / Can help, sender confirmation, cancel and resolve. Short expiry. | Tests who can help and whether ambiguity is reduced. The destination is people the sender chooses. |
| Optional point | Select-and-preview one point from an allowed activity projection or ask for a fresh location by explicit action in a later prototype extension. Store it behind the same audience and short retention. | A position may be useful outdoors but aid coordination can be measured with zero live personal location first. No geocoder call, default precision choice or automatic sharing. |
| Immediate welfare check | Three or four purpose prompts, a single context-appropriate primary reply, delay/call/help as alternatives. Only requester sees other replies. | Low configuration and operational ambiguity. Tests demand, response comprehension and privacy before scheduling. |
| Scheduled check-in | One explicit due time, validated time zone and a new state for participant consent. Optional agreed watcher and bounded activity label. Default manual follow-up, synthetic shared-overdue branch behind explicit consent. | Tests arrivals/return correctly without full recurrence or always-on monitoring. |

The isolated reference includes all four record types, a browser inbox and configurable scheduled prototype, an in-app attention feed, a browser notification and sound path, and tested provider policy at its interface. It intentionally limits live effects to loopback and fixtures. Full multi-user PostgreSQL, real background push, real phones and accessibility validation remain open. See [verification](verification.md).

## 4. Attention and delivery

| Mechanism | Open app | Background / closed app | Conclusion |
| --- | --- | --- | --- |
| Conditional snapshot with foreground polling | Simple, converges after refresh and write. Back off when hidden, stop when off, fresh authorisation on each fetch. | Background timers can be throttled or suspended. | Initial channel. Use visibility-change refresh and cancel stale requests. |
| SSE, WebSocket or managed realtime | Faster cue or invalidation at higher complexity. Can still reconcile via authorised snapshot after reconnect. | Connections can die or be suspended. | Compare only if measured snapshot latency/load justifies an additional stream. Never use broad broadcast to carry private payload. |
| Web Audio and local browser notification | Site can request permission and unlock audio from a user action. Optional short tone with visible equivalent. | Browser-created notifications can remain visible, but a closed tab cannot reliably run the application scheduler. OS controls playback and presentation. | Test as part of the foreground vertical slice. Sound remains optional. |
| Web Push | App server can send a time-limited generic refresh cue to an opted device. | Installed iOS Home Screen requirement and device/browser policies apply. Provider 2xx is acceptance, device presentation requires observation, human acknowledgement requires explicit action. | Parallel bounded experiment on actual systems. Adopt for real participants if it adds meaningful comprehension/response under accepted retention and operations. |
| Container native/local scheduling | Some operating systems offer reliable local notification APIs relative to PWA foreground timers. | Permissions, policy, OS scheduler, power, package and distribution constraints persist. | Outside immediate PWA scope. Revisit an app shell only after demonstrated need. |
| Server job/outbox | Independently computes due state, emits a scoped notice and can retry provider hand-off. | Depends on running infrastructure, job reconciliation, current rights and provider. | Essential to a **shared scheduled** experiment. The UI can compute already-due from server time even if a reminder worker is down. |

App state ladder: local draft → confirmed send attempt → accepted by Green Core or uncertain/failed → available on authorised access. Separately track queued notification → provider accepted / failed / unknown → presented when measured → explicit person response. Home Screen permission, Focus, muted/locked state, OS surface and device replacement require independent tests. Use generic notification text and an authenticated fetch after opening. A delayed already-accepted notice cannot reliably be recalled. [S8–S14](sources.md#delivery-and-time)

**Falsifiable rule.** Run paired synthetic scenarios with the app open, then hidden and fully closed. If the recipient never notices the real cue or confuses the attention flag with contacted help, a foreground-only pass does not establish the alarm experience. Keep an independent phone fallback and judge the result at the level actually tested. Conversely, measuring background cues does not require admitting actual members or qualifying emergency use.

## 5. Operating cost scenarios

USD examples at 4 December 2026, before taxes, exchange, domain, mail, monitoring, backup storage and support. They are neither quotes nor provider choices.

| Scenario | Workload and cost | Conditions |
| --- | --- | --- |
| Local synthetic | Existing workstation, SQLite, no accounts or provider charges. | One process and mock devices. No reach when host is off. A physical-device Push experiment may later use an authorised HTTPS fixture and permitted browser push services. |
| Existing qualified hosting and DB | 25 concurrently active users × 2 h × 3 polls/minute = **9,000 snapshot requests** per session. 20 addressed update events × 4 targets × 2 devices = **160 potential device cues** before cancellations/retries. Incremental spend may be small if existing compute is sufficient. | Measure response sizes, indexes and database pool under concurrency. Browser delivery has variable support. A worker shares compute only if queue health, working set and recovery allow. |
| Small separately operated production candidate | For comparison, a published managed PostgreSQL plan starts at **USD 25/month**. Add **assumed USD 10–25/month** combined API/worker compute allowance, giving **USD 35–50/month**, before optional support and backup/restore needs. | Hypothesis for budgeting. A single lightweight host with locally operated PostgreSQL could cost less in invoices and more in operator work. Daily backup tier alone does not establish tested recovery or outage tolerance. |
| Free hosting | Possible for synthetic/low stakes exercises. A free service that pauses or has a once-daily cron cannot stand in for the shared deadline worker. | Check inactivity, cron precision, connection limits and recovery before relying. |
| Optional paid SMS | 20 missed events × 3 contacts × 2 segments = **120 segments**. A scenario price of USD 0.07 ≈ **USD 8.40** before fees/duplicates. | Current Norway route-specific price was not established on the listing. Get a quote, sender constraints, processing terms and a cap before any real pilot. |

Keep payload less than 2 KB in the expected small-group snapshot where practical, no persistent push payloads containing personal data, and measure missed transitions rather than infer from nominal cost. For recurring capacity, several short one-time jobs per day do not justify a general orchestration engine. In future, same infrastructure could support opt-in task reminders and source freshness work, but those workloads need separate queues, priorities, permissions and failure semantics. [S20–S23](sources.md#costs-and-rights)

## 6. Technology decisions and reversals

| Candidate | Evidence and reuse | Decision |
| --- | --- | --- |
| Green Core patterns | `sync.ts` locking and causal receipts, `db.ts` local actor context, existing worker/announcer and task link models. | Reuse conventions and behavior. A selective feed needs its own access/control tests. |
| PostgreSQL bounded job table | Commit data/pending job together. Claim in a small transaction, lease when crossing process or network boundaries, recheck revision/consent/rights, expire by server clock. `SKIP LOCKED` is appropriate for work distribution, not a user-visible snapshot of all data. | Prototype own minimal logic first. Reuse established locking and replay patterns. |
| Graphile Worker v0.18.1 (MIT) | `sql/000018.sql` `add_job`, `src/workerUtils.ts`, `__tests__/workerUtils.addJob.test.ts` for key replacement and time. Applicable under qualified long-lived PostgreSQL worker. | Leading library spike if own retry/leases/maintenance complexity becomes material. Same transaction outbox contract remains necessary with a separate enqueue connection. |
| pg-boss 12.41.0 (MIT) | `src/plans.ts` for PostgreSQL job claims, `test/transactionalWorkTest.ts` for handler transaction/retry scenarios, `test/scheduleMissedTest.ts` for scheduling tests. | Compare with Graphile only if adoption warrants a queue dependency. No broad workflow engine. |
| web-push v4.0.0 (MPL-2.0) | ESM `src/index.js`, `src/web-push-lib.js`, `test/test-generate-request-details.js` and `test/testSendNotification.js`. Implements established encryption/VAPID paths. | Use as candidate adapter in bounded hardware trial. Confirm version engines, dependency lock and licence duties before integration. No custom protocol/crypto. |
| ntfy / full chat / managed workflows | Extra channel/identity, caching or worker semantics. ntfy documents an upstream route for iOS instant notifications. Matrix/Signal remain valuable existing channels. | No new dependency for the first slice. Reconsider only where a verified need cannot be met by direct hand-off and the bounded design. |

The source register links to actual pinned source and tests. No upstream production source was copied into the new prototype. Earlier benchmark conclusions about SaaS/lone-worker staffing remain intact.

## 7. Decisions that govern progress

- **Now:** iterate on isolated sender, recipient and excluded-user flows, run synthetic tests, prepare a device attention trial and keep private hand-off available as a fallback. Device-only contact changes separately require product acceptance.
- **Experiment:** measure open/closed notification performance, one-time agreed check-in, restart/retry/late follow-up, and one contextual activity label. Treat simulated results as learning about rules.
- **Decide before shared integration:** intended scope of free text, contact consent, location scope, retention, portability, membership identity generations, device ownership and move/revoke behaviors. Name one accountable operator and maintain a clear fallback.
- **Defer or reject:** default recurring monitoring and auto-escalation, coercive presence, silent location sharing, continuous tracking, automatic emergency-service contact, delivery claims based on push acceptance, and unrestricted workspace visibility.
- **Release/operational:** qualify the M2 stack, privacy and restore, physical-device attention, authorisation, useful real workflows and maintenance. Compare synthetic findings with the smallest actually useful feature set. [Roadmap](roadmap.md)
