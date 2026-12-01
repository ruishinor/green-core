# Unresolved Questions and Experiments Register

Research edition 2026-12-01 · an item closes only with recorded evidence (or an owner decision, for decision questions).

## A. Experiments (gate architecture decisions)

| ID | Question | Gates | Method | Decision rule | State |
|---|---|---|---|---|---|
| EXP-01 | Does the app behave the same on real iOS Safari, installed and not installed? | ADR-002, ADR-006, ADR-019 | Step 1: Playwright WebKit benchmark (done, 10/10 after F-W10) [O]. Step 2: real iPhone, AT-02/AT-04 | Blocking difference → evaluate native shell (GC-A01) | Step 1 done; step 2 open |
| EXP-02 | Is persistent storage granted on target devices? | Volume 07 messaging | Log `navigator.storage.persist()` on 5 pilot devices (WP-1.11) | Denied on > 1 of 5 → stronger export reminders | Open |
| EXP-03 | Low-end Android pan performance with 2,000 areas | ADR-004 | Remote DevTools trace on the reference device (WP-1.1) | p95 > 50 ms even without the building layer → one-week OpenLayers spike | Open (headless numbers are indicative only) |
| EXP-04 | Vertex drag on touch with Terra Draw select mode | ADR-005 | WP-1.4 on two phones | < 9/10 hits with 44 px handles → custom handles | Open |
| EXP-05 | 50–200 MB region download on mobile networks | ADR-006 | Download over 4G, interrupt, resume (WP-3.6) | Resume impossible → ≤ 25 MB chunks | Open |
| EXP-06 | Dexie query speed for 10,000 items | ADR-007 | Synthetic data on the reference device | p95 > 100 ms → indexes or SQLite-WASM | Open |
| EXP-07 | Root cause of the SW `addAll` network error (F-W3) | ADR-019 | Reproduce with different sizes and servers | Informational | Open |

## B. Hypotheses to test

| ID | Hypothesis | Test | WP |
|---|---|---|---|
| H-01 (F-W12) | A pull that skips a pending item while advancing the cursor can leave the device with a losing value after a later conflict | Failing test first, then fix | WP-2.5 |
| H-02 | Multiple tabs on one device can push the same outbox twice | Two-context test + `navigator.locks` | WP-2.5 |
| H-03 | After a server restore, items created since the backup exist only on devices | Simulated restore | WP-3.5 |
| H-04 | The blank-canvas rectangles seen in some headless screenshots are a software-rendering artefact, not an app bug | Compare on real GPU devices | WP-1.1 |

## C. Legal and regulatory unknowns (no compliance claimed)

| ID | Question | Why it matters | Who can answer |
|---|---|---|---|
| L-01 | Does the GDPR household exemption apply to a private community group, and who is the controller? | Determines privacy duties | Datatilsynet guidance / a qualified lawyer |
| L-02 | Is a DPIA required for location data in a pilot? | Pre-pilot paperwork | Same |
| L-03 | Does ekomloven (electronic communications) apply to a private invite-only service? | Possible registration duties | Nkom / lawyer |
| L-04 | Does Uutilsynet's universal-design regime cover a private closed service? | Accessibility obligations beyond our WCAG target | Uutilsynet |
| L-05 | Does the EU Cyber Resilience Act affect a non-commercial open-source release? | Release planning (M5) | Lawyer |
| L-06 | Could aggregated community data touch sikkerhetsloven (national security) concerns, for example maps of infrastructure? | Data minimisation and what not to collect | NSM guidance |
| L-07 | Retention period for community observations | Volume 06 retention table | Owner + legal advice |

## D. Data-source unknowns

| ID | Question | Next step |
|---|---|---|
| D-01 | DSB replacement API after the WFS shutdown on 2027-01-01 | Watch the Geonorge alert; WP-2.4b |
| D-02 | NVDB current API base URL | Read Vegvesen docs before use |
| D-03 | Any open national power-outage source | Ask pilot communities which grid company serves them |
| D-04 | Hjertestarterregisteret API and terms | Contact the registry |
| D-05 | NVE preferred attribution wording | Ask NVE |
| D-06 | Statens vegvesen licence and account terms | Apply for an account; review terms |
| D-07 | Protomaps glyph/sprite asset licences | Check repository before WP-1.7 |

## E. Engineering unknowns

| ID | Question | WP |
|---|---|---|
| E-01 | Do the PowerShell commands in Volumes 00, 03 and 11 run as written? | WP-0.3 |
| E-02 | Do the Docker Compose and Caddy drafts run? | WP-2.1 |
| E-03 | better-auth rate-limit configuration for sign-in/sign-up | WP-2.2 |
| E-04 | SMTP provider (or link-only invitations) | WP-2.2 |
| E-05 | Firefox behaviour | Add a Playwright Firefox project in WP-0.2 |
| E-06 | Node 24 LTS (the `engines` minimum) — only Node 26 was run | CI matrix in WP-0.2 |

## F. Owner decisions needed

| ID | Decision | Default if no answer |
|---|---|---|
| O-01 | First pilot use case (preparedness, events or search) | Preparedness |
| O-02 | Pilot size and composition | ≤ 30 people, one community |
| O-03 | Grow the slice or start clean (WP-0.2) | Grow the slice |
| O-04 | Warnings in M1 (needs an early server) or M2 | M2 (Volume 01 revision note) |
| O-05 | Project licence | None chosen until an open-source release is considered |
| O-06 | Supply or confirm absence of the missing inputs (assessment, strategy, illustrations, reflections) | Proceed without them |
