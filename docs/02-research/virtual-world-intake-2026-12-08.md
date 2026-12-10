# GC-VW research intake and disposition (8 December 2026)

Status: partial research recovered; full second-generation assignment **not accepted as complete**. This is an evidence intake and proposed research direction, not a product milestone or architecture approval. Civilian product scope, qualification and release policy remain authoritative.

## Objective and decision boundary

The owner proposed World of Warcraft: Forever as a recurring-use environment for Green Core: personal dogfooding, potential voluntary adoption by friends/groups, actual implementation validation, transferable geographical information/coordination knowledge and possible gaming-product exploration. These are distinct objectives. An underserved commercial gaming market is not a prerequisite for a bounded personal experiment. A separate Lua implementation may test interaction concepts but does not directly exercise Green Core's web/server paths. Neither gaming success nor synthetic browser tests qualify civilian operational use.

## Provenance

Owner-held materials (SHA-256 of the supplied/recovered local artifacts, not original remote checksums):

| Artifact | SHA-256 |
| --- | --- |
| Green-Core-Virtual-World-Research.pdf (first-generation report) | 3e4326a0efeaa7ca5ecaa0c3b4c7e3e24b14b5baa18fdfd6e2c1d4dc4c32b1e8 |
| research.html (first-generation report, HTML) | ef4e05d771c46f51bb708cce3f60df6ddc56aca0f29d751575b5eba7c6d0f15a |
| Green-Core-Perplexity-Research-Handoff.zip (revised assignment and review) | c1d167fbbb36fe80f955e6e9c604e927849da8b767a154bca6c922cd7695ed28 |
| Green-Core-Perplexity-Transcript-Recovery-v3.zip (partial transcript recovery) | 5131d05215dc1136ca1230f1729c0d05e25dd25ef4dfb0367e57875d2df78b32 |

The interrupted 8 December session created research files outside the synced project folder. Weekly credits exhausted before delivery; raw test output, agent outputs, virtual workspace core.mjs (9,039 bytes reported), fixtures, tests, final report and ELI18 handbook are unavailable. Folder listings are not evidence that these artifacts were complete. The original first-generation research remains an input, not an accepted architecture. Full transcripts and handoff originals remain with the owner; do not copy account-specific paths, private records or potentially licensed game assets into Git.

The recovered three-file [mapless laboratory](../../research-archive/virtual-world-2026-12-08/green-core-test/README.md) is archived outside runtime and CI. The [archive boundary](../../research-archive/virtual-world-2026-12-08/README.md) controls its interpretation. The original README is preserved with reconstructed Markdown formatting, including its reference to a verification record that was not recovered.

## Reconciled findings

