# TAKwerx portfolio assessment — revision reconciliation (deliverable C)

Research record, 10 December 2026. Extends and corrects the
[9 December inventory](../../docs/02-research/takwerx-capability-inventory-2026-12-09.md);
it does not repeat that inventory's capability descriptions. Principal report:
[TAKwerx value and technology-transfer assessment](../../docs/02-research/takwerx-value-and-technology-transfer-assessment.md).

Evidence labels used throughout this package:

| Label | Meaning |
| --- | --- |
| SV | Source-verified: read in the pinned source tree named below |
| EX | Experimentally verified in this session (see [experiments](experiments/README.md)) |
| DOC | Stated in upstream documentation, not verified in source or by experiment |
| INF | Reasonable inference from SV/EX/DOC evidence |
| ASM | Assumption |
| UNK | Unknown |

## 1. Method and access limits

- All 37 public repositories were cloned shallow (`git clone --depth 1`) on 10 December 2026, 11:30–11:45 UTC, through the session's anonymous Git proxy. Inspected revisions are listed in §2.
- The repository list was read from the account page (both pages; 37 repositories, 3 labelled "Forked from", none archived) because the GitHub REST API was refused in this session (`api.github.com` 403 for both authenticated and anonymous calls). Consequently, issues, pull requests, release assets and Actions results were **not** read. Release notes were not read.
- The private sibling repository `takwerx/atak-plugins-notes` (named in the `atak-plugins` README) is not accessible. Engineering decisions recorded only there are unknown.
- No TAKwerx installer, script, APK, container or workflow was executed. The only TAKwerx artefacts used at runtime were data files (the signed catalogue and its public key, experiment E2).
- Source inspection depth is stated per repository. "Read in full" is never claimed for infra-TAK or CloudTAK.

## 2. Inventory at inspected revisions

Licence column: the declared licence as factual metadata only, from the repository's `LICENSE` file at the inspected revision and the label shown on the account page. No interpretation is made or implied (owner decision for this assignment).

