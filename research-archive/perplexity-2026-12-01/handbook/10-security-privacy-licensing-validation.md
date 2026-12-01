# Volume 10 — Security, Privacy, Licensing and Validation Manual

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · **This volume is not legal advice and does not claim legal compliance.** It records what we verified, what we infer, and what a qualified person must still decide.

> **ELI18.** A preparedness map holds sensitive things: where people live, who is vulnerable, who is away from home, where the group meets. The worst outcomes are not hackers in films. They are an ex-partner in the group, a screenshot shared in the wrong chat, or a careless feature that quietly sends locations somewhere. Security here means boring, layered habits: invite-only access, checks in two places, minimal data, clear deletion, and honest labels about what is and is not protected.

## 1. Threat model (M1–M3)

| ID | Threat | Likely? [J] | Impact | Main controls | Status |
|---|---|---|---|---|---|
| T-1 | Outsider reads a workspace | Medium | High | Invite-only accounts; API membership check; PostgreSQL RLS; 404 rather than 403 for non-members | Implemented and tested [O] |
| T-2 | **Someone claims another person's invitation** | Medium | High | Invitation token + email verification | **Open: F-S1** (Volume 08 §3) |
| T-3 | Person added to a group without consent | Medium | Medium | Acceptance step | **Open: F-S2** |
| T-4 | Hostile member (stalker, abusive partner) inside the group | Low–medium | High | No live location; check-ins coarse and expiring; owners can remove members; per-member display name; guidance on what not to record (Volume 08 §6) | Design [R]; member removal not built |
| T-5 | Lost or shared phone | Medium | Medium | Session revocation; screen lock is the user's job; local data is not encrypted at rest by the app | Revocation not built (WP-2.3). Local encryption **not** planned: the key would sit on the same device [J] |
| T-6 | Account takeover by password guessing | Medium | High | Minimum 12-character passwords [O]; rate limiting on auth endpoints; optional passkeys later | Rate limiting: better-auth documents a built-in limiter [D]; its configuration was **not verified** [U] (WP-2.2) |
| T-7 | Cross-site request forgery / origin abuse | Low | Medium | better-auth `trustedOrigins`; SameSite cookies | **Finding F-S3 [O]:** `trustedOrigins` always includes `http://localhost:5173` and `:4173`, also in production. Make them dev-only (WP-2.2) |
| T-8 | Location leakage through third parties | Medium | Medium | Server proxies search (DS-08); no client calls to third-party APIs; no analytics SDKs; no external fonts | Design [R]; the slice makes no third-party calls apart from the basemap file it serves itself [O] |
| T-9 | Server compromise | Low | High | Small attack surface; non-owner DB role; secrets in env files with 0600; automatic security updates; off-site encrypted backups | Volume 11 [R]; not deployed |
| T-10 | Supply-chain compromise in npm dependencies | Low–medium | High | Exact version pins; lockfile; `npm audit --omit=dev`; minimal dependency count; review diffs on upgrade | Pins and audit done: 0 known vulnerabilities in 124 production packages on 2026-12-01 [O] |
| T-11 | Misinformation (false "road closed", fake warnings) | Medium | Medium–high | Source type and verification dials; official vs community visual separation; author shown; coordinators can mark "disputed/retracted" | Schema [O]; field-level permission not enforced (Volume 08 §2) |
| T-12 | Aggregation sensitivity (a map of every shelter, generator and vulnerable household) | Low (civilian) | Potentially high in a total-defence scenario | Keep person data out of geometry; restricted workspaces; no public sharing | Design [R]. Whether *sikkerhetsloven* concerns about compiled civilian information could apply is **unknown** [U] |

## 2. Privacy and data protection

### 2.1 What personal data exists

| Data | Personal? | Where | Minimisation |
|---|---|---|---|
| Account (email, display name, password hash) | Yes | Server | Display name may be a first name or nickname |
| Membership and role | Yes | Server | — |
| Items with author IDs and timestamps | Yes (linked to a person) | Server + devices | Show display names only inside the workspace |
| Item content (notes, areas around homes) | Often | Server + devices | Guidance and UI hints against recording health or other special-category data |
| Check-ins (M4) | Yes, potentially location | Server + devices | Coarse, chosen place; expire after 24 h |
| Server logs | IP addresses | Server | Keep 14 days; no request bodies [R] |

### 2.2 Legal questions we could not settle [U]

| Question | Why it matters | What we know | Who can settle it |
|---|---|---|---|
| Does the GDPR **household exemption** cover a private community group? | If yes, much of the GDPR does not apply to members' own use | The exemption covers "purely personal or household activity". The CJEU has read it narrowly where data is shared with an indefinite number of people [I, general knowledge, not verified for this context] | A Norwegian privacy lawyer; Datatilsynet guidance |
| Who is the **controller**: the operator, the workspace owner, or both? | Determines who answers access and erasure requests | Unknown [U] | Lawyer |
| Is a **DPIA** needed? | Location data about identifiable people, potentially vulnerable groups | Datatilsynet's list of processing that requires a DPIA was not checked in this research [U] | Read Datatilsynet's list; likely do a light DPIA anyway [R] |
| Does *ekomloven* (cookie/local-storage consent) apply? | IndexedDB, Cache Storage and session cookies | Strictly necessary storage is usually exempt from consent [I]; not verified for the current Norwegian text [U] | Read the law and Nkom guidance |
| Does the universal-design regulation (Uutilsynet) apply? | WCAG obligations | Applies to many public and private ICT solutions aimed at the public; a closed, invite-only, non-commercial group is unclear [U] | Uutilsynet |
| Does the **EU Cyber Resilience Act** apply? | Obligations for "products with digital elements" placed on the market | Non-commercial, unmonetised software is generally outside its scope [I]; not verified [U] | Revisit before any commercial step |