Baseline examined by the interrupted research: [PR #169 merge revision 51f386891765ac080c0c8a84913edc36f81ab5bd](https://github.com/ruishinor/green-core/commit/51f386891765ac080c0c8a84913edc36f81ab5bd). Main was independently read at this revision on 8 December. Findings distinguish source evidence, reported execution and inference.

| ID | Finding and source | Evidence / applicability / disposition |
| --- | --- | --- |
| GC-VW-01 | The domain accepts null geometry, but a dedicated locationLabel requires geometry; source excerpts in ItemEditor.tsx, repo.ts, workspace-archive.ts and server sync.ts support the constraint. | Supported by pinned implementation excerpts; correct earlier mapless place-label hypothesis. Put zone/landmark in ordinary title or note only; do not forge terrestrial coordinates. No domain change warranted. |
| GC-VW-02 | Mapless notes/tasks can exercise existing List/Plan, search, local persistence and backup/restore. Recovered mapless.cjs defines six checks; Perplexity reported all passing in a normal local web build on Chromium with external requests blocked and service workers disabled. | Source inspection and reported runtime evidence, not independently reproduced. Useful narrow engineering evidence. Raw output absent; not gameplay, collaboration, PWA/offline or real-device qualification. |
| GC-VW-03 | Normal web build reportedly attempted cache.kartverket.no; test reportedly blocked it. | External map initialization may occur even for mapless use; no evidence that notes were transmitted. Do not infer network isolation from local mode alone. |
| GC-VW-04 | Exact-revision [post-merge Documentation CI 47642091609](https://github.com/ruishinor/green-core/actions/runs/47642091609) failed. Mobile Chromium job 146058572569 failed; desktop Chromium, mobile WebKit, comm, checks and engineering passed. | Independently retrieved run/job conclusions on 8 December. Transcript attributes failure to Undo visibility in journeys/delete-focus.spec.ts; exact failure logs not independently reread for this intake. A successful different diagnostic is not closure. Preserve outstanding gates and reconcile current CI before further engineering. |
| GC-VW-05 | Isolated virtual workspace file and directories were listed but unavailable. | Existence only; no verified source reuse, rendering, coordinates, correctness or tests. Do not reconstruct as recovered work. |
| GC-VW-06 | Original decision matrix used different utility definitions for no-gaming and gaming alternatives, explicitly acknowledged in the report. On published subjective scores, G weakly dominates other rows and F weakly dominates B; reweighting cannot make a dominated row strictly beat its dominator. | Reported matrix reanalysis, not player evidence. Separate objective-specific alternatives; do not invent replacement scores. |
| GC-VW-07 | Mapless and persistent launcher have different isolation. Runner lacks explicit WebSocket blocking; both block service workers. Native backup is not environment-tagged. Persistent launcher smoke command issued, result unavailable. | Supported by recovered scripts. Profile isolation is procedural, not semantic separation or a hardened network sandbox. No qualification for persistent use. |

## Disposition and next bounded decisions

Retain the first-generation research and independent review, corrected by GC-VW-01 and the matrix clarification. Retain the recovered lab only as optional supporting research. Do not require its success before investigating map utility: it cannot answer the map/COP hypothesis. The incomplete Perplexity output does not justify changes to application source, schemas, dependencies, server configuration, public release or collaboration.

The next useful investigation is **targeted**, not a third comprehensive programme. These are research recommendations, not implementation authorizations:

1. Map feasibility: verify the actual Forever client/version, lawful map representation and rights, zone/map/instance identity, coordinates and correct marker positioning; inspect the smallest viable isolated renderer and actual reusable Green Core components. Document exact sources, permitted uses, blockers and a bounded proof of concept only if justified. Synthetic schematics test coordinates/rendering, not utility of the actual game map.
2. Native interaction: establish the smallest supported player-initiated location note capture/display/persistence workflow in the native game interface, using documented APIs or an existing licensed extension where appropriate. Runtime execution in the actual game and policy authorization are distinct. No automation or unsupported client access.
3. Interoperability: compare independent use and supported deliberate/manual/session exchange. Identify direction, authoritative records, latency, user effort, permissions, validation and failure behaviour. No assumption of live synchronization or feature parity.
4. Select the smallest worthwhile experiment by personal value, actual reused code paths, effort, rights, privacy and reversibility; deliver one sequential ELI18 manual for that path with commands, verification, limits and removal. No commitment to a maintained gaming product. Stop when the relevant rights or supported capability are unresolved or effort ceases to justify learning.

If private mapless testing is separately chosen, use only an isolated local preview with synthetic data first. Verify pinned build identity, network limits (including WebSocket behaviour), persistent-profile close/reopen and backup recovery before relying on it. Keep gaming and civilian exports separate. The existing launcher is not a security boundary and must never be pointed at production or used with real preparedness data. No external test participants, real-user account features or server/communication activation. Do not fake a location or treat archive-format rejection as proof of full semantic isolation. No implementation of a virtual map, Lua addon, new backend, generalized CRS or interoperability is approved here.

## Evidence and delivery discipline

The broad second-generation assignment combined research, parallel agents, implementation, tests and publication, exhausted the allowance and left important outputs inaccessible. For future bounded research work, publish a usable evidence note and any generated files after each decision-relevant stage; maintain a retrievable recovery manifest before starting another stage. Report missing sources, raw output and unexecuted checks, and stop before exceeding available resources. Avoid a new mandatory process or repeated broad research.

Intake self-review: recovered scripts and archive hashes checked locally; both scripts pass Node 22.16.0 syntax checking only. No browser run, dependency installation, production deployment or change to application/runtime code in this intake. No local repository checkout available for candidate preflight or full documentation checker; use applicable hosted checks and report their actual status. Existing product and release holds unchanged.
