# TAKwerx value and technology-transfer assessment

GC-TW-TRANSFER — research record, 10 December 2026. Documented, source-inspected and partly experimentally tested. **Research findings and recommendations only: no architecture decision, roadmap change or implementation authorization.** Builds on, and corrects parts of, the [TAKwerx ecosystem capability inventory (9 December)](takwerx-capability-inventory-2026-12-09.md).

Supporting records (research archive, not canonical):

- [Portfolio assessment and inventory corrections](../../research/takwerx-transfer-2026-12-10/portfolio-assessment.md) (deliverable C)
- [Opportunity register TAKW-001–016](../../research/takwerx-transfer-2026-12-10/opportunity-register.md) (G)
- [Engineering knowledge and non-adoption registers](../../research/takwerx-transfer-2026-12-10/knowledge-and-non-adoption-registers.md) (H, M)
- [Implementation handbook and specifications](../../research/takwerx-transfer-2026-12-10/implementation-handbook.md) (L)
- [Experimental evidence package](../../research/takwerx-transfer-2026-12-10/experiments/README.md) (J)

Evidence labels: **SV** source-verified at a pinned revision; **EX** experimentally verified here; **DOC** upstream documentation only; **INF** inference; **ASM** assumption; **UNK** unknown.

Scope restriction applied (owner decision for this assignment): licences are recorded as factual metadata only, in the portfolio assessment. No legal, licensing or rights analysis was performed, and none is implied by any disposition below. All recommended changes are independent implementations; none proposes copying TAKwerx code.

## A. Executive assessment

**Overall relevance: low as a source of software, modest but real as a source of engineering knowledge.** TAKwerx builds Android ATAK plugins, a privileged single-host TAK appliance (infra-TAK) and CloudTAK add-ons for agency operations. Green Core is a local-first, civilian, browser-based workspace. Almost none of TAKwerx's code fits Green Core's runtime or product. A few of its hard-won practices do address real gaps in Green Core.

**Strongest opportunities (all small, all independent implementations):**

1. **TAKW-001: accept KML/GPX files that omit namespace declarations.** This is an experimentally verified defect (EX, E1). Green Core refuses the whole file in Chromium when it uses an undeclared prefix such as `xsi:` or `gx:`, a pattern the dfpc-coe CloudTAK project reports for ArcGIS exports. A declaration-only repair fixes it, keeps malformed XML refused and costs under 10 ms per 2 MiB file. Effort is about one day.
2. **TAKW-002 and TAKW-003: protect database upgrades before the first real server (M2).** Green Core tests migrations only on empty databases, and its API container applies migrations on every start with no backup first (SV). Following the dispatcher plugin's upgrade tests and infra-TAK's recovery lesson: test upgrades against a populated previous schema (feasibility EX, E3: 0.55 s) and take a backup automatically before pending migrations. Effort is about 2–3 days in total, timed with M2.
3. **TAKW-004: progress, bounded retry and failure reasons for county downloads.** The gap is source-verified. It only matters once county packages are published, which the owner has postponed.
4. **TAKW-005: make every post-merge CI run on `main` complete.** This is one workflow line, after checking run history.

**Strongest engineering lessons:** upgrades need their own tests and a backup taken first; strict parsers need deliberate tolerance; a failed download should not be resumed with bytes that cannot be right; confirm a failure before acting on it; never cache "unreachable" as "absent"; records from elsewhere need an origin namespace and no automatic onward sharing.

**Deliberate non-adoption:** TAK/CoT infrastructure and protocol bridges, continuous position feeds, managed devices, executable plugin marketplaces, the infra-TAK console architecture (a 144,242-line single Flask file orchestrating privileged shell commands), military interface conventions and US-specific data content. Green Core's KML/GPX export already gives one-way file exchange with TAK clients without any TAK infrastructure.

**Revised from 9 December:** the engineering pipeline (former rank 1) is ATAK/tak.gov-specific and largely already covered in Green Core; Guard Dog (rank 2) is deferred to M2; the simulator (rank 3) adds nothing beyond Green Core's separate exercise database. The two highest-value findings (TAKW-001, TAKW-002/003) were not in the earlier inventory.

**Recommended next actions (in order):** see §K. None interrupts the current corrective and M1 qualification work.

**Major limitations:** the GitHub API was unavailable, so issues, PRs, releases and CI results of both projects were not read. The KML experiment ran in Chromium only. How often such KML files reach Norwegian users is unknown. No TAK client was available to test Green Core's KML in TAK. Physical-device behaviour is untested.

