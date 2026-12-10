# Engineering knowledge-transfer and non-adoption registers (deliverables H and M)

Research record, 10 December 2026. Lessons here require no TAKwerx software. Each states where it was observed, what it means for Green Core and whether Green Core already practises it. Evidence labels: see [portfolio assessment §1](portfolio-assessment.md#1-method-and-access-limits). Revisions as in that file (infra-TAK `7ee72d9`, map-depot `204126a`, dispatcher `504425c`, CrossTAK `8a8d5cc`, ipaws-alerts `7628cf9`, CloudTAK fork `6362fa1`).

## H. Engineering knowledge-transfer register

| ID | Lesson | Observed in | Green Core application | Already practised? |
| --- | --- | --- | --- | --- |
| K-01 | An upgrade path is a different program from a fresh install; test it with data from the previous version | Dispatcher `upgrade-db*.test.mjs` (SV) | TAKW-002; also applies to IndexedDB schema versions (`local-db.ts` v1–v5), where a v1→v3 test exists (`tests/client.test.ts` line 17) | Partly (client yes, server no) |
| K-02 | Forward-only schema changes need a backup taken *before* the change; rolling back the image does not roll back data | infra-TAK `docs/RECOVERY.md` lines 55–60 (DOC) | TAKW-003 | No (manual backup) |
| K-03 | A strict parser rejects files that real producers emit; decide deliberately which defects to tolerate and test them | CloudTAK `togeojson` port (SV); E1 (EX) | TAKW-001 | No |
| K-04 | Wrong bytes cannot be resumed into right ones: on digest mismatch delete and refetch, and tell the user the package changed | map-depot `RegionInstaller.java` lines 353–358 (SV) | TAKW-004; Green Core already deletes nothing it has verified and never caches an unverified part | Partly |
| K-05 | Check space before a long transfer, with headroom, and report both numbers | map-depot lines 282–288 (SV) | TAKW-004 | Partly (estimate without headroom or message) |
| K-06 | Confirm a failure before acting on it (a short re-check), suppress duplicate alerts, cap automatic restarts | Guard Dog docs and `tak-db-watch.sh` lines 20–30 (DOC/SV) | TAKW-009 at M2 | Not applicable yet |
| K-07 | An alert must name the machine where the fix happens and say what was *not* done | `tak-db-watch.sh` lines 37–70 (SV) | Future pilot alert text and `qual.sh status` messages | Partly (`qual.sh` messages are plain) |
| K-08 | Give operators a "hands off" switch: automation stops, observation continues | `modules/hands_off.py` lines 17–27 (SV) | Only if automatic recovery is ever added; with container restart policy alone it is unnecessary | Not applicable |
| K-09 | A network failure must never be cached as "absent"; unknown relevance must not hide an item | ipaws-alerts `AlertManager.java` lines 56–60, 408–416 (SV) | TAKW-006, P4 adapters | Partly (`source-state.ts` separates states; no area filter yet) |
| K-10 | Report "not covered here" separately from "nothing reported" | sit-rep README line 44 (DOC) | P4 Brief context, source directory | Partly |
| K-11 | Records from elsewhere need an origin namespace and must not be re-shared automatically; guard against echoing data back to its source | CrossTAK README lines 37–47; `clientfeed.py` lines 30–45 (DOC/SV) | TAKW-011 | Yes for imports (identities not restored; `copiedFrom` local) |
| K-12 | A post-merge run that is silently cancelled removes the evidence the process relies on | infra-TAK `pr-checks.yml` lines 18–25 (SV) | TAKW-005 | Unknown |
| K-13 | Synthetic data should be unmistakable and clean up after itself | infra-TAK `docs/SIMULATOR.md` lines 23–45 (DOC) | Already met by separate exercise database | Yes |
| K-14 | Signed manifests protect only what travels outside the code's own channel | E2 plus trust-domain analysis (EX/INF) | TAKW-007 deferral reasoning | Not needed |
| K-15 | Server-checked exclusivity with a plain refusal message beats client-side greying alone | Dispatcher README lines 40–47 (DOC) | TAKW-010 at M4 | Not applicable yet |

## M. Non-adoption and negative-transfer register

| ID | What | Evidence | Why not for Green Core |
| --- | --- | --- | --- |
| N-01 | infra-TAK console architecture: one Flask file of 144,242 lines, 541 routes, privileged shell orchestration (2,177 lines mention `subprocess`, 204 use `shell=True`), JSON settings, privilege broker, SELinux policy | SV counts at `7ee72d9` | Green Core is a local-first web app with a small Hono API and host-neutral deployment. A privileged web console concentrates risk and grows without boundaries; Green Core's split into domain package, server, web and deploy scripts is the better baseline. Lesson: keep module boundaries enforced (infra-TAK's own registry modules avoid importing `app.py`, a late correction). |
| N-02 | TAK Server, Federation Hub, TAK Portal, Authentik/LDAP, MediaMTX/TVR, Node-RED, WebODM, Cesium tiles, NetBird, DDNS/relay | DOC (README) | Infrastructure for a different product. Green Core's invite-only Better Auth and PostGIS meet its needs; each addition would be a new service to run and secure. |
| N-03 | Continuous position publishing: Client Feed of connected clients, CrossTAK phase 2 position every 10 s, TAK Beacon | DOC/SV | Conflicts with Green Core's scope (no continuous tracking; GC-A02/A03 only with demonstrated need and new privacy analysis). More monitoring is not more safety. |
| N-04 | ATLAS managed devices, enrollment, roster, remote assist | DOC | Personal devices, voluntary participation; device control is out of scope. |
| N-05 | ETL runner executing third-party containers; executable plugin marketplace | DOC/SV | Green Core prefers first-party, bounded, read-only adapters; running others' code widens the attack surface and support load. |
| N-06 | ATAK plugin code (Java, Android SDK) — all 21 plugins | SV (language) | Runtime incompatible with a browser PWA; the useful parts are behaviour and wording, captured above. |
| N-07 | Cursorwerx pointer adaptation | DOC | Browser maps are already pointer-native (MapLibre); nothing to adapt. |
| N-08 | Military conventions: CoT type codes (`a-f-G-U-C`), callsigns, radial menus, "Bloodhound", MIL-STD symbology, operational terminology | SV/DOC | Conflicts with civilian, conversational product language (AGENTS.md product-language rules). |
| N-09 | US-specific content: PLSS, IPAWS/NWS zones, FEMA lifelines, NIFC, BLM, Census | DOC | Norway-first sources (MET, NVE/Varsom, Kartverket, DSB) are already planned in P1/P4. |
| N-10 | CoT/TAK protocol adapter or bridge | Green Core research (handbook 09) and GC-A05 | No partner requirement; KML/GPX already give one-way file exchange (TAKW-012). |
| N-11 | Installing the atak-plugin-pipeline Claude Code skill or other external agent skills | SV (README) | GC-ADR-002 keeps repository-owned skills; the pipeline's gates are ATAK/tak.gov specific. |
| N-12 | Simulator's option to inject synthetic records into live channels | DOC | Green Core keeps exercise data in a separate local database; mixing them is not wanted. |
| N-13 | Fire spread modelling, terrain trafficability, radio direction finding, aviation, cameras | DOC | Outside scope or would imply safety or authority Green Core does not claim. |
| N-14 | Replacing `@tmcw/togeojson` with CloudTAK's xml-js port | SV | Larger change than needed; E1 shows a declaration repair is enough. |
| N-15 | Signed runtime catalogue now | EX/INF | No independently fetched catalogue exists (TAKW-007). |
| N-16 | Custom CI memory watchdog | SV | No matching failure mode (TAKW-016). |

### Capabilities already adequately supported in Green Core

Offline package integrity and resume (per-part SHA-256, bounded memory, range serving from parts: `parted-pack.ts`); exercise isolation; source freshness and state (`source-state.ts`, `source-cache.ts`); CAP Update/Cancel parsing for MET/NVE (`packages/sources`); field-level conflicts with idempotent operations (`sync.ts`); selective sharing with a preview and personal-only fields (`@gc/domain` `sharedCopyFields`); migration ledger with edit detection (`migrate.ts`); hash-locked dependencies; restore rehearsal in CI. No TAKwerx repository inspected here offers a better-evidenced replacement for any of these; that is a statement about what was inspected, not a full comparison of the TAK ecosystem.
