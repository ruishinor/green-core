# Coordinated visual hierarchy and operational usability milestone

## GC-UX-214–215 — 3 December 2026

Owner supersedes pilot-facing copy and internal actor language. Ordinary local edit metadata uses Me/Meg with minute timestamp, optional manually authored reference distinct from actual actor identity. ReferenceName is optional local item content, never an authorization credential; domain/operation guard, personal archive v6 and exercise archive v3 preserve older formats. Reference commits through explicit Save; other form transaction redesign remains open. About uses the owner English text and Norwegian translation; remove pilot-participation draft from runtime settings, preserve actual data/privacy/recovery controls and technical release gates outside UI. Version 0.1.0 selected as initial product label (not maturity certification); one release.json plus generated UTC build date displayed in footer/About. Regional test labels removed from UI, staged publication restriction unchanged. No deployment or bypass of required checks. Verify exact candidate and cross-consumer tests before merge.

## Workspace ownership and resource access — 3 December 2026

Owner requirements GC-UX-211–213: editable personal workspace label propagated to ordinary TXT/HTML, GeoJSON, KML/GPX and full personal recovery archive; dedicated resource view over existing map items and separate private preparedness records; deliberate clipboard actions for contact method, complete contact details, resource text, editable title/note and returned nearby addresses. Candidate uses a validated 80-character local metadata key, named personal archive v5 with strict older readers retained, explicit Save (blank restores localized default), fixed exercise identity, a fifth Resources perspective, and one reusable copy button. No automatic sharing, clipboard reading, provider request or new contact storage. Existing private preparedness exclusions from ordinary export/backup remain intentional; user-defined name is not authentication or workspace ID. A nearby-address result is not a verified assigned address. Library record editing reuses existing form/selection contracts; richer typed phone/email fields, persistent address association and deliberate private contact export remain separate decisions. General item forms retain existing autosave until transactional redesign. Fresh browser validation, narrow-screen reflow and actual device clipboard qualification required. No provider deployment.

## Owner clarification — municipality search, source dismissal and mainland maps

PR #149 merged at `cf0fb8aa810d17f25226a29b37bb3f1797677ec1` after required integrated 47100450800 and regional 47100450494 passed. The merged pack is the 9,208,660-byte mainland Kartverket overview (z3–9), not street-level or territorial coverage. DSB is the dated nationwide register of 555 public shelters. Reconcile both into #148, preserve opt-in download, attribution, exercise isolation, and cache verification. The integrated regional catalogue also retains sourceDate/credit for printable exports; raster export is newly adapted and requires validation. Source backdrop and native Escape dismiss to the underlying workspace; explicit Close returns to Settings; an active save cannot be dismissed. Municipality selection searches the separate local reviewed destination catalogue, blank/unmatched queries produce no suggestions, and selecting a result exposes only known links. Catalogue currently has three reviewed entries, not nationwide municipal information: no municipal directory exists in #149, and direct Brønnøysund retrieval failed DNS. Do not infer municipal sources from shelter addresses. The next audit must target the integrated verified revision, not the old preview.

## Owner preview review — 3 December 2026 (second feedback round)

Observed preview `d86acc5500fc41509f591d90d14c36c13e53321c`, deployment dpl_Bv23pRJzigVStVd1FdCNzzWTdxCi; main `b129085e2975bb003e3910babf8cc1eb3f75c47e`; PR #148 open; parallel PR [#149](https://github.com/ruishinor/green-core/pull/149) at `b860db6c3ef3adca0cc088a6872bf36e2e671d31` changes mainland offline cartography, shelter search and overlapping App/i18n/catalog code. Do not overwrite or silently combine it. Baseline [integrated 47017239236](https://github.com/ruishinor/green-core/actions/runs/47017239236) passed 200 integration and 238 browser tests, five skips, zero dependency audit findings; [regional 47017239284](https://github.com/ruishinor/green-core/actions/runs/47017239284) and [source 47017240892](https://github.com/ruishinor/green-core/actions/runs/47017240892) passed. Prior passing CI did not establish owner usability acceptance.