| Repository | Inspected commit (date) | Fork of | Files | Main content | Declared licence (file / page label) | Depth | Disposition |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| infra-TAK | `7ee72d9` (2026-12-09) | — | 981 | Python console, shell monitors, simulator | AGPL text / AGPL-3.0 | Targeted source + docs | Knowledge source (ops, CI, recovery); negative transfer for architecture |
| infratak-etl-catalog | `2479f27` (2026-12-09) | — | 10 | Signed JSON catalogue | MIT text / MIT | Full + EX | Knowledge; mechanism verified (E2); deferred |
| CloudTAK | `6362fa1` (2026-07-21) | dfpc-coe/CloudTAK | 18,874 | TypeScript web client/API | AGPL text / AGPL-3.0 | Targeted (import transforms, export) | Upstream provenance; one verified lesson (TAKW-001) |
| cloudtak-dispatcher-plugin | `504425c` (2026-12-03) | — | 170 | TS/Vue plugin + Node tests | no file / none shown | README + CI tests | Engineering practice source (TAKW-002); dispatch model deferred |
| cloudtak-crosstak-plugin | `8a8d5cc` (2026-11-30) | — | 40 | TS/Vue plugin | AGPL text / AGPL-3.0 | README | Knowledge (origin namespaces); live linking rejected |
| CloudTAK-Plugin-Lightning | `ef59201` (2026-07-22) | cmlaird/CloudTAK-Plugin-Lightning | 3 | ZIP artefact only | MIT text / MIT | Listing | No source to assess; irrelevant |
| atak-plugins | `93eac02` (2026-12-05) | — | 4,191 | Android/Java monorepo, 21 plugin dirs | no file / none shown | Layout, scripts | Development monorepo; the per-plugin repos below are `git subtree` publications of it (SV, README) |
| atak-plugin-pipeline | `379c740` (2026-10-20) | — | 35 | Shell gates + Claude Code skill | MIT text / MIT | Full listing, README | ATAK/tak.gov-specific; low transfer (revises TW-P01 rank 1) |
| atak-terminal | `bb07fc8` (2026-12-03) | — | 88 | Emulator packaging scripts | AGPL text / AGPL-3.0 | Listing | Irrelevant (Android emulator desktop) |
| tak-server-installer | `d6db191` (2026-11-30) | — | 63 | Shell installer | MIT text / MIT | Listing | Irrelevant (TAK Server) |
| mediamtx-installer | `afc5a2b` (2026-12-09) | — | 79 | Python installer | MIT text / "Other" | Listing | Irrelevant (video) |
| takwerx-market | `175a621` (2026-12-08) | — | 193 | Android catalogue client | AGPL text / AGPL-3.0 | Prior inventory (unchanged head) | Knowledge only; executable marketplace rejected |
| map-depot | `204126a` (2026-11-29) | — | 187 | Android downloader | AGPL text / AGPL-3.0 | Installers read (`RegionInstaller`, `PackageInstaller`) | Implementation-pattern source (TAKW-004) |
| feature-layer | `532cf8a` (2026-11-18) | — | 410 | Android GIS layers | AGPL text / AGPL-3.0 | Listing | P4 knowledge only |
| fobs | `1812b26` (2026-10-09) | — | 197 | Android survey/geometry | AGPL text / AGPL-3.0 | README | Existing Green Core editing adequate |
| cursorwerx | `ab75ea8` (2026-11-17) | — | 49 | Android pointer input | AGPL text / AGPL-3.0 | README | Not transferable: browser map input is pointer-native |
| plss-data | `e42028b` (2026-10-09) | — | 2 | README + workflow; data in releases | no file / none shown | Full | Packaging idea only; US content irrelevant |
| plss-grid | `f3bae93` (2026-10-09) | — | 101 | Android overlay | AGPL text / AGPL-3.0 | Listing | Irrelevant (US cadastral grid) |
| dozer-country | `a3f1ae6` (2026-10-09) | — | 119 | Android terrain analysis | AGPL text / AGPL-3.0 | Listing | Out of scope |
| sit-rep | `3b455ba` (2026-11-28) | — | 190 | Android report generator | AGPL text / AGPL-3.0 | README | P4 knowledge (coverage-absent wording) |
| ipaws-alerts | `7628cf9` (2026-10-09) | — | 149 | Android CAP/NWS client | AGPL text / AGPL-3.0 | `AlertManager` targeted | P4 knowledge (TAKW-006) |
| atmosphere | `fec4257` (2026-11-28) | — | 687 | Android environmental overlays | AGPL text / AGPL-3.0 | grep for staleness | P4 knowledge only |
| ATAK-Weather-Plugin | `ccb9eb2` (2026-08-30) | Hellikandra/ATAK-Weather-Plugin | 328 | Android weather | MIT text / MIT | Listing | Upstream elsewhere; P4 knowledge only |
| traffic | `2cde7d3` (2026-11-05) | — | 128 | Android traffic | AGPL text / AGPL-3.0 | Listing | US sources; not transferable |
| cam-depot | `5eb1976` (2026-10-28) | — | 157 | Android public cameras | AGPL text / AGPL-3.0 | Listing | Out of scope |
| firecast | `8f2eca0` (2026-11-12) | — | 301 | Android + C++ fire model | AGPL text / none shown | Listing | Out of scope |
| air-aware | `57109cf` (2026-10-09) | — | 281 | Android aviation | AGPL text / AGPL-3.0 | Listing | Out of scope |
| uas-flight-plan | `4deb787` (2026-11-02) | — | 129 | Retired, replaced by AirAware (prior inventory) | AGPL text / AGPL-3.0 | Listing | Irrelevant |
| evac-zone | `37a7673` (2026-11-19) | — | 131 | Android evacuation areas | AGPL text / AGPL-3.0 | Listing | US sources; concept already in Green Core scope |
| mast | `1d6fb80` (2026-11-22) | — | 104 | Android toolset profiles (7 Java files) | AGPL text / AGPL-3.0 | Listing | Green Core activity templates already exist |
| lces | `ac28bcd` (2026-11-07) | — | 163 | Android field reference | AGPL text / AGPL-3.0 | Listing | Out of scope |
| iwi | `e9fdbb3` (2026-11-12) | — | 156 | Android incident workflow | AGPL text / AGPL-3.0 | Listing | Out of scope (medical/incident) |
| comms | `cf1cf7d` (2026-10-19) | — | 121 | Android radio infrastructure | AGPL text / AGPL-3.0 | Listing | Out of scope |
| signal-df | `766b5a3` (2026-10-09) | — | 93 | Android direction finding | AGPL text / AGPL-3.0 | Listing | Rejected (out of civilian scope) |
| taksyndicate-site | `0e4036a` (2026-11-29) | — | 230 | Astro static site | no file / none shown | Listing | Irrelevant |
| takwerx | `aa1e718` (2026-10-29) | — | 3 | Profile README | no file / none shown | Full | Irrelevant |
| .github | `e18f595` (2026-11-14) | — | 3 | Account config | no file / none shown | Full | Irrelevant |

"Listing" means the file tree and README head were read; implementation was not inspected.

## 3. Corrections and changes since the 9 December inventory

