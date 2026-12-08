# Engineering and product qualification register

## Second owner review — 3 December 2026

Baseline `d86acc5` passed integrated/regional/provider checks, but owner captures establish remaining usability concerns. GC-UX-201–210 and revision-bound evidence are in coordinated design/checkpoint. Require current-candidate checks and fresh actual rendering; verify square cycle semantics and failed writes, explicit source-note save and parent return, preparedness search privacy and collapsed coordinates, hidden advanced task controls, long labels/reflow and actual accessibility-tree relationships. Form draft/commit, template and ordering changes remain separate unimplemented gates, as do nationwide municipal catalogue and geospatial fallback reconciliation. No device/assistive-tech or release acceptance inferred.

### Continuation qualification — 3 December 2026

Latest candidate adds source-aware offline printable export, a positive staged Bergen PNG decode exercise, bounded address suggestions, coordinate navigation and presentation fixes. Actual earlier screenshot and trace establish a failed mobile Chromium Save confirmation and a mid-word navigation label at 320px; proposed fixes need fresh browser validation. No closure of physical-device, live suggestion-provider, regional publication or assistive-technology gaps. See checkpoint for run evidence.

## 3 December 2026 UX qualification update

The [coordinated milestone](../07-design/coordinated-ux-milestone.md) records owner acceptance criteria and [checkpoint](../10-roadmap/checkpoint.md) records exact revision/run evidence. Previous passing browser matrices do not close GC-Q07, GC-Q12 or GC-Q14 for the latest owner-directed changes. Verify the compact header and export controls, title-first editor, source/visibility controls, reset and zoom across both languages/themes and responsive widths. Native touch, screen reader, zoom, and offline restart remain separate physical-device exercises. Regional selection does not qualify the still fixture-bound HTML map exporter. Search suggestions need source-specific bounded-request/privacy/error qualification before deployment. No additional acceptance claims or provider clearance.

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
| GC-Q01 | Context router gates its own requests; external host context is unobserved. Observed 5 Dec 2026 (Claude Code cloud session): the host loads AGENTS.md itself and its file tools read any path directly, so the router is bypassable by design | Test a host adapter with allowed and denied paths, direct tool bypass attempts and false acknowledgements; audit actual retrieval | Select host; no claim of universal enforcement |
| GC-Q02 | Static skill pilot; one bounded comparison, 5 Dec 2026: three fresh agents (same provider, one run each) reviewed PR #162 candidate `91d7886` for missed consumers. With the preflight playbook 2/2 found, without it 1/2, with playbook and `npm run sweep` 2/2 ([lessons](lessons-learned.md#engineering-effectiveness-milestone-5-december-2026)) | Repeat across tasks, with another provider and an owner-chosen task; compare missed evidence, owner interventions and incorrect actions | Use [field pilot](../../agents/field-pilot.md); one sample is not independent effectiveness |
| GC-Q03 | No graph database file is written; encryption unqualified | Disposable encrypted store with test keys; verify denied reads without keys, backup, rotation, recovery and deletion | Only if persistence has demonstrated value; qualify engine and host |
| GC-Q04 | Graph CSV fixtures are synthetic, without real coordinates | Synthetic geometry and provenance test, then source-rights and privacy assessment of any proposed real source | No live resource inventory or operational location data in agent memory |
| GC-Q05 | Local scaffold generates folders/templates and label suggestions | Disposable authorized repository; verify labels and templates, repeated execution and no overwrite of existing work | Remote scope and permissions; no automatic creation on existing repos |
| GC-Q06 | Disabled tooling manifest; no qualified autonomous host. Observed 5 Dec 2026 in the cloud agent container: runs as root; egress through a proxy that refused unlisted hosts (Playwright CDN, Actions artifact storage); GitHub token not exposed to the shell | Non-root isolated host, scoped tools, denied egress, secret isolation, resource limits, audit and shutdown tests | Model and provider privacy, cost, access and rollback approval |
| GC-Q07 | Desktop and emulated mobile task flows, including 320 CSS px and keyboard use, validated in #42 | Native zoom, assistive technology and physical-device task completion remain | [46801391644](https://github.com/ruishinor/green-core/actions/runs/46801391644), 45 browser passes; no physical-device claim |
| GC-Q08 | Named `insta-glitch` design source not qualified | Resolve exact upstream identity, revision, rights and relevant component patterns | Do not import an unidentified source |
| GC-Q09 | Python minimum compatibility not yet demonstrated | Run existing graph and context tests on Python 3.10 and current supported runner; verify Node requirements | Use a pinned, qualified setup action or local runtime |
| GC-Q10 | Qualified for the current required-gate arrangement | [46800855763](https://github.com/ruishinor/green-core/actions/runs/46800855763) failed application integration, its application aggregate and required docs job; [46801391644](https://github.com/ruishinor/green-core/actions/runs/46801391644) passed after correction | Active ruleset 28481248 requires strict up-to-date docs; negative and positive hosted evidence observed. No attempted bypass; requalify on gate changes. |
| GC-Q11 | Reference slice: ordered replica writes, terminal recovery ledger, owner membership and revocation, draft recovery, local-only network isolation, private HTTP no-store, invitation renewal and case identity, malformed JSON and signed-out session replay | Shared recovery UI, account proof/lifecycle, account-scoped local storage and real-device exercises remain | [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed at integrated #58; legacy invitation collisions fail migration rather than choosing a role. No real account or mixed-client qualification |
| GC-Q12 | Bounded fixture rights/credit, source parser boundaries, cache repair, independently built A/B worker lifecycle exercised across Chromium and emulated WebKit; mobile Chromium probe releases old clients | Bounded network-denied worker transition now exercised by #62; qualify retention on actual devices and varied persistent/ephemeral profiles, regional source coverage/rights and device lifecycle | [46846817324](https://github.com/ruishinor/green-core/actions/runs/46846817324) failed B offline WebKit readiness; [46848363143](https://github.com/ruishinor/green-core/actions/runs/46848363143) passed all 48 browser tests but B-before-offline WebKit cache was empty. Later [#62](https://github.com/ruishinor/green-core/pull/62) explicitly denied network map repair; [46852102104](https://github.com/ruishinor/green-core/actions/runs/46852102104) passed 77 integration and 48 browser tests, and [46857127518](https://github.com/ruishinor/green-core/actions/runs/46857127518) passed post-merge. This qualifies the bounded emulated scenario, not universal retention |
| GC-Q13 | Four moderate development-tree audit entries historically observed | Exact lock byte-matched; [PR #26](https://github.com/ruishinor/green-core/pull/26) merged after [normal validation](https://github.com/ruishinor/green-core/actions/runs/46784147615): 50 integration and 27 browser tests, zero audit findings at the tested revision | [Post-merge validation](https://github.com/ruishinor/green-core/actions/runs/46785058490) also passed; independently checked artifact 15558687093 reports zero findings in both audits. Later [46881819128](https://github.com/ruishinor/green-core/actions/runs/46881819128) logs confirm zero full-tree findings for tested virtual merge e1cb4ede, exact tree 54b3c735 shared with landed 8738b45; recheck on dependency change and release. Experiment PR #16 closed without merge. |
| GC-Q14 | Production-target web deployment exists; operational readiness not established | Confirm provider source SHA, alias, application smoke, data rights, physical device, shared access and rollback | Preview/reference slice is not an operational release |
| GC-Q15 | Communication and groups (GC-ADR-005 with amendment 1): server, RLS, timed work, retention purge, server switch `GC_COMM`, groups joined by choice, attention across groups including ordinary unread messages, content-free Web Push to a local fake push service; three-account browser journeys (messages, help, checks, check-ins, removal, groups and group pages in Settings, kept drafts, another group's attention) in Chromium and WebKit at desktop and phone size (WebKit in CI only); sharing map content as copies with a group and the group's map (GC-ADR-005 A12–A17: cancel sends nothing, preview, independent copies, viewer, offline, conflict choice, removal revoking the local copy, signed-out refusal, personal map unchanged) in a two-group, three-account browser journey; the shared-content audit (A20–A28: full preview with left-out values, per-copy outcome and retry without duplicates, planning fields on a group's map, membership generation 412 and re-invitation while offline, role change, cross-tab sign-out, remembered account refused, deletion hold at the sync boundary, Velg endring, freshness line, map loading line) in a second browser journey; product completion (A29–A32: membership generation required at the server, 428 without it, and the browser sends nothing without one; a repeated share before the first is confirmed replaces an unsent copy or resends a possibly delivered one unchanged, one copy across two tabs; preview of every copied value; owner role control; deleting one's own account with password, blocked by an owned group or open help, sessions, memberships and push removed, contributions kept; Kopier til Mitt kart) in unit, server and a third browser journey; final reconciliation (A33–A38, 6 December 2026: deletion lists active arrangements including an accepted check-in someone else set up, ends them deliberately with the outcome `account_deleted` and notices, withdraws offered help, still refuses an owned group; ownership handed to a coordinator only on their acceptance, exactly one owner, stale offers refused; private copy origin, editable, never shared or exported; share confirmation bound to the preview; per-outcome share result; another signed-in browser refused after deletion, its offline change not applied, remembered offline access forgotten, Mitt kart kept) in server tests and a fourth browser journey at 390, 1280 and 320 px and with enlarged text (Chromium locally; WebKit in CI), and through Caddy in the third `qual.sh` rehearsal (backup, restore, stop, start, destroy); the date readback always shown (A18); a synthetic qualification host script for Linux and WSL2 with a Quick Tunnel option (`qual.sh`), rehearsed locally over HTTP without opening a tunnel ([setup](../09-operations/synthetic-qualification-host.md)); owner references reconciled ([record](../07-design/communication-reference-reconciliation-2026-12-05.md)) | Real Android Chrome and iPhone home-screen push, a screen reader on the panel and Settings, the owner walkthrough and a five-person usability session real-phone date pickers and keyboards, sharing and the group's map on two phones including the preview details, outcome lines, Velg endring and the freshness line (§8 D), role change, an interrupted share, Kopier til Mitt kart with its copy origin, account deletion, handing a group over, ending active help with the account and a second device after deletion on real devices, including whether and when the others' phones show the notice (§8 E 3–7), the private-use M1 baseline on a phone (§8 F), a Windows WSL2 run of `qual.sh` (not available to the agent); the corrective round of 6 December (GC-ADR-005 Amendment 6: deletion consent bound to the list shown, handover answers bound to the offer, menu clicks) is verified in tests and hosted CI only, its human checks are handbook §8 E5–E6; and whether people understand them without help ([handbook §8](../06-handbook/communication.md#8-device-and-human-qualification)) | Needs the owner to run `./qual.sh start --tunnel` (one session per tunnel address; `qual.sh status` reports a stopped or changed tunnel, A28) (preferred, owner's computer) or another synthetic HTTPS host ([options and setup](../09-operations/synthetic-qualification-host.md)) with VAPID keys for that environment; owner decisions on visibility and retention accepted 5 December 2026; release decision for `GC_COMM=on`; no real participants until then |

## 8 December 2026 reconciliation – open findings

GC-Q07/Q11/Q15: GC-PROD-11 is a confirmed intermittent failure of the mobile Chromium Undo journey, not yet a classified root cause. Exact-revision main #169 run [47642091609](https://github.com/ruishinor/green-core/actions/runs/47642091609) failed at `delete-focus.spec.ts:19`; [47643533041](https://github.com/ruishinor/green-core/actions/runs/47643533041) reproduced 2/12 affected repetitions at three workers. [47649090721](https://github.com/ruishinor/green-core/actions/runs/47649090721) passed 24/24 across two tests in **mobile WebKit at one worker**, not the failing profile. Current docs-only CI skipped runtime checks. Close only after cause classification from trace/timer/interaction evidence, targeted correction if justified, affected load-matched regression and normal current-revision validation; retain real-device acceptance. No timeout/assertion weakening.

GC-PROD-10: bound ownership answers landed #169; withdrawal remains workspace-only in main. Draft [#170](https://github.com/ruishinor/green-core/pull/170) adds offer-specific withdrawal and GC-UX-05 semantic deletion-link contrast; old-head app/restore checks passed, no main merge, current-base validation and real-device/enlarged-text review remain. Issue [#165](https://github.com/ruishinor/green-core/issues/165) resource-library search remains unresolved independently. The sharing contract documentation correction is not closure of its browser defect.

GC-Q10/Q13/Q14: exact-main docs success does not clear the historical application regression; dependency candidates #171/#172 are separate qualifications. Provider alias readback points to #157, not current main; no fresh live smoke or release clearance. All existing human, device, offline, privacy, recovery and pilot gates remain. Exact evidence and actions in [checkpoint](../10-roadmap/checkpoint.md).

## Execution priorities

First address demonstrated product regressions, recovery and access
boundaries. Next qualify existing offline and source contracts and the
dependency candidate. Evaluate optional agent-host and persistent graph
expansion only when a bounded exercise shows value over simpler tools.
Unresolved operational acceptance does not prevent safe documentation or
development work, but cannot be relabelled as release readiness.

## P2/P3 integrated offline and physical-device acceptance

The candidate `reference-slice/e2e/p2-p3-offline.spec.ts` exercises actual
cached-shell startup with Playwright network offline, GeoJSON preview and
explicit import, task links, prerequisite/priority/deadline, acknowledged
save, persisted language and appearance, a second offline restart and a
downloaded localized brief. The existing drawing benchmark and worker
lifecycle tests remain separate regressions. Candidate test presence is
not a pass. Record actual run ID, tested commit/tree and outcome.

For GC-Q07, GC-Q12 and GC-Q14, perform the equivalent end-to-end exercise
on a physical Android/Chrome device and physical iPhone/Safari (browser
and installed web app where supported). Use synthetic local data, an
authorized build with a recorded source SHA, and no live accounts or
operational locations. Record device/OS/browser version, viewport,
installation mode, cache readiness, storage persistence response and
network state. Include:

1. Online initial load; verify map attribution and bounded coverage.
2. Draw, select, edit, explicitly save; verify keyboard does not obstruct
   essential actions and that focus returns after dismissing dialogs.
3. Import a valid and an invalid feature; confirm preview, cancel without
   writes, then import. Create a linked task, deadline and prerequisite.
4. Change language and theme while an object is selected; preserve drafts,
   drawing state, map position and item colours. Verify large text/native
   zoom, focus order, TalkBack/VoiceOver, touch targets and contrast.
5. Disable connectivity at device level, close and restart the app;
   verify cache readiness, retained map features and all local records.
   Edit and save offline; download a brief and backup and verify content.
6. Reconnect; verify local data unchanged, no unintended sharing, and
   normal operation after another restart. Record failures, screenshots
   with synthetic data only, and explicit pass/fail per assertion.

No physical device is exercised by the hosted browser matrix. Native OS
picker strings are device-controlled. The UI theme and compatible local basemap candidate change separately;
online provider compatibility, visual contrast and device acceptance remain separate.
Do not close these gaps without physical observations, nor label the
reference slice a production-qualified system.

The combined candidate additionally tests coordinate capture/correction, recovery after offline restart, and preservation of language/theme. Storage-estimate fixtures verify the injected StorageManager behavior before checking the UI, to distinguish a WebKit fixture issue from a missing dialog or incorrect disclosure. This is not a confirmed repair of the previous WebKit storage failures. Nationwide place selection, regional rights/retention, native touch/keyboard and assistive technology remain distinct M1 acceptance gates.