Evidence: five owner screenshots and sampled frames at 45-second intervals from two owner recordings (390 and 418 seconds). First recording 2:20 preparedness coordinate fields, 3:05 template selector, 3:50/4:35/5:20 task editor, 6:05 household links; second recording 0:05/0:50 overview/editor, 2:20 settings, 3:05/3:50 sources, 4:35 main after source exit, 5:20 exercise layers, 6:05/6:50 narrow device emulation/DevTools. No independent fresh interaction or audio review. DevTools shows an ARIA labelled-by warning; exact originating element not established. Keep captures outside repository.

| ID | Owner requirement / observed defect | Candidate disposition and acceptance |
| --- | --- | --- |
| GC-UX-201 | Ordinary task rows do not show status distinctly and require a select | Three-state square cycle button: open/blank → done/green → cancelled/orange → open; icon and text, keyboard and committed-state feedback. Preserve pre-existing in_progress in editor/domain, show distinct state, next action done. Validate rollback, reload, filtering, accessible name, colour contrast and touch. |
| GC-UX-202 | Labels and native controls collide, help icons float in full empty rows; overflow | Shared spacing, sizing and wrapping fixes, align municipal help with label. Verify 320–desktop, zoom, native menus, both languages/themes, long labels. Not universal visual acceptance. |
| GC-UX-203 | Preparedness places expose raw coordinates and lack normal search | Reuse qualified address/place picker, no map-provider switch, no automatic disclosure of saved coordinates, explicit Save; coordinates collapsed/reset and not displayed in rows. Exercise remains local only. Extend to note/resource/location-bearing forms after inspecting domain. Contact method itself need not be geographic. |
| GC-UX-204 | Task editor exposes scheduling/link/source/verification irrelevant to ordinary editing | Default hides these controls and shows last updated and actor. Advanced icon deliberately reveals retained capabilities; existing records/contracts preserved. Local actor is not a verified person. Determine whether advanced capabilities belong elsewhere after workflow research. |
| GC-UX-205 | Source note save/close strands user outside Settings | Keep source directory open after save, close returns to Settings/About; verify repeated save, failure, cancel, keyboard focus and Escape. |
| GC-UX-206 | Changes commit before explicit Save | Confirmed intentional prior autosave (DraftField timer/blur/pagehide/unmount), not a random persistence bug. Owner supersedes prior Save-as-acknowledgement contract for forms. Open: implement atomic draft/commit for existing/new records, clear Save/Discard/Keep draft semantics, journal recovery, navigation guards, interruption, no uncommitted export/sync. Direct status/map actions may persist immediately where obvious. Do not merely turn off timers while leaving blank committed shells or partial commits. |
| GC-UX-207 | Editable personal templates and reordering | Open: personal built-in template is title-only seed; custom templates currently exercise-scoped. Define template content snapshot, version, identity/dedup, private data exclusions and explicit application; stable persistent ordering, touch drag and accessible move alternative, filters/shared conflicts and archive/migration semantics. |
| GC-UX-208 | Three municipalities only, no nationwide suggestions | Open: use versioned nationwide administrative codes from Kartverket/Geonorge and registered municipal sites from Brønnøysundregistrene, verify join/coverage and URLs, no guessed links or fabricated water-status pages. Local searchable catalogue preferred; maintain explicit unavailable links. Source docs: https://data.norge.no/nb/datasets/978a923c-9ab6-3617-8fd6-6622363454e3/kommunenummer and https://data.brreg.no/enhetsregisteret/api/dokumentasjon/no/index.html. Local DNS failed; no bulk dataset imported or qualified. |
| GC-UX-209 | Blank/grey out-of-coverage cartography | Open: coordinate with #149; evaluate continuous base overview, offline detail levels, explicit source switching and honest no-data states. Never render invented geography or silently start transmitting private viewport when offline source ends. |
| GC-UX-210 | Accessibility warning and context-dependent UI inconsistency | Open: inspect exact DOM and browser accessibility tree, reconcile ARIA IDs, focus, reflow, native zoom, pointer and keyboard; no claim of WCAG compliance. |