| Item | 9 December record | 10 December observation | Effect |
| --- | --- | --- | --- |
| Fork status | "not exposed by the retrieved search metadata" | Account page labels CloudTAK, CloudTAK-Plugin-Lightning and ATAK-Weather-Plugin as forks (DOC, page label) | CloudTAK findings are attributed to the dfpc-coe upstream unless shown otherwise |
| infra-TAK revision | `1ecbcf18`, README v10.4.13-alpha | `7ee72d9`, README v10.4.14-alpha | Prior pinned links remain valid for that revision; this assessment cites `7ee72d9` |
| infra-TAK size | 998 tree entries | 981 tracked files; `app.py` alone is 144,242 lines with 541 `@app.route` handlers, 3,274 top-level functions, 2,177 lines mentioning `subprocess` and 204 with `shell=True` (SV, `wc`/`grep` counts) | Strengthens the negative-transfer finding on architecture (N-01) |
| infratak-etl-catalog | `f09606b`, serial 202611240417 | Head `2479f27`; `catalog.json` byte-identical (SHA-256 `3518c729…412a4d`), same serial; signatures verify (EX, E2) | Mechanism confirmed; disposition unchanged (deferred) |
| Per-plugin repositories | Treated as independent repositories | Subtree publications of `atak-plugins` (SV, README) | 21 plugin repos are one codebase; do not count as independent evidence |
| TW-P01 pipeline rank 1 | "Executable release and recurrence-prevention gates" | Gates are ATAK/tak.gov specific (APK signing, `versionCode`, tak.gov intake, SDK layout); Green Core already has candidate preflight, consumer sweep and e2e convention checks | Downgraded to knowledge only |
| TW-I12/I27/I28 Guard Dog rank 2 | P0/M2 operational sustainability | No Green Core server is running for real users; monitoring value arises only at M2 activation | Deferred to M2 (TAKW-009) |
| TW-I26 simulator rank 3 | M1/M2 qualification | Green Core already isolates exercises in a separate local database and restricts synthetic messaging to reserved test domains | Retain existing (TAKW-008) |
| New | — | Verified import defect class (TAKW-001) and missing upgrade-path test (TAKW-002/003) | Highest-ranked opportunities; not in the 9 December inventory |

## 4. Provenance: TAKwerx versus upstream

| Technique observed | Where | Originates |
| --- | --- | --- |
| KML/GPX → GeoJSON port tolerant of undeclared prefixes | CloudTAK `tasks/events/src/togeojson/` | dfpc-coe CloudTAK, not TAKwerx (SV): introduced by commit `0ae528c0` "Lenient KML Parsing" (author recorded as `ingalls`, 2026-07-07), and the test file is present in dfpc-coe/CloudTAK HEAD `5f09628` (2026-12-09). Itself a port of `@tmcw/togeojson` 7.1.2 (file header). |
| CoT encoding/decoding | CloudTAK dependency `@tak-ps/node-cot` ^14.46.0 | `@tak-ps` packages, not TAKwerx |
| Ed25519 signature, serial floor, keep last good | infra-TAK `modules/etlrunner/__init__.py` | Standard pattern (comparable to update frameworks); TAKwerx implementation uses `openssl pkeyutl` |
| Staged download, verify, rename into place, Range resume | map-depot | General engineering practice, implemented by TAKwerx for ATAK |
| Monitor cooldowns, restart caps, boot grace | infra-TAK Guard Dog | General SRE practice; thresholds are TAKwerx's |
| Data-bearing upgrade fixtures | cloudtak-dispatcher-plugin | General database practice; concrete harness is TAKwerx's |
| Hash-pinned Python requirements | infra-TAK `requirements.txt` | pip feature (`--require-hashes`) |

Findings in this package therefore name TAKwerx as the place the technique was **observed**, not as its inventor, except where the implementation detail itself (thresholds, messages, test harness) is the transferable item.

## 5. Repositories with the most and least transferable knowledge

Most: cloudtak-dispatcher-plugin (test harness), CloudTAK (import robustness, upstream), map-depot (download behaviour), infra-TAK (CI concurrency, recovery, monitoring knowledge, and as a negative example), infratak-etl-catalog (signed manifest pattern, deferred).

Least or none: atak-terminal, tak-server-installer, mediamtx-installer, CloudTAK-Plugin-Lightning, taksyndicate-site, takwerx, .github, plss-grid, signal-df, dozer-country, firecast, air-aware, uas-flight-plan, cam-depot, comms, lces, iwi, traffic, cursorwerx (US-specific content, Android-only runtime, out-of-scope capability or no source).
