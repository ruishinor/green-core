# Coordinated visual hierarchy and operational usability milestone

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

Prefer existing components and semantic tokens, 16px body, 24–28px page and 18–20px section headings as provisional targets, 13–14px secondary text where readable, 44 CSS px controls where practical. Use primary green only for meaningful primary action/selection, subdued rows, dividers and grouping. No decorative card or badge proliferation. Retain explicit warnings at point of action. Display missing optional times in detail, not repeated by default; do not hide applicable time limits. Status/verification never depend on colour alone. A map-specific control must be accessible from Map; no permanent dashboard or additional navigation level without demonstrated benefit.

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