**Recommendation [R]:** whatever the answers, follow the GDPR principles by design (minimisation, purpose limitation, deletion, access). It is cheap now and expensive later. Write a one-page plain-language privacy notice for the M2 pilot. Do the DPIA-style analysis on paper before inviting people outside the owner's own household.

### 2.3 Data subject rights in practice

| Right | Implementation | Status |
|---|---|---|
| Access | "Mine data": export of my account and all items I authored, as GeoJSON + JSON | WP-2.7 |
| Erasure | Delete account → memberships removed; authored items reassigned to "tidligere medlem" or deleted, at the user's choice; op payloads purged after 30 days | WP-2.7 |
| Rectification | Normal editing | Exists [O] |

## 3. Licensing

### 3.1 Green Core's own code

The project is private and closed at first (brief). **Do not choose a public licence yet** [R], but keep the option open:

- Keep every dependency permissively licensed (MIT/BSD/ISC/Apache-2.0/0BSD/Unlicense). That keeps a later choice of Apache-2.0, MIT, AGPL-3.0 or a commercial licence available [J].
- Require a contributor agreement (or work only with the owner and agents the owner controls) so the owner can relicense later [R].
- Would this change if the owner wanted open source from day one? The dependency rule stays the same. Only the timing of choosing a licence changes. AGPL-3.0 is worth considering if the owner wants hosted forks to share their changes. Apache-2.0 suits wider reuse [J].

### 3.2 Dependencies (verified)

All **124 production packages** in the slice carry permissive licences: 93 MIT, 10 Apache-2.0, 9 ISC, 5 BSD-3-Clause, 3 BSD-2-Clause, 2 Unlicense, 1 0BSD, 1 MIT OR Apache-2.0 [O] (`evidence/prod-licences.csv`, `registers/dependency-licensing-register.md`).

GitHub's licence detector returned `NOASSERTION` for MapLibre GL JS, PMTiles, Protomaps basemaps and Yjs [O, gh_meta]. The npm metadata gives BSD-3-Clause for `maplibre-gl` [O]. NOASSERTION means the detector could not classify the file, not that the code is unlicensed. Read the LICENSE file before relying on it [R].

### 3.3 Licence traps (do not incorporate)

| Project | Licence | Consequence |
|---|---|---|
| Kobo (kpi) | AGPL-3.0 [O] | Copying code would bind a hosted Green Core to AGPL |
| uMap, Ushahidi platform | NOASSERTION on GitHub; AGPL per the discovery report [O / V via discovery] | Same |
| QGIS, QField | GPL-2.0 [O] | Use as external tools only |
| PostGIS | GPL-2.0 [O] | Used as a **separate server process**; Green Core does not link or distribute it [I]. The common reading is that this does not affect Green Core's licence. Not a legal opinion |
| Meshtastic firmware | GPL-3.0 [O] | Any bridge must stay a separate program |
| Zitadel | AGPL-3.0 [O] | Rejected as IdP partly for this reason (ADR-011) |
| tldraw | NOASSERTION on GitHub; its own licence terms restrict production use [I] | Not used |

**Adapted "in spirit" (ideas, no code):** HOT Tasking Manager statuses (BSD-2), CoMapeo roles (MIT) [O]. Ideas and lifecycles are not copyrightable in the way code is [I]. Attribution in `docs/ACKNOWLEDGEMENTS.md` is still good practice [R].

### 3.4 Data licences

See Volume 03 §4. Attribution strings must be visible whenever a layer is visible. The slice shows "© OpenStreetMap-bidragsytere · Protomaps" [O].

## 4. Validation: how correctness is demonstrated

### 4.1 Evidence ladder

| Level | Meaning | Example in this research |
|---|---|---|
| E0 Claimed | Someone says it works | — (not accepted) |
| E1 Documented | Vendor documentation | Terra Draw midpoint editing |
| E2 Unit-tested | Pure function tests with real fixtures | MET parser, conflict rule |
| E3 Integration-tested | Real PostgreSQL, real HTTP server, IndexedDB emulation | 16 server tests, 2 sync tests |
| E4 End-to-end in emulation | Playwright in emulated browsers | Benchmark in 3 profiles |
| E5 Real device | Physical phones, real networks | **None yet** |
| E6 Pilot | Real people, real workspace | **None yet** |

Acceptance of each milestone requires named evidence at stated levels (`registers/requirements-acceptance-matrix.csv`). M1 exit needs E5 for the benchmark on the reference Android device and on an iPhone.

### 4.2 Negative controls

A test that cannot fail proves nothing. The research ran **negative controls**: deliberately breaking the code to confirm the test catches it [O]:

| Test | Breakage | Result |
|---|---|---|
| 40 parallel writers, puller never misses | Advisory lock removed | Missed changes in 3 of 5 runs |
| Rapid partial style patches | Merge in `patchItem` removed | Test failed ("expected { fillOpacity: 0.15 } to match …") |

Rule [R]: every test for a concurrency or data-loss property gets a negative control, recorded in the work package's evidence.

### 4.3 Security tests to add (WP-2.2, WP-2.3)

- Invitation token required; reuse and expiry refused (F-S1).
- Existing user must accept (F-S2).
- `trustedOrigins` excludes localhost in production config (F-S3).
- Viewer cannot change `verification`; member cannot change roles.
- Every API route returns 404 for a non-member (route list test generated from `app.ts`).
- Logging never contains request bodies or item content (log capture test).
