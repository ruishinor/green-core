> Historical research, superseded by [GC-ADR-005](../../docs/04-decisions/GC-ADR-005.md) and the [communication handbook](../../docs/06-handbook/communication.md). Not instructions.

# Deliverable B — Green Core messaging, group alerts and personal assistance

## A comprehensive, actionable ELI18 development and implementation handbook

| | |
| --- | --- |
| Status | **Proposal for owner review.** Nothing in this handbook is an accepted decision, an implemented feature or a release. |
| Date | 4 December 2026 |
| Repository inspected | `ruishinor/green-core`, commit `da1371b87308b7e791faa9967e770725341bfeb7` (read-only; no file was changed) |
| Evidence base | Research notes 01–06 in `research-notes/` (dated 4 December 2026), the repository itself, and the runnable examples in `examples/` (in this folder) |
| Language | British English prose. User-interface strings in Norwegian bokmål with English equivalents. |
| Proposed home in the repository | `research/messaging-alarms-2026-12-04/handbook.md` (original research, preserved unchanged), with a short intake note in `docs/02-research/` and the accepted subset distilled into `docs/04-decisions/GC-ADR-005.md` onwards, exactly as the UX handbook of 3 December was handled (see §4.6) |

---

## Contents

- [Part 0 — Read this first](#part-0--read-this-first)
- [Part 1 — Concepts, explained ELI18-style](#part-1--concepts-explained-eli18-style)
- [Part 2 — Hard boundaries and design principles](#part-2--hard-boundaries-and-design-principles)
- [Part 3 — Architecture and diagrams](#part-3--architecture-and-diagrams)
- [Part 4 — The programme: phases, gates, work packages, decisions](#part-4--the-programme-phases-gates-work-packages-decisions)
- [Part 5 — Phase 0: decisions, terminology and privacy groundwork](#part-5--phase-0-decisions-terminology-and-privacy-groundwork)
- [Part 6 — Phase 1: device-only help and emergency numbers](#part-6--phase-1-device-only-help-and-emergency-numbers)
- [Part 7 — Phase 2: closed-group status, alerts and acknowledgement](#part-7--phase-2-closed-group-status-alerts-and-acknowledgement)
- [Part 8 — Phase 3: push, scheduled escalation and SMS fallback](#part-8--phase-3-push-scheduled-escalation-and-sms-fallback)
- [Part 9 — Phase 4: deferred and rejected items](#part-9--phase-4-deferred-and-rejected-items)
- [Part 10 — Threat model and controls](#part-10--threat-model-and-controls)
- [Part 11 — Honest-limits copy (Norwegian and English)](#part-11--honest-limits-copy-norwegian-and-english)
- [Part 12 — Testing and validation](#part-12--testing-and-validation)
- [Part 13 — Operations and maintenance](#part-13--operations-and-maintenance)
- [Part 14 — Glossary](#part-14--glossary)
- [Appendix A — Verified example outputs](#appendix-a--verified-example-outputs)
- [Appendix B — Draft decision records GC-ADR-005 to GC-ADR-009](#appendix-b--draft-decision-records-gc-adr-005-to-gc-adr-009)
- [Appendix C — Task cards for coding agents](#appendix-c--task-cards-for-coding-agents)
- [Appendix D — Repository facts checked, and discrepancies found](#appendix-d--repository-facts-checked-and-discrepancies-found)
- [Appendix E — Sources](#appendix-e--sources)

---

# Part 0 — Read this first

## 0.1 The answer in one page

**What the owner asked for:** a way for Green Core to support *selective communication* (to chosen people), *group alerts* (to a closed group) and *personal assistance* ("I need help").

**What the evidence says, in short:**

1. **Green Core has no messaging, notification, push, presence or location-sharing code today.** [FACT-REPO] The deployed product is a local-first personal PWA without sign-in. The multi-user server exists only as a loopback-only reference server that refuses to start in production (`reference-slice/apps/server/src/config.ts`). Anything that needs other people to *receive* something needs the unfinished shared stack first (WP-2.1 host → WP-2.2 identity → WP-2.3 membership → WP-2.5 sync UI → WP-2.7–2.9 privacy → M2 pilot gate).
2. **A phone already has the most reliable channels:** the dialler and the SMS app. Hjelp 113 (about two million downloads) works precisely because it dials the real number and lets the handset's Advanced Mobile Location (AML) send the position to the emergency centre; it does not replace 113. [FACT-SRC, note 05] Green Core can hand a well-formatted help message with a one-shot location to the person's own SMS app **without any server**, today.
3. **A web app cannot be an alarm.** A PWA cannot override Do Not Disturb or the mute switch, cannot loop a sound in the background, and on iPhone receives push only when installed to the Home Screen; push services give no delivery receipt. [FACT-SRC, note 04] The old CoRe Awareness v1 prototype once *pretended* to transmit an SOS and staged a fake "RESCUE-4 dispatched" reply; it was later reduced to a local test sound because a non-delivering alarm button is a safety hazard. [FACT-SRC, note 02]
4. **Running a message relay makes the operator a data controller** (household exemption does not cover the operator), brings a likely DPIA duty when location is involved, and free-text chat may fall under the Norwegian ekom rules for interpersonal communication services. [FACT-SRC/INF, note 06] Free-text chat duplicates Signal, SMS and WhatsApp, which people already have.

**What this handbook recommends:**

| Phase | What | Needs a server? | Gate |
| --- | --- | --- | --- |
| **0** | Decisions: boundary (GC-ADR-005), words (a distinct term, because *varsel* already means official MET/NVE warnings), privacy groundwork, always-visible "Ring 113 / 112 / 110" | No | Owner decisions OD-01…OD-06 |
| **1** | **"Be om hjelp" on the device:** typed phone numbers on contacts, an emergency-numbers sheet, a composed help SMS / share text with one-shot location in Hjelp-113-compatible formats, honest hand-off states | **No** | Phase 0 accepted; does not displace the M1 exit gate |
| **2** | Closed-group **check-ins** ("Jeg er OK / Trenger hjelp / Ikke hjemme") and **group alerts** modelled on CAP 1.2 (`scope=Private`, `msgType` Alert/Update/Cancel/Ack, `status` Actual/Exercise), acknowledgement ("Jeg tar den" / "Kan ikke") and in-app escalation prompts; PostgreSQL RLS, rate limits, retention | Yes (the existing reference server, once qualified) | M2 pilot gate + DPIA (WP-2.9b) |
| **3** | Optional **Web Push** (VAPID; Declarative Web Push for Safari), a **scheduler** for timed escalation, an **SMS provider** fallback | Yes, plus a scheduler and paid SMS | Pilot evidence of need, cost approval, GC-ADR-008/009 |
| **4** | **Deferred or rejected:** in-app free-text chat (link out instead), Matrix (only if in-app end-to-end encryption becomes a hard requirement), continuous location sharing (reject), native critical alerts via Capacitor (M5 condition GC-A01) | — | Written M5 trigger |

The single most valuable thing Green Core can ship soon is Phase 1: it is cheap, works without network to Green Core, transmits nothing itself, and is honest.

## 0.2 How to read this handbook

This text serves three readers at once.

- **If you are a student** (about 18, you can program but have not built a production system): read Part 1 first. Every concept used later has a short box that says *what it is* and *why it matters here*. Then follow Part 6 step by step; it is a complete small feature you can build.
- **If you are an experienced engineer:** skim Part 0, read Parts 2–4 for the decisions and gates, then use Parts 6–8 as a reference (data contracts, SQL, file lists) and Parts 10–13 for threat model, tests and operations.
- **If you are a coding agent** (Claude Code, Codex): read `AGENTS.md` in the repository root (its rules are summarised in §4.7), then take exactly one task card from Appendix C. Each card lists its gate, files, contract, commands, acceptance and "do not" rules. Never start a card whose gate is not recorded as met in `docs/10-roadmap/checkpoint.md`.

## 0.3 Evidence labels used throughout

| Label | Meaning |
| --- | --- |
| **[FACT-REPO]** | Checked in the repository at `da1371b` by reading the cited file. |
| **[FACT-SRC]** | Stated by a cited external source in research notes 01–06 (retrieved 4 Dec 2026). |
| **[VERIFIED-RUN]** | Executed in this sandbox; the output is reproduced in Appendix A. |
| **[INF]** | Inference: a reasoned conclusion from facts, not directly stated anywhere. |
| **[REC]** | Recommendation of this handbook. |
| **[OPEN]** | Open decision for the owner (listed as OD-nn in §4.5). |
| **[UNVERIFIED]** | Background knowledge not re-checked against a source this session. Must be checked before relying on it. |

A recommendation is never an accepted decision. AGENTS.md: "Never invent evidence or silently treat proposals as accepted."

## 0.4 What exists today (baseline at `da1371b`)

| Area | State | Where |
| --- | --- | --- |
| Web app | React 19 + Vite 8 + MapLibre PWA, Dexie (IndexedDB), Workbox service worker, `registerType: "prompt"` | `reference-slice/apps/web/` |
| Local stores | `GreenCoreDB` (`green-core`) schema v1–v5: `items`, `outbox`, `meta`, `recovery`, `drafts`, `templates` | `apps/web/src/local-db.ts` |
| Private preparedness store | `PreparednessDB` (`green-core-preparedness-{personal|exercise}-v1`) schema v1–v4: `records` (places and contacts), `preferences`, `templates`, `assignments`, `templateLinks`, `taskLinks`; 200-record cap; never exported, synced or archived | `apps/web/src/preparedness.ts` |
| Contacts | `kind: "contact"` with `label` (1–100) and free-text `method` (≤ 160) and optional `note`; no typed phone or e-mail; no `tel:`/`mailto:` links; copy buttons only (`CopyContent.tsx`) | `preparedness.ts`, `PreparednessPanel.tsx` |
| Own location | One-shot `navigator.geolocation.getCurrentPosition(…, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 })` for "Din posisjon" in directions; never stored or sent | `apps/web/src/RoutePlanner.tsx` (`locate`) |
| Coordinate readback | Decimal `lat, lon` (`location-readback.ts`), WGS84 UTM with Norway/Svalbard zones via proj4 (`utm-readback.ts`) | `apps/web/src/` |
| Announcements | One polite and one assertive persistent live region; notices never move focus (C-10) | `apps/web/src/ui/announce.tsx` |
| Service worker | Precache, navigation fallback, offline map range serving. **No `push`, `notificationclick`, `sync` handlers.** | `apps/web/src/sw.ts` |
| Header policy | `Permissions-Policy: camera=(), microphone=(), geolocation=(self), payment=(), usb=()`; mirrored in `vercel.json`, test-enforced | `apps/web/hosting-headers.json`, `tests/hosting-headers.test.ts` |
| Server (reference only) | Hono + better-auth (invite-only, email + password ≥ 12) + PostgreSQL/PostGIS; migrations `001`–`006`; RLS with `gc_current_user()`, `gc_is_member()`, `gc_role()`; op-log sync with `op_id` idempotency and per-workspace advisory lock; loopback only; refuses `NODE_ENV=production` | `apps/server/` |
| Sync client | `syncOnce`, `pushBatch` (≤ 200 ops / 2 MiB), `listSyncRecovery`; refuses the personal and exercise workspaces; **not mounted in `App.tsx`** | `apps/web/src/sync-client.ts` |
| Official warnings | `@gc/sources` parses MET/NVE CAP (`parseCap`, `parseMetAlerts`, `reconcileNotices`, `noticePhase`, `relation`); **not user-facing** | `packages/sources/src/index.ts` |
| Roadmap anchors | WP-4.2 check-ins (Open, M4), WP-4.9 Assignment notifications (**Deferred**: "Opt-in only after pilot feedback, delivery/permission and platform qualification"), WP-4.5 acknowledgement (Partial), GC-A01 native shell and GC-A02 temporary location sharing (M5 conditions) | `docs/10-roadmap/product-milestones.md` |
| Design statement | "No notification permission request or delivery is justified before the pilot feedback trigger." | `docs/07-design/README.md` |

## 0.5 What CoRe Awareness v1 taught us (knowledge only, no code)

CoRe Awareness v1 is a sibling project whose licence is "All rights reserved"; AGENTS.md also says "Do not import assumptions or code from other CoRe implementations." Only lessons transfer. [FACT-SRC, note 02]

| Lesson | Evidence (note 02) | Consequence for Green Core |
| --- | --- | --- |
| Never simulate transmission, connectivity or dispatch | Commit `078014c` showed "TRANSMITTING DISTRESS COORDINATES", a fake "MQTT SYNC" indicator and a staged "HQ-COMMAND… RESCUE-4 dispatched" reply; all removed in `55f87b9` | No state may be called *sent*, *delivered* or *received* unless the system observes it (§2.4) |
| A non-delivering alarm button is a hazard | The SOS button was demoted to "Test local alarm — Sound only; no transmission" in developer tools | No "alarm" or "SOS" framing (§2.2) |
| Idempotent command envelope works | Client `commandId` + canonical-JSON SHA-256 receipt; replay returns the original receipt, reuse with other content → 409; verified across a restart | Same rule for alerts and acknowledgements (WP-4.12), matching Green Core's own `ops.op_id` rule in `sync.ts` |
| One-shot location with expiry and version rotation | Location fix must be ≤ 60 s old; rotated `location_version` rejects stale shares after revocation | Location is per request, never continuous; stale or revoked shares are refused |
| Polling at 3 s is not alarm-grade | Foreground only; suspended in background tabs | Phase 2 is in-app only and says so; urgent use goes by phone/SMS |
| Global rate limiter enables cross-user lockout | One shared counter for all logins | Rate limits are per sender and per workspace (WP-4.13) |
| Honest wording works | "No one will be notified", `shared:false, acknowledged:false` | Copy in Part 11 states what is and is not sent |

---

# Part 1 — Concepts, explained ELI18-style

Each box answers two questions: **What this is** and **Why it matters here**. Later parts refer back to these boxes by number (for example "see C-07").

> **C-01 Local-first app**
> *What this is:* An app that saves your work on your own device first (here in IndexedDB through Dexie) and only later, if ever, sends it to a server.
> *Why it matters here:* Green Core's personal workspace never leaves the device. Anything that must *reach another person* breaks this default and needs a deliberate, visible decision.

> **C-02 Outbox and idempotency key**
> *What this is:* When you change something, the app writes the change to a local queue (the *outbox*) with a random ID (`opId`). It sends the queue when it can. If the network drops the answer, the app sends the same change again with the **same** ID; the server recognises the ID and does not apply it twice. That property is *idempotency*.
> *Why it matters here:* An "I can take it" answer that is applied twice, or an alert that arrives twice, confuses people under stress. `reference-slice/apps/server/src/sync.ts` already does this for map items: "opId is the idempotency key." The examples in `ack-ledger.mjs` show the same rule for alerts [VERIFIED-RUN].

> **C-03 Row-level security (RLS)**
> *What this is:* A PostgreSQL feature where the database itself filters rows per user. The server sets `app.user_id` for each transaction (`asUser()` in `apps/server/src/db.ts`), and policies such as `gc_is_member(workspace_id)` decide what that user may see or write.
> *Why it matters here:* A bug in an API route then cannot leak another group's alerts, because the database refuses. A 2026 scan found 16,326 Supabase databases with readable tables, mostly due to missing or weak RLS [FACT-SRC, note 06]. RLS must be *tested*, not assumed (WP-4.13; 34 checks run in this sandbox [VERIFIED-RUN]).

> **C-04 Controller, processor, DPIA**
> *What this is:* Under GDPR the *controller* decides why and how personal data is processed; a *processor* processes it on the controller's behalf (a host, a push service). A *DPIA* (data protection impact assessment) is a written risk assessment required for high-risk processing.
> *Why it matters here:* If Green Core relays messages between people, its operator is a controller even though the users are private individuals (CJEU C-25/17; GDPR recital 18). Datatilsynet's DPIA list includes location data combined with another high-risk criterion. [FACT-SRC, note 06]

> **C-05 CAP 1.2 (Common Alerting Protocol)**
> *What this is:* An OASIS standard (2010) for alert messages. It has fields such as `status` (Actual, Exercise, System, Test, Draft), `msgType` (Alert, Update, Cancel, Ack, Error), `scope` (Public, Restricted, Private), urgency, severity, certainty and areas (polygon, circle). MET Norway and NVE publish their warnings in CAP.
> *Why it matters here:* Green Core already parses CAP for official warnings (`@gc/sources`). Using the same vocabulary for *private* group alerts means no invented protocol, a ready-made way to mark exercises (`status=Exercise`) and acknowledgements (`msgType=Ack`), and a future path to systems that speak CAP. But a private alert must never *look like* an official warning (§2.3).

> **C-06 `tel:` and `sms:` links (hand-off)**
> *What this is:* Links that ask the phone to open the dialler or the SMS app with a number and, for SMS, a pre-filled text. The person still presses *Call* or *Send*.
> *Why it matters here:* This is how Green Core can help someone ask for help **without any server**: the message goes from the person's own phone over the ordinary mobile network. Green Core never knows whether it was sent, and must say so.

> **C-07 Web Share API**
> *What this is:* `navigator.share({ text })` opens the phone's share sheet, so the person can pick Signal, WhatsApp, SMS or e-mail. It works only from a user gesture and only where `navigator.canShare` says yes.
> *Why it matters here:* It lets a person send a help text to *a group in the messenger they already use*, which is better than Green Core building its own chat (§9.1).

> **C-08 One-shot geolocation**
> *What this is:* `navigator.geolocation.getCurrentPosition()` asks the browser for the current position once. The browser asks the person for permission. It returns latitude, longitude, an accuracy radius in metres and a timestamp.
> *Why it matters here:* Green Core already uses it once, in route planning. A help message can include one fix taken at the moment of asking. Continuous tracking (`watchPosition`) is a stalking tool and is rejected (§9.3).

> **C-09 Coordinate formats: DD, DDM, UTM**
> *What this is:* The same place can be written as decimal degrees (DD, `59.91273, 10.74609`), degrees and decimal minutes (DDM, `N 59° 54.764' Ø 010° 44.765'`) or as metres in a Universal Transverse Mercator zone (UTM, `32V E 597642 N 6642980`).
> *Why it matters here:* The Hjelp 113 FAQ says AMK receives DDM by default; map apps prefer DD; Norwegian rescue volunteers often use UTM. Including several formats lets whoever receives the text use the one they know. [FACT-SRC note 05; INF]

> **C-10 GSM-7, UCS-2 and SMS parts**
> *What this is:* One SMS carries 160 characters if every character is in the GSM-7 alphabet (which includes æ, ø and å), but only 70 if any character is outside it (for example `°`, `±` or a typographic dash), because the phone switches to UCS-2. Longer texts are split into parts of 153 or 67.
> *Why it matters here:* The full help message with `°` symbols needs four parts; written GSM-7-safe it needs two [VERIFIED-RUN, Appendix A]. Fewer parts arrive more reliably and cost less.

> **C-11 Service worker and Web Push**
> *What this is:* A service worker is a script the browser runs in the background for a website. *Web Push* lets a server send a small encrypted message (≤ 4 KB) through the browser vendor's push service (Apple, Google, Mozilla) to that worker, which shows a notification. *VAPID* keys identify the sending server.
> *Why it matters here:* It is the only way a web app can wake a phone. But: iPhone needs the app installed to the Home Screen (iOS 16.4+); Safari revokes permission if a push does not show a notification; a `201` reply only means "the push service accepted it", not "the person saw it". [FACT-SRC, note 04]

> **C-12 Declarative Web Push**
> *What this is:* A WebKit format (iOS/iPadOS 18.4) where the push message itself describes the notification (`"web_push": 8030`, a `notification` object with `title` and `navigate`). The browser shows it even without running JavaScript.
> *Why it matters here:* It removes the most fragile part on iPhone (the service worker) and avoids the silent-push revocation penalty. Other browsers handle the same message through the ordinary service-worker path. [FACT-SRC, note 04]

> **C-13 Acknowledgement and escalation**
> *What this is:* An *acknowledgement* (ack) is an explicit answer from a person ("I'm on it" / "I can't"). *Escalation* is what happens when no acceptable answer arrives in time: show a stronger prompt, contact the next people, or tell the sender to phone.
> *Why it matters here:* Push and polling give no proof that a human saw anything. Only an ack does. In a group, everyone tends to assume someone else will react (*diffusion of responsibility*); a visible "Kari tar den" ("Kari is taking it") counters that. [INF from note 05/06]

> **C-14 Milling**
> *What this is:* Warning research finds that people who receive a warning first try to confirm it with family and neighbours before acting ("milling"). [FACT-SRC, note 05: National Academies 2018]
> *Why it matters here:* A trusted small group checking on each other is a *real* need Green Core can serve, as long as it never pretends to be the official source.

> **C-15 Dexie versions and SQL migrations**
> *What this is:* Both the browser database and the server database change shape over time. Dexie declares each shape as `this.version(n).stores({...})`; PostgreSQL uses numbered SQL files run once in order (`apps/server/src/migrate.ts`).
> *Why it matters here:* The repository rule is "Every schema change is a new version with an upgrade function; never edit a released version block" (`local-db.ts`), and the migration runner refuses an edited migration: "Write a new migration instead." This handbook therefore proposes `PreparednessDB` **v5** and server migration **`007_group_alerts.sql`**, never edits to existing versions.

> **C-16 Exercise mode**
> *What this is:* Green Core can run an isolated training workspace (`?gc-workspace=exercise`) with its own database.
> *Why it matters here:* Every help message and alert must carry the mode it was made in. CAP `status=Exercise` and the Red Cross CIM system both separate exercise from real use [FACT-SRC, note 05]. A drill must never look real, and a real emergency during a drill must still reach 113.

---

# Part 2 — Hard boundaries and design principles

These are the rules every work package must respect. They are proposed for adoption in **GC-ADR-005** (Appendix B). Each rule names the evidence that motivates it.

## 2.1 Emergency services first, always visible

- **Rule B-1.** "Ring 113 / 112 / 110" is reachable in one tap from every perspective, in personal and exercise mode, online and offline, before any Green Core-specific help action. [REC]
- **Why.** Emergency-call location (AML) only reaches the 11x centre *during an emergency call* [FACT-SRC, note 05, Hjelp 113 FAQ]. Emergency-access duties under EECC, EU 2023/444 and *ekomforskriften* fall on telecom providers, which a peer app cannot meet [FACT-SRC, note 05]. Apple crash detection's automatic calls overloaded US dispatch centres [FACT-SRC, note 05].
- **Consequence.** Green Core **never** calls, texts or messages an emergency number by itself, never forwards anything to 11x automatically, and never offers "Send help to this point" (rejected in the archived design for the same reason; `research-archive/perplexity-2026-12-01/handbook/08-collaboration-and-coordination.md`).

## 2.2 No alarm framing, no monitoring implication

- **Rule B-2.** User-facing words must not suggest monitoring, guaranteed response or an official service: no *alarm*, *nødalarm*, *SOS*, *trygghetsalarm*, *nødmelding*, *utkalling*, *varsel* (for user messages), *dispatch*. [REC]
- **Why.** Professional personal alarms are defined around an accredited receiving centre with target response times (BS 8484:2022, EN 50518) [FACT-SRC, note 05]; municipal *trygghetsalarm* is a regulated welfare service [INF, note 06]. A peer feature has no guaranteed responder. CoRe v1 shows how alarm framing misleads (§0.5).

## 2.3 Never look like an official warning

- **Rule B-3.** The Norwegian word ***varsel*** keeps its current meaning in Green Core: an official warning from MET, NVE or another public source (`i18n.ts`: "Åpne lenkene for å se gjeldende varsler"; glossary: "Warning: published advisory"). Messages written by people get a different word (§5.2), a different visual treatment (no MET yellow/orange/red), and the sender's name.
- **Why.** AGENTS.md: "Do not conflate warning geometry with verified impact"; the pilot draft: "Treat external warnings and maps as contextual information." Research on milling shows forwarded alerts outside their zone caused wrong actions elsewhere [FACT-SRC, note 05].

## 2.4 Honest delivery states

- **Rule B-4.** A status word may only claim what the system observed. [REC]

| What the system observed | Allowed wording (nb / en) | Forbidden |
| --- | --- | --- |
| Green Core opened the SMS app or share sheet | "Meldingsappen er åpnet" / "Messaging app opened" | "Sendt", "Sent", "Levert" |
| Stored only on this device, waiting for network | "Venter på nett – ikke sendt ennå" / "Waiting for a connection – not sent yet" | "Sendt" |
| Server accepted and stored it | "Lagret for gruppen" / "Saved for the group" | "Levert", "Delivered", "Sett" |
| Push service replied 201 | (do not show; it is not delivery) | "Varslet", "Notified" |
| A person answered | "Kari: Jeg tar den" / "Kari: I'll take it" | — |
| Nobody answered within N minutes | "Ingen har svart ennå" / "No one has answered yet" + call buttons | Silence |

## 2.5 Location is one-shot, visible and optional

- **Rule B-5.** Location is read once, at the moment the person asks, shown to them with its accuracy and time, removable before hand-off, and never stored or sent by Green Core in Phase 1. In Phase 2 it is optional, coarse by default (a place label or a chosen point), and expires with the alert. Continuous sharing is rejected (§9.3). [REC]
- **Why.** Family-locator apps are the main tools of intimate partner surveillance (Chatterjee et al., IEEE S&P 2018) [FACT-SRC, note 06]; Green Core's scope: "Avoid collecting … continuous tracking initially" (`docs/01-product/scope.md`).

## 2.6 Structured, not free-text, health-free

- **Rule B-6.** Server-side communication is structured: a closed list of events, a level, a short headline (≤ 80 characters), an optional short instruction (≤ 280), no links, no attachments. No field asks for health information. [REC]
- **Why.** Free text in help requests routinely carries health data (GDPR Art. 9); general interpersonal messaging may attract ekom confidentiality and lawful-access duties; abuse moderation needs content the operator can see. [INF, note 06] The pilot draft already says "Do not enter medical details".

## 2.7 Private stays private; exercise stays exercise

- **Rule B-7.** Contacts, phone numbers and help settings live in `PreparednessDB` and are excluded from export, archive, sync and the map, as all preparedness records are today (`preparedness.ts`: "Local-only, separate from map item storage, outbox, shared sync and ordinary archive"). Exercise mode uses its own database and labels every message ØVELSE / EXERCISE. Emergency-number buttons work in both modes.

## 2.8 Fail visibly, fall back to the phone

- **Rule B-8.** Every server-backed flow shows its failure and offers the device-only fallback (Phase 1 SMS hand-off and `tel:` buttons) on the same screen. A paused backend, a full quota, an expired push subscription or a missing network must never look like "nobody needed help". [REC, note 06 §4]

## 2.9 Plain language under the owner's rules

- **Rule B-9.** Follow AGENTS.md (2 Dec 2026): remove redundant or patronising text; keep privacy, irreversible-action, failure and recovery warnings visible in short form; put explanations behind the (i) control (`HelpHint.tsx`). The honest-limits sentences in Part 11 are *failure and privacy warnings*, so they stay visible; anything longer goes behind (i).

## 2.10 No AI in the loop, no real data in the repository

- **Rule B-10.** No model reads, triages, summarises or sends help requests or alerts (AGENTS.md: "No autonomous runtime, external model transmission…"). Fixtures use synthetic names (Anna, Bjørn, Cato, Dina) and synthetic coordinates; no real phone numbers (use the reserved-looking `+47 912 34 567` only in tests, never a number that might be assigned). [REC]

---

# Part 3 — Architecture and diagrams

## 3.1 The phases as layers

```mermaid
flowchart TB
  subgraph P1["Phase 1 — on the device (no server)"]
    HS[Help sheet<br/>Ring 113/112/110] --> TEL[tel: → phone dialler]
    HS --> CMP[Compose help text<br/>+ one-shot position]
    CMP --> SMS[sms: → own SMS app]
    CMP --> SHR[Web Share → own messenger]
    PDB[(PreparednessDB v5<br/>contacts + phone numbers<br/>help circle)] --> CMP
  end
  subgraph P2["Phase 2 — closed group (qualified reference server, M2)"]
    UI2[Group alerts & check-ins UI] --> CDB[(comms DB per account<br/>outbox + cache)]
    CDB -->|HTTPS, cookie session,<br/>trusted origin| API[Hono API<br/>/api/workspaces/:ws/alerts]
    API --> PG[(PostgreSQL + RLS<br/>007_group_alerts)]
  end
  subgraph P3["Phase 3 — optional delivery helpers"]
    PG --> SCH[Escalation scheduler]
    SCH --> PUSH[Web Push via<br/>Apple / Google / Mozilla]
    SCH --> SMSP[SMS provider]
  end
  P2 -.always offers.-> P1
```

## 3.2 Data flow and privacy boundaries

```mermaid
flowchart LR
  subgraph Device["Person's phone (Green Core never sees outside this box in Phase 1)"]
    GEO[Geolocation<br/>one fix] --> APP[Green Core PWA]
    PREP[(PreparednessDB<br/>names, phone numbers)] --> APP
    APP -->|text only, on tap| OS[OS SMS app / share sheet / dialler]
  end
  OS -->|carrier SMS/call| CONTACT[Chosen contact]
  OS -->|112/113/110 call + AML| PSAP[Emergency centre]
  APP -. Phase 2: alert/ack/check-in,<br/>no phone numbers .-> SRV[Green Core server<br/>EU host, controller = operator]
  SRV -. Phase 3: encrypted payload,<br/>endpoint + timing visible .-> PUSHS[Push services<br/>Apple/Google/Mozilla - US]
  SRV -. Phase 3: phone number + short text .-> SMSV[SMS provider<br/>DPA required]
  classDef boundary stroke-dasharray: 5 5;
```

| Data | Phase | Where it lives | Who else can see it | Retention (proposal) |
| --- | --- | --- | --- | --- |
| Contact name, phone number | 1 | `PreparednessDB` on the device | Nobody | Until the person deletes it; excluded from archive/export (as today) |
| One-shot position | 1 | Memory only, then inside the SMS/share text the person sends | The chosen recipient(s) and their carrier/messenger | Not stored by Green Core |
| Alert, recipients, answers | 2 | Server `group_alerts*` tables; local comms cache | Sender, addressed members; operator (no E2EE) | 30 days after creation [OPEN OD-07] |
| Check-in | 2 | Server `member_checkins`; local cache | All members of the workspace | Ends at `valid_until` (≤ 24 h), then purged |
| Push subscription endpoint | 3 | Server `push_subscriptions` | Push vendor (endpoint is theirs) | Deleted on 404/410, on sign-out, or 90 days unused [OPEN] |
| Member phone number for SMS fallback | 3 | Server, separate table, opt-in | SMS provider (processor) | Until opt-out or membership end |

## 3.3 Phase 1 component view

```mermaid
flowchart LR
  TB[Top bar: Nødnummer button<br/>ui/EmergencyButton.tsx] --> SHEET[HelpSheet.tsx]
  SHEET --> CALL[Call rows: tel:113, tel:112, tel:110]
  SHEET --> ASK[Be om hjelp]
  ASK --> POS[one-shot-position.ts]
  ASK --> MSG[help-message.ts<br/>buildHelpMessage, smsUri, telUri]
  MSG --> DDM[ddm-readback.ts]
  MSG --> UTM[utm-readback.ts existing]
  ASK --> CIRCLE[PreparednessDB.helpCircle]
  ASK --> SM[help-request-machine.ts]
  SM --> ANN[ui/announce.tsx existing]
```

## 3.4 Phase 1 state machine — assistance request on the device

The machine is implemented and tested in `handbook-examples/assistance-state-machine.mjs` [VERIFIED-RUN, 4 tests].

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> arming: PRESS_START (Phase 2 only)
  arming --> idle: PRESS_END before 1.5 s / CANCEL
  arming --> countdown: PRESS_END after 1.5 s
  idle --> countdown: CONFIRM_TAP (single-pointer alternative)
  countdown --> cancelled: CANCEL
  countdown --> locating: TICK ≥ 5 s or SEND_NOW
  countdown --> ready: SEND_NOW without location
  locating --> ready: POSITION / POSITION_FAILED / SKIP_LOCATION
  locating --> cancelled: CANCEL
  ready --> handedOff: OPEN_SMS / OPEN_SHARE / CALL
  ready --> ready: SHARE_ABORTED (nothing sent)
  ready --> cancelled: CANCEL
  handedOff --> handedOff: another contact
  handedOff --> closed: CLOSE (position discarded)
  cancelled --> [*]
  closed --> [*]
```

**Refinement of the suggested design [REC, from evidence]:** in Phase 1 nothing is transmitted until the person presses *Send* in their own SMS app, so the OS already provides the second confirmation. Phase 1 therefore uses `CONFIRM_TAP` followed at once by `SEND_NOW` (no hold, no waiting); the help sheet's *call* buttons have no delay at all. **Hold-to-activate plus a 5-second countdown-cancel is required in Phase 2**, where the server stores and distributes an alert the moment it is submitted. The same machine covers both with different configuration.

## 3.5 Phase 2 state machine — closed-group alert

Implemented and tested in `assistance-state-machine.mjs` (`alertReduce`) [VERIFIED-RUN, 2 tests].

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> queued: SUBMIT (after hold + countdown)
  draft --> cancelled: CANCEL
  queued --> queued: NETWORK_FAILED (shown as "Venter på nett – ikke sendt")
  queued --> stored: SERVER_APPLIED / SERVER_DUPLICATE (seq assigned)
  queued --> rejected: SERVER_REJECTED (reason shown)
  stored --> claimed: RESPONSE taking
  stored --> unanswered: serverNow − storedAt ≥ escalateAfter
  unanswered --> claimed: RESPONSE taking
  claimed --> unanswered: claimer withdraws
  claimed --> resolved: RESOLVE
  stored --> cancelled: CANCEL (msgType=Cancel)
  unanswered --> cancelled: CANCEL
  claimed --> cancelled: CANCEL
  stored --> expired: serverNow ≥ expiresAt
  unanswered --> expired
  claimed --> expired
```

`unanswered` is where the sender's screen shows "Ingen har svart ennå" with *Ring 113* and the Phase 1 SMS hand-off. All time comparisons use **server-estimated time** (`Date.now()` + skew measured from the server's `Date` header), so a phone with a wrong clock neither escalates early nor late (tested with a 10-minute fast clock [VERIFIED-RUN]).

## 3.6 Sequence — alert, acknowledgement, escalation (Phase 2, with optional Phase 3 steps)

```mermaid
sequenceDiagram
  autonumber
  actor Anna as Anna (sender)
  participant A as Anna's Green Core
  participant S as Server (API + PostgreSQL RLS)
  participant J as Scheduler (Phase 3)
  participant P as Push service (Phase 3)
  participant B as Bjørn's Green Core
  actor Bjorn as Bjørn
  Anna->>A: Hold "Be gruppen om hjelp" 1.5 s
  A->>A: 5 s countdown, Avbryt available
  A->>A: Write command to local outbox (opId)
  A->>S: POST /alerts {opId, Alert, Private, addresses}
  S->>S: advisory lock, idempotency check, RLS insert
  S-->>A: 201 {status: applied, seq}
  A-->>Anna: "Lagret for gruppen. Ingen har svart ennå."
  opt Phase 3
    S->>J: enqueue push now, escalation at +2 min
    J->>P: encrypted generic payload, Urgency high, TTL 300
    P-->>J: 201 (accepted, not delivered)
    P->>B: notification "Haster: ny gruppebeskjed"
  end
  Bjorn->>B: opens app (or polls on focus in Phase 2)
  B->>S: GET /alerts?since=cursor
  S-->>B: alert (RLS: Bjørn is addressed)
  Bjorn->>B: "Jeg tar den"
  B->>S: POST /alerts/:id/responses {opId, taking}
  S-->>B: applied (a retry returns duplicate)
  A->>S: GET /alerts?since=cursor (focus / interval)
  S-->>A: response: Bjørn taking
  A-->>Anna: "Bjørn tar den" (announced)
  alt nobody answers within 2 min
    A-->>Anna: "Ingen har svart ennå" + Ring 113 + SMS hand-off
    opt Phase 3
      J->>S: due escalation (SKIP LOCKED)
      J->>P: push to next ring
      J->>J: SMS fallback after +5 min if still unclaimed
    end
  end
```

## 3.7 Sequence — Phase 1 hand-off (no server)

```mermaid
sequenceDiagram
  actor P as Person
  participant G as Green Core (device)
  participant L as Browser geolocation
  participant O as OS SMS app / share sheet
  P->>G: Tap Nødnummer → Be om hjelp
  G->>L: getCurrentPosition (once)
  L-->>G: lat, lon, accuracy, time (or error)
  G-->>P: Preview text + "Posisjonen hentes én gang nå og lagres ikke."
  P->>G: Tap "Send SMS til Kari"
  G->>O: navigate to sms:+47…?body=…
  G-->>P: "Meldingsappen er åpnet. Sjekk at meldingen ble sendt."
  P->>O: presses Send (or not — Green Core cannot know)
```

---

# Part 4 — The programme: phases, gates, work packages, decisions

## 4.1 Numbering

The roadmap (`docs/10-roadmap/product-milestones.md`) is the single canonical backlog ("Do not create another competing backlog"). Its IDs are `WP-<area>.<n>`, with `WP-2.4b` as a precedent for a sub-package. This handbook **extends** that scheme and reuses existing IDs where the work already has one. It also proposes decision records from **GC-ADR-005** (the next free number; 001–004 exist) and new open-decision IDs **OD-01…OD-12** (named so they do not collide with the UI contract's owner decisions O-1…O-7).

## 4.2 Work-package register (proposal)

| WP | Title | Phase | Milestone / lens | Extends | Gate | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **WP-0.4** | Communication boundary, terminology and copy rules | 0 | M0 governance | — | Owner | GC-ADR-005 |
| **WP-2.9b** | Communication privacy assessment (DPIA) | 0 → 2 | M2 | WP-2.9 | Owner/legal | (input to 007) |
| **WP-1.14** | Typed phone numbers on private contacts; help circle | 1 | P2 / M1-compatible | WP-4.7, handbook WP-X1 | OD-04 | GC-ADR-006 |
| **WP-1.15** | Emergency numbers sheet and "Be om hjelp" hand-off | 1 | P0 / M1-compatible | C-09 (handbook) | GC-ADR-005, OD-03, OD-05, OD-06 | GC-ADR-006 |
| WP-1.16 | Local check-in timer | 1 | — | — | **Not recommended** (§6.6) | — |
| **WP-4.10** | Group check-ins ("Jeg er OK / Trenger hjelp / Ikke hjemme") | 2 | M4 (pulled to M2 pilot only with owner approval) | WP-4.2 | M2 gate, WP-2.9b | GC-ADR-007 |
| **WP-4.11** | Closed-group alerts (CAP 1.2 private profile) | 2 | M4 | — | M2 gate, WP-2.9b, OD-09 | GC-ADR-007 |
| **WP-4.12** | Acknowledgement, claim and in-app escalation | 2 | M4 | WP-4.5 | WP-4.11 | GC-ADR-007 |
| **WP-4.13** | Abuse controls, rate limits, retention, RLS test suite | 2 | M4 | WP-2.3, WP-2.8 | WP-4.11 | GC-ADR-007 |
| **WP-4.9** | Opt-in Web Push (re-scoped: alerts first, assignments later) | 3 | M4 | existing WP-4.9 (Deferred) | Pilot feedback, OD-08 | GC-ADR-008 |
| **WP-4.14** | Escalation scheduler | 3 | M4 | — | WP-2.1 host decision | GC-ADR-009 |
| **WP-4.15** | SMS fallback provider | 3 | M4 | — | OD-08 budget, DPA | GC-ADR-009 |
| WP-4.16 | Conversation link-out (Signal/SMS/e-mail), no in-app chat | 4 (small, may come early) | P2 | C-09 | GC-ADR-005 | GC-ADR-005 |
| GC-A07 *(new M5 condition)* | Matrix room per group | 4 | M5 | — | E2EE in-app becomes a hard requirement | future ADR |
| GC-A02 | Temporary location sharing | 4 | M5 | existing | **Reject continuous**; reconsider only per §9.3 | — |
| GC-A01 | Native shell (Capacitor) incl. critical alerts | 4 | M5 | existing | Demonstrated limitation + Apple entitlement | future ADR |

## 4.3 Dependency graph

```mermaid
flowchart LR
  WP04[WP-0.4 boundary + words<br/>GC-ADR-005] --> WP114[WP-1.14 typed contacts]
  WP04 --> WP115[WP-1.15 help sheet + hand-off]
  WP114 --> WP115
  WP04 --> WP29b[WP-2.9b DPIA]
  subgraph M2["Existing M2 chain (not part of this programme)"]
    WP21[WP-2.1 host] --> WP22[WP-2.2 identity] --> WP23[WP-2.3 membership] --> WP25[WP-2.5 sync UI] --> WP279[WP-2.7–2.9 privacy] --> M2G{{M2 pilot gate}}
  end
  WP29b --> M2G
  M2G --> WP410[WP-4.10 check-ins]
  M2G --> WP411[WP-4.11 group alerts]
  WP411 --> WP412[WP-4.12 ack + escalation]
  WP411 --> WP413[WP-4.13 abuse/retention/RLS]
  WP412 --> WP49[WP-4.9 Web Push]
  WP412 --> WP414[WP-4.14 scheduler]
  WP414 --> WP415[WP-4.15 SMS fallback]
  WP115 -.fallback used by.-> WP412
```

## 4.4 Gates

| Gate | Condition (all must hold) | Who records it |
| --- | --- | --- |
| **G0 — Boundary accepted** | GC-ADR-005 accepted by the owner; terminology rows added (§5.2); OD-01…OD-03 answered | Owner; checkpoint entry |
| **G1 — Phase 1 start** | G0; OD-04 (typed contacts and their retention) and OD-05/OD-06 answered; a privacy note for third-party contact data on the device (design README: "requires an agreed privacy and retention policy before collecting third-party data") | Owner; checkpoint |
| **G1-release** | WP-1.14/1.15 merged with unit + journey + a11y tests; 390/1280 px screenshots light/dark; physical iPhone and Android hand-off check by a person (GC-Q07); release policy followed (no deployment without explicit approval; respect quota hold) | PR + checkpoint |
| **G2 — Phase 2 start** | M2 exit gate met ("M1 accepted; qualified server/restore/identity/access/recovery/privacy, MET/NVE notices and pilot agreement"); WP-2.9b DPIA approved; GC-ADR-007 accepted; retention durations chosen (OD-07); paid or non-pausing backend (no free tier that pauses) | Owner + legal review |
| **G2-pilot** | RLS suite green in CI; rate limits and retention job running; exercise drill with synthetic data recorded; participant notice updated (`closed-community-pilot.md` row "Incident response, contact, notification and escalation") | Pilot operator |
| **G3 — Phase 3 start** | Pilot evidence that in-app-only delivery is insufficient; OD-08 costs approved; GC-ADR-008/009 accepted; host can run a scheduler; DPAs with push/SMS processors; transfer assessment (US push services) | Owner |
| **G4** | Written M5 trigger per `product-milestones.md` | Owner |

## 4.5 Open decisions for the owner

| ID | Question | Recommendation | Blocks |
| --- | --- | --- | --- |
| OD-01 | Accept the communication boundary (Part 2), including rejecting in-app free-text chat and continuous location? | Yes | Everything |
| OD-02 | Which words? (§5.2) | *Be om hjelp* (action), *hjelpemelding* (help message, Phase 1), *gruppebeskjed* / *group alert* (Phase 2), *innsjekk* / *check-in*; reserve *varsel* for official warnings | WP-1.15 copy |
| OD-03 | Where do the emergency numbers live? | A compact "Nødnummer" button in the top bar (O-2 keeps five tabs; this is not a sixth tab) that opens a sheet; also an entry in Overview | WP-1.15 |
| OD-04 | May contacts get a typed phone number (third-party personal data on the device)? Retention? | Yes, optional, device-only, excluded from archive/export as today; kept until the person deletes it | WP-1.14 |
| OD-05 | Which numbers on the sheet? | 113, 112, 110 always; *Legevakt 116 117* optional [OPEN]; no other numbers | WP-1.15 |
| OD-06 | Which position formats and which map link in the help text? | Decimal + DDM + UTM, GSM-7-safe; map link optional and off by default *or* OpenStreetMap (the recipient's tap reveals the position to the link host) | WP-1.15 |
| OD-07 | Retention for alerts/answers and check-ins | Alerts and answers 30 days; check-ins until `valid_until` (≤ 24 h) | WP-4.13 |
| OD-08 | Budget for Phase 3 (scheduler host, SMS) | Decide after pilot evidence; SMS ≈ USD 0.07 per segment via Twilio, Nordic providers to be priced | WP-4.14/4.15 |
| OD-09 | Who may send a group alert to the whole workspace? | Owner and coordinator; members may address up to 10 chosen members; viewers may answer and check in only | WP-4.11 |
| OD-10 | Exercise mode behaviour | Same help sheet; composed texts start "ØVELSE"; call buttons unchanged | WP-1.15 |
| OD-11 | Display name shown to recipients | Account display name only (never the free-text reference, as `checkpoint.md` GC-UX-214 requires) | WP-4.11 |
| OD-12 | Where the canonical terminology for new words lives | Add rows to `docs/07-design/ui-contract.md` §Words, because the register in `research/ux-handbook-2026-12-03/` is original research "preserved unchanged" | WP-0.4 |

## 4.6 Where documents go in the repository

Following existing precedent (baseline note Q5):

| Artefact | Location |
| --- | --- |
| This handbook (original research) | `research/messaging-alarms-2026-12-04/handbook.md` + `registers/` (new folder; not link-checked by `tests/check_docs.py`) |
| Intake note | `docs/02-research/intake-2026-12-04-messaging.md` (new file; link-checked) |
| Decisions | `docs/04-decisions/GC-ADR-005.md` … `GC-ADR-009.md` (new files), format of GC-ADR-003: `# GC-ADR-NNN — title`, `Status:`, `## Context`, `## Decision`, `## Alternatives`, `## Consequences` |
| External providers | `docs/05-sources/GC-SRC-012-<slug>.md` onwards (e.g. push services, SMS provider) |
| Runnable recipe, only once code exists | `docs/06-handbook/help-handoff.md` (new file) |
| UI rules and words | `docs/07-design/ui-contract.md` (new rows) |
| WP rows | `docs/10-roadmap/product-milestones.md` (new rows; WP-4.9 row amended) |
| Pilot governance | `docs/09-operations/closed-community-pilot.md` (amend the incident row and the notice) |
| Glossary | `docs/11-glossary/README.md` (new terms from Part 14) |

## 4.7 Standing rules for every work package (summary of AGENTS.md and agents/)

1. Read `AGENTS.md`, `docs/10-roadmap/checkpoint.md`, the relevant ADRs and `docs/07-design/ui-contract.md` before touching code.
2. Work on a task branch, open a pull request, never force-push shared branches, never bypass failed required checks.
3. Run the **candidate preflight** (`agents/playbooks/candidate-preflight.md`): establish base, classify the change (here usually *UI copy + persistence + domain*), trace inputs to consumers and tests, run checks or record what was not run, stage explicitly; after two avoidable failures in the same family, stop and inventory.
4. Record evidence with `agents/templates/candidate-evidence.md`: base/head SHA, commands, outcomes, screenshots, limits.
5. Update canonical docs and tests in the same change; record the checkpoint entry.
6. No deployment unless the owner explicitly approves; respect the release policy and any provider quota hold (`docs/09-operations/release-policy.md`).
7. No real member data, phone numbers or locations in Git, CI, fixtures, prompts or logs.
8. Device, screen-reader and usability sessions need people: prepare them, never report them as done unless a person ran them (`ui-contract.md`).

---

# Part 5 — Phase 0: decisions, terminology and privacy groundwork

Phase 0 writes no application code. It turns evidence into accepted rules so that Phases 1–3 cannot drift.

## 5.1 WP-0.4 — Communication boundary, terminology and copy rules

**Goal.** Accept GC-ADR-005 (Appendix B), add the new words, and amend the UI contract so every later package has fixed language and limits.

> **ELI18 — Why decide words before code?**
> *What this is:* Agreeing on the exact words ("gruppebeskjed", not "varsel") and the rules ("never say *sent* when we only opened the SMS app") before anyone builds screens.
> *Why it matters here:* Words *are* behaviour in safety features. If the button says "Varsle" people will believe Green Core warns someone. Changing words after release means re-testing journeys and re-teaching users.

**Prerequisites / gates.** None technical. Needs the owner (AGENTS.md: "Ask the owner only for consequential scope, governance, legal, cost, privacy or irreversible changes" — this is all four).

**Files.**

| Action | Path |
| --- | --- |
| new file | `docs/04-decisions/GC-ADR-005.md` (text in Appendix B, status *proposed* until the owner accepts) |
| modify | `docs/07-design/ui-contract.md` — §Words (new rows, §5.2), §Components (reserve IDs for the help sheet), a new short section "Communication and help" with rules B-1…B-9 in one line each |
| modify | `docs/10-roadmap/product-milestones.md` — rows from §4.2; amend WP-4.9 text; add GC-A07 to the M5 list |
| modify | `docs/11-glossary/README.md` — terms from Part 14 |
| modify | `docs/10-roadmap/checkpoint.md` — dated entry with the owner's words and time (Oslo), as existing entries do |
| new file | `docs/02-research/intake-2026-12-04-messaging.md` — ID, source, access date, findings, confidence, disposition (format in `docs/02-research/README.md`) |

## 5.2 Terminology proposal

The existing register (`research/ux-handbook-2026-12-03/registers/terminology.csv`) has **no** rows for message, alert, alarm, notification, member, invite or share [FACT-REPO]. *Varsel* is already in use for official warnings in `i18n.ts` and the glossary. Proposed rows, to be added to `ui-contract.md` §Words (OD-12):

| Concept | nb (approved) | en (approved) | Rejected | Note |
| --- | --- | --- | --- | --- |
| Official warning from MET/NVE/DSB | varsel / farevarsel | warning | — | **Unchanged meaning** |
| Emergency numbers entry | Nødnummer | Emergency numbers | Nødknapp, SOS, Alarm | Top-bar button and sheet title |
| Call an emergency number | Ring 113 – Medisinsk nødhjelp; Ring 112 – Politi; Ring 110 – Brann | Call 113 – Medical emergency; Call 112 – Police; Call 110 – Fire | Varsle nødetatene | Verb *ring*, never *varsle* |
| Ask own contacts for help (Phase 1 action) | Be om hjelp | Ask for help | Send SOS, Nødalarm, Varsle | Button text |
| The composed text | hjelpemelding | help message | nødmelding, alarm | Phase 1 |
| The people a person asks first | hjelpekrets | help circle | nødkontakter, pårørende | Device-only list of contacts |
| A closed-group alert written by a member | gruppebeskjed | group alert | varsel, alarm, utkalling, nødmelding | Phase 2; English "alert" is acceptable because "warning" is the English word for official *varsel* |
| Status check from a member | innsjekk | check-in | posisjon, sporing | Phase 2 |
| Check-in states | Jeg er OK · Trenger hjelp · Ikke hjemme | I'm OK · Need help · Not at home | Savnet, Nød | From the archived M4 design |
| Answers to a group alert | Jeg tar den · Kan ikke · Sett · Gir fra meg | I'll take it · Can't · Seen · Hand it back | Bekreft, Kvitter | Mirrors the archived task verbs |
| Nobody has answered | Ingen har svart ennå | No one has answered yet | Ikke levert | Honest state |
| Waiting for network | Venter på nett – ikke sendt ennå | Waiting for a connection – not sent yet | Sendt | Uses "nett" consistent with "uten nett" |
| Exercise marker | ØVELSE | EXERCISE | Test | Matches Øvingsområde / Exercise workspace |
| Contact | Kontakt | Contact | Kontaktperson | **Existing register row**; note that `i18n.ts` still says "Kontaktperson" (Appendix D) |
| Phone number | Telefonnummer | Phone number | Mobil, Tlf. | Typed field (WP-1.14) |

Alternatives considered for *gruppebeskjed*: *beskjed* alone (too generic; also used for ordinary notices), *oppkall* (unfamiliar), *rop* (informal), *utkalling* (professional rescue term that implies a duty to respond). [OPEN OD-02]

## 5.3 Always-visible emergency numbers — the design rule

- One compact control in the top bar, `aria-label="Nødnummer"` / "Emergency numbers", with a recognisable phone icon and the visible text "113" on phones ≥ 360 px (the label must contain the visible text: label-in-name, checked by `e2e/a11y/structure.spec.ts`).
- It opens a sheet (C-02-style surface with the square × close, `ui/CloseButton.tsx`) whose **first three rows** are the call rows. Nothing above them except the title.
- It is never disabled (not by drawing, editing, pending writes or exercise mode). N-6 ("Nothing can be dismissed while a write is pending") does not block *opening* it.
- The number is visible as text, so a person on a desktop can dial it from another phone.
- No explanatory paragraph. One (i) hint: "Ved fare for liv eller helse: ring 113. Green Core kontakter ikke nødetatene." / "If life or health is at risk, call 113. Green Core does not contact emergency services." (privacy/safety limit, Part 11).

## 5.4 WP-2.9b — Communication privacy assessment (DPIA)

**Goal.** A written DPIA for Phase 2 (and a short privacy note for Phase 1) before any personal data about communication reaches a server.

> **ELI18 — DPIA**
> *What this is:* A structured document that lists what personal data a feature uses, why, who sees it, what could go wrong for the people involved, and what you do about it.
> *Why it matters here:* Help requests can reveal where someone is and that they are in trouble; group lists reveal who belongs together. Datatilsynet's list makes a DPIA mandatory in practice for location plus other high-risk criteria [FACT-SRC, note 06].

**Prerequisites.** OD-01. Legal review "where needed" (WP-2.9 wording). The DPIA itself is owner/legal work; an agent may only draft it from this handbook and must label it a draft.

**Files.** new file `docs/09-operations/communication-dpia.md` (draft); modify `docs/09-operations/closed-community-pilot.md` (notice and checklist rows).

**Contents (outline to fill).**

1. Processing description: Phase 1 (device only; no processing by the operator), Phase 2 tables (Part 7), Phase 3 processors.
2. Controller and contact; lawful basis per purpose (likely legitimate interests or contract for group coordination; explicit consent or vital interests only where Art. 9 data could arise — which Rule B-6 tries to prevent).
3. Necessity and proportionality: structured fields, no continuous location, ≤ 24 h check-ins, 30-day alert retention (OD-07).
4. Risks to people: stalking/coercive control by a group member; false reassurance; exposure on lock screens; account takeover; operator insider; US transfers (push).
5. Measures: Part 10 controls; generic push text; invite-only; visible member list; leave/stop without notifying others; exercise separation.
6. Processors and transfers: host region, push vendors (Apple/Google/Mozilla — endpoint + timing only, payload encrypted per RFC 8291), SMS provider; EU–US Data Privacy Framework status (General Court upheld it 3 Sep 2025; appeal pending at the CJEU) [FACT-SRC, note 06].
7. Ekom assessment: does structured, ancillary group alerting fall outside "interpersonal communications service"? Nkom says to ask Nkom on scope [FACT-SRC, note 06]. [OPEN — legal]
8. Data-subject rights: access, erasure (`eraseAccountDatabase` + server deletion), leaving a group.
9. Review date and owner.

**Acceptance.** Owner signs; residual risks listed; G2 can reference it.

**Do not.** Do not present the draft as legal advice; do not start Phase 2 code that stores real data before acceptance; do not collect health fields "to be safe".

---

# Part 6 — Phase 1: device-only help and emergency numbers

Phase 1 needs **no server, no account, no push and no new dependency**. It uses only code paths that already exist in the browser (`tel:`, `sms:`, Web Share, one-shot geolocation) and the private `PreparednessDB`.

## 6.1 WP-1.14 — Typed phone numbers on private contacts; help circle

**Goal.** Let a person store a phone number for a contact as a *typed, validated* field (so it can become a `tel:`/`sms:` link) and choose up to five contacts as their *hjelpekrets* (help circle), all on the device only.

> **ELI18 — E.164**
> *What this is:* The international way of writing a phone number: `+`, country code, number, no spaces (`+4791234567`).
> *Why it matters here:* `tel:` and `sms:` links work reliably with E.164. People type numbers in many ways ("912 34 567", "0047 912…"); the app normalises once on Save and stores one canonical form.

> **ELI18 — Why not just reuse the free-text "Kontaktmåte"?**
> *What this is:* Today a contact has `method`, a free-text field up to 160 characters (`preparedness.ts`).
> *Why it matters here:* Free text can hold "Kari, ring etter kl 16 på 91234567 eller send e-post". Guessing a number from that would be unsafe. The UX handbook already says: render free text as a link "only when it parses unambiguously" and that typed fields "need an owner decision" [FACT-REPO, `research/ux-handbook-2026-12-03/05-resources-testing-programme-process.md`]. So the typed number is a *separate, optional* field, and existing data is never rewritten (D-04 spirit).

**Prerequisites / gates.** G1: OD-04 answered (typed third-party phone numbers on the device, retention until the person deletes). GC-ADR-006 accepted.

**Files.**

| Action | Path | Purpose |
| --- | --- | --- |
| new file | `reference-slice/apps/web/src/phone-number.ts` | `normalisePhone`, `formatPhoneForDisplay` |
| modify | `reference-slice/apps/web/src/preparedness.ts` | optional `phone` on contacts; **Dexie v5** adds `helpCircle`; remove help-circle entry when a contact is removed |
| modify | `reference-slice/apps/web/src/PreparednessPanel.tsx` | "Telefonnummer (valgfritt)" input for contacts; "I hjelpekretsen" toggle; inline validation message |
| modify | `reference-slice/apps/web/src/i18n.ts` | new keys in `nb` and `en` (the `Catalog<typeof nb>` type forces parity) |
| new file | `reference-slice/tests/phone-number.test.ts` | normalisation cases (port of `examples.test.mjs`) |
| modify | `reference-slice/tests/preparedness.test.ts` | phone stays out of map features, personal archive and template export; help circle survives reload; removing a contact removes its help-circle row; exercise DB isolated |
| modify | `reference-slice/e2e/preparedness.spec.ts` | add a contact with a phone number; invalid number shows a message and keeps the input (D-02) |

**Data contract (TypeScript, untested sketch — adapt to the file's existing style).**

```ts
// preparedness.ts (additions)
// E.164 after normalisation by phone-number.ts. Optional; absent on older records (no data rewritten).
const e164 = z.string().regex(/^\+[1-9]\d{6,14}$/);
// contact branch becomes:
base.extend({ kind: z.literal("contact"), method: z.string().trim().max(160), phone: e164.optional() }).strict(),

export type HelpCircleEntry = { contactId: string; order: number }; // at most 5, device-only (O-4 spirit)

export class PreparednessDB extends Dexie {
  // …existing tables…
  helpCircle!: EntityTable<HelpCircleEntry, "contactId">;
  constructor(mode: WorkspaceMode, name = preparednessDbName(mode)) {
    super(name);
    this.version(1).stores({ records: "id, kind" });
    this.version(2).stores({ preferences: "key" });
    this.version(3).stores({ templates: "id", assignments: "taskId" });
    this.version(4).stores({ templateLinks: "id, templateId", taskLinks: "taskId" });
    // v5 (WP-1.14): the person's help circle. Device-only; never exported, archived, synced or mapped.
    // No upgrade function: existing records are untouched; `phone` is optional on contacts.
    this.version(5).stores({ helpCircle: "contactId, order" });
  }
}

export const HELP_CIRCLE_MAX = 5;
export async function setInHelpCircle(db: PreparednessDB, contactId: string, on: boolean) {
  return db.transaction("rw", db.records, db.helpCircle, async () => {
    const row = await db.records.get(contactId);
    if (!row || row.kind !== "contact") throw Error("Record changed");
    if (!on) { await db.helpCircle.delete(contactId); return; }
    if (await db.helpCircle.get(contactId)) return;
    const n = await db.helpCircle.count();
    if (n >= HELP_CIRCLE_MAX) throw Error("Help circle limit");
    await db.helpCircle.add({ contactId, order: n });
  });
}
// removePreparedness: widen its transaction to db.records + db.helpCircle and delete the help-circle row too.
```

```ts
// phone-number.ts (port of handbook-examples/help-message.mjs, verified there)
export function normalisePhone(input: string): string | null { /* see Appendix A.2 */ }
export function formatPhoneForDisplay(e164: string): string {
  return /^\+47\d{8}$/.test(e164) ? `+47 ${e164.slice(3, 6)} ${e164.slice(6, 8)} ${e164.slice(8)}` : e164;
}
```

**Steps.**

1. Branch from current `main`; run the candidate preflight (classify: *persistence + UI copy*).
2. Write `tests/phone-number.test.ts` first from the verified cases in Appendix A.2.
3. Add `phone-number.ts`.
4. Add the optional `phone` field and Dexie v5 to `preparedness.ts`. Do **not** touch the v1–v4 blocks.
5. Extend `savePreparedness`'s input type so `phone` passes through; normalise in the *form* (on Save), not in storage code, so storage only ever sees E.164 or nothing.
6. Add the field and toggle to `PreparednessPanel.tsx`. Invalid input: keep the text, show "Skriv et norsk mobilnummer med 8 siffer, eller et nummer som starter med +." under the field, announce it, focus stays (D-02).
7. Extend `tests/preparedness.test.ts` (see test list above).
8. Extend `e2e/preparedness.spec.ts`; capture 390 and 1280 px screenshots light/dark.
9. Update `ui-contract.md` (component row), checkpoint, and the glossary.

**Acceptance criteria.**

- A contact can be saved with no phone (as today), with a valid phone (stored as E.164) or not at all with an invalid phone (message shown, nothing written).
- `exportPersonalArchive`, GeoJSON/KML/GPX exports, template files and `preparednessFeatures` contain no phone number (unit test asserts the string is absent).
- Help circle: max 5; order kept across reload; removing a contact removes it from the circle; exercise and personal circles are separate.
- Existing v4 databases open and upgrade to v5 without data change (Playwright `m1-browser-migration.spec.ts` pattern, or a fake-indexeddb test that opens a v4 database then v5).
- WCAG: the phone input has a visible label, `inputmode="tel"`, `autocomplete="tel"` is **not** used (it would offer the person's *own* number for a contact).

**Rollback.** IndexedDB refuses to open a database at a *lower* version than the one stored (`VersionError`) [FACT: IndexedDB specification]. Once v5 has shipped, a rollback build **must keep the v5 declaration** and only hide the UI. Never ship a build that declares v4 again.

**Do not.**

- Do not rewrite `method` into `phone` automatically, even when it "looks like" a number; offer "Bruk som telefonnummer" only when it parses unambiguously and only on the person's tap.
- Do not read the device address book (no Contact Picker API): O-6 "Contacts are typed in by hand".
- Do not add e-mail fields in the same package (no use in Phase 1; extra third-party data).
- Do not include phones in templates, archives, exports, sync or the map.

## 6.2 WP-1.15 — Emergency numbers sheet and "Be om hjelp" hand-off

**Goal.** One always-visible control opens a sheet with *Ring 113 / 112 / 110* first and, below, *Be om hjelp*: a composed help message with an optional one-shot position, handed to the person's own SMS app (one button per help-circle contact), to the share sheet, or copied. Green Core transmits nothing.

> **ELI18 — Why one button per contact instead of one SMS to everyone?**
> *What this is:* Each contact gets its own "Send SMS til Kari" button, which opens the SMS app addressed to Kari.
> *Why it matters here:* Multi-recipient `sms:` links behave differently on iOS and Android and some vendors [UNVERIFIED, note 03 gap]. One recipient per link works everywhere. "Del …" (Web Share) covers sending the same text to a group chat in Signal or WhatsApp.

> **ELI18 — Why ask for the position only when the person taps?**
> *What this is:* The position is read once, in the tap's event handler, and only if "Ta med posisjonen min" is ticked (default on, OD-06).
> *Why it matters here:* Browsers ask for permission at that moment, which people understand ("the help button wants my location"). Reading it earlier would be surprising; storing it would create a location history.

**Prerequisites / gates.** G1 (GC-ADR-005 and 006 accepted, OD-02/03/05/06/10 answered). WP-1.14 merged (the sheet works without it, but then only offers "Send SMS (velg mottaker selv)" and "Del …").

**Files.**

| Action | Path | Purpose |
| --- | --- | --- |
| new file | `reference-slice/apps/web/src/ddm-readback.ts` | `pointDdmReadback(lat, lon, lang, {symbols})` — port of `coordinates.mjs` `formatDDM` |
| new file | `reference-slice/apps/web/src/help-message.ts` | `buildHelpMessage`, `smsSegments`, `smsUri`, `smsPlatform`, `telUri`, `EMERGENCY_NUMBERS` — port of `help-message.mjs`; **UTM via existing `pointUtmReadback`** (`utm-readback.ts`) so the app has one UTM implementation |
| new file | `reference-slice/apps/web/src/one-shot-position.ts` | promise wrapper around `getCurrentPosition` returning a tagged result |
| new file | `reference-slice/apps/web/src/help-request-machine.ts` | `helpReduce` from `assistance-state-machine.mjs` (Phase 1 subset) |
| new file | `reference-slice/apps/web/src/ui/EmergencyButton.tsx` | top-bar control |
| new file | `reference-slice/apps/web/src/HelpSheet.tsx` | the sheet |
| modify | `reference-slice/apps/web/src/App.tsx` | mount `EmergencyButton` in `<header className="topbar">` next to `BrandMark`; keep App state minimal (D-11: new surfaces are separate components) |
| modify | `reference-slice/apps/web/src/i18n.ts` | keys in §6.4 |
| modify | `reference-slice/apps/web/src/styles.css` or `ui/tokens.css` | call-row styles using existing tokens (danger token for the call rows is acceptable; do not invent a palette) |
| new file | `reference-slice/tests/help-message.test.ts`, `tests/ddm-readback.test.ts`, `tests/one-shot-position.test.ts`, `tests/help-request-machine.test.ts` | unit tests |
| new file | `reference-slice/e2e/journeys/help-handoff.spec.ts` | journey **J-11** (new ID, extends J-1…J-10) |
| modify | `reference-slice/e2e/a11y/structure.spec.ts` | open the sheet in each width and run the same invariants |
| modify | `docs/07-design/ui-contract.md` | component rows for the button and sheet; J-11 |

**No change** to `hosting-headers.json`/`vercel.json`: `geolocation=(self)` is already allowed (GC-ADR-003), and `tel:`/`sms:` are navigations, not permissions. Confirm with `tests/hosting-headers.test.ts` staying green.

**Code — one-shot position (untested sketch, modelled on `RoutePlanner.tsx` `locate`).**

```ts
// one-shot-position.ts
export type OneShot =
  | { kind: "found"; lat: number; lon: number; accuracy: number; timestamp: number }
  | { kind: "denied" | "unavailable" | "timeout" | "unsupported" };

/** Read the position once, from a user gesture. Never watches, never stores. */
export function readPositionOnce(geo: Geolocation | undefined = globalThis.navigator?.geolocation): Promise<OneShot> {
  if (!geo) return Promise.resolve({ kind: "unsupported" });
  return new Promise(resolve => geo.getCurrentPosition(
    p => resolve({ kind: "found", lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, timestamp: p.timestamp }),
    e => resolve({ kind: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
    // Fresher than route planning (60 s): a help message should not carry a 1-minute-old fix
    // without saying so; the time of the fix is printed in the message anyway.
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }));
}
```

**Code — the hand-off row (untested sketch).**

```tsx
// inside HelpSheet.tsx
const platform = smsPlatform(navigator.userAgent);
const body = buildHelpMessage({ lang: getLanguage(), reason, exercise: EXERCISE, position: includePosition ? position : null });
<ul className="help-handoff">
  {circle.map(c => c.phone && <li key={c.id}>
    <a className="button" href={smsUri(c.phone, body, platform)}
       onClick={() => { dispatch({ type: "OPEN_SMS", now: Date.now() }); announce(t.helpSmsOpened); }}>
      {t.helpSendSmsTo(c.label)}</a>
    <a className="button secondary" href={telUri(c.phone)} aria-label={t.helpCallContact(c.label)}>{/* phone icon */}</a>
  </li>)}
</ul>
{canShare && <button type="button" onClick={async () => {
  try { await navigator.share({ text: body }); dispatch({ type: "OPEN_SHARE", now: Date.now() }); announce(t.helpShareOpened); }
  catch (e) { if ((e as DOMException).name === "AbortError") dispatch({ type: "SHARE_ABORTED", now: Date.now() }); else announce(t.helpShareFailed, true); }
}}>{t.helpShare}</button>}
<CopyContent value={body} label={t.helpMessage}/>   {/* existing component: user-initiated clipboard write only */}
```

Use real `<a href>` elements for `tel:`/`sms:` so the OS handles them, keyboard users get native link behaviour, and screen readers announce "link".

**Message format.** Produced by the verified example (Appendix A.3). Rules:

- First line: the reason (*Jeg trenger hjelp.* / *Kan du ringe meg?* / *Jeg er OK.* / the human-held check-in, §6.6). ØVELSE line first in exercise mode.
- Then, if a fix exists: *Min posisjon (ca. 12 m, kl. 18:03):* and the formats chosen in OD-06: decimal degrees, DDM ("as Hjelp 113 shows it to AMK"), UTM with zone and band, and optionally a map link.
- GSM-7-safe by default (no `°`, `±`, `–`): 2 SMS parts instead of 4 [VERIFIED-RUN].
- No health words chosen by the app, no name of the sender (the recipient's phone shows the sender's number), no free-text field in Green Core: the person can edit the text in their SMS app.

**Steps.**

1. Preflight; classify as *UI + copy + new module*; name journeys J-11 (new) and J-9 (offline).
2. Port and run the unit tests from `handbook-examples/examples.test.mjs` into vitest files (they are written to be portable: replace `node:test` with `vitest`).
3. Implement `ddm-readback.ts`, `help-message.ts` (call `pointUtmReadback({type:"Point",coordinates:[lon,lat]})` + `utmCopyValue`-style text), `one-shot-position.ts`, `help-request-machine.ts`.
4. Build `EmergencyButton` and `HelpSheet` with existing primitives (`CloseButton`, `HelpHint`, `announce`, `CopyContent`, tokens). The sheet follows N-1/N-2 (returns focus to the button) and N-3 (Escape closes).
5. Write J-11 before wiring App; then mount the button in `App.tsx`.
6. Run: unit, J-11 on all three Playwright projects, `e2e/a11y/structure.spec.ts`, exercise-workspace specs; take screenshots.
7. Prepare (do not run without people) the physical-device check in §12.6.
8. Docs: ui-contract rows, checkpoint entry with evidence, `docs/06-handbook/help-handoff.md` recipe (new file) only after the code exists.

**Acceptance criteria.**

1. The emergency control is visible and enabled in all five perspectives, during drawing and editing, in exercise mode, offline, at 320, 390 and 1280 px.
2. The sheet's first three interactive elements are links `tel:113`, `tel:112`, `tel:110` with visible numbers and names (nb/en).
3. "Be om hjelp" never triggers a network request (Playwright: no request leaves the origin while the sheet is used; geolocation is not a request).
4. Position: shown with accuracy and time before hand-off; failure states *denied*, *timeout*, *unavailable*, *unsupported* each show one short sentence and the message can still be sent without position; unticking removes it from the text immediately.
5. Each help-circle contact with a phone has *Send SMS* and *Ring*; the `sms:` URI decodes back to exactly the preview text (unit test).
6. Exercise mode: text starts with "ØVELSE - ikke en ekte hendelse."; call buttons identical.
7. After a hand-off the sheet says "Meldingsappen er åpnet. Sjekk at meldingen ble sendt." (polite announcement); no state or word claims *sent*.
8. Closing the sheet discards the position (state machine `CLOSE`); nothing about the request is written to IndexedDB, logs or the outbox (unit test on DB tables; e2e checks `outbox` count unchanged).
9. a11y: axe clean, label-in-name, focus returns to the button, all targets ≥ 44 px (design README), assertive region used only for failures.
10. Screenshots at 390 and 1280 px, light and dark, attached to the PR.

**Rollback.** Pure UI + new modules; revert the PR. No storage version change in this package (WP-1.14 owns v5).

**Do not.**

- Do not call, text or open anything automatically (C-09 rule: "never initiate a call, message or share automatically").
- Do not send the message from Green Core, add an SMS gateway, or post the position anywhere.
- Do not use `watchPosition`, background geolocation, or store any position.
- Do not show the MET colour scale or the word *varsel* on this sheet.
- Do not hide the call rows behind a confirmation or a hold.
- Do not add a free-text "Hva har skjedd?" field (Rule B-6).
- Do not request notification permission.

## 6.3 Layout of the sheet (390 px phone)

```
┌──────────────────────────────────────┐
│ Nødnummer                        [×] │
├──────────────────────────────────────┤
│ [📞 113  Medisinsk nødhjelp       ]  │
│ [📞 112  Politi                   ]  │
│ [📞 110  Brann                    ]  │
├──────────────────────────────────────┤
│ Be om hjelp                      (i) │
│ ( Jeg trenger hjelp ) ( Ring meg )   │
│ ( Jeg er OK ) ( Avtal innsjekk … )   │
│ ☑ Ta med posisjonen min              │
│   59.91273, 10.74609 · ca. 12 m      │
│   kl. 18:03                          │
│ ┌ Forhåndsvisning ─────────────────┐ │
│ │ Jeg trenger hjelp.               │ │
│ │ Min posisjon (ca. 12 m, …):      │ │
│ │ …                                │ │
│ └──────────────────────────────────┘ │
│ [Send SMS til Kari] [📞]             │
│ [Send SMS til Ola ] [📞]             │
│ [Del …]  [⧉ Kopier]                  │
│ Meldingen sendes fra din egen        │
│ telefon. Green Core ser ikke om den  │
│ kommer fram.                         │
└──────────────────────────────────────┘
```

The one-sentence limit at the bottom is a *failure* warning (Rule B-9) and stays visible. The (i) holds: "Posisjonen hentes én gang når du trykker, og lagres ikke. Mottakeren kan åpne den i et kart."

## 6.4 New i18n keys (nb / en)

| Key | nb | en |
| --- | --- | --- |
| `emergencyNumbers` | Nødnummer | Emergency numbers |
| `call113` / `call112` / `call110` | Ring 113 – Medisinsk nødhjelp / Ring 112 – Politi / Ring 110 – Brann | Call 113 – Medical emergency / Call 112 – Police / Call 110 – Fire |
| `emergencyHint` | Ved fare for liv eller helse: ring 113. Green Core kontakter ikke nødetatene. | If life or health is at risk, call 113. Green Core does not contact emergency services. |
| `askForHelp` | Be om hjelp | Ask for help |
| `helpReasonHelp` / `helpReasonCall` / `helpReasonOk` / `helpReasonExpect` | Jeg trenger hjelp / Ring meg / Jeg er OK / Avtal innsjekk … | I need help / Call me / I'm OK / Arrange a check-in … |
| `helpIncludePosition` | Ta med posisjonen min | Include my location |
| `helpLocating` | Henter posisjon … | Finding your location … |
| `helpPositionDenied` | Posisjon er ikke tillatt. Meldingen kan sendes uten. | Location is not allowed. You can send the message without it. |
| `helpPositionFailed` | Fant ikke posisjonen. Meldingen kan sendes uten. | Could not find your location. You can send the message without it. |
| `helpSendSmsTo(name)` | Send SMS til {name} | Send SMS to {name} |
| `helpCallContact(name)` | Ring {name} | Call {name} |
| `helpSendSmsAny` | Send SMS (velg mottaker selv) | Send SMS (choose recipient) |
| `helpShare` | Del … | Share … |
| `helpMessage` | Hjelpemelding | Help message |
| `helpOwnPhone` | Meldingen sendes fra din egen telefon. Green Core ser ikke om den kommer fram. | The message is sent from your own phone. Green Core cannot see whether it arrives. |
| `helpSmsOpened` | Meldingsappen er åpnet. Sjekk at meldingen ble sendt. | Messaging app opened. Check that the message was sent. |
| `helpShareOpened` | Delingsvalg er åpnet. Sjekk at meldingen ble sendt. | Share options opened. Check that the message was sent. |
| `helpShareFailed` | Deling virket ikke. Bruk SMS eller kopier meldingen. | Sharing did not work. Use SMS or copy the message. |
| `helpNoCircle` | Velg hvem du vil spørre under Ressurser. | Choose who to ask in Resources. |
| `helpPositionHint` (i) | Posisjonen hentes én gang når du trykker, og lagres ikke. Mottakeren kan åpne den i et kart. | Your location is read once when you tap and is not stored. The recipient can open it on a map. |

## 6.5 Journey J-11 — Playwright sketch (untested)

```ts
// reference-slice/e2e/journeys/help-handoff.spec.ts
import { test, expect } from "@playwright/test";
import { boot, openView, PERSPECTIVES } from "./helpers.ts";

test.use({ geolocation: { latitude: 59.91273, longitude: 10.74609, accuracy: 12 }, permissions: ["geolocation"] });

test("J-11: emergency numbers are one tap away and help is handed off, never sent by Green Core", async ({ page }, info) => {
  const offOrigin: string[] = [];
  page.on("request", r => { if (!r.url().startsWith("http://localhost:4173")) offOrigin.push(r.url()); });
  // Stop the OS hand-off in the test browser, but let the app's own click handlers run.
  await page.addInitScript(() => document.addEventListener("click", e => {
    const a = (e.target as Element).closest?.('a[href^="sms:"],a[href^="tel:"]');
    if (a) { (window as any).__handOff = a.getAttribute("href"); e.preventDefault(); }
  }, true));
  await boot(page);
  for (const view of Object.keys(PERSPECTIVES) as (keyof typeof PERSPECTIVES)[]) {
    await openView(page, view);
    await expect(page.getByRole("button", { name: /Nødnummer/ })).toBeEnabled();
  }
  await page.getByRole("button", { name: /Nødnummer/ }).click();
  const sheet = page.getByRole("dialog", { name: "Nødnummer" });
  await expect(sheet.getByRole("link").first()).toHaveAttribute("href", "tel:113");
  await expect(sheet.getByRole("link").nth(1)).toHaveAttribute("href", "tel:112");
  await expect(sheet.getByRole("link").nth(2)).toHaveAttribute("href", "tel:110");
  await sheet.getByRole("button", { name: "Be om hjelp" }).click();
  await expect(sheet.getByText("59.91273, 10.74609")).toBeVisible();
  await sheet.getByRole("link", { name: "Send SMS (velg mottaker selv)" }).click();
  const href = await page.evaluate(() => (window as any).__handOff as string);
  expect(decodeURIComponent(href.split("body=")[1]!)).toContain("Jeg trenger hjelp.");
  await expect(page.locator("[data-gc-announcer=polite]")).toHaveText("Meldingsappen er åpnet. Sjekk at meldingen ble sendt.");
  expect(await page.evaluate(async () => (await (window as any).__gcWorkspace.db.outbox.count()))).toBe(0);
  expect(offOrigin).toEqual([]);
  await page.screenshot({ path: `e2e-artifacts/help-sheet-${info.project.name}.png` });
});

test("J-11: denied location still allows sending without it", async ({ browser }) => {
  const context = await browser.newContext({ permissions: [] });   // no geolocation permission
  const page = await context.newPage();
  await boot(page);
  await page.getByRole("button", { name: /Nødnummer/ }).click();
  await page.getByRole("button", { name: "Be om hjelp" }).click();
  await expect(page.getByText("Posisjon er ikke tillatt. Meldingen kan sendes uten.")).toBeVisible();
  await context.close();
});
```

Add a 1280 px and a 390 px run with `page.setViewportSize`, and a dark run with `page.emulateMedia({ colorScheme: "dark" })` (pattern in `e2e/appearance.spec.ts`). Screenshots go to `e2e-artifacts/` (git-ignored; attach to the PR).

## 6.6 WP-1.16 — Local check-in timer: **not recommended**

**What was considered.** A "check in by 20:00 or my contact is told" timer, like Apple Check In (timer, 15-minute grace, then the contact gets a link with location and battery) [FACT-SRC, note 05].

**Why not in Phase 1.** [INF] Without a server nobody can be told automatically; a web page cannot run a reliable timer in the background (tabs are suspended; the Notification Triggers API was abandoned [UNVERIFIED, note 04]). A timer that only works while the screen is on gives *false reassurance*, which Part 2 forbids.

**What to do instead (included in WP-1.15).** A **human-held check-in**: the reason *Avtal innsjekk …* asks for a time and composes "Jeg sender deg en melding innen kl. 20:00. Hører du ikke fra meg, ring meg." [VERIFIED-RUN, Appendix A.3]. The contact is the timer. A server-held timer belongs to Phase 3 (WP-4.14) if the pilot asks for it.

---

# Part 7 — Phase 2: closed-group status, alerts and acknowledgement

**Everything in this part is gated (G2).** It needs a qualified server, real identity and membership, a shared-workspace UI and an accepted DPIA — none of which exists today (`docs/09-operations/closed-community-pilot.md`: identity, hosting, retention and incident handling are "Reference only", "No qualified host", "No duration selected"). An agent must not start these packages because the reference server happens to run locally.

## 7.1 Architecture decision in one paragraph (proposed GC-ADR-007)

Group communication reuses the **reference server's infrastructure and patterns** — better-auth sessions, the trusted-origin check and body limit in `app.ts`, `asUser()` transactions that set `app.user_id`, the RLS helpers `gc_current_user()`/`gc_is_member()`/`gc_role()`, client-generated idempotency keys, per-workspace `pg_advisory_xact_lock`, and a `seq` pull cursor — but stores alerts in **new tables**, not in `items`/`ops`. [REC]

> **ELI18 — Why not just make an alert a kind of map item and sync it with the existing op log?**
> *What this is:* The op log (`sync.ts`) is built for editable map items: versions, field-level conflicts, exports, GeoJSON.
> *Why it matters here:* An alert is not edited by several people, must not be exported with the workspace archive, needs its own *who may see it* rule (only addressed members), its own expiry and its own deletion schedule. Putting it in `items` would leak it to every member and every export. Same *pattern*, separate *tables*. [INF, baseline note Q2]

**Delivery model in Phase 2: in-app only.** Clients fetch on open, on `visibilitychange` to visible, on the `online` event, and every 30 s while visible. There is no push and no background delivery in Phase 2, and the UI says so ("Mottakerne ser beskjeden når de åpner Green Core." / "Recipients see it when they open Green Core."). Urgent needs go to Phase 1 (phone/SMS), which every Phase 2 screen offers (Rule B-8).

## 7.2 WP-4.11 — Closed-group alerts (CAP 1.2 private profile)

**Goal.** A member can send a short structured alert to chosen members (or, for owner/coordinator, the whole workspace); addressed members see it in Overview; the sender can update or cancel it; exercises are marked.

> **ELI18 — A "profile" of a standard**
> *What this is:* A subset of CAP with extra rules: only `scope=Private`, only `status` Actual/Exercise, a closed list of events, max 24 h lifetime, short texts.
> *Why it matters here:* The full standard allows things that are dangerous here (public scope, links, unlimited text). The profile keeps CAP's proven vocabulary without its risks. It is implemented and tested in `group-alert-validator.mjs` [VERIFIED-RUN, 4 tests].

**Prerequisites / gates.** G2 (M2 gate, WP-2.9b, GC-ADR-007, OD-07, OD-09, OD-11). WP-2.5 shared-workspace UI exists (members can open a shared workspace).

**Files.**

| Action | Path | Purpose |
| --- | --- | --- |
| new file | `reference-slice/apps/server/migrations/007_group_alerts.sql` | tables, RLS, triggers, retention function (verified draft: `handbook-examples/sql/007_group_alerts.sql`) |
| new file | `reference-slice/packages/domain/src/alerts.ts` | zod schemas `AlertCommand`, `AlertResult`, `AlertPullResponse`, constants; re-exported from `packages/domain/src/index.ts` |
| modify | `reference-slice/packages/domain/src/index.ts` | `export * from "./alerts.ts";` and `canSendGroupAlert(role)` |
| new file | `reference-slice/apps/server/src/alerts.ts` | `applyAlertCommand`, `pullAlerts` |
| modify | `reference-slice/apps/server/src/app.ts` | routes under the existing `/api/workspaces/*` session middleware |
| new file | `reference-slice/apps/web/src/comms-db.ts` | Dexie `CommsDB` per account (`green-core-comms-v1:<accountId>`), version 1 |
| modify | `reference-slice/apps/web/src/account-db.ts` | `eraseAccountDatabase` also deletes the comms database |
| new file | `reference-slice/apps/web/src/comms-client.ts` | push queued commands, pull since cursor, server-time skew |
| new file | `reference-slice/apps/web/src/GroupAlerts.tsx`, `ui/HoldToConfirm.tsx` | Overview section and composer |
| new file | `reference-slice/tests/alerts-domain.test.ts`, `tests/server-alerts.test.ts`, `tests/comms-client.test.ts` | unit, integration (PostgreSQL), client |
| new file | `reference-slice/e2e/journeys/group-alert.spec.ts` | journey **J-12** with the API mocked by `page.route` |

**Data contract — domain (zod, untested sketch consistent with `@gc/domain` style).**

```ts
// packages/domain/src/alerts.ts
import { z } from "zod";
export const AlertEvent = z.enum(["need_help", "meeting_point_change", "hazard_nearby", "status_check", "all_clear", "other"]);
export const AlertLevel = z.enum(["info", "urgent", "danger"]);           // shown as one word; CAP fields derived
export const AlertResponse = z.enum(["taking", "cannot", "seen", "withdraw"]);
const Text = (max: number) => z.string().trim().min(1).max(max)
  .refine(s => !/(https?:\/\/|www\.)/i.test(s), "links are not allowed")
  .refine(s => !/[\u0000-\u0009\u000b-\u001f\u007f‪-‮⁦-⁩]/.test(s), "control characters");
export const AlertArea = z.union([
  z.object({ circle: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), radiusKm: z.number().positive().max(50) }) }).strict(),
  z.object({ polygon: z.array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)])).min(4).max(200) }).strict(),
]);
const Common = { opId: z.uuid(), identifier: z.uuid(), status: z.enum(["Actual", "Exercise"]), scope: z.literal("Private"),
  clientTime: z.iso.datetime({ offset: true }) };
export const AlertCommand = z.discriminatedUnion("msgType", [
  z.object({ ...Common, msgType: z.literal("Alert"), addresses: z.array(z.string().min(1)).min(1).max(50),
    info: z.object({ event: AlertEvent, level: AlertLevel, headline: Text(80), instruction: Text(280).optional(),
      area: AlertArea.optional(), expires: z.iso.datetime({ offset: true }) }).strict() }).strict(),
  z.object({ ...Common, msgType: z.literal("Update"), references: z.tuple([z.uuid()]),
    info: z.object({ level: AlertLevel, headline: Text(80), instruction: Text(280).optional(), expires: z.iso.datetime({ offset: true }) }).strict() }).strict(),
  z.object({ ...Common, msgType: z.literal("Cancel"), references: z.tuple([z.uuid()]) }).strict(),
  z.object({ ...Common, msgType: z.literal("Ack"), references: z.tuple([z.uuid()]), response: AlertResponse }).strict(),
]);
export type AlertCommand = z.infer<typeof AlertCommand>;
export const AlertResult = z.discriminatedUnion("status", [
  z.object({ opId: z.uuid(), status: z.enum(["applied", "duplicate"]), seq: z.number().int().positive(), serverTime: z.iso.datetime() }),
  z.object({ opId: z.uuid(), status: z.literal("rejected"), reason: z.string().min(1) }),
]);
export function canSendGroupAlert(role: "owner" | "coordinator" | "member" | "viewer", recipients: number, wholeWorkspace: boolean) {
  if (role === "viewer") return false;
  if (wholeWorkspace) return role === "owner" || role === "coordinator";   // OD-09
  return recipients <= 10 || role !== "member";
}
```

Add the polygon closure rule (first point equals last) with a `.refine`, as the example validator does.

**Data contract — HTTP API (proposal).**

| Method and path | Body / query | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/workspaces/:ws/alerts` | `{ commands: AlertCommand[] }` (1–50) | `200 { results: AlertResult[] }` | 400 invalid JSON/schema, 401, 403 untrusted origin, 404 not a member, 413, 429 rate limited |
| `GET /api/workspaces/:ws/alerts?since=<seq>` | — | `200 { alerts, responses, checkins, cursor, more, serverTime }` (≤ 500 rows) | 401, 404 |
| `PUT /api/workspaces/:ws/checkin` | `{ opId, state, placeLabel?, validUntil }` | `200 { seq, serverTime }` | 400, 401, 404 |
| `DELETE /api/workspaces/:ws/checkin` | — | `204` | 401, 404 |

All responses `Cache-Control: no-store` (existing middleware). Non-members get **404**, as the item API does ("a non-member gets 404 for read and write", `tests/server.test.ts`), so the existence of a workspace is not revealed.

**Data contract — SQL.** See the verified file `handbook-examples/sql/007_group_alerts.sql` (reproduced in key parts):

```sql
create table group_alerts (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  id uuid not null,                         -- CAP identifier
  op_id uuid not null unique,               -- idempotency key
  payload_sha256 text not null,             -- canonical-JSON digest for replay checks
  sender_id text not null,
  status text not null check (status in ('Actual','Exercise')),
  event text not null check (event in ('need_help','meeting_point_change','hazard_nearby','status_check','all_clear','other')),
  level text not null check (level in ('info','urgent','danger')),
  headline text not null check (char_length(headline) between 1 and 80),
  instruction text check (char_length(instruction) <= 280),
  area jsonb, client_time timestamptz not null,
  received_at timestamptz not null default now(),
  expires_at timestamptz not null,
  state text not null default 'active' check (state in ('active','resolved','cancelled')),
  seq bigint not null default nextval('comms_seq'),
  primary key (workspace_id, id),
  check (expires_at > received_at and expires_at <= received_at + interval '24 hours'),
  check (headline !~* '(https?://|www\.)' and coalesce(instruction,'') !~* '(https?://|www\.)')
);
create policy ga_read on group_alerts for select using (gc_is_alert_party(workspace_id, id));
create policy ga_insert on group_alerts for insert with check (
  sender_id = gc_current_user() and gc_role(workspace_id) in ('owner','coordinator','member'));
create policy gar_insert on group_alert_recipients for insert with check (
  gc_alert_sender(workspace_id, alert_id) = gc_current_user()
  and gc_user_is_member(workspace_id, recipient_id) and recipient_id <> gc_current_user());
create policy gresp_insert on group_alert_responses for insert with check (
  responder_id = gc_current_user() and gc_can_respond(workspace_id, alert_id));
grant select, insert on group_alerts, group_alert_recipients, group_alert_responses to gc_app;
grant update (state) on group_alerts to gc_app;          -- nothing else is editable; no delete grant
```

Postgres-level rate limit: a trigger refuses the sixth alert of the same status by one sender in one workspace within 10 minutes; a state guard refuses reopening a finished alert; the owner-only `gc_purge_communications(keep interval)` implements retention.

**Server handler (untested sketch, mirrors `applyOp` in `sync.ts`).**

```ts
// apps/server/src/alerts.ts
export async function applyAlertCommand(c: pg.PoolClient, ws: string, actor: string, role: Role, cmd: AlertCommand): Promise<AlertResult> {
  await c.query("select pg_advisory_xact_lock(hashtextextended($1::text, 1))", [ws]);   // 1 ≠ 0 used by item ops
  const digest = sha256(canonicalJson(cmd));
  const prior = await c.query(
    "select 'alert' as t, seq, payload_sha256, sender_id as who from group_alerts where op_id = $1 union all " +
    "select 'resp', seq, payload_sha256, responder_id from group_alert_responses where op_id = $1", [cmd.opId]);
  if (prior.rowCount) {
    const p = prior.rows[0];
    if (p.who !== actor || p.payload_sha256 !== digest) return { opId: cmd.opId, status: "rejected", reason: "operation identity mismatch" };
    return { opId: cmd.opId, status: "duplicate", seq: Number(p.seq), serverTime: new Date().toISOString() };
  }
  // …per msgType: validate references and role (canSendGroupAlert), insert with sender_id = actor
  // (NEVER from the body), insert recipients, map RLS/trigger errors (42501, 23514, P0001) to "rejected".
}
```

Register the routes in `app.ts` **after** the existing `/api/workspaces/*` session middleware so the session, `x-gc-account-id` check and trusted-origin check apply unchanged.

**Client storage (Dexie, new database; untested sketch).**

```ts
// apps/web/src/comms-db.ts — separate from GreenCoreDB so the personal archive and its
// versions are untouched. One database per account, erased with the account cache.
export class CommsDB extends Dexie {
  outbox!: EntityTable<{ opId: string; workspaceId: string; command: AlertCommand; createdAt: string; attempts: number; lastError?: string }, "opId">;
  alerts!: EntityTable<CachedAlert, "key">;          // key = `${workspaceId}:${id}`
  responses!: EntityTable<CachedResponse, "opId">;
  checkins!: EntityTable<CachedCheckin, "key">;
  meta!: EntityTable<{ key: string; value: unknown }, "key">;   // cursor per workspace, last serverTime skew
  constructor(accountId: string) {
    super(commsDatabaseName(accountId));   // "green-core-comms-v1:" + validated accountId, as account-db.ts
    this.version(1).stores({ outbox: "opId, workspaceId, createdAt", alerts: "key, workspaceId, seq, expiresAt",
      responses: "opId, alertKey, seq", checkins: "key, workspaceId, validUntil", meta: "key" });
  }
}
```

Expired alerts and check-ins are deleted locally on every pull (`expiresAt < serverNow`), so a lost phone holds at most 24 h of check-ins and the retention window of alerts.

**Steps.**

1. Confirm G2 is recorded in the checkpoint; otherwise stop.
2. Copy the verified `007_group_alerts.sql` into `apps/server/migrations/` **only** after re-running it against the real `001`–`006` chain in the repository's disposable-database test setup (`tests/global-setup.ts`).
3. Domain schemas + `tests/alerts-domain.test.ts` (port the validator cases).
4. Server handler + routes + `tests/server-alerts.test.ts` (API and direct-database RLS checks, §12.3).
5. Client DB and `comms-client.ts` with fake `fetch` tests (pattern: `SyncDeps` injection in `sync-client.ts`).
6. UI: composer with `HoldToConfirm` (hold 1.5 s **or** tap then "Send nå"), 5 s countdown with *Avbryt*, Overview section listing active alerts addressed to me and sent by me.
7. J-12 with mocked API; a11y structure; screenshots.
8. Pilot notice and DPIA references updated.

**Acceptance criteria.**

1. Only addressed members and the sender can read an alert, its recipient list and its answers (RLS checks in CI, including "a query that forgets WHERE" and "no `app.user_id`").
2. The sender identity always comes from the session; a body field naming another sender is ignored or rejected.
3. A retried command returns `duplicate` with the original `seq`; a reused `opId` with different content is `rejected` (tests with dropped responses, §12.5).
4. `Exercise` and `Actual` never mix in one thread; exercise alerts show ØVELSE on every surface.
5. Cancel and Update are only possible for the sender (or owner/coordinator); cancelled/resolved alerts cannot be reopened.
6. Expiry ≤ 24 h; expired alerts disappear from the active list and from local storage.
7. Offline: the composer shows "Venter på nett – ikke sendt ennå" and the Phase 1 hand-off on the same screen.
8. No push permission prompt, no notification, no background sync anywhere in Phase 2.

**Rollback.** Migrations are forward-only and the runner refuses edits ("Write a new migration instead"). To withdraw the feature: remove the routes (API returns 404), and add `008_disable_group_alerts.sql` that `revoke`s `insert` from `gc_app` on the four tables; purge data with `gc_purge_communications('0 seconds')` after an owner decision. Client: keep `CommsDB` version 1 declared; hide the UI.

**Do not.**

- Do not store alerts in `items`/`ops`, do not export them in the personal archive, GeoJSON, brief or shared export.
- Do not let `gc_app` delete or edit alert content; do not add `bypassrls` to any runtime role.
- Do not accept links, attachments, images, audio or free-text over 280 characters.
- Do not show alerts on the map in MET colours; if an area is present, draw it with the existing *Markeringer* style and the sender's name.
- Do not claim *delivered* or *seen* from a fetch; only answers count.

## 7.3 WP-4.10 — Group check-ins

**Goal.** Each member can set a coarse, expiring status — *Jeg er OK*, *Trenger hjelp*, *Ikke hjemme* — optionally with a place label from their own words (not coordinates), visible to the workspace for at most 24 hours. Coordinators see a summary ("12 av 30 har sjekket inn"). This is the archived M4 design, now bounded by tables and tests [FACT-REPO, archive §5.2; VERIFIED-RUN for the SQL].

> **ELI18 — Why coarse and expiring?**
> *What this is:* "Ikke hjemme" plus "Ved skolen" instead of a GPS dot; gone after the chosen time.
> *Why it matters here:* A hostile household member inside the group (threat T-04) learns far less from a coarse, short-lived status than from a precise, lasting one. Expiry also means an old "Jeg er OK" cannot be mistaken for a current one.

**Prerequisites.** G2; WP-4.11 tables exist (shared migration).

**Files.** `member_checkins` in `007_group_alerts.sql`; `PUT/DELETE /api/workspaces/:ws/checkin` in `apps/server/src/alerts.ts`; `GroupCheckin.tsx` (new file) in Overview; tests in `tests/server-alerts.test.ts` and J-12.

**Rules.** `valid_until` choices: 2 h, 8 h, 24 h (no "always"); one row per member (upsert); a member may delete their own row at any time **without** a notification to others; *Trenger hjelp* shows on the sender's screen the Phase 1 sheet immediately ("Ring 113 / Be om hjelp"), because a status alone reaches nobody urgently; viewers may check in.

**Acceptance.** RLS: own row only for writes; members read; non-members nothing (verified in the sandbox). Summary counts only current rows. Expired rows purged by the retention job and dropped locally.

**Do not.** No coordinates column; no history table; no "last seen" derived from check-ins; no automatic check-in.

## 7.4 WP-4.12 — Acknowledgement, claim and in-app escalation

**Goal.** Addressed members answer with one tap; the first *Jeg tar den* becomes the visible claimer; others see "Allerede tatt av Bjørn"; the sender sees who answered what; if nobody claims within the escalation time, the sender gets a clear prompt with call buttons.

> **ELI18 — Why "first taker wins" and not a vote?**
> *What this is:* Answers are ordered by the server's `seq`. The lowest `seq` with *taking* is the claimer; later *taking* answers are kept and shown as "Bjørn vil også ta den".
> *Why it matters here:* Two people driving to the same place while a third need goes unanswered is worse than a visible duplicate. The server order is the same for everyone, so all phones show the same claimer even offline-then-online [VERIFIED-RUN, `ack-ledger.mjs`].

**Rules (implemented in `ack-ledger.mjs`, `alertReduce`).**

- A member's *current* answer is their answer with the highest `seq`; *withdraw* by the claimer frees the claim.
- Escalation in Phase 2 is **in-app only** and **on the sender's screen**: after `escalateAfterMs` (proposal 2 min for *urgent/danger*, none for *info*) of server time with no claimer → state `unanswered` → "Ingen har svart ennå" + *Ring 113* + *Send SMS til …* (Phase 1). Nothing is sent automatically to anybody.
- Answers are refused after Cancel, after expiry and from non-addressees (RLS-verified).

**Files.** `group_alert_responses` (007), handler branch `Ack`, `comms-client.ts` (answer queue), `GroupAlerts.tsx` (answer buttons: *Jeg tar den*, *Kan ikke*, *Sett*; *Gir fra meg* for the claimer).

**Acceptance.** Exactly-once effect under duplicate/reordered retries (failure-injection test, §12.5); all devices show the same claimer after sync; escalation timing uses server time (skew test); the prompt is announced through the assertive region once, not repeatedly.

**Do not.** Do not escalate to people the sender did not address; do not auto-dial or auto-SMS; do not show an escalation as a failure of the recipients ("Ingen har svart ennå", never "Ingen brydde seg").

## 7.5 WP-4.13 — Abuse controls, rate limits, retention and the RLS suite

**Goal.** Make the shared feature safe against misuse and against our own mistakes.

**Controls.**

| Control | Where | Value (proposal) |
| --- | --- | --- |
| Per-sender rate limit | Trigger in 007 + API (429) | ≤ 5 alerts per 10 min per status per workspace |
| Per-workspace rate limit | API | ≤ 30 alerts per hour |
| Answer limit | API | ≤ 20 answers per alert per member |
| Body limit | Existing `bodyLimit` (8 MiB) + schema maxima | headline 80, instruction 280, polygon 200 points |
| Recipient cap | Schema | ≤ 50 addresses; members ≤ 10 (OD-09) |
| Mute or remove a member | Existing owner-only membership routes (004) | removal ends access at once (RLS) |
| Leave quietly | Client + `DELETE /checkin` | no notification to others |
| Retention | `gc_purge_communications(interval)` run daily by the owner role | alerts/answers 30 days; check-ins at expiry (OD-07) |
| Audit without content | Optional table like `membership_audit`: event type, workspace, actor, time — **never** headline, instruction, area | 90 days |
| RLS regression | `tests/server-alerts.test.ts` + CI | the 34 sandbox checks as a minimum |

**Acceptance.** All controls have a test; the retention job is scheduled and its last run is visible to the operator (counts only).

**Do not.** No global rate-limit counter shared by all users (CoRe v1 lockout lesson); no logging of alert text; no admin screen that shows alert content to the operator.

---

# Part 8 — Phase 3: push, scheduled escalation and SMS fallback

**Gated (G3).** Start only when the pilot shows that in-app delivery is not enough, and after cost and processor decisions. Every Phase 3 channel is *best effort*; the app-level acknowledgement from Phase 2 stays the only proof that a person saw something.

## 8.1 WP-4.9 — Opt-in Web Push (re-scoped)

The roadmap row today: "WP-4.9 Assignment notifications | M4 | Deferred | Opt-in only after pilot feedback, delivery/permission and platform qualification." This handbook proposes to keep the ID and its conditions, and to scope the first delivery to **group alerts addressed to the person**, with assignments later. [REC]

> **ELI18 — VAPID keys**
> *What this is:* A key pair the server uses to sign push requests, so the push service knows which server is sending. The public key goes to the browser when it subscribes; the private key stays secret on the server.
> *Why it matters here:* Lose or rotate the private key and every existing subscription stops working (subscriptions are bound to the public key); the app must then ask each device to subscribe again (§13.3).

> **ELI18 — Why a generic notification text?**
> *What this is:* The notification says only "Haster: ny gruppebeskjed" — no name, place or headline.
> *Why it matters here:* Lock screens are visible to anyone holding the phone, and the push service stores the message until TTL. The app fetches the real content after it opens [FACT-SRC note 06; REC].

**Prerequisites.** G3; WP-4.11/4.12 in production pilot; GC-ADR-008 accepted; `web-push` (npm) qualified as a dependency (GC-Q13 audit, licence, maintenance) or an equivalent own implementation of RFC 8291 + VAPID; the web manifest gets real icons (today `icons: []` in `apps/web/vite.config.ts`, which may affect Home Screen installation on iOS [INF, baseline note]).

**Platform facts to design around [FACT-SRC, note 04].**

| Fact | Consequence |
| --- | --- |
| iOS/iPadOS: only Home Screen web apps (16.4+) receive push; permission only from a user gesture; subscribe immediately in that handler | Onboarding: "Legg Green Core på Hjem-skjermen" step before the opt-in; test the installed app, not Safari tabs |
| Safari revokes permission if a push does not show a notification | Every push shows a notification; use Declarative Web Push (`"web_push": 8030`) |
| Payload ≤ 4 KB (FCM-bridged Mozilla ≤ 2,744 bytes) | Payload is the generic notification plus an alert ID |
| 201 = accepted by the push service only; no receipts | Ack in-app (Phase 2) remains the truth |
| 404/410 = subscription gone; 429 = too many to that device; 413 = too large | Delete on 404/410; back off on 429; fix code on 413 (`classifyPushResponse`, [VERIFIED-RUN]) |
| `Urgency: high`, short TTL; `Topic` collapses messages | Urgent alerts: `Urgency: high`, `TTL: 300`, **no Topic** (distinct alerts must not replace each other); info: `normal`, `TTL: 3600` |
| JWT for VAPID: `exp` ≤ 24 h ahead; refresh at most hourly (Apple) | Cache one JWT per push origin for ≤ 1 h |
| No DND/mute bypass in a PWA | Copy says so; urgent use still goes by phone |

**Files.**

| Action | Path | Purpose |
| --- | --- | --- |
| new file | `reference-slice/apps/server/migrations/008_push_subscriptions.sql` | `push_subscriptions` (own rows only via RLS), `push_attempts` (no content) |
| new file | `reference-slice/apps/server/src/push.ts` | build declarative payload, sign VAPID, send, classify response |
| modify | `reference-slice/apps/server/src/config.ts` | validated `GC_VAPID_PUBLIC_KEY`, `GC_VAPID_PRIVATE_KEY`, `GC_VAPID_SUBJECT` (mailto: of the operator role address, not a person's private address) |
| modify | `reference-slice/.env.example` | the three names with empty values and "development only" |
| modify | `reference-slice/apps/server/src/app.ts` | `PUT/DELETE /api/account/push-subscription`, `POST /api/workspaces/:ws/alerts/:id/receipts` (shown/opened telemetry) |
| new file | `reference-slice/apps/web/src/push-subscription.ts` | opt-in flow from a gesture; `getSubscription()` on every app open; send to server |
| modify | `reference-slice/apps/web/src/sw.ts` | `push` and `notificationclick` listeners |
| modify | `reference-slice/apps/web/vite.config.ts` | manifest icons (and `id`) |
| new file | `docs/05-sources/GC-SRC-012-web-push-services.md` | Apple/Google/Mozilla push services: terms, data seen, limits |

**SQL sketch (untested).**

```sql
-- 008_push_subscriptions.sql (proposal)
create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  endpoint text not null unique,            -- capability URL: treat as a secret
  p256dh text not null, auth text not null,
  platform text not null check (platform in ('apple','google','mozilla','other')),  -- from endpoint host, for metrics
  created_at timestamptz not null default now(),
  last_success_at timestamptz, failures integer not null default 0
);
alter table push_subscriptions enable row level security;
create policy ps_own on push_subscriptions for all using (user_id = gc_current_user()) with check (user_id = gc_current_user());
grant select, insert, update, delete on push_subscriptions to gc_app;
-- delivery telemetry WITHOUT content: who, which alert, when, which status code
create table push_attempts (
  alert_id uuid not null, recipient_id text not null, subscription_id uuid,
  sent_at timestamptz not null default now(), push_status integer,
  shown_at timestamptz, opened_at timestamptz
);
```

The sender of pushes runs as a dedicated role (or the owner role inside the scheduler) because it must read *other* users' subscriptions; `gc_app` sees only the caller's own subscription.

**Service worker additions (untested sketch).**

```ts
// sw.ts — appended; keeps the existing "Do not take over an older shell" behaviour.
self.addEventListener("push", (event: PushEvent) => {
  // Declarative payloads are shown by Safari without this code; elsewhere we show them ourselves.
  const data = event.data?.json() as { notification?: { title: string; body?: string; lang?: string; navigate: string } } | undefined;
  const n = data?.notification ?? { title: "Green Core", body: "Ny gruppebeskjed", navigate: "/" };
  event.waitUntil((async () => {
    await self.registration.showNotification(n.title, { body: n.body, lang: n.lang, tag: new URL(n.navigate).searchParams.get("gc-alert") ?? undefined, data: { navigate: n.navigate } });
    // Best-effort "shown" receipt; failure is fine (the in-app ack is the real signal).
    const id = new URL(n.navigate).searchParams.get("gc-alert");
    if (id) await fetch(`/api/receipts/push-shown`, { method: "POST", credentials: "include", body: JSON.stringify({ id }) }).catch(() => {});
  })());
});
self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();
  const url = (event.notification.data as { navigate?: string })?.navigate ?? "/";
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(list => {
    const open = list.find(c => new URL(c.url).origin === self.location.origin);
    return open ? open.focus().then(c => c?.navigate(url)) : self.clients.openWindow(url);
  }));
});
```

The `tag` is the alert ID, so an Update replaces its own notification but different alerts never replace each other. Re-check `hosting-headers.json` when the receipt endpoint is on another origin (full CSP `connect-src` is still deferred in GC-ADR-003).

**Opt-in flow.** In Settings › "Beskjeder på denne enheten" (a toggle, off by default): tap → (iOS and not installed: show the Home Screen step instead) → `Notification.requestPermission()` inside the tap → `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` → `PUT` to the server → "Slått på for denne enheten. Beskjeder kan bli forsinket eller stoppet av telefonen." On every app open: `getSubscription()`; if missing while the server thinks it exists, show "Beskjeder er slått av på denne enheten" with a button to turn on again. Never prompt on load (Chrome's quieter permission UI auto-enrols sites with low accept rates [FACT-SRC, note 04]).

**Self-test.** A "Send en prøvebeskjed til meg" button sends an *Exercise* push to the person's own devices and asks them to tap it; the app records shown/opened and says "Prøvebeskjeden kom fram kl. 18:03" or "Prøvebeskjeden kom ikke fram. Sjekk varslingsinnstillingene på telefonen." Monthly reminder in Overview (no push for the reminder itself).

**Acceptance.** Push works on installed iPhone (iOS ≥ 18.4 declarative; ≥ 16.4 classic) and Android Chrome in a recorded physical test; 404/410 delete subscriptions; no personal content in payloads (unit test like `lockScreenPush` [VERIFIED-RUN]); a denied permission leaves Phase 2 fully usable; telemetry has no content.

**Do not.** No silent/data-only pushes; no Topic header on alerts; no push for marketing, tips or reminders; no third-party push SaaS that receives alert content; never re-prompt after a denial.

## 8.2 WP-4.14 — Escalation scheduler

**Goal.** Run "if nobody has claimed alert X by T, do Y" reliably on the server, even when nobody has the app open.

> **ELI18 — Why a scheduler at all?**
> *What this is:* A process that wakes up regularly, finds jobs whose time has come, and runs them once.
> *Why it matters here:* In Phase 2 escalation only happens on the sender's screen. If the sender's phone dies, nothing happens. A server job closes that gap. Vercel Hobby cron runs at most once a day (±59 min) and functions stop after 300 s [FACT-SRC, note 04], so it cannot do this.

**Options (decision in GC-ADR-009, depends on the WP-2.1 host).**

| Option | Fits when | Notes |
| --- | --- | --- |
| **In-process worker** in the Hono server, polling `escalation_jobs` every 15 s with `select … for update skip locked` | WP-2.1 chooses a long-running host (container/VM) | Simplest; jobs survive restarts because they live in PostgreSQL; graceful SIGTERM already exists (GC-ADR-003) |
| `pg_cron` in the database | Managed PostgreSQL offers it | Minute granularity; job logic in SQL/plpgsql |
| External delayed-message service (e.g. a queue with delays) | Serverless host | Adds a processor and a secret; DPA |
| Vercel Hobby cron | — | **Unsuitable** (daily) |

**SQL sketch (untested).**

```sql
-- 009_escalation_jobs.sql (proposal)
create table escalation_jobs (
  id bigint generated always as identity primary key,
  workspace_id uuid not null, alert_id uuid not null,
  action text not null check (action in ('push_addressed','push_next_ring','sms_fallback','sender_prompt')),
  due_at timestamptz not null, done_at timestamptz, attempts integer not null default 0, last_error text,
  unique (alert_id, action)                 -- each step at most once per alert
);
create index escalation_due on escalation_jobs (due_at) where done_at is null;
-- worker loop (owner/worker role, one transaction per job):
--   select * from escalation_jobs where done_at is null and due_at <= now()
--     order by due_at for update skip locked limit 10;
--   re-check the alert: still active, not expired, not claimed → act; else mark done without acting.
```

**Rule.** The worker **re-reads the alert state inside the job's transaction** before acting (a claim may have arrived a second ago) — the pure function `dueEscalations` in `ack-ledger.mjs` encodes this check [VERIFIED-RUN]. Every action is idempotent (`unique (alert_id, action)`).

**Acceptance.** Jobs fire within 30 s of due time in a test with a fake clock; a claim just before due time cancels the step; a server restart mid-job neither loses nor duplicates the step; the worker stops cleanly on SIGTERM.

**Do not.** No escalation to emergency numbers; no escalation for `info` level; no unbounded retry (max 3 attempts, then visible to the sender as "Kunne ikke sende SMS").

## 8.3 WP-4.15 — SMS fallback provider

**Goal.** When an urgent alert is still unclaimed after the second escalation step, send a short SMS to members who opted in with a phone number.

> **ELI18 — Why SMS when we already have push?**
> *What this is:* A text message sent by a company's SMS gateway on Green Core's behalf.
> *Why it matters here:* SMS needs no app, no install, no permission prompt, and works on old phones. Red Cross Norway's CIM uses app push first and SMS as fallback [FACT-SRC, note 05]. It still respects mute and DND.

**Facts [FACT-SRC, note 04].** Twilio to Norway: USD 0.0697 per segment (November 2026); alphanumeric sender ID free but send-only; Telenor tiered A2P pricing since January 2025; Norway's Electronic Communications Act updated 1 January 2025; Nordic providers (46elks, LINK Mobility, GatewayAPI, Sveve) were not priced this session [OPEN].

**Design.**

- An interface `SmsProvider { send(toE164, text, idempotencyKey): Promise<{ accepted: boolean; providerId?: string }> }` in `apps/server/src/sms-provider.ts` (new file) with a **fake** implementation for tests and one real adapter chosen in GC-ADR-009.
- Text (≤ 1 GSM-7 segment): "Green Core: Haster – ny gruppebeskjed til deg. Åpne appen. Ved fare: ring 113." No sender name, headline or place (lock screens, and the provider is a processor).
- Member phone numbers for SMS are a **separate opt-in server table** (`member_sms_numbers`, own row only), not the device contacts from Phase 1, and are deleted when membership ends.
- Monthly budget cap and per-alert cap (≤ 10 SMS) enforced in code; when the cap is hit the sender sees "SMS-grensen er nådd. Ring direkte."
- Provider DPA, EEA processing preferred, sender-ID rules (LINK Mobility guidelines) recorded in `docs/05-sources/GC-SRC-0xx-sms-provider.md` (new file).

**Acceptance.** Fake-provider tests for: idempotency key reuse, cap reached, provider down (shown to sender), opt-out honoured within one minute. A recorded live test on a pilot phone with synthetic content.

**Do not.** No SMS to people who did not opt in; no SMS to 11x numbers; no inbound SMS commands in this package (answer by SMS like CIM would need another decision); no Android-phone-as-gateway in production (operator terms, single point of failure [FACT-SRC, note 04]).

---

# Part 9 — Phase 4: deferred and rejected items

| Item | Disposition | Reason (evidence) | What to do instead | Reconsider when |
| --- | --- | --- | --- | --- |
| **9.1 In-app free-text chat** | **Rejected** | Highest legal exposure (possible ekom NI-ICS duties: confidentiality, lawful access, published terms stating emergency-access support); Art. 9 leakage via free text; moderation burden; duplicates Signal/SMS that people already use [note 06] | **WP-4.16 link-out:** a contact or group can store a "conversation link" (SMS, Signal group link, e-mail); Green Core opens it; Web Share for ad-hoc text | Never as general chat; structured alerts cover coordination |
| **9.2 Matrix (or XMPP) in the app** | **Deferred (new M5 condition GC-A07)** | Needs a homeserver (not Vercel), protocol-upgrade operations (room v12, 2025), device-verification UX, WASM crypto payload; public-sector deployments are vendor-run [note 03] | Deep-link to an existing Element/Signal room per group | E2EE *inside* the app becomes a hard, written requirement and a hosted EU homeserver is funded |
| **9.3 Continuous location sharing** | **Rejected** (GC-A02 narrowed) | Dual-use stalking tool (IEEE S&P 2018), DPIA list item 7, cannot be made abuse-safe by a solo operator; archived design also rejected live tracking [notes 06, archive] | One-shot position in help messages (Phase 1); coarse check-ins (Phase 2) | Only time-boxed (≤ 1 h), visible to the tracked person, revocable, no server history, after an updated DPIA — and only with demonstrated pilot need |
| **9.4 Native shell with critical alerts** | **Deferred (GC-A01)** | Only native apps can bypass DND/mute; Apple's Critical Alerts entitlement is manual and limited to health/safety/security; Android 14 restricts full-screen intents [note 04] | Honest copy; SMS fallback | Pilot shows missed urgent alerts that native would have caught, and the owner funds a native app |
| **9.5 Automatic detection (fall/crash/man-down)** | **Rejected** | False-alarm burden documented (Apple crash detection) [note 05]; possible medical-device scope (MDR) [INF] | Manual help only | — |
| **9.6 Auto-dial or auto-SMS to 11x; PEMEA integration** | **Rejected / long-term** | PSAP integration needs formal agreements (ETSI TS 103 478) [note 05] | `tel:` hand-off so AML works | A named emergency organisation requests integration (GC-A06) |
| **9.7 Meshtastic / LoRa** | **Deferred (GC-A05)** | Hardware-dependent; Web Bluetooth unavailable on iOS [archive; note 03] | — | Repeated disconnected need |
| **9.8 AI triage or summaries of help requests** | **Rejected** | AGENTS.md: no operational AI; prompt-injection risk [note 06] | — | Separate qualified environment and release policy |
| **9.9 Local check-in timer** | **Not recommended** | §6.6 | Human-held check-in text | Server timer in WP-4.14 if the pilot asks |

---

# Part 10 — Threat model and controls

> **ELI18 — Threat model**
> *What this is:* A list of the ways a feature can hurt people or be abused, who would do it, and what stops them.
> *Why it matters here:* The worst outcomes the archived research names are "an ex-partner in the group, a screenshot shared in the wrong chat, or a careless feature that quietly sends locations somewhere" [FACT-REPO, archive volume 10]. Each row below names the control and the test that proves it.

Likelihood/impact are qualitative judgements [INF]. Phase = first phase in which the threat exists.

| ID | Threat | Actor | Phase | Impact | Controls | Evidence / test |
| --- | --- | --- | --- | --- | --- | --- |
| T-01 | **False reassurance**: person believes Green Core alerted someone | Design flaw | 1 | Critical | Honest states (Rule B-4); "Sjekk at meldingen ble sendt"; no *sent* wording; call rows first | J-11 asserts wording; state machine has no *sent* state [VERIFIED-RUN] |
| T-02 | Green Core mistaken for an emergency service | Design flaw | 0 | Critical | Rule B-1/B-2; no alarm words; emergency hint; pilot notice | Copy review; terminology rows |
| T-03 | Location leak through the help text | Person's own action | 1 | High | One-shot, preview, untick option, optional map link (OD-06), no storage | Unit: closing discards position; e2e: no off-origin request |
| T-04 | **Hostile household member** in the group (stalking, coercive control) | Insider | 2 | Critical | No continuous location; coarse expiring check-ins; leave/stop silently; visible member list; owner removal; no history | RLS + retention tests; §9.3 rejection |
| T-05 | Spoofed sender ("alert from Anna" sent by Bjørn) | Member | 2 | High | Sender from session only; RLS `sender_id = gc_current_user()` | Sandbox RLS check "spoofed sender" [VERIFIED-RUN] |
| T-06 | Reading alerts not addressed to you | Member | 2 | High | `gc_is_alert_party` read policy; recipients hidden too | "cato sees nothing" checks [VERIFIED-RUN] |
| T-07 | Cross-workspace access | Other group | 2 | High | API 404 + RLS; queries without `app.user_id` see nothing | [VERIFIED-RUN]; mirror existing `tests/server.test.ts` isolation tests |
| T-08 | **RLS misconfiguration** (policy missing or too wide) | Developer/agent | 2 | Critical | RLS enabled in the same migration as the table; CI RLS suite; no `bypassrls` runtime role | 34-check suite; UpGuard 2026 lesson [note 06] |
| T-09 | Replay or duplicate of an alert/answer | Network, attacker | 2 | Medium | `op_id` unique + payload digest; identity mismatch rejected | `ack-ledger.mjs` failure injection [VERIFIED-RUN] |
| T-10 | Alert flooding / harassment / false alarms | Member, compromised account | 2 | High | Per-sender trigger limit, per-workspace API limit, cancel flow, owner removal, no global limiter | Rate-limit RLS check [VERIFIED-RUN] |
| T-11 | Account takeover → fake "Jeg er OK" or fake alarms | External | 2 | High | better-auth sessions (30 days today — consider shorter for pilot), re-authentication before changing SMS number, new-login notice; passkeys later | WP-2.2 acceptance |
| T-12 | Phishing via links in alerts | Member | 2 | Medium | No links accepted (schema + SQL check); text rendered as text, never HTML | Validator + SQL check [VERIFIED-RUN] |
| T-13 | Text-direction spoofing (bidi override) | Member | 2 | Low | Refuse U+202A–202E, U+2066–2069 | Validator test [VERIFIED-RUN] |
| T-14 | Lock-screen exposure | Bystander | 3 | Medium | Generic payload, no names/places | `lockScreenPush` test [VERIFIED-RUN] |
| T-15 | Push endpoint leak | Insider, breach | 3 | Medium | Own-row RLS; treat endpoint as secret; delete on 404/410 | Phase 3 tests |
| T-16 | Metadata exposure to push/SMS vendors (US transfer) | Processor | 3 | Medium | Minimal payload; DPA; transfer assessment; DPF status monitored | DPIA §5 |
| T-17 | **Silent backend outage** (paused free tier, quota, host down) | Operations | 2 | Critical | Paid/non-pausing backend (G2); health checks (`/healthz`); client shows "Fikk ikke kontakt med gruppen" + Phase 1 fallback | Failure injection §12.5 |
| T-18 | Client clock skew → early/late escalation or expiry | Device | 2 | Medium | Server time for all comparisons | Skew test [VERIFIED-RUN] |
| T-19 | Exercise mistaken for real (or the reverse) | Design | 1 | High | ØVELSE prefix; CAP `status`; no mixing in one thread | Validator test "must never mix" [VERIFIED-RUN] |
| T-20 | Third-party data collected without basis (contacts' numbers) | Person | 1 | Medium | Optional, device-only, excluded from export; OD-04 policy | Unit test: phone absent from exports |
| T-21 | Lost/stolen phone reveals contacts and alerts | Thief | 1–2 | Medium | Device lock is the person's control; comms cache expires; account erasure | `eraseAccountDatabase` extension test |
| T-22 | Operator insider reads alerts | Operator | 2 | Medium | No admin content view; audit without content; DPIA; (E2EE deferred §9.2) | Code review |
| T-23 | Supply-chain compromise via new dependency (`web-push`) | Third party | 3 | Medium | Dependency qualification (GC-Q13), lockfile, minimal deps | PR evidence |
| T-24 | URI injection in `sms:` body | Malformed text | 1 | Low | `encodeURIComponent`; E.164-only recipients; `tel:` only for 11x or E.164 | Unit tests [VERIFIED-RUN] |
| T-25 | Diffusion of responsibility: everyone waits | Human factors | 2 | High | Named claimer; "Ingen har svart ennå" prompt; explicit addressees, not "everyone" | J-12; drills |
| T-26 | Alert fatigue | Human factors | 2–3 | Medium | Three levels only; no routine pushes; info never escalates | Pilot measurement |

---

# Part 11 — Honest-limits copy (Norwegian and English)

The owner's rules: remove patronising or redundant text; keep privacy, failure and recovery warnings visible and short; explanations go behind (i). Everything below is either an **action label**, an **actual state**, or a **necessary warning**. Nothing narrates what the screen already shows.

## 11.1 Always visible (short warnings and states)

| Where | nb | en | Kind |
| --- | --- | --- | --- |
| Help sheet, under hand-off buttons | Meldingen sendes fra din egen telefon. Green Core ser ikke om den kommer fram. | The message is sent from your own phone. Green Core cannot see whether it arrives. | Failure limit |
| After SMS hand-off | Meldingsappen er åpnet. Sjekk at meldingen ble sendt. | Messaging app opened. Check that the message was sent. | Actual state |
| Location failed | Fant ikke posisjonen. Meldingen kan sendes uten. | Could not find your location. You can send the message without it. | Failure + recovery |
| Group alert composer (Phase 2) | Mottakerne ser beskjeden når de åpner Green Core. | Recipients see it when they open Green Core. | Delivery limit |
| Offline (Phase 2) | Venter på nett – ikke sendt ennå. | Waiting for a connection – not sent yet. | Actual state |
| Server stored it | Lagret for gruppen. | Saved for the group. | Actual state |
| Nobody answered | Ingen har svart ennå. Haster det, ring 113 eller send SMS. | No one has answered yet. If it is urgent, call 113 or send a text. | Failure + action |
| Server unreachable | Fikk ikke kontakt med gruppen. Bruk telefon eller SMS. | Could not reach the group. Use your phone or a text message. | Failure + recovery |
| Exercise | ØVELSE | EXERCISE | State |
| Push on (Phase 3) | Slått på for denne enheten. Beskjeder kan bli forsinket eller stoppet av telefonen. | On for this device. Your phone may delay or block them. | Delivery limit |
| Leaving a check-in | Innsjekken er fjernet. | Check-in removed. | Actual state |

## 11.2 Behind the (i) control

| Where | nb | en |
| --- | --- | --- |
| Emergency button | Ved fare for liv eller helse: ring 113. Green Core kontakter ikke nødetatene. | If life or health is at risk, call 113. Green Core does not contact emergency services. |
| Position | Posisjonen hentes én gang når du trykker, og lagres ikke. Mottakeren kan åpne den i et kart. | Your location is read once when you tap and is not stored. The recipient can open it on a map. |
| Help circle | Bare på denne enheten. Tas ikke med i eksport eller sikkerhetskopi. | Only on this device. Not included in exports or backups. |
| Check-in | Alle i arbeidsområdet ser innsjekken til den utløper. | Everyone in the workspace sees your check-in until it expires. |
| Group alert levels | Info: til orientering. Haster: svar snart. Fare: svar nå. | Info: for your information. Urgent: answer soon. Danger: answer now. |

## 11.3 Removed or never written (patronising, redundant or misleading)

| Do not write | Why |
| --- | --- |
| "Husk at Green Core ikke er en nødtjeneste, og at du alltid bør …" (long disclaimer) | Patronising; the call rows and one-line hint carry the message |
| "Sendt!" / "Varslet!" / "Hjelp er på vei" | False delivery claim (T-01) |
| "Trykk her for å sende" next to a button that says "Send SMS til Kari" | Narrates the interface |
| "Din posisjon er nøyaktig" | Cannot be known; show accuracy instead |
| "Alarm aktivert" | Alarm framing (Rule B-2) |

---

# Part 12 — Testing and validation

## 12.1 Test families and where they live

| Family | Location | Runs | Notes |
| --- | --- | --- | --- |
| Pure unit (vitest) | `reference-slice/tests/*.test.ts` | `npm test` from `reference-slice/` | **All vitest runs use `tests/global-setup.ts`, which requires a disposable PostgreSQL** (`GC_TEST_ADMIN_URL`, `GC_ALLOW_TEST_DB_RESET=1`) even for pure unit files [FACT-REPO, `vitest.config.ts`]. Without it, rely on hosted CI and record "not run locally". |
| Server integration (vitest + PostgreSQL) | `tests/server-alerts.test.ts` (new) | `npm test` | Pattern: `Client` class with cookies in `tests/server.test.ts`; direct `pg.Client` on `GC_APP_DATABASE_URL` for RLS checks with `set_config('app.user_id', …, true)` |
| Browser journeys (Playwright) | `e2e/journeys/help-handoff.spec.ts` (J-11), `e2e/journeys/group-alert.spec.ts` (J-12) | `npm run e2e` or `npx playwright test e2e/journeys/help-handoff.spec.ts` | Three projects: desktop-chromium 1280×800, mobile-chromium (Pixel 7), mobile-webkit (iPhone 15 — *not* iOS Safari, EXP-01) |
| Accessibility structure | `e2e/a11y/structure.spec.ts` | same | Widths 320/390/1280 on desktop project; axe screening on all projects |
| Example references | `examples/` (in this folder) | `node --test`, `sql/run-rls-test.sh` | Not part of the repository |
| Physical devices and people | §12.6 | by people | Never reported as done unless a person ran them |

## 12.2 Unit test inventory (Phase 1)

| File (new) | Cases (all verified in the examples first) |
| --- | --- |
| `tests/phone-number.test.ts` | Norwegian 8-digit, `+47`, `0047`, foreign `+46…`; refuses 110/112/113, 1881, letters, too long |
| `tests/ddm-readback.test.ts` | nb Ø/V, en E/W, minute rounding carry (59.9999999 → 60° 00.000'), symbols on/off |
| `tests/help-message.test.ts` | exercise prefix; no-position line; human-held check-in; GSM-7 by default (2 parts), UCS-2 with ° (4 parts); `sms:` round-trip decode equals body; `&`, `#`, `?`, `+`, newline encoded; iOS vs RFC 5724 separator; `tel:` refuses non-numbers |
| `tests/help-request-machine.test.ts` | short press does not arm; hold arms; cancel during countdown; failed location still reaches ready; share abort stays ready; close discards position; invalid transitions flagged |
| `tests/one-shot-position.test.ts` | fake `Geolocation` returning success, code 1/2/3, and missing API |
| `tests/preparedness.test.ts` (extend) | phone absent from `preparednessFeatures`, `exportPersonalArchive`, template export; help circle max 5; remove contact removes circle row; v4 → v5 upgrade keeps rows |

## 12.3 Server/RLS test inventory (Phase 2)

Port the 34 checks of `handbook-examples/sql/rls-test.sql` [VERIFIED-RUN] to `tests/server-alerts.test.ts`, plus API-level tests:

- Non-member: 404 on every alert route (read and write).
- Untrusted origin: 403 on POST (existing middleware).
- Body over limit: 413 (existing).
- Duplicate command (same `opId`, same body) → `duplicate` with original `seq`; same `opId`, different body → `rejected` "operation identity mismatch"; different actor → `rejected`.
- Concurrency: 40 parallel responders and a concurrent puller never miss a response (pattern of "a puller polling concurrently with 40 parallel writers never misses a change" in `tests/server.test.ts`).
- Retention: after `gc_purge_communications('0 seconds')` nothing remains; responses and recipients cascade [VERIFIED-RUN].
- Removal: a removed member immediately sees nothing and cannot answer.

## 12.4 Journey J-12 (Phase 2, UI with mocked API)

Use `page.route("**/api/workspaces/*/alerts**", …)` to serve fixtures, as existing specs isolate providers. Steps: Anna holds "Be gruppen om hjelp" 1.5 s → countdown visible and announced → *Avbryt* works → second attempt submits → "Lagret for gruppen. Ingen har svart ennå." → mocked pull returns Bjørn *taking* → "Bjørn tar den" announced once → mocked time passes without claim on another alert → "Ingen har svart ennå" + call rows. Keyboard: Enter on the hold control starts the countdown (single-pointer/keyboard alternative); Escape cancels.

## 12.5 Failure injection matrix

| Failure | How to inject | Expected behaviour | Where tested |
| --- | --- | --- | --- |
| Geolocation denied / timeout / unavailable | Playwright context without permission; fake `Geolocation` in unit tests | Short message; send without position | J-11, unit |
| Share sheet cancelled | `navigator.share` stub rejecting with `AbortError` | Stays *ready*; nothing announced as opened | J-11 |
| Share unsupported | Stub `canShare` → false | *Del …* hidden; SMS and copy remain | J-11 |
| Phone offline (Phase 2) | `context.setOffline(true)` | "Venter på nett – ikke sendt ennå"; outbox keeps command; Phase 1 fallback visible; on `online` it sends once | J-12, `tests/comms-client.test.ts` |
| Response lost after server applied | fake `fetch` throws after the server mock records the command | Retry yields `duplicate`; UI shows stored once | `comms-client.test.ts`; `ack-ledger.mjs` (30 % loss, 200 commands) [VERIFIED-RUN] |
| Duplicated and reordered delivery | Re-send acknowledged commands, shuffle order | Exactly-once effect; same claimer everywhere | [VERIFIED-RUN] |
| Server 503 / paused backend / quota exhausted | `page.route` → 503 or 402; server test with pool stopped (`/healthz` 503 pattern from GC-ADR-003) | "Fikk ikke kontakt med gruppen. Bruk telefon eller SMS." — never "nobody needs help" | J-12, server-runtime tests |
| 429 rate limited | Server trigger / API | Sender sees "For mange beskjeder på kort tid. Vent litt." and the Phase 1 fallback | server-alerts test |
| Clock skew ±10 min | Fake `Date` header vs device time | Escalation and expiry follow server time | `alertReduce` test [VERIFIED-RUN] |
| Push dropped (Phase 3) | Fake push service returns 201 but never "shows" | No ack → escalation proceeds on schedule | scheduler test with fake clock |
| Push subscription gone | Fake push returns 410 | Subscription row deleted; device asked to re-enable on next open | `push.ts` test (`classifyPushResponse` [VERIFIED-RUN]) |
| SMS provider down | Fake provider rejects | Sender sees "Kunne ikke sende SMS"; no infinite retry | provider test |
| Service-worker update during use | Existing A/B worker tests (`e2e/worker-generation.spec.ts`) | Help sheet still works on the older shell | regression |

## 12.6 Physical-device and human validation (prepare; people must run it)

| Check | Devices | Pass criterion |
| --- | --- | --- |
| `tel:113` opens the dialler with 113 (do **not** place the call; cancel before dialling) | iPhone (Safari tab and Home Screen app), Android Chrome (tab and installed) | Dialler shows the number |
| `sms:` with body (both separators) opens SMS app with recipient and full text, æøå intact | same, plus one Samsung | Text identical to preview; recipient correct |
| Web Share to Signal/WhatsApp/SMS | same | Text arrives in the chosen app's composer |
| One-shot position accuracy and time shown | outdoors and indoors | Accuracy and time displayed; denial path works |
| Screen reader | VoiceOver (iOS), TalkBack (Android) | Sheet title, call rows and states announced; focus returns |
| Exercise drill (Phase 2) | ≥ 3 pilot phones, synthetic scenario | Alert → claim → resolve within agreed time; escalation prompt seen; retrospective recorded |
| Push (Phase 3) | installed iPhone ≥ 18.4, Android Chrome; locked, Low Power, Focus, 24 h idle, restart | Record latency and loss per platform; no pass bar is claimed from literature (none measured, note 04) |

Use synthetic contacts with the tester's own number only; never place a test call to 11x (calling emergency numbers for tests is not acceptable).

## 12.7 Screenshots (D-13)

For each UI package: 390 px and 1280 px, light and dark, with the sheet closed and open, in personal and exercise mode. Name them `e2e-artifacts/<package>-<state>-<width>-<theme>.png` and attach to the PR; `e2e-artifacts/` is git-ignored.

## 12.8 Commands (from `reference-slice/`)

```bash
npm ci                                   # once; Node >= 24.11 required by package.json engines
npm run typecheck
GC_TEST_ADMIN_URL=postgres://postgres:<local-test-password>@127.0.0.1:5432/postgres GC_ALLOW_TEST_DB_RESET=1 npm test
npx playwright test e2e/journeys/help-handoff.spec.ts
npx playwright test e2e/a11y/structure.spec.ts
npm run e2e                              # whole browser suite before merge
```

Record exact revision, command, outcome and any skipped project in the PR (`agents/templates/candidate-evidence.md`). Known pre-existing failures on main (`journeys/drag-order.spec.ts:5` desktop, `overlap-selection.spec.ts:5` mobile-webkit per `checkpoint.md`) must be named, not hidden.

---

# Part 13 — Operations and maintenance

Phase 1 has **no operations**: nothing runs on a server. Everything below applies from Phase 2.

## 13.1 Before go-live (Phase 2)

- Host qualified under WP-2.1 (migrations, health, scoped secrets, headers, backup/restore, rollback); the reference server's production refusal (`config.ts`) is lifted only by an accepted decision, never by an agent.
- **No pausing free tier.** A preparedness app is idle until a crisis; Supabase free projects pause after 7 days of low activity [FACT-SRC, note 06]. Use a paid or self-run database, or the feature is not allowed to launch (T-17).
- Restore rehearsal includes the new tables (`docs/09-operations/server-restore-rehearsal.md` pattern); after a restore, clients may hold commands the server lost — they re-push with the same `opId`, which is safe (idempotent).
- Pilot notice updated: what is stored, who sees it, how long, what is *not* done (no monitoring, no emergency contact).

## 13.2 Retention jobs

| Job | Schedule | What | Run as |
| --- | --- | --- | --- |
| `gc_purge_communications(interval '30 days')` | daily | delete alerts older than 30 days (answers and recipients cascade); delete expired check-ins | owner/worker role, never `gc_app` |
| Push subscription cleanup | on every send (404/410) + weekly | delete dead or 90-day-unused subscriptions | worker |
| Escalation jobs cleanup | daily | delete `done_at < now() - 7 days` | worker |
| SMS numbers | on membership removal (trigger) | delete the member's SMS number | trigger |
| Client cache | every pull | drop expired alerts/check-ins locally | client |

Record each run's **counts only** (rows deleted), never content. "No duration selected; do not implement destructive expiry by assumption" (pilot checklist) — so the retention durations must be accepted (OD-07) before the job is enabled.

## 13.3 Key management

| Secret | Where | Rotation | Effect of rotation |
| --- | --- | --- | --- |
| `BETTER_AUTH_SECRET` | host secret store | as WP-2.2 decides | sessions invalidated |
| `GC_VAPID_PRIVATE_KEY` / public key | host secret store; public key also served to clients | only on suspected compromise (yearly review) | **all push subscriptions become invalid**: keep the old key for sending until clients re-subscribe; on next app open, `getSubscription()` + compare `applicationServerKey`, unsubscribe and subscribe with the new key; delete old rows after 30 days |
| SMS provider API key | host secret store | per provider policy, at least yearly | none for users |
| Database role passwords (`gc_app`, `gc_owner`) | host secret store | yearly | brief reconnect |

Never commit any of these; `.env.example` holds names only (AGENTS.md).

## 13.4 Monitoring without personal data

| Signal | Source | Personal data? | Alert the operator when |
| --- | --- | --- | --- |
| `/livez`, `/healthz` | existing endpoints | no | `/healthz` 503 for > 2 min |
| Alerts created per hour, by level and status | count query | no (no IDs, no text) | sudden spike (abuse) |
| Answer latency p50/p95 (stored → first answer) | `received_at` differences | no (aggregate) | p95 drifts up across a week |
| Push outcome counts by platform family (201/404/410/429/5xx) | `push_attempts` aggregate | no | 5xx > 5 % or 410 rising |
| Push shown/opened rates by platform | `push_attempts` aggregate | no | shown < 90 % of accepted |
| Escalation jobs overdue | `escalation_jobs` | no | any job > 60 s overdue |
| Retention job last success | job table | no | > 26 h since success |
| SMS spend this month | provider dashboard / counter | no | 80 % of cap |

Logs: request method, route template, status, duration. **Never** headlines, instructions, areas, phone numbers, push endpoints or user IDs in plain logs (AGENTS.md: "Do not persist personal … material in … telemetry or logs"). Vercel Hobby keeps runtime logs only 1 hour [FACT-SRC, note 04] — fine for this policy.

## 13.5 Incident response (fills the pilot row "Incident response, contact, notification and escalation")

1. **Detect** (monitoring above or a member report through the approved channel).
2. **Contain**: disable sending (feature switch that makes `POST /alerts` return 503 with "Gruppebeskjeder er midlertidig slått av. Bruk telefon eller SMS."), keep reading and Phase 1 working.
3. **Assess** personal-data impact; if a breach: notify Datatilsynet within 72 hours where required [FACT-SRC note 06, GDPR].
4. **Tell members** in plain language through the pilot's agreed channel (not through Green Core if Green Core is the problem).
5. **Recover** (restore rehearsal procedure), re-enable, record in the checkpoint.

## 13.6 Regular exercises

- Monthly *Exercise* alert in each pilot group (CAP `status=Exercise`), with a short retrospective: who saw it, how fast, what was confusing. "A feature never practised will not be used correctly under stress" [INF, note 06].
- Quarterly self-test of push and SMS fallback on each platform.
- Yearly DPIA review; check the EU–US DPF appeal status and processor terms.

## 13.7 Maintenance calendar

| Interval | Task |
| --- | --- |
| Every release | RLS suite, J-11/J-12, a11y structure, screenshots; check the platform notes (iOS/Android release notes for push/PWA changes) |
| Monthly | Exercise drill; spend review; dependency audit (`npm audit` evidence as GC-Q13) |
| Quarterly | Physical-device push/SMS self-test; review rate limits against real use |
| Yearly | DPIA, key review, processor DPAs, transfer status, terminology review |

---

# Part 14 — Glossary

| Term (en) | nb | Meaning in this handbook |
| --- | --- | --- |
| Acknowledgement (ack) | svar, kvittering | An explicit answer from a person to a group alert: *taking*, *cannot*, *seen*, *withdraw*. The only proof a person saw an alert. |
| AML (Advanced Mobile Location) | AML | Handset feature that sends position to the emergency centre during an emergency call. |
| CAP 1.2 | CAP | OASIS Common Alerting Protocol; used here as a *private profile* for group alerts and already parsed for MET/NVE warnings. |
| Check-in | innsjekk | A member's coarse, expiring status: I'm OK / Need help / Not at home. |
| Claimer | den som tar den | The first member whose *taking* answer has the lowest server `seq`. |
| Controller | behandlingsansvarlig | The party that decides why and how personal data is processed (GDPR). |
| DDM | grader og desimalminutter | Coordinate format `N 59 54.764 Ø 010 44.765`; the format Hjelp 113 shows AMK receives. |
| Declarative Web Push | — | WebKit push format (`"web_push": 8030`) shown without running JavaScript. |
| DPIA | personvernkonsekvensvurdering (DPIA) | Data protection impact assessment. |
| E.164 | — | International phone number format, `+4791234567`. |
| Emergency numbers | nødnummer | 113 medical, 112 police, 110 fire in Norway; 112 also across the EU. |
| Escalation | opptrapping | What happens when an urgent alert is not claimed in time: a prompt to the sender (Phase 2), further pushes or SMS (Phase 3). Never an automatic call to 11x. |
| Exercise | øvelse | CAP `status=Exercise`; every surface shows ØVELSE. |
| Group alert | gruppebeskjed | A short structured message from a member to chosen members of one workspace. **Not** a *varsel*. |
| GSM-7 / UCS-2 | — | SMS encodings; GSM-7 includes æøå and fits 160 characters per SMS, UCS-2 fits 70. |
| Hand-off | overlevering | Green Core opens the phone's dialler, SMS app or share sheet; the person sends. |
| Help circle | hjelpekrets | Up to five private contacts a person chooses for *Be om hjelp*; device-only. |
| Help message | hjelpemelding | The text composed by *Be om hjelp*. |
| Idempotency key | — | A client-generated ID (`opId`) that makes retries safe. |
| One-shot position | posisjon én gang | One `getCurrentPosition` call from a user gesture; never stored. |
| RLS | radnivåsikkerhet | PostgreSQL row-level security. |
| `seq` | — | Server-assigned, increasing number used for ordering and as the pull cursor. |
| Server time | servertid | The server's clock, used for all expiry and escalation decisions. |
| VAPID | — | Keys that identify the push sender (RFC 8292). |
| Warning | varsel | **Reserved**: an official warning from MET/NVE/DSB etc.; spatial overlap does not establish impact. |

---

# Appendix A — Verified example outputs

All examples are in `examples/` (in this folder) (README there). Executed 4 December 2026 in this sandbox: Node v22.23.5, PostgreSQL 16.15 without PostGIS. [VERIFIED-RUN]

## A.1 Test run

```text
$ node --test
# tests 25
# pass 25
# fail 0
```

The 25 tests cover: UTM against the meridian-arc value at 60° N (northing 6 651 411.19 m on zone 32's central meridian) and against an independent Snyder series (< 1 cm at seven Norwegian points including Svalbard); zone exceptions (Bergen 32, Longyearbyen 33); DDM formats and rounding carry; phone normalisation; `sms:`/`tel:` encoding; GSM-7/UCS-2 segment counts; human-held check-in text; both state machines (including a 10-minute clock skew); the CAP-profile validator (valid alert; public scope, non-members, self-addressing, links, > 24 h, bidi overrides refused; Ack/Cancel references and status mixing); lock-screen push payload and headers; canonical JSON; ledger replay/mismatch; first-taker claim; failure injection; escalation due-times.

## A.2 Coordinate formats and phone normalisation

```text
decimal: 59.91273, 10.74609
DDM nb:  N 59° 54.764' Ø 010° 44.765'
DDM en:  N 59° 54.764' E 010° 44.765'
UTM:     UTM 32V E 597642 N 6642980 {"zone":32,"easting":597641.7313723698,"northing":6642979.696569716}
geo:     geo:59.91273,10.74609;u=12
recipient: +4791234567          (from "912 34 567")
```

Normalisation accepts `912 34 567`, `+47 912 34 567`, `0047 41234567`, `+46 70 123 45 67`; refuses `113`, `112`, `1881`, `0123 4567`, `abc`, `+47 112`, empty and over-long input.

## A.3 Help messages (synthetic position near Oslo City Hall, 18:03 Oslo time)

```text
== Help message (nb, GSM-7 safe, default) ==
Jeg trenger hjelp.
Min posisjon (ca. 12 m, kl. 18:03):
59.91273, 10.74609
N 59 54.764 Ø 010 44.765
UTM 32V E 597642 N 6642980
https://www.openstreetmap.org/?mlat=59.91273&mlon=10.74609#map=16/59.91273/10.74609
segments: {"encoding":"GSM-7","units":209,"segments":2}

== Help message (en, GSM-7 safe, default) ==
I need help.
My location (within 12 m, at 18:03):
59.91273, 10.74609
N 59 54.764 E 010 44.765
UTM 32V E 597642 N 6642980
https://www.openstreetmap.org/?mlat=59.91273&mlon=10.74609#map=16/59.91273/10.74609
segments: {"encoding":"GSM-7","units":204,"segments":2}

== Same message with ° symbols (gsmSafe: false) ==
…N 59° 54.764' Ø 010° 44.765'…
segments: {"encoding":"UCS-2","units":213,"segments":4}

== Exercise, no position (nb) ==
ØVELSE - ikke en ekte hendelse.
Kan du ringe meg?
Posisjon er ikke tatt med.
segments: {"encoding":"GSM-7","units":76,"segments":1}

== Short variant (decimal + link only) ==
segments: {"encoding":"GSM-7","units":157,"segments":1}

== Human-held check-in (nb) ==
Jeg sender deg en melding innen kl. 20:00. Hører du ikke fra meg, ring meg.
Posisjon er ikke tatt med.
segments: {"encoding":"GSM-7","units":102,"segments":1}
```

**Finding:** the degree sign alone doubles the SMS cost (2 → 4 parts). The GSM-7-safe DDM form `N 59 54.764` is the familiar GPS-display style. [VERIFIED-RUN; INF on familiarity]

## A.4 Hand-off URIs

```text
Android/RFC 5724: sms:+4791234567?body=Jeg%20trenger%20hjelp.%0AMin%20posisjon%20(ca.%2012%20m%2C%20kl.%2018%3A03)%3A%0A59.91273%2C%2010.74609%0Ahttps%3A%2F%2Fwww.openstreetmap.org%2F%3Fmlat%3D59.91273%26mlon%3D10.74609%23map%3D16%2F59.91273%2F10.74609
iOS:              sms:+4791234567&body=Jeg%20trenger%20hjelp.%0A…(identical body)…
tel 113: tel:113  tel contact: tel:+4791234567
```

Space → `%20` (never `+`), newline → `%0A`, `&` → `%26`, `#` → `%23`, `?` → `%3F`; decoding the body returns the preview exactly (unit test). Which separator each iOS version accepts must be confirmed on devices (§12.6). [UNVERIFIED platform behaviour]

## A.5 Validator, push payload, ledger

```text
validateAlertCommand(… scope "Public", addresses ["anna","bjorn","mallory"], headline with a link, expires in 2 days …)
{ "ok": false, "errors": [
  "scope: must be Private",
  "addresses: mallory is not a member",
  "addresses: do not address yourself",
  "info.headline: links are not allowed",
  "info.expires: at most 24 hours ahead" ] }

lock-screen push: {"web_push":8030,"notification":{"title":"Green Core","body":"Haster: ny gruppebeskjed","lang":"nb","navigate":"https://green-core.example/?gc-alert=1c2d3e4f-5a6b-4c7d-8e9f-a0b1c2d3e4f5","silent":false}}
push headers urgent: {"TTL":"300","Urgency":"high"}  info: {"TTL":"3600","Urgency":"normal"}

first: {"opId":"op-a","status":"applied","seq":1}
retry: {"opId":"op-a","status":"duplicate","seq":1}
reuse: {"opId":"op-a","status":"rejected","reason":"operation identity mismatch"}
summary: {"status":"active","claimer":"cato","alsoTaking":["bjorn"],"answers":{"cato":"taking","bjorn":"taking"},"unanswered":["dina"]}
due at 2 min, unclaimed: ["show_call_prompt_to_sender"]
```

Failure injection: 200 acknowledgements from five members, 30 % of server responses lost, 5 % of already-acknowledged commands re-sent, every batch shuffled (seeded PRNG 20261204) → exactly 200 stored answers and `seq` = 201 (1 alert + 200 answers), every attempt `applied` or `duplicate`.

## A.6 RLS suite on PostgreSQL 16 (proposed `007_group_alerts.sql`)

```text
  PASS  anna (owner) sends an Exercise alert
  PASS  anna cannot address a non-member (eve) (refused: new row violates row-level security policy for table "group_alert_recipients")
  PASS  bjorn cannot add recipients to anna's alert (refused: … "group_alert_recipients")
  PASS  bjorn cannot send an alert in anna's name (spoofed sender) (refused: … "group_alerts")
  PASS  dina (viewer) cannot send alerts (refused: … "group_alerts")
  PASS  eve (other workspace) cannot send into this workspace (refused: … "group_alerts")
  PASS  anna (sender) sees the alert (1 rows)
  PASS  bjorn (addressed) sees the alert (1 rows)
  PASS  dina (addressed viewer) sees the alert (1 rows)
  PASS  cato (member, NOT addressed) sees nothing (0 rows)
  PASS  cato sees no recipient list either (0 rows)
  PASS  eve (other workspace) sees nothing (0 rows)
  PASS  a query with no app.user_id sees nothing (0 rows)
  PASS  bjorn answers "Jeg tar den" (taking)
  PASS  a retried answer with the same op_id is not stored twice (refused: duplicate key … "group_alert_responses_op_id_key")
  PASS  dina (viewer, addressed) may answer "Kan ikke" (cannot)
  PASS  cato (not addressed) cannot answer (refused: … "group_alert_responses")
  PASS  dina cannot answer in bjorn's name (refused: … "group_alert_responses")
  PASS  anna sees both answers (2 rows)
  PASS  bjorn (not sender, not coordinator) cannot cancel: RLS filters the row, so the update touches 0 rows (refused: no row)
  PASS  nobody can rewrite the headline (column grant) (refused: permission denied for table group_alerts)
  PASS  anna cancels her alert (msgType=Cancel)
  PASS  a cancelled alert cannot be reopened (refused: alert already cancelled)
  PASS  no answers after cancel (refused: … "group_alert_responses")
  PASS  the app role cannot delete alerts (retention only) (refused: permission denied for table group_alerts)
  PASS  expiry more than 24 h ahead is refused (refused: … check constraint "group_alerts_check")
  PASS  links in the headline are refused (refused: … check constraint "group_alerts_check1")
  PASS  anna sends 5 Actual alerts within 10 minutes (the Exercise one is counted separately)
  PASS  the 6th Actual alert within 10 minutes hits the rate limit (refused: alert rate limit)
  PASS  bjorn checks in "Jeg er OK" for 12 hours
  PASS  bjorn cannot check in for cato (refused: … "member_checkins")
  PASS  a check-in cannot last more than 24 hours (refused: … check constraint "member_checkins_check")
  PASS  cato (member) can see bjorn's check-in (1 rows)
  PASS  eve (other workspace) cannot (0 rows)
-- retention (gc_owner): purge alerts older than 0 seconds, expired check-ins
purged alerts=6 checkins=0
remaining alerts=0 responses=0 recipients=0
ALL RLS CHECKS PASSED
```

**Limits of this evidence:** run on PostgreSQL 16 with a test stub of `001` (no PostGIS) instead of the real `001`–`006` chain on PostgreSQL 18 + PostGIS 3.6 that the repository targets. Note one RLS subtlety the run exposed: an `UPDATE` that RLS filters out does not raise an error — it silently touches 0 rows — so the API must check the affected row count and return 404/403 itself.

---

# Appendix B — Draft decision records GC-ADR-005 to GC-ADR-009

Format follows `docs/04-decisions/GC-ADR-003.md`. All are **proposed**; none is accepted.

## B.1 GC-ADR-005 — Communication and assistance boundary

```markdown
# GC-ADR-005 — Communication and assistance boundary

Status: proposed (4 December 2026). Extends GC-ADR-001. Does not authorise a server, push, location sharing or deployment.

## Context

The owner asked for selective communication, group alerts and personal assistance. Green Core has no messaging,
notification, push, presence or location-sharing code; the shared server is a loopback-only reference that refuses
production. Research (research/messaging-alarms-2026-12-04/) found: emergency-call location reaches 11x centres only
during an emergency call (Hjelp 113 FAQ); a web app cannot bypass Do Not Disturb or deliver reliably in the background;
push services give no delivery receipts; running a relay makes the operator a data controller and location triggers a
DPIA; family-safety and location apps are the main tools of intimate partner surveillance; a non-delivering alarm
button in CoRe Awareness v1 was a recognised hazard. "Varsel" already means official warnings in Green Core.

## Decision

1. Emergency numbers 113, 112 and 110 are one tap away on every perspective and mode; Green Core never contacts
   emergency services itself.
2. No alarm, SOS, nødalarm, trygghetsalarm, dispatch or monitoring framing. "Varsel" stays reserved for official warnings;
   people's messages are "gruppebeskjed"/"group alert" and "hjelpemelding"/"help message".
3. Status words claim only what the system observed (opened the SMS app; stored on the server; a person answered).
4. Location is one-shot, user-initiated, visible before hand-off and never stored in Phase 1; continuous location
   sharing is rejected.
5. Server-side communication is structured (closed event list, short texts, no links, no attachments, no health fields).
   In-app free-text chat is rejected; conversations link out to the person's own messenger.
6. Every server-backed flow shows its failures and offers the device-only fallback.
7. Phases: 1 device-only hand-off; 2 closed-group alerts and check-ins after the M2 gate and a DPIA; 3 optional push,
   scheduler and SMS after pilot evidence; 4 deferred/rejected items as listed.

## Alternatives

- Build a full chat (Matrix/XMPP/BaaS table): rejected for legal exposure, moderation and operations burden.
- Web Push first: rejected as the first step; unreliable as a sole channel and needs the shared stack.
- Do nothing: leaves people without a quick, honest way to reach 113 and their own contacts from the app.

## Consequences

- WP-0.4, WP-1.14, WP-1.15, WP-2.9b, WP-4.10–4.16 added to the roadmap; WP-4.9 re-scoped; GC-A07 added to M5 conditions.
- Terminology rows added to the UI contract; glossary updated.
- Evidence: handbook examples (25 unit tests, 34 RLS checks) are research evidence, not product validation.
```

## B.2 GC-ADR-006 — Device-only help hand-off and typed contacts (summary)

*Decision:* optional E.164 `phone` on private contacts; `PreparednessDB` v5 `helpCircle` (≤ 5); help sheet with `tel:`/`sms:`/Web Share/copy; one-shot position (`maximumAge` 30 s, timeout 15 s); GSM-7-safe message with decimal, DDM and UTM (map link per OD-06); exercise prefix; no storage of positions or requests; no new permission in `hosting-headers.json`. *Alternatives:* parse free-text `method` (rejected: ambiguous); Contact Picker API (rejected: O-6); multi-recipient `sms:` (rejected: inconsistent across platforms); local check-in timer (rejected: false reassurance). *Consequences:* J-11; unit tests; physical-device check; rollback must keep Dexie v5.

## B.3 GC-ADR-007 — Closed-group alerts and check-ins (summary)

*Decision:* CAP 1.2 private profile (`scope=Private`, `status` Actual/Exercise, `msgType` Alert/Update/Cancel/Ack); separate tables (`group_alerts`, `group_alert_recipients`, `group_alert_responses`, `member_checkins`) in `007_group_alerts.sql`; RLS: read for sender and addressees only, writes bound to `gc_current_user()`, no delete for `gc_app`, `update (state)` only; idempotency by `op_id` + payload digest; per-sender rate-limit trigger; ≤ 24 h lifetime; retention function; in-app delivery only (fetch on open/focus/online/30 s); escalation prompt on the sender's screen from server time; separate per-account `CommsDB`. *Alternatives:* reuse `items`/`ops` (rejected: export/visibility/conflict semantics); BaaS realtime (rejected for now: lock-in, pausing free tier); CRDT chat (not needed: append-only). *Consequences:* J-12; RLS suite in CI; DPIA prerequisite.

## B.4 GC-ADR-008 — Web Push delivery (summary)

*Decision:* opt-in per device from a gesture; VAPID; Declarative Web Push payload with generic text; `Urgency: high`, `TTL: 300`, no `Topic` for urgent alerts; delete on 404/410; app-level acknowledgement remains the only delivery proof; self-test button; telemetry without content. *Alternatives:* third-party push SaaS (rejected: content exposure, lock-in); ntfy (Android-centric, no help on iOS). *Consequences:* `sw.ts` gains `push`/`notificationclick`; manifest icons; dependency qualification for `web-push`; transfer assessment.

## B.5 GC-ADR-009 — Escalation scheduler and SMS fallback (summary)

*Decision:* PostgreSQL-backed `escalation_jobs` with `for update skip locked`, run by an in-process worker on a long-running host (or `pg_cron`); jobs re-check alert state inside the transaction; SMS fallback via one provider behind an interface, opt-in numbers only, generic one-segment text, monthly and per-alert caps. *Alternatives:* Vercel Hobby cron (rejected: daily); Android phone as SMS gateway (rejected for production). *Consequences:* provider DPA and GC-SRC record; budget (OD-08).

---

# Appendix C — Task cards for coding agents

Copy one card into the agent's task. Each card is self-contained; the agent must still read `AGENTS.md` and the checkpoint first.

## Card C-0.4 — Draft the boundary decision and words (docs only)

- **Gate:** none to *draft*; owner must accept before Phase 1 cards start.
- **Do:** create `docs/04-decisions/GC-ADR-005.md` from Appendix B.1 with `Status: proposed`; add the rows of §5.2 to `docs/07-design/ui-contract.md` §Words under a heading "Communication (proposed, not yet accepted)"; add WP rows of §4.2 to `docs/10-roadmap/product-milestones.md` marked *Proposed*; add a checkpoint entry; add `docs/02-research/intake-2026-12-04-messaging.md`.
- **Check:** `python3 tests/check_docs.py` (relative links); no app code changed.
- **Do not:** mark anything accepted; change `i18n.ts`; edit `research/ux-handbook-2026-12-03/registers/terminology.csv` (original research).

## Card C-1.14 — Typed phone numbers and help circle

- **Gate:** G1 recorded in the checkpoint (OD-04 answered, GC-ADR-006 accepted).
- **Files:** §6.1 table.
- **Contract:** `phone?: E.164` on contacts; `PreparednessDB` `version(5).stores({ helpCircle: "contactId, order" })`; `HELP_CIRCLE_MAX = 5`.
- **Tests first:** `tests/phone-number.test.ts` from Appendix A.2 cases; extend `tests/preparedness.test.ts`.
- **Commands:** `npm run typecheck`; `npm test` (needs disposable PostgreSQL; else record "not run locally" and rely on CI); `npx playwright test e2e/preparedness.spec.ts`; `npx playwright test e2e/a11y/structure.spec.ts`.
- **Acceptance:** §6.1 list. **Rollback:** keep v5 declared. **Do not:** rewrite `method`; read the address book; export phones.

## Card C-1.15 — Emergency numbers sheet and help hand-off

- **Gate:** G1; C-1.14 merged (or ship without the per-contact buttons).
- **Files:** §6.2 table. Port logic from `handbook-examples/help-message.mjs`, `coordinates.mjs` (DDM only; use existing `pointUtmReadback` for UTM) and `assistance-state-machine.mjs`.
- **Tests first:** J-11 (§6.5), unit tests (§12.2).
- **Acceptance:** §6.2 list (10 items), screenshots 390/1280 light/dark.
- **Do not:** send anything; store positions; add notification code; add a free-text field; hide or delay call rows.

## Card C-2.9b — Draft the communication DPIA (docs only)

- **Gate:** OD-01.
- **Do:** draft `docs/09-operations/communication-dpia.md` from §5.4, labelled *draft — not legal advice*; update `closed-community-pilot.md` checklist rows with links.
- **Do not:** claim legal conclusions; include any real person's data.

## Card C-4.11/4.12/4.13 — Group alerts, answers and controls (server + client)

- **Gate:** G2 recorded (M2 exit, DPIA accepted, GC-ADR-007 accepted, OD-07/09/11 answered). **If not recorded, stop and report.**
- **Order:** migration (re-run the sandbox suite against the real chain) → domain → server + `tests/server-alerts.test.ts` → `CommsDB` + `comms-client.ts` → UI + J-12.
- **Acceptance:** §7.2, §7.4, §7.5 lists; 34 RLS checks ported.
- **Do not:** use `items`/`ops`; add delete grants; log content; enable push.

## Card C-4.10 — Check-ins

- **Gate:** G2; C-4.11 migration merged. **Acceptance:** §7.3. **Do not:** add coordinates or history.

## Card C-4.9/4.14/4.15 — Push, scheduler, SMS

- **Gate:** G3 recorded (pilot evidence, OD-08, GC-ADR-008/009, DPAs). **Acceptance:** §8.1–8.3. **Do not:** silent pushes, Topic on alerts, SMS to non-opted-in numbers, escalation to 11x.

---

# Appendix D — Repository facts checked, and discrepancies found

## D.1 Facts this handbook relies on (checked at `da1371b`)

| Fact | File |
| --- | --- |
| Workspaces, scripts (`typecheck`, `test`, `build`, `e2e`, `migrate`), Node ≥ 24.11 | `reference-slice/package.json` |
| `PreparednessDB` versions 1–4; contact `{label, method ≤ 160, note?}`; 200-record cap; "Local-only, separate from map item storage, outbox, shared sync and ordinary archive" | `reference-slice/apps/web/src/preparedness.ts` |
| `GreenCoreDB` versions 1–5; "never edit a released version block" | `reference-slice/apps/web/src/local-db.ts` |
| `AccountGreenCoreDB`, `eraseAccountDatabase` | `reference-slice/apps/web/src/account-db.ts` |
| One-shot geolocation options | `reference-slice/apps/web/src/RoutePlanner.tsx` |
| UTM readback with Norway/Svalbard zones via proj4 | `reference-slice/apps/web/src/utm-readback.ts` |
| Persistent announcer, polite + assertive | `reference-slice/apps/web/src/ui/announce.tsx` |
| Service worker without push handlers; "Do not take over an older shell" | `reference-slice/apps/web/src/sw.ts` |
| `registerType: "prompt"`, manifest `icons: []` | `reference-slice/apps/web/vite.config.ts` |
| Header policy incl. `geolocation=(self)` | `reference-slice/apps/web/hosting-headers.json` |
| Top bar `<header className="topbar">` with `BrandMark` | `reference-slice/apps/web/src/App.tsx` |
| `Catalog<typeof nb>` parity between nb and en | `reference-slice/apps/web/src/i18n.ts` |
| Migrations 001–006; RLS helpers; `membership_audit` without PII | `reference-slice/apps/server/migrations/` |
| Forward-only runner refusing edited migrations | `reference-slice/apps/server/src/migrate.ts` |
| `asUser` sets `app.user_id` per transaction; `createPool` limits | `reference-slice/apps/server/src/db.ts` |
| Op idempotency, advisory lock, identity-mismatch rejection | `reference-slice/apps/server/src/sync.ts` |
| Session middleware, trusted origin, `no-store`, body limit, routes | `reference-slice/apps/server/src/app.ts` |
| `Role`, `canWrite`, `canManageMembers`, `Op`, `PushRequest` | `reference-slice/packages/domain/src/index.ts` |
| CAP parsing for MET/NVE, `msgType` Alert/Update/Cancel | `reference-slice/packages/sources/src/index.ts` |
| Global test setup requires disposable PostgreSQL | `reference-slice/vitest.config.ts`, `reference-slice/tests/global-setup.ts` |
| Three Playwright projects, `e2e-artifacts/` screenshots, `emulateMedia` dark | `reference-slice/playwright.config.ts`, `e2e/appearance.spec.ts` |
| Journey helpers (`boot`, `openView`, `PERSPECTIVES`) | `reference-slice/e2e/journeys/helpers.ts` |
| A11y invariants and axe | `reference-slice/e2e/a11y/structure.spec.ts` |
| RLS direct-DB test pattern | `reference-slice/tests/server.test.ts` |
| ADR format | `docs/04-decisions/GC-ADR-003.md` |
| UI contract O-1…O-7, D-01…D-14, N-1…N-7, checks | `docs/07-design/ui-contract.md` |
| "No notification permission request or delivery is justified before the pilot feedback trigger." | `docs/07-design/README.md` |
| WP register, M2 exit gate, M5 conditions | `docs/10-roadmap/product-milestones.md` |
| Release policy and quota hold | `docs/09-operations/release-policy.md` |
| Pilot draft, incident row outstanding | `docs/09-operations/closed-community-pilot.md` |
| Glossary ("Warning", "Shared") | `docs/11-glossary/README.md` |
| Preflight steps | `agents/playbooks/candidate-preflight.md` |
| Terminology register (no rows for message/alert/notification) | `research/ux-handbook-2026-12-03/registers/terminology.csv` |

## D.2 Discrepancies found while checking

| # | Observation | Suggested handling |
| --- | --- | --- |
| 1 | The register approves **Kontakt** and rejects *Kontaktperson*, but `i18n.ts` has `preparednessContact:"Kontaktperson"` and the private-data notice says "Kontaktpersoner vises aldri på kartet." | Align when WP-1.14 touches contacts, as a separate small copy commit (copy checks are advisory, not blockers) |
| 2 | The register says *Velg i kartet*; current code and checkpoint use *Velg på kartet* (owner usage of 3–4 Dec) | Ask the owner which wins; update the register addendum |
| 3 | The terminology register lives under `research/…` (original research, "preserved unchanged") yet the UI contract treats it as canonical | OD-12: add new rows to `ui-contract.md` instead |
| 4 | Manifest `icons: []` | Required before Phase 3 push on iOS (Home Screen install) |
| 5 | `npm test` needs PostgreSQL even for pure unit tests (global setup) | Agents must record "not run locally" if no disposable DB; consider a separate unit-only vitest project later (owner decision, out of scope here) |
| 6 | `PilotNotice.tsx` exists but is not mounted in `App.tsx` | No action for this programme; Phase 2 notice text must be updated before any pilot |

---

# Appendix E — Sources

Research notes (all retrieved 4 December 2026; each note carries its own URLs and confidence labels):

1. `01_green_core_baseline.md` — repository baseline at `da1371b`.
2. `02_core_awareness_v1_alarm.md` — CoRe Awareness v1 history at `0f9c13a` (knowledge only; licence "All rights reserved").
3. `03_messaging_protocols_open_source.md` — Matrix, XMPP, Delta Chat, MLS, BaaS realtime.
4. `04_push_delivery_channels.md` — Apple web push documentation; WebKit "Meet Declarative Web Push" (27 March 2025); Mozilla autopush HTTP docs; RFC 8030; Vercel Hobby and cron limits; Twilio Norway SMS pricing (November 2026); AOSP full-screen intent limits.
5. `05_alerting_standards_assistance_alarms.md` — OASIS CAP 1.2; MET MetAlerts 2.0; ETSI TS 103 478 (PEMEA); EU 2023/444; Hjelp 113 FAQ (Norsk Luftambulanse); Røde Kors CIM; BS 8484:2022 (NSI bulletin 0063); Apple Check In guide; National Academies (2018) *Emergency Alert and Warning Systems*.
6. `06_privacy_security_adversarial.md` — CJEU C-25/17; GDPR recital 18; Datatilsynet DPIA list; EU–US DPF litigation status; Nkom provider guide (October 2025); UpGuard Supabase exposure study (23 September 2026); Chatterjee et al. (IEEE S&P 2018); Supabase project pausing documentation.

Items marked [UNVERIFIED] in this handbook were not re-checked this session: exact `sms:` separator support per iOS version, multi-recipient `sms:` behaviour, Notification Triggers status, Norwegian mobile number ranges beyond the 8-digit rule, and the exact punctuation Hjelp 113 uses for DDM.

*End of handbook.*