## B. Current-state reconciliation

**Inspected revision:** `ruishinor/green-core` `main` at `6bfc86db554167c28785e8acc055d153b2ea82f7` (10 December 2026, merge of PR #182), read-only clone. Push and GitHub API access were not available in this session; live PR and CI state were taken from the [checkpoint](../10-roadmap/checkpoint.md), not independently re-read.

**Baseline relevant to this assessment (SV unless stated):**

| Area | State | Evidence |
| --- | --- | --- |
| Maturity | M1 personal workspace partial; M2 community pilot gates open; production deployment older than `main` (#157) | [checkpoint](../10-roadmap/checkpoint.md), [milestones](../10-roadmap/product-milestones.md) |
| Open corrective work | GC-PROD-12 intermittent browser failures; issue #165; regional source requalification (404s); visual, narrow-text and focus acceptance; M1 physical-device exercises | checkpoint, 10 December |
| Local persistence and sync | Dexie v1–v5 schema; server op-log with idempotent ops, field-level conflicts and replica tags; bounded push batches; Web Locks | `local-db.ts`, `sync-client.ts`, `apps/server/src/sync.ts` |
| Offline maps | Verified 32 MiB parts with per-part SHA-256, resume, range serving from parts; county catalogue empty in production | `parted-pack.ts`, `offline-basemap.ts`, `county-packages.json`, [GC-ADR-004](../04-decisions/GC-ADR-004.md) |
| Interchange | GeoJSON (own format and foreign), KML/GPX import and lossy export; identities never restored on import | `io.ts`, `import-preview.ts` |
| External awareness | MET/NVE CAP parsing with Update/Cancel, explicit extent semantics, source state and cache modules; not user-facing | `packages/sources` |
| Communication | Messages, help, check-ins, push; `GC_COMM=off\|synthetic` | [GC-ADR-005](../04-decisions/GC-ADR-005.md) |
| Server and deploy | Hono + PostGIS + RLS; forward-only migrations with SHA ledger (001–012); Compose qualification host with manual backup/restore; restore rehearsal in CI | `migrate.ts`, `deploy/qualification/`, [operations](../09-operations/README.md) |
| Engineering process | Repository-owned skills, candidate preflight, consumer sweep, lessons-learned register | [AGENTS.md](../../AGENTS.md), [GC-ADR-002](../04-decisions/GC-ADR-002.md) |
| TAK position | CoT/TAK "avoid until a partner requires it" (archived handbook 09); Meshtastic/TAK bridge is M5 condition GC-A05 | [milestones](../10-roadmap/product-milestones.md) |

**Existing research reconciled:** the 9 December inventory remains valid as a capability catalogue. Its rights statements are left as they are; this assignment does not review them. Its ranking is revised in §A, and the corrections are listed in [portfolio assessment §3](../../research/takwerx-transfer-2026-12-10/portfolio-assessment.md#3-corrections-and-changes-since-the-9-december-inventory).

## C. Portfolio assessment

See the [portfolio assessment](../../research/takwerx-transfer-2026-12-10/portfolio-assessment.md). In summary: 37 public repositories at pinned commits. Three are forks: CloudTAK (dfpc-coe), CloudTAK-Plugin-Lightning and ATAK-Weather-Plugin. None is archived. The 21 per-plugin repositories are subtree publications of one Android monorepo (`atak-plugins`). The engineering-notes repository is private and was not accessible.

## D. Capability and technology-transfer matrix

| TAKwerx capability (source) | Green Core counterpart | Gap | Mechanism | Feasibility | Value | Alternative preferred? | Evidence | Disposition |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tolerant KML/GPX conversion (CloudTAK, upstream) | `import-preview.ts` | Verified defect | Independent adaptation | High | Medium | No | EX | TAKW-001 adapt |
| Upgrade-from-populated-schema tests (dispatcher) | Fresh-database migration tests | Verified gap | Engineering practice | High | Medium–high at M2 | No | SV+EX | TAKW-002 adopt |
| Pre-upgrade dump (infra-TAK recovery) | Manual `qual.sh backup` | Verified gap at M2 | Knowledge → script | High | High at M2 | No | SV/DOC | TAKW-003 conditional |
| Staged, retried, explained downloads (map-depot) | Parted, verified, resumable | Partial (UX/reliability) | Implementation pattern | High | Medium once published | Retain until publication | SV | TAKW-004 prototype |
| Per-commit post-merge CI group (infra-TAK) | Per-ref group | Plausible | Practice | High | Low–medium | No | DOC | TAKW-005 adopt after check |
| Alert/zone failure semantics (ipaws-alerts) | `source-state.ts` | None yet | Knowledge | — | Medium in P4 | — | SV | TAKW-006 knowledge |
| Signed runtime catalogue (etl catalogue) | Build-time catalogues | None | Architecture | High | Nil now | Retain | EX | TAKW-007 defer |
| Simulator (infra-TAK) | Separate exercise database | None | — | — | Low | Retain | DOC/SV | TAKW-008 retain |
| Guard Dog monitors (infra-TAK) | `/livez`, `/healthz` | No server in use | Knowledge | Medium | Medium at M2 | Minimal external check | DOC | TAKW-009 defer |
| Dispatcher assignments (dispatcher) | Tasks, no claims | Future M4 | Concept | — | Low–medium | — | DOC | TAKW-010 defer |
| CrossTAK/Client Feed provenance (CrossTAK, infra-TAK) | Imports without identity | None now | Concept | — | Low | — | DOC/SV | TAKW-011 knowledge |
| CoT/TAK exchange | KML/GPX export | None demonstrated | Interoperability | — | Low | KML/GPX | DOC | TAKW-012 retain |
| ATAK plugins, appliance services, feeds | — | — | — | Incompatible or out of scope | — | — | SV/DOC | Reject (N-01–N-13) |

## E. Domain-specific findings

Only findings that inform a decision are recorded; domains with no material finding say so.

1. **Geospatial information management.** No change to the mapping architecture is warranted. Import robustness (TAKW-001) is the only verified gap. TAKwerx's geometry tools (FOBS split/join, PLSS packs) offer nothing that Green Core's editor and PMTiles pipeline lack for its scope (INF).
2. **Personal preparedness and planning.** No transferable TAKwerx capability. Its preparedness content is US agency data (N-09).
3. **Civilian situational awareness.** Knowledge only, for P4 (TAKW-006): keep "unreachable" separate from "absent", show items whose relevance cannot be computed, and say "not covered here" rather than showing nothing. Sit Rep's principle "every line is a fact an agency published; adds no rating of its own" matches Green Core's rule not to treat warning geometry as verified impact.
4. **Communication and coordination.** Green Core's selective messaging, help requests and agreed check-ins are more privacy-conscious than the TAK patterns inspected (CrossTAK sends position every 10 s; Client Feed publishes connected clients). Exclusive claims (TAKW-010) are relevant only at M4.
5. **Shared information and collaboration.** Green Core's field-level conflict model, membership generations and share preview were not matched by anything inspected. Retain.
6. **Offline-first and disrupted connectivity.** Map Depot's download behaviour (TAKW-004) improves resilience to interrupted transfers once packages are published. Green Core already resumes at part granularity with verified bytes. Every candidate considered keeps personal workflows independent of remote infrastructure.
7. **Data models and lifecycle.** Upgrade testing (TAKW-002) is the material lesson. CoT's object model (uid, type code, stale time) is not semantically compatible with Green Core's item model (kind, provenance, verification, observed and valid times). Matching field names would hide different meanings.
8. **Networking and exchange.** No server-to-server or peer protocol is warranted. TAK's channel-based publish/subscribe model suits agency operations, not voluntary small groups.
9. **Interoperability.** Interoperability is a spectrum, and Green Core is already at the right point: file export and import (GeoJSON, KML, GPX). No CoT adapter, TAK server or bridge. This can be reconsidered only with a named partner (GC-A06) or a repeated disconnected-use need (GC-A05).
10. **Security and privacy.** Hash-pinned installs and SHA-pinned actions are already equivalent (TAKW-013). TAKwerx's security assumptions do not hold for Green Core: a trusted operator with root, agency-managed devices and continuously connected clients. The signed-catalogue pattern is sound (EX) but unnecessary while catalogues ship inside the build.
11. **Infrastructure and deployment.** Adopt the pre-upgrade backup (TAKW-003). Defer monitoring to M2 in minimal form (TAKW-009). Do not adopt the appliance model (N-01, N-02).
12. **Software engineering and QA.** In value per hour, the engineering practices exceed every functional transfer: upgrade tests, post-merge run integrity, tolerant-parser tests. Green Core's own recurrence prevention is already comparable to TAKwerx's.
13. **Product design, accessibility and human factors.** No interaction pattern was adopted. Two wording principles fit Green Core's language rules: alert text that names where to act and what was not done (K-07), and plain refusal messages for conflicts (K-15). TAK's radial menus, callsigns and symbology are rejected (N-08).

## F. Comparative assessment

| Opportunity | Retain current | Simpler independent | TAKwerx-derived approach | Other technology | Chosen and why |
| --- | --- | --- | --- | --- | --- |
| TAKW-001 | Users repair files by hand; total failure today | Declaration repair (~20 lines) | Port xml-js converter | `text/html` lenient parsing (loses semantics) | Declaration repair: smallest change, keeps `togeojson`, EX-tested |
| TAKW-002 | Acceptable only while no real data exists | SQL fixture at chosen levels | Same pattern as dispatcher | Restoring real dumps (forbidden) | SQL fixtures through the real `migrate()` |
| TAKW-003 | Manual backups, easy to forget at the critical moment | Dump when migrations are pending | Same as infra-TAK pre-move dump | Provider snapshots (host-specific) | Automatic dump only when pending |
| TAKW-004 | Correct but opaque; acceptable until publication | Progress, retry and reasons in page | Map Depot's per-unit retry/backoff | Background Fetch (no iOS), service-worker downloads (complex) | In-page changes, after publication decision |
| TAKW-005 | Manual dispatch when a run is missing | One-line group change | Same as infra-TAK | — | Group per commit, after one check |
| TAKW-007 | Build-time catalogue (adequate) | — | Ed25519 + serial floor | Full update framework | Retain; revisit only with runtime catalogues |
| TAKW-012 | KML/GPX export (adequate) | — | CoT adapter | TAK server bridge | Retain |

## G–H, J, L, M. Registers, experiments and handbook

See the supporting records listed at the top. The opportunity register gives every field required for each TAKW entry. The knowledge register lists K-01–K-15. The non-adoption register lists N-01–N-16.

## I. Architecture assessment

No opportunity needs a new component, service, abstraction layer or architectural change. Receiving boundaries:

| Opportunity | Boundary | Inputs / outputs | Failure and offline behaviour | Removal |
| --- | --- | --- | --- | --- |
| TAKW-001 | Inside `previewMapXML` (web, local) | XML text → same preview result | Malformed input still refused; offline unaffected | Revert one function |
| TAKW-002 | Test only (`tests/upgrade.test.ts`, fixtures) | Fixture SQL → assertions | Blocks PR on failure | Delete test |
| TAKW-003 | `qual.sh start` (deploy script) | Ledger + image migrations → dump + metadata | Backup failure prevents migration | Revert script |
| TAKW-004 | Inside `ensurePartedPack` + county row UI | Parts → progress events, failure reason | Retries bounded; verified parts kept; offline serving unchanged | Revert |
| TAKW-005 | Workflow concurrency key | — | — | Revert two lines |

```
           ┌──────────── web client (local-first) ────────────┐
 file ───▶ │ import-preview.ts ──(TAKW-001 repair on retry)──▶ items (Dexie)
 parts ──▶ │ offline-basemap.ts ─(TAKW-004 progress/retry)───▶ Cache Storage ─▶ sw.ts range
           └───────────────────────────────────────────────────┘
           ┌──────────── server (M2 only) ─────────────────────┐
 image N+1 ▶ qual.sh start ─(TAKW-003: pending? → backup)─▶ migrate.ts ─▶ PostGIS
 CI ──────▶ tests/upgrade.test.ts (TAKW-002: fixture@N → migrate() → asserts)
```

**Consequences of non-adoption:** TAKW-001, file imports from some producers keep failing with no remedy; TAKW-002/003, the first real-data upgrade could fail without a tested path back; TAKW-004, opaque large downloads once counties are published; TAKW-005, occasional missing post-merge evidence. None blocks M1.

## K. Prioritised roadmap proposal (not an approved roadmap change)

| Group | Work package | Opportunities | Preconditions | Reconsider/trigger |
| --- | --- | --- | --- | --- |
| Immediate, low complexity | WP-T1 KML/GPX tolerance | TAKW-001 | After current corrective items; one small PR | — |
| Engineering practice | WP-T2 Post-merge run per commit | TAKW-005 | One look at Actions history | — |
| Next approved milestone (M2 preparation) | WP-T3 Upgrade safety | TAKW-002, TAKW-003 | M2 hosting direction known | Starts when a real-data server is scheduled |
| Small experiment | WP-T4 County download feedback | TAKW-004 | County publication approved, or M1 offline exercise uses a county pack | Publication decision |
| Medium term | P4 adapter acceptance additions | TAKW-006 | First user-facing external source | — |
| Medium term | Minimal pilot monitoring | TAKW-009 | M2 server running | Real participants |
| Longer term | Exclusive claims | TAKW-010 | M4 | — |
| Deferred | Signed runtime catalogue | TAKW-007 | Any catalogue fetched at run time | — |
| Rejected | N-01–N-16, TAKW-016 | — | — | New product assumption |

Do not interrupt GC-PROD-12 diagnosis, issue #165, the #170 follow-up, regional source requalification, visual/narrow-text acceptance or the M1 physical-device exercises for any of these.

## N. Owner decision register

Only two decisions need the owner. Everything else is covered by existing authority (P2 import scope, CI practice, P4 acceptance) or by technical evidence.

| # | Decision required | Context | Alternatives | Consequences | Recommendation | Evidence | Uncertainty |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OD-1 | Make "upgrade tested against a populated previous schema, and automatic backup before pending migrations" an M2 exit criterion | M2 exit gate already lists qualified server, restore and recovery; it does not mention upgrades | (a) Add to M2 gate; (b) leave as recommended practice; (c) decline | (a) about 2–3 days before M2 and a tested way back from a bad upgrade; (b) depends on whoever runs M2 remembering; (c) first real upgrade untested | (a) | SV gap, E3 feasibility, infra-TAK recovery lesson | Hosting model for M2 not yet chosen |
| OD-2 | Reaffirm that TAK interoperability stays at file exchange (KML/GPX/GeoJSON) until GC-A05 or GC-A06 is triggered | Existing roadmap already conditions TAK bridges on M5 triggers; this research found no reason to change that | (a) Reaffirm; (b) commission a CoT export study | (a) no work; (b) effort without a named partner | (a). This is a confirmation, not a change; skip it if the existing M5 wording is considered sufficient | §E.9, TAKW-012 | No TAK client test of Green Core's KML |

## Independent review and corrections (self-review, labelled as such)

This review was done by the same agent that wrote the research. It is not an independent reviewer approval. It challenged the draft from the perspectives the assignment named, and changed the following:

| Challenge | Perspective | Finding | Correction made |
| --- | --- | --- | --- |
| Overestimated relevance? | Sceptical architect, independent reviewer | Early drafts carried Guard Dog, simulator and pipeline as top items from the 9 December ranking | Re-ranked from receiving-side evidence. The three are now deferred, retained or knowledge-only. |
| Upstream mistaken for TAKwerx? | Independent reviewer | The tolerant KML parser is in the TAKwerx CloudTAK fork but originates upstream (dfpc-coe) | Attribution corrected throughout. Provenance verified: the change was authored in dfpc-coe CloudTAK (commit `0ae528c0`, present at dfpc-coe HEAD `5f09628`). Provenance table added (portfolio §4). |
| Recommending without a problem? | Product owner | Signed catalogue (TAKW-007) had a verified mechanism but no Green Core problem | Changed to Defer, with a stated trigger |
| Overstated a defect? | Developer, end user | TAKW-001 is verified in Chromium, but real-world prevalence is not | Prevalence marked UNK/DOC; WebKit test added to acceptance; benefit rated Medium, not High |
| Unverified CI claim? | Maintainer | TAKW-005 depends on GitHub behaviour (DOC) and unknown occurrence | "Adopt after one check" instead of an unconditional recommendation |
| Unsupported comparative claim | Independent reviewer | A draft sentence claimed Green Core's conflict model is "ahead" of TAKwerx's | Removed; replaced with a statement limited to what was inspected |
| Premature work? | Product owner, maintainer | TAKW-004 has no users until counties are published | Tied to the publication decision; not scheduled before it |
| Scope expansion? | Product owner | No new user-facing capability is proposed. All items fix, test or protect existing behaviour. | None needed |
| Browser/mobile limits | Reliability engineer | Background Fetch considered for TAKW-004 | Rejected (no iOS support); in-page approach kept |
| Privacy | Security and privacy engineer | Position feeds and live linking were considered only in order to reject them | Recorded as N-03 |
| Accessibility | Accessibility specialist | TAKW-004 adds a progress bar | Spec requires an accessible name and value, one announcement, no focus moves |
| Licensing scope | Owner decision | The 9 December inventory contains rights statements | Not extended or repeated; licences only as metadata here |
| Experiment honesty | Independent reviewer | E3 used stand-in auth tables, `gc_owner` and PostgreSQL 16 | Limitations stated in the experiments record; S2 requires the real runner, real Better Auth migrations and `gc_app`/RLS assertions |

**Residual limitations:** the GitHub API was unavailable, so neither project's issues, PRs, releases or CI history were read, and Green Core's live PR state was not re-read. The private `atak-plugins-notes` repository was not accessible. Source reading was targeted, not exhaustive; for example, infra-TAK `app.py` was measured, not read. E1 ran in Chromium only. No TAK client test, physical device, real ArcGIS export or upstream dfpc-coe CloudTAK comparison was performed.

## Answers to the final research questions

1. **Overall practical relevance:** low for software, modest for engineering knowledge (§A).
2. **Most valuable repositories:** cloudtak-dispatcher-plugin (upgrade tests), CloudTAK (import robustness, upstream origin), map-depot (download behaviour), infra-TAK (CI, recovery, monitoring knowledge, negative example).
3. **Little or no relevance:** the 19 repositories named in portfolio §5, plus the per-plugin repositories whose only transferable content is captured in the registers.
4. **Greatest user value:** TAKW-001 (files that fail today will import); TAKW-004 after publication.
5. **Greatest engineering value:** TAKW-002 and TAKW-003 (upgrade safety), then TAKW-005.
6. **Implementations to strengthen:** KML/GPX import, the migration test suite, the qualification-host start procedure, the county download loop, CI concurrency.
7. **Leave unchanged:** sync and conflicts, sharing, exercise isolation, source state, CAP parsing, offline part verification, interchange formats, the deployment model.
8. **Learning without importing software:** K-01–K-15.
9. **Architectural patterns worth adapting:** none needed now. A signed runtime manifest becomes relevant only with run-time catalogues (TAKW-007).
10. **Techniques to investigate further:** declaration repair (TAKW-001), per-part bounded retry with reasons (TAKW-004), fixture-based upgrade testing (TAKW-002).
11. **Isolated components suitable for transfer:** none. No TAKwerx component is a better transfer unit than an independent ~20–100-line implementation.
12. **Better implemented independently:** all recommended items.
13. **Upstream technologies preferable to TAKwerx's implementations:** keep `@tmcw/togeojson` plus a repair rather than CloudTAK's port; use the browser's Web Crypto or build-time trust rather than an openssl-based verifier; use the container restart policy rather than Guard Dog restarts.
14. **Interoperability with genuine value:** file-based KML/GPX/GeoJSON exchange, which already exists. Import tolerance (TAKW-001) improves it.
15. **Interoperability without TAK infrastructure:** yes, one-way through files (DOC on the TAK import side; test outstanding).
16. **Unsuitable for browser and local-first operation:** ATAK plugins, background services that assume a persistent process (Guard Dog-style agents on clients), always-on socket streams, Background Fetch on iOS, privileged host consoles.
17. **Reliability and disrupted connectivity:** TAKW-004 (download), TAKW-006 (source semantics), TAKW-002/003 (upgrade safety).
18. **Infrastructure, diagnostics and maintainability:** TAKW-003, TAKW-005, K-06–K-08 at M2.
19. **Civilian usability:** plain, specific failure reasons (TAKW-004), refusal messages that say where the conflict is (K-15) and alerts that name the place to act (K-07). No TAK interaction patterns.
20. **Disproportionate complexity:** TAK Server, federation, Authentik/LDAP, ETL runner, marketplace, device management, video, CoT bridge, appliance console (N-01–N-05, N-10).
21. **Problems solved more simply through transfer:** KML import failures; untested upgrades.
22. **Mistakes Green Core can avoid:** growing one unbounded privileged module (N-01); untested upgrades; treating network failure as absence; silently cancelled post-merge runs; resuming towards wrong bytes; live position sharing as a default.
23. **Smallest independently valuable opportunity:** TAKW-005 by effort; TAKW-001 by value per effort.
24. **Only after existing milestones and qualification:** TAKW-002/003 (M2), TAKW-004 (publication), TAKW-006 (P4), TAKW-009 (M2), TAKW-010 (M4).
25. **Deliberately not adopt:** N-01–N-16.
26. **What the owner should do next:** see the ordered list below.
27. **Material uncertainties:** prevalence of undeclared-prefix KML among Norwegian sources; WebKit/Firefox behaviour; whether `main` post-merge runs were ever cancelled; M2 hosting model; device behaviour for large county downloads; TAK client import of Green Core KML.

**Owner's next steps, in order:**

1. Decide OD-1 when M2 planning starts. No action is needed before then.
2. Optionally confirm OD-2, or treat the existing M5 wording as sufficient.
3. Let normal maintenance pick up WP-T1 (TAKW-001) and WP-T2 (TAKW-005) as small PRs after the current corrective items.
4. Tie WP-T4 (TAKW-004) to the county publication decision.
5. Archive this research. Revisit TAKwerx only if a trigger in §K occurs, rather than repeating broad reconnaissance.

## References

Source repositories (accessed 10 December 2026; commits as listed in the [portfolio assessment](../../research/takwerx-transfer-2026-12-10/portfolio-assessment.md)):

- TAKwerx. (2026). *infra-TAK* (Version v10.4.14-alpha, commit 7ee72d9) [Source code]. GitHub. https://github.com/takwerx/infra-TAK/tree/7ee72d9131599fd6ae638220fee748ff645ff5b6
- TAKwerx. (2026). *infratak-etl-catalog* (commit 2479f27) [Data set]. GitHub. https://github.com/takwerx/infratak-etl-catalog/tree/2479f27451b9ae139180397492d2be8c6b2b58bb
- TAKwerx. (2026). *cloudtak-dispatcher-plugin* (Version 1.8.4, commit 504425c) [Source code]. GitHub. https://github.com/takwerx/cloudtak-dispatcher-plugin/tree/504425cb9c742967bfbc63898abec946c217cc01
- TAKwerx. (2026). *cloudtak-crosstak-plugin* (Version 0.6.2, commit 8a8d5cc) [Source code]. GitHub. https://github.com/takwerx/cloudtak-crosstak-plugin/tree/8a8d5ccfb83fc538d91246cd082be53e35287651
- TAKwerx. (2026). *CloudTAK* (fork of dfpc-coe/CloudTAK, commit 6362fa1) [Source code]. GitHub. https://github.com/takwerx/CloudTAK/tree/6362fa1ff0fb8813dbc0c87448bfed112fec89aa
- TAKwerx. (2026). *map-depot* (Version 1.17, commit 204126a) [Source code]. GitHub. https://github.com/takwerx/map-depot/tree/204126a777c5769492388c4ca492ff95f60439e2
- TAKwerx. (2026). *ipaws-alerts* (commit 7628cf9) [Source code]. GitHub. https://github.com/takwerx/ipaws-alerts/tree/7628cf9c6b124871764496857d1bd6b9d6375008
- TAKwerx. (2026). *sit-rep* (Version 0.10, commit 3b455ba) [Source code]. GitHub. https://github.com/takwerx/sit-rep/tree/3b455bab6dd893c9a524df9c56fbfc337bd03624
- TAKwerx. (2026). *atak-plugins* (commit 93eac02) [Source code]. GitHub. https://github.com/takwerx/atak-plugins/tree/93eac0276a64289df99025ee9f6408eafebd54ed
- TAKwerx. (2026). *atak-plugin-pipeline* (commit 379c740) [Source code]. GitHub. https://github.com/takwerx/atak-plugin-pipeline/tree/379c7408d39f9eceb567c92abb777d341ce9e536
- dfpc-coe. (2026). *CloudTAK* (commit 5f09628) [Source code]. GitHub. https://github.com/dfpc-coe/CloudTAK/tree/5f096283d46c7c66fe384903e6d217a7a60f9ac5
- MacWright, T. (n.d.). *@tmcw/togeojson* (Version 7.1.4) [Software]. npm. https://www.npmjs.com/package/@tmcw/togeojson
- Bray, T., Hollander, D., Layman, A., Tobin, R., & Thompson, H. S. (2009). *Namespaces in XML 1.0* (3rd ed.). W3C. https://www.w3.org/TR/xml-names/
- GitHub. (n.d.). *Control the concurrency of workflows and jobs*. GitHub Docs. https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs
