# Mobile UX/UI review — 2 December 2026

## Evidence and limits

Owner-supplied 175.306-second portrait recording, 1080 × 2340 encoded pixels,
SHA-256 afd7b8c95d46dfe4038c1a179787fa0f15eb51090e3cbc283270df743ed8603b.
Visual samples and contact sheets inspected. No recording or personal/device
data copied into Git. Reviewed repository main 4c0aa4e2949bfa953dea84540387983b6aee2663; observed provider alias
points to deployment dpl_HbrXPT9rZddAqWj7n9R72exyZrpX, source
ae4045499211008f27f8210773478e8ff92c6bc0. The recording shows the same public
surface; no browser build marker in the recording proves its served revision.
Not a fresh interactive reproduction, full accessibility audit, or multi-user study.

## Journey and findings

| ID | Evidence / perspective | Priority and disposition |
| --- | --- | --- |
| UX-01 | 00:10 empty List directs user to Legg til, absent in List; App.tsx gates FAB on map. | High, confirmed. Provide reachable Map and Plan actions; no map creation when unavailable. |
| UX-02 | 00:31–00:39 task and 01:27–01:38 area editor have Lukk/Slett but no Lagre or success acknowledgement. DraftField automatically commits with debounce. Owner explicitly requests Lagre and confirmation. | High, confirmed. Explicit acknowledgement joins existing writes, no fake success. Preserve autosave, journals, retries and local-only disclosure. |
| UX-03 | 01:27–01:38 title/style consume initial half-height sheet; note requires scroll; keyboard further reduces visible map. | High, observed. Evaluate note-first layout or collapsible appearance section; retain 44px targets and reachable actions, verify real keyboard and visual map occupancy. |
| UX-04 | 00:00, 02:02 and 02:55 map has no street/place names; map-core.ts intentionally filters symbol layers pending self-hosted glyphs. | High for orientation; known capability gap. Qualify glyph assets/rights, offline inventory and label legibility before adding. No unqualified external glyph endpoint. |
| UX-05 | 02:30 List shows title and note snippet, limited type/status semantics; App.tsx switches to Map on any row selection if map ready, including geometry-free tasks. | Medium-high, code-confirmed. Keep List editing in List; later explicit geographic-only Show on map and focus/fit. |
| UX-06 | 00:39–01:15 Plan and Brief repeat task content; Brief discloses local scope but presents provenance/status as dense text. | Medium. Preserve shared model and source distinction; prioritize status grouping and scannable summaries; avoid duplicate entry. |
| UX-07 | 01:15–01:45 drawing instructions, committed point count, semi-transparent fill and explicit finish demonstrated; toolbar has low-contrast disabled controls and no explanatory invalid-geometry feedback. | Medium. Verify contrast and invalid geometry feedback, do not infer failed draw from recording. |
| UX-08 | 02:02–02:30 point/line creation and styling succeed; color is primary visual discriminator, tiny geometry can be hard to select. | Medium. Test overlap and hit targets; differentiate kind by icon/text, not color alone. |
| UX-09 | Local scope chip visible throughout; actual offline readiness, storage durability and source freshness hidden behind chip; capture does not exercise it. | Medium, heuristic. Keep short labels but expose actionable failures and distinguish local data from map availability. |
| UX-10 | Lukk and Slett have comparable prominence and Slett is direct with transient undo; no deletion shown. | Medium, source-confirmed risk. Keep recoverable delete, assess contextual confirmation and durable undo; not evidence of data loss. |
| UX-11 | Native keyboard and select appear in recording; no keyboard-only, focus return, screen reader, native zoom or contrast measurements. | Qualification gap GC-Q07. Test these separately, including 320 CSS px and physical mobile keyboard. |
| UX-12 | Blank List/Plan/Brief have weak hierarchy and large whitespace; map zoom controls are small relative to native mobile touch context. | Medium, visual judgment. Improve task guidance before decorative restyling; measure controls. |

## Acceptance and disposition

Immediate bounded changes: UX-01, UX-02 and the perspective switch part of UX-05.
Save waits for successful committed title/note and pending style/status writes;
failure must not erase text or show success. Test with injected transaction
rejection, retry, direct IndexedDB read and selection remaining in List.
Keep non-modal editor during ordinary work, explicit confirmation only on Save.
No new persistence schema, dependency, server access, glyph source or deployment.

Follow-up benchmark: create area, visible note without unnecessary scroll,
explicit save acknowledgement, resume map interaction, reopen and verify
persisted values; test on desktop, 320 CSS px, emulated mobile and actual
Android/iOS with native keyboard, zoom and assistive technology. Record map
occupancy, touch targets and failure state separately. Preserve existing
offline and recovery tests. Further findings are prioritized proposals, not
claims of implemented changes or independent acceptance.

## Owner follow-up: value and drawing responsiveness

The owner reports several click/tap attempts were required for all three
drawing modes, particularly line and point, and regards the current
feature set as providing little practical value. This is direct user
feedback, not measured latency or a verified root cause. Preserve the
working polygon interaction. The recording at 01:45–02:12 shows progression
through line capture and point mode with zero committed points before
eventual success; precise touch-event timing is not established by sampled
frames. Reproduce normal touch input without force, repeated taps or direct
map API calls, record event and state timings, and check physical devices.
See the [archived development programme](../../research-archive/perplexity-2026-12-01/handbook/12-canonical-development-programme.md),
WP-1.3; original drawing robustness criteria were not fully satisfied.

The archived product specification explicitly proposed no Save button (P-1,
UX-2); it is historical research, not an accepted requirement overriding
the current owner feedback. The bounded correction preserves commit-first
durability while adding an explicit, truthful acknowledgement. A failed
style/status change remains a failed acknowledgement until that setting
is reselected and successfully committed; no claim that a rejected setting
was stored merely because text saves succeed.

The deployed web reference slice is an M0 engineering demonstrator with
some M1 integrity and early task/brief features. It does not establish
an accepted M1 personal preparedness workspace, let alone the intended
closed-community awareness and coordination capability. Prioritize a
complete local useful workflow, not additional isolated controls or
backend-only milestones. Compare canonical scope and archived GC-R01–32,
M1–M4 and WP-1.3–1.9. Next increments: labelled offline map and explicit
coverage; reliable all-mode drawing and geometry correction; visible item
kind, source/time, search/filter and map focus; meaningful geographic
task linkage and a portable actionable brief; only qualified read-only
source awareness and separately cleared shared workspaces. These are
proposed acceptance increments, not new owner-approved scope, release
clearance or operational claims.

## Additional owner requirements — 2 December 2026

These supplement UX-01–12 and the previous product priorities. They do not
replace or reorder them. Source: direct owner follow-up.

| ID | Requirement and acceptance boundary |
| --- | --- |
| UX-13 | Shape and icon distinguish kind; colour is supplementary. Test identical-colour markers and list entries, grayscale and common colour-vision deficiencies; keep accessible names and concise visible labels where ambiguity matters. Do not equate geometry with semantic category or task state. |
| UX-14 | Success acknowledgement reads "Lagret på denne enheten". Retain actual write acknowledgement, errors and draft recovery. |
| UX-15 | Quick task status without reopening the full editor. A compact non-modal selection card on Map shows kind/title, essential info, applicable status and explicit Edit; no status control for an object without task semantics. The existing Plan task has no geometry, so geographic task association must precede map-task status. List/Plan offer equivalent keyboard-accessible actions. Do not use a hover-only tooltip for interactive controls. |
| UX-16 | Discoverable gear Settings, concise FAQ and relevant preferences. Keep ordinary workspace actions reachable, including export/backup; do not put destructive operations next to routine preferences. Language selection must localize the complete active surface (labels, errors, accessibility names, document language), persist, and leave user-authored data untouched. |
| UX-17 | One-tap sun/moon control in ordinary interface; theme preference persists and system preference is a sensible default. Qualify both palettes, map readability and selection, controls, popovers, focus and status; avoid CSS filters that recolour geographic user data. No automatic map reinitialization or loss of drawing on theme switch. |
| UX-18 | Recognition before recall: familiar icons with short labels, consistent placement, predictable hierarchy, progressive disclosure. Do not rely solely on text, colour, hover or unfamiliar pictograms; do not add permanent toolbars for every function. |

Research reconciliation: [Independent Deep Research](../../research-archive/perplexity-2026-12-01/CoRe%20Awareness%20%E2%80%94%20Independent%20Deep%20Research.md), D.2–D.8 and WF-09, explicitly propose visible scope, L0/L1/L2 progressive disclosure, shape/frame/pattern/text redundancy, small civilian symbol vocabulary, field ergonomics, dark mode for night and accessible list equivalents. Volume [05](../../research-archive/perplexity-2026-12-01/handbook/05-ui-ux-manual.md) specifies 44 CSS px controls and identifies F-W11 low-contrast control borders; Volume [08](../../research-archive/perplexity-2026-12-01/handbook/08-collaboration-and-coordination.md) separates task lifecycle and verification. These are archived proposals, not proof of current accessibility or a licence grant. Kartverket and OCHA symbol reuse terms are unresolved in the archive; use original simple shapes until rights are qualified. No new dependency or external asset required for those shapes.

Validation follow-up: #65 runs 46853087305 and 46853562412 failed the new explicit-save browser test because the global exact-name List locator also matched the map-unavailable panel button. Existing functional assertions stay; scope the locator to the named navigation landmark. The independent #66 run 46853639547 fails second line-vertex count in all three profiles; no subsequent point outcome observed. This is reproducible test evidence of a missing expected progress indication, not proof that a touch was dropped. Inspect line mode progress, geometry and enabled Finish state before modifying drawing behaviour. Do not weaken the test to accept repeated clicks.