This supersedes conflicting older interface requirements. Candidate commits bc50390 and f8d9012 are implementation, not acceptance. Do not deploy another preview without explicit approval; do not merge on prior baseline CI. Verify new exact head and reconcile #149 before release.

### Gate evidence — 3 December 2026

At candidate `8507ade72406c05adca6558809dac947516a79c9`, [staged regional runtime 47015858057](https://github.com/ruishinor/green-core/actions/runs/47015858057) passed three browser profiles, including actual offline printable map PNG decoding and fallback; [Kartverket source probe 47015857945](https://github.com/ruishinor/green-core/actions/runs/47015857945) passed the bounded prefix lookup. These supersede the older implementation-open entries for address suggestions and selected-region export, but do not establish production publication or physical-device acceptance. The earlier menu count and GeoJSON copy failures are test-oracle drift; functional rollback and retry remain asserted. The mobile Save defect requires fresh validation of the editor anchoring change. Integrated validation and rendered review remain open. See checkpoint for evidence and limitations.

### Continuation — 3 December 2026

The previous owner contract remains the acceptance authority. New candidate source binds printable HTML maps to the selected trusted offline region, with verified cache bytes, coverage, zoom, source date and attribution; ordinary builds still exclude the staged Bergen pack. Search defaults to address, uses bounded debounced suggestions, and offers collapsed coordinate navigation without automatic provider switching. See GC-SRC-006 for provider constraints. The three overview counts are distinct semantic statistics, notes open directly without placeholder metadata, and editable source/time fields remain under Details. Preparedness and exercise layers receive matching icons and everyday labels; backup download is identifiable inside its recovery dialog. Narrow perspective labels and non-map editor anchoring are refined after actual captured evidence. These are implementations, not acceptance. Full browser validation, positive and negative regional export, source qualification, actual new captures and physical-device evidence remain required.

## Current owner acceptance — 3 December 2026

This section supersedes conflicting earlier UI direction, including note-first editing, green primary controls, and a generic More menu. The owner supplied eleven full/cropped images and a separate archive containing 20 screenshots. These are owner observations of prior builds, not fresh captures of the candidate. Keep personal screenshots outside Git.

| Requirement | Current disposition |
| --- | --- |
| Blue primary actions; no change to authored map colours | Implemented in candidate ce60f49; verify contrast and both themes. |
| Title/function before note | Implemented; verify reading order, draft retention and save. |
| Remove routine local storage pill and unnecessary map-layer explanation | Implemented; storage detail remains accessible by information control, actual failure/offline/update states remain visible. Verify mobile layout and focus. |
| Settings gear at right; replace ambiguous More with purpose-specific navigation | Gear placement implemented. Menu naming, grouping and icon semantics remain open. Move source directory to a separate app-information surface without dropping source-note workflow or exercise restrictions. |
| Natural bilingual terminology | Use arbeidsområde for workspace; elementer for mixed records and GeoJSON; kartdata for geometry-oriented KML/GPX. Use explicit map layer and deleted-record terminology grounded in actual behavior. Complete catalog and test audit remains open. |
| Map reset and zoom | Reset icon and zoom icon visual size changed, retaining touch targets. Verify actual reset, map occupancy and interaction. |
| Address-first search, suggestions and optional collapsed coordinates | Open. Supersedes explicit-submit-only UX, not provider qualification/privacy gates. Bound/debounce requests, cancel stale results, disclose provider, validate empty/error/offline states; never send private notes or geometry automatically. |
| Overview content and exports | Separate open/in-progress counts, owner-directed intro and one compact three-format row implemented. Verify all three downloads, zero/singular/plural counts, keyboard and 320px layout. |
| No hardcoded geographic scope | Open for HTML map export: renderer still binds to Lillestrøm fixture, despite separate regional selection. Current help accurately describes that limit. Refactor to selected qualified local map, preserve source-specific attribution/date and fallback without network; then use generic coverage text. |
| Provenance and time | Open: remove unnecessary default prose and generic metadata disclosure from ordinary browsing. Retain actual editable provenance/time fields contextually, disputed/retracted/expired states where pertinent, source rights and linked author/year citations for integrated sources. Do not fabricate publication dates or remove necessary attribution. |

The candidate is not accepted until these open criteria are reconciled and the exact integrated head passes hosted checks plus fresh rendered review. Physical-device and assistive technology qualification remain distinct. Do not treat a successful previous run as qualification of changed code.

Owner authorized implementation on 2 December 2026, following the independent assistant assessment. Baseline: main and Vercel production both ea5b5ba5d1cc7e92da6c38535320c197ddd96fe8 at observation. Consolidated candidate CI 46938555867: all five jobs succeeded. This is historical validation, not acceptance of this milestone. Open PRs #136 (geometry) and #146 (regional offline acquisition) require separate reconciliation.

## Evidence and disposition

Two owner-provided mobile screenshots show the undifferentiated More menu and export-first Overview. The exact baseline App.tsx, styles.css, i18n.ts and design contracts confirm the structural issues. The screenshot has two export actions; baseline code has three. Do not publish the screenshots or personal records. No fresh interactive browser, physical-device test, user study or accessibility measurement was conducted. The source-based assessment is partial; use actual captures before final acceptance. Retain the four perspectives and existing visual identity. No evidence warrants a complete rewrite.

S = owner screenshot; C = source; H = hypothesis; Q = qualification gap. Priorities are consequences, not aesthetics. No new P0 blocker was reproduced. Promote reproduced essential workflow or accessibility failures to P0.

| ID | Finding and consequence | Evidence | Priority | Resolution and acceptance |
| --- | --- | --- | --- | --- |
| GC-UX-101 | More mixes unrelated functions; search burden | S/C | P1 | Group workspace, transfer/recovery and sources; contextual map controls; all actions remain reachable |
| GC-UX-102 | Export instructions precede useful summary | S/C | P1 | Contents and outstanding tasks first; warnings before export |
| GC-UX-103 | Names, metadata and actions visually similar | S/C | P1 | Distinct semantic type scale, weight and spacing across views |
| GC-UX-104 | Missing times repeat in browsing | S/C | P2 | Contextual detail, keep expiry and uncertainty explicit |
| GC-UX-105 | Outlined rows compete with primary controls | S/C | P2 | Quiet row affordance, visible focus and full hit area |
| GC-UX-106 | Map visibility spread across entry points | C | P1 | One contextual visibility surface; distinguish base, objects and references |
| GC-UX-107 | Persistent controls reduce usable mobile map | S/C | P1 | Measure unobstructed area, test keyboard and landscape |
| GC-UX-108 | Format names dominate transfer choices | S/C | P2 | Objective first, format explicit at selection; preserve loss disclosures |
| GC-UX-109 | Overview repeats List/Plan | C | P1 | Summary and attention first, record details on demand |
| GC-UX-110 | Header mixes unrelated states | C | P1 | Separate storage, connection, map and app conditions contextually |
| GC-UX-111 | Brief deletion notice may be missed | C/Q | P1 | Keep durable Deleted Items recovery; errors persist; verify assistive announcements |
| GC-UX-112 | Direct map and reset need device acceptance | C/Q | P1 | Keep landed focus/reset logic; test selection, hidden kinds, linked targets |
| GC-UX-113 | Editor may obscure work | H/Q | P1 | Measure map and keyboard; keep note, geometry and save reachable |
| GC-UX-114 | Authored, preparedness and exercise layers risk confusion | C/Q | P1 | Independent visibility and meaningful legend, no scope changes |
| GC-UX-115 | Complete accessibility unqualified | Q | conditional P0 | WCAG 2.2 AA checks and keyboard/device evaluation; no compliance claim |
| GC-UX-116 | Generic outlines and weak type roles | C | P2 | Extend existing theme tokens; do not add competing design system |
| GC-UX-117 | Source, verification and age insufficiently differentiated | S/C | P1 | Distinguish recorded source, assessment, observed/valid/modified times |
| GC-UX-118 | Terminology needs bilingual reconciliation | C/Q | P2 | Natural Norwegian and English; accessible labels; retain necessary technical distinctions |

## Integrated direction

Map answers where; List what; Plan what needs doing; Overview what matters now. All share one underlying workspace. Preserve source rights, authored geometry, local/shared/exercise boundaries, offline functionality, recovery, existing format semantics and privacy. Do not generate readiness scores, risk classifications, task priorities or deadlines not recorded by users. Use real counts and explicitly recorded states. No automatic external calls, map provider switches or new data. Preserve existing correction for direct map focus and reset; one-second successful deletion notice is not sole recovery. Persistent errors remain actionable.

Prefer existing components and semantic tokens, 16px body, 24–28px page and 18–20px section headings as provisional targets, 13–14px secondary text where readable, 44 CSS px controls where practical. Use primary blue only for meaningful primary action/selection, subdued rows, dividers and grouping. No decorative card or badge proliferation. Retain explicit warnings at point of action. Display missing optional times in detail, not repeated by default; do not hide applicable time limits. Status/verification never depend on colour alone. A map-specific control must be accessible from Map; no permanent dashboard or additional navigation level without demonstrated benefit.

## Work packages

| ID | Work | Dependencies |
| --- | --- | --- |
| GC-D01 | Integrated visual and interaction baseline; capture actual screens | Current production |
| GC-D02 | Semantic typography, spacing, action hierarchy | D01 |
| GC-D03 | Menu and map visibility organisation | D01–02 |
| GC-D04 | Overview contents and attention before export | D02 |
| GC-D05 | Consistent object presentation across views | D02–04 |
| GC-D06 | Map/editor layout and contextual feedback | Geometry acceptance |
| GC-D07 | Workspace/system status | D03, D06 |
| GC-D08 | Norwegian/English copy and terminology | D03–07 |
| GC-D09 | Responsive and accessibility checks | Integrated D02–08 |
| GC-D10 | Consolidated milestone acceptance | All applicable packages |

P0: resolve reproduced critical failures. P1: functional hierarchy, Overview, map visibility, source and state presentation. P2: component consistency and terminology. P3: evidence-supported further refinements, not gratuitous new functionality. Proceed with independently supported slices when live acceptance is blocked; do not label the whole milestone complete.

## Acceptance contract

- [ ] Four views use the same information model.
- [ ] Each perspective has an understandable distinct purpose.
- [ ] Map visibility is accessible from Map.
- [ ] Global menu is grouped without capability loss.
- [ ] Overview prioritizes contents and outstanding matters over export.
- [ ] Names, state, source and metadata have distinct hierarchy.
- [ ] Missing optional metadata does not overwhelm browsing.
- [ ] Uncertainty, expiry and privacy disclosures remain visible when relevant.
- [ ] Map shortcuts select/focus the correct visible target.
- [ ] Drawing, editing, saving and recovery preserve records and geometry.
- [ ] Routine feedback is non-obstructive.
- [ ] Errors and incomplete operations remain actionable.
- [ ] Both themes remain legible with distinguishable states.
- [ ] Essential workflows have keyboard and accessible alternatives.
- [ ] Norwegian and English are coherent and natural.
- [ ] Personal, exercise and shared boundaries remain intact.
- [ ] Offline capability and actual coverage accurately disclosed.
- [ ] Exports preserve warnings and interoperability.
- [ ] Integrated responsive and regression evidence binds to candidate revision.
- [ ] Physical-device and owner limitations explicitly recorded.

Evaluate first-time and returning users, address search, marker creation, area/note, line and reshaping, find/show object, task lifecycle, reference visibility, provenance and time interpretation, deletion/recovery, backup/restore, transfer, offline preparation/loss and interrupted work. Include exercise and authorized collaboration. Record actual steps, completion, interaction count, obstruction, errors, feedback and recovery; expert walkthroughs are not empirical user studies. Test 320 CSS px reflow, 200% text resizing, portrait/landscape, tablet and desktop, both themes, keyboard, assistive technology, Android and iPhone. Reference [WCAG 2.2](https://www.w3.org/TR/WCAG22/): normal text 4.5:1, large 3:1, applicable non-text 3:1; 24px minimum target criterion with exceptions, project target 44px. Test dragging alternatives and focus not obscured. Measure usable map, not just canvas dimensions. Do not weaken existing tests or claim accessibility conformance from automated checks.

No fragmented Vercel deployment; follow standing release policy and quota eligibility. Owner requested execution, not automatic release. Record exact revision, actual checks, outstanding issues and next work in PR/checkpoint.

## Candidate implementation and remaining qualification

PR [#148](https://github.com/ruishinor/green-core/pull/148) is the integrated design candidate. Implemented in source: grouped More menu with six personal-workspace entries, purpose-first transfer format choice and privacy warnings, contextual map-layer dialog, independently controlled authored and reference visibility, overview summary and outstanding-task grouping, explicitly unconfirmed or expired records grouped for review without duplication, optional missing times in contextual details, existing record actions and persistent uncertainty, shared typography/row tokens, restrained navigation, clearer editor controls and categorized status details. Both language catalogs changed together. Expiry display refreshes while Overview is active; no readiness or risk score is inferred. Map/provider state and storage contracts remain unchanged. Basemap and visibility controls remain adjacent independent controls rather than one nested interaction. This is an implementation choice for predictable existing basemap behavior, not measured usability.

Existing transfer, exercise, visibility, provenance and persistence regression tests retain their substantive assertions; new assertions cover reading order, expiry, focus restoration, format choice and 320px dark/landscape presentation with capture. These test definitions are not execution evidence. No fresh local checkout, build or interactive browser: DNS resolution failed. Hosted validation required. The current geometry PR #136 is substantially behind main; #146 is a separate qualified test-only regional candidate with overlapping App/i18n paths. Neither was merged by this workstream. Do not import stale code or publish regional data as part of UX refinement. GC-D01, D06, D09 and D10 require actual rendered and device evidence; no acceptance check is marked as passed. No Vercel write.

## Second-stage owner recording review — 2 December 2026

Baseline preview: PR #148 head 5b898e9b62f5e3cd456a57ecadb6e044c3c3f398, Vercel READY dpl_FPWK7wzzbZU972M23LX3pgvZ7nJs. [CI 46957186813](https://github.com/ruishinor/green-core/actions/runs/46957186813) tested virtual merge 323eb1bdc2eb821d69715fc99f716b4c6ccb59f1: all five jobs success, 199 integration and 229 browser passes, two skipped, typecheck/build/inventory/audits successful. This qualifies the prior revision's automated checks, not the new edits or physical devices. Owner supplied a screenshot and 276-second mobile recording; sampled across the full duration at 5-second intervals. Do not commit or redistribute the recording or personal content. No direct interactive browser or local checkout: DNS failure reconfirmed.

| Finding | Recording position | Consequence and disposition |
| --- | --- | --- |
| GC-UX-119 | 00:10 | Coordinate buttons dominate ordinary List. Move them under an accessible disclosure; keep keyboard and offline alternatives. |
| GC-UX-120 | 00:20–00:40 | Task count summary tall, tools precede work, template choices dense. Tasks first, compact count grid, vertically separated checkboxes; preserve counts and duplicate prevention. |
| GC-UX-121 | 00:30 | Preparedness places require explicit WGS84 inputs. Map-based place selection remains a P1 follow-up; needs separate safe draft/selection workflow and exercise separation tests. |
| GC-UX-122 | 00:50–01:15, 02:05–02:25 | Editor body restricted on non-map views, jargon in source and time. Enlarge non-map editor only, revise copy. Keep map occupancy; native keyboard, focus and geometry drag qualification outstanding. |
| GC-UX-123 | 01:20, 04:20–04:35 | Overview's formal prose and English Brief label. Use Overview and straightforward explanations; preserve explicit dates and uncertainty. No inferred ranking or readiness. |
| GC-UX-124 | 02:30 | Storage popover makes technical quota details prominent. Keep essential storage and backup warnings visible; disclose measurements on request. |
| GC-UX-125 | 03:00–03:15 | Source directory introductory wording too formal; list has limited municipalities. Plain copy and accurate limitation; no unqualified new provider or claim of live alerts. |
| GC-UX-126 | 03:20–03:50 | English settings still show Norwegian pilot draft. Default pilot language follows app language; independent document language choice retained. |
| GC-UX-127 | 03:40–04:05 | Map visibility dialog long, actions initially below visible region. Scroll body, retain footer, compact authored checkboxes and label reset scope accurately. |

Owner decision: clinical, evidence-referencing and documentation language is prohibited in ordinary app copy. Preserve meaning, useful explanation and consequential warnings. This is a standing product requirement in design principles and AGENTS.md. The underlying time model is still UTC; clearer wording does not establish ordinary local-time usability. Local-time entry (including DST, timezone changes, offline drafts and export) and natural preparedness-location capture remain distinct follow-ups.

Five self-review passes, not independent agents or empirical testing: (1) external methods — [Språkrådet](https://sprakradet.no/klarsprak/om-skriving/generelle-skriverad-bokmal/), [GOV.UK UI writing](https://www.gov.uk/service-manual/design/writing-for-user-interfaces), [NN/g recognition](https://www.nngroup.com/articles/recognition-and-recall/), [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/), [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [CalTopo mobile marker and geometry interaction](https://training.caltopo.com/all_users/objects/markers); adopt task-focused writing, contextual choices, focus, non-drag alternative, no copied code or specialist UI. (2) recorded user workflow and human factors; retain working menu, map drawing, perspective and exercise distinction. (3) Norwegian and English copy with visible source/time/backup information. (4) engineering and accessibility review of changed consumers, coordinate and exchange tests, status, theme and focus; no schema, source, provider, dependency or privacy boundary change. (5) adversarial/retrospective review — avoid automatic ranking and unverifiable claims; do not conflate no fresh defect with full qualification. Keep map editor compact, enlarge non-map editor only. Reconcile test assertions rather than weakening geometry and storage checks.

New source changes on #148 include the above UI refinements; regression definitions cover disclosure entry via keyboard, continued geometry operations and identity, task reading order, map visibility footer, language switching, expiry and storage detail access. Full new-candidate CI and rendered captures required; prior CI cannot qualify changed code. #136 remains stale/conflicted draft; #146 remains test-only draft with separately passed previous regional candidate, not clearance for publication. Avoid merging overlapping stale code. GC-D01, D06, D09 and D10 remain incompletely qualified; D02–D05, D07 and D08 have further source changes but are not fully accepted. No new Vercel request. No new P0 data loss reproduced from the supplied recording.


### 2 December 2026 — owner correction and cross-project review

The earlier wording pass did not solve the actual problem: redundant narration must be removed, not rewritten. In normal views the map, tasks and recorded content speak for themselves. Optional explanations are concise and available on hover, focus or click/touch, not paragraph blocks. Keep actual action-critical warnings and active drawing instructions visible. Source/confirmation/time metadata is retained in explicit details and actual briefing outputs, not as routine credibility narration. Authentic team signatures are contextual if such functionality is authorized and implemented; no new signing or sharing feature is authorized by this change. Normal map drawing commits without selecting; selecting a marking offers Edit, Delete and Hide; Edit opens the working editor. Hide is reversible session visibility and preserves records/outbox. Save acknowledgement in map editor returns to the map. Explicit coordinate entry and recovery retry remain separate paths. No generic readiness score or automatically inferred priority.

Reviewed repository sources (no implementation copied):

- ProgressPal. (n.d.). *Plain-language glossary*. Prefer names for specific kinds of records and keep audit terms out of the interface. https://github.com/ruishinor/ProgressPal/blob/0e8ab4cd8915851fe59ca08ba894ef6c7eaad4a4/docs/remediation/plain-language-glossary.md
- ProgressPal. (n.d.). *UX remediation roadmap*. Keep secondary detail contextual and use one primary action per task. Confirmed in the dashboard and settings source at the same revision. https://github.com/ruishinor/ProgressPal/blob/0e8ab4cd8915851fe59ca08ba894ef6c7eaad4a4/docs/remediation/ux-remediation-roadmap.md
- SAMVEV. (n.d.). *AGENTS.md*. Use everyday language and name actual sources and dates. The geographic continuity record and production browser workflow exercise touch navigation and distinguish tested revisions from live release. https://github.com/ruishinor/SAMVEV/blob/0a7671f4f445310801bcb8e73e85dfeab8a488d8/AGENTS.md
- *CoRe Awareness — Independent Deep Research.* (2026, December 1). Green Core research archive. https://github.com/ruishinor/green-core/blob/main/research-archive/perplexity-2026-12-01/CoRe%20Awareness%20%E2%80%94%20Independent%20Deep%20Research.md (blob `788965498db2000885c6c974bc898e2c70e0b35a`, D.3). Levels 0–2: unobstructed map, contextual actions, full editor; tooltip accelerators. Archived report is research input, not acceptance evidence.

Acceptance: ordinary point, line and area placement leaves the map free for the next action. Clicking or tapping the result opens a card with Edit, Hide and Delete. Hide affects only that marking and leaves stored records untouched. Show on map restores the target. Show all markings in Layers clears the visibility filters. Optional help supports keyboard, hover and touch, and dismisses without closing its dialog. Keep rollback, drafts, export warnings and source references. Bind hosted results to the tested revision and record physical-device and owner review separately.

### Executable reconciliation of PR #148

The base is `b129085e2975bb003e3910babf8cc1eb3f75c47e`. PR #146 is on main with successful [post-merge CI](https://github.com/ruishinor/green-core/actions/runs/46969207061), and #136 is closed as superseded. The original UX head `ba4e657dabc1f6c3834ac88c21eb3370d218c3cd`, tested as virtual merge `9b9917f99e9fdd4f6518c9431dde3fe34ac5eba3`, passed type checking, integration and build. The [application](https://github.com/ruishinor/green-core/actions/runs/46974286133) and [staged regional](https://github.com/ruishinor/green-core/actions/runs/46974286301) workflows both failed browser checks. An authenticated local checkout reproduced the initial help and appearance failures.

- Native dialogs start on their headings. Contextual help opens from keyboard focus, hover or tap, fits the available viewport, and consumes the first Escape while open. Test locators distinguish information buttons from the controls they describe.
- The marking helper polls for a committed and rendered map hit, then uses an actual canvas click or tap. The overlap chooser, selected card and editor remain part of the exercised path. Visibility tests compare exact rendered identities and unchanged item and outbox rows.
- Direct map actions reveal the target without lifting the type filter for other markings. The card and map editor receive focus, and closing either returns focus to the map. A keyboard dismissal of a successful map save returns to the map as well.
- The online map's privacy notice and backup exclusions are visible at the relevant action. Removed redundant narration in Settings, the source note and task planning. Fifteen retained public directory and shelter links returned HTTP 200 after redirects at readback.
- Local rendered walkthroughs placed, selected, edited and found a point at 320, 390, 768 and 1280 CSS pixels, using both languages and themes. Chromium used emulated touch on the first three widths. Browser profiles and a physical acceptance session remain separate evidence.
