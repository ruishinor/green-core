# CoRe Awareness v1 — alarm, alert, broadcast chat and shared-session communication

Source: local clone /home/claude/CoRe-Awareness, HEAD `0f9c13a9282480a4dd856a012c3dd29525bd442c` (2026-12-01, "CA-R05/R07: shared-session reliability and compact settings (#29)"), 292 commits across `main` + 29 remote branches (`git log --all`). Read-only inspection. Citations use `path:line @ short-SHA`; where no SHA is given, the line refers to HEAD 0f9c13a. Upstream links quoted from repo docs point to github.com/ruishinor/CoRe-Awareness (not fetched).

Key history anchors:
- `078014c` (2026-10-27) "feat: initialize tactical mapping application" — the original generated prototype ("CivOp"), with a simulated SOS beacon, simulated MQTT broadcast chat and a fake "HQ-COMMAND" dispatch reply.
- `55f87b9` / merged as `9b9ff28` (2026-11-30) "fix: CA-A01 public prototype integrity" — stripped all simulated transmission/dispatch claims; alarm becomes local sound only, chat becomes "Demo message log".
- `e90f94e` / `1d1782d` (CA-A03) — messages persisted in local workspace; "LOCAL PRIORITY ENTRY".
- `c447f6a`, `0554fc2`, `613e46c`, `94c0d49` → merged `d72a606` (CA-A04) — the only real multi-user transport: loopback-only Bun + SQLite shared-session pilot, disabled by default.
- `0efe4c5`, `82d16ec`, `a4dbf67` → merged `e96460c` (CA-A06) — confirmation dialogs and "no one will be notified" wording for alarm and priority entries.
- `6170f6e`, `057efbb` → merged `0f9c13a` (CA-R05/R07) — shared poll vs. user-action race fix.

---

## 1. What the alarm feature was: triggers, recipients, payload, signalling, ack/cancel/escalation, location, UI wording

### Takeaway
There never was a real alarm. The original prototype (078014c) *presented* an "EMERGENCY SOS BEACON" that claimed to transmit distress coordinates over MQTT and staged a fake HQ dispatch reply, but everything was in-browser React state. From CA-A01 (55f87b9) onward it is explicitly a **local-only Web Audio siren** with a confirm dialog, a red status bar and a red user-location marker; no recipients, no payload, no ack, no escalation, no location transmission, no haptics.

### Cited Findings
**Original intent / simulation (078014c):**
- FAB: 64dp red round button "Emergency SOS Panic Beacon FAB (Extra Large 64dp for Instant Emergency Access)", title toggles "EMERGENCY SOS BEACON" / "DEACTIVATE SOS BEACON"; single tap, no confirmation — `src/App.tsx:516-527 @ 078014c`.
- On activation: `startSosAlarm()`, `playRadioChirp(true)`, and a local `ChatMessage` appended with text "🚨 MAYDAY / EMERGENCY BEACON ACTIVATED at {formatCoordinates(lat,lng)}! Immediate assistance requested.", `isEmergency:true`, sender hard-coded `alpha-1` / "ALPHA-1 (Me)" — `src/App.tsx:147-170 @ 078014c`. Comment says "Transmit high-priority emergency broadcast" but it only calls `setChatMessages` (no network code). This is the only historical "location attachment": user coordinates formatted into message text.
- Status bar banner: "EMERGENCY SOS BEACON ACTIVE • TRANSMITTING DISTRESS COORDINATES", "PRIORITY: 1-ALPHA", `animate-pulse` red bar — `src/components/TopStatusBar.tsx:45-55 @ 078014c`. Header also showed a fake "MQTT SYNC" / "MQTT broker connected (QoS 1)" indicator driven by `useState(true)` — `src/App.tsx:50 @ 078014c`, `TopStatusBar.tsx:84-94 @ 078014c`.
- Simulated acknowledgement: any emergency chat message triggered a `setTimeout` 2.5 s fake reply from "HQ-COMMAND": "Copy emergency "{text}". RESCUE-4 dispatched to your coordinate. Standby on channel." — `src/App.tsx:293-307 @ 078014c`.
- Peer SOS rendering: demo peers with `isEmergency` drawn with red ping ring and "SOS" glyph — `src/components/TacticalMap.tsx` (`isPeerSos`) introduced @ 078014c; current equivalent `src/components/TacticalMap.tsx:339-345` (demo fixtures only; all `INITIAL_PEERS` now have `isEmergency:false`, `src/data/initialData.ts:17,31,45,59`).
- Marker drops of HAZARD/VICTIM were auto-"broadcast" as emergency chat entries with coordinates — `src/App.tsx:201-210 @ 078014c`.

**Audio signalling (unchanged since 078014c):**
- `startSosAlarm()`: Web Audio sawtooth oscillator alternating 880 Hz (A5) / 587.33 Hz (D5), gain 0.2 decaying exponentially to 0.01 over 0.35 s, re-triggered every 400 ms via `window.setInterval`; idempotent guard `if (sosInterval) return` — `src/utils/audioAlert.ts:20-49`.
- `stopSosAlarm()` clears the interval — `src/utils/audioAlert.ts:51-56`.
- `playRadioChirp(isEmergency)`: emergency = square wave sweep 900→1400 Hz over 0.15 s, gain 0.3, 0.2 s; normal = sine 1200→1600 Hz step, gain 0.12, 0.12 s — `src/utils/audioAlert.ts:61-91`.
- Shared lazily created `AudioContext` with `webkitAudioContext` fallback and un-awaited `resume()` if suspended — `src/utils/audioAlert.ts:2-13`. Failures only `console.warn` — `:46-48`, `:88-90`.
- No `navigator.vibrate`, Notification API, Wake Lock, or push anywhere in web source (grep for `vibrat|Notification` in `src/` only hits the Android scaffold text `src/data/androidProjectFiles.ts`).

**Current behaviour (HEAD):**
- Handler comment "Local-only alarm; no message or coordinate transmission."; start requires `window.confirm('Sound a local test alarm on this device? No emergency service or team will be notified.')`; stop is immediate — `src/App.tsx:228-233`. Confirm added in CA-A06 (`a4dbf67`/`e96460c`); the CA-A01 version (55f87b9) had no confirm.
- Alarm stopped on unmount and on mode switch / `clearTransient()` — `src/App.tsx:234`, `src/App.tsx:189-190`.
- Visual: header `role="status"` bar "Local alarm sounding — no transmission" with "Stop local alarm" button — `src/components/TopStatusBar.tsx:59`; own-location marker turns red with `animate-ping` — `src/components/TacticalMap.tsx:220-239`.
- Entry point moved to Field panel › "Developer and demonstration tools" › button "Test local alarm"/"Stop local alarm", caption "Sound only; no transmission." — `src/components/FieldPanel.tsx:80`, wired `onAlarm={handleToggleSos}` at `src/App.tsx:480`. The large SOS FAB no longer exists at HEAD (the alarm is demoted to a developer/test tool).
- Alarm state is transient UI state, never persisted — `docs/CA-A03-local-workspace.md:11` ("Routes, selection, alarm and UI state are transient").
- CA-A01 rename: title "Start local demo alarm — no transmission" — `src/App.tsx @ 55f87b9` (diff).

### Inferences
- Recipients, payload schema, acknowledgement, cancellation semantics beyond "stop sound", escalation, retries and location attachment were never implemented in any revision; the only "design" for them is the 078014c simulation, which is UI theatre generated in a single commit and should be treated as a cautionary example, not a spec.
- The project's own trajectory (SOS FAB → confirm-gated "test alarm" hidden in developer tools) records a deliberate decision that a non-delivering alarm button is a safety hazard in a public demo.

### Gaps
- No design doc ever specified a real alarm protocol (recipients, ack, escalation); none found in `docs/` at any revision checked.
- No user research on wording found.

---

## 2. Transport and backend

### Takeaway
The public product (Vercel static deploy) has **no communication backend at all**. The only server is a CA-A04 **loopback-only (127.0.0.1) Bun HTTP + bun:sqlite pilot**, disabled unless `CORE_SHARED_ENABLED=1`, using cookie-authenticated REST and **3-second client polling** (no WebSocket/SSE/Supabase/Firebase/KV). The original MQTT story existed only as unbuilt Android Kotlin sample text.

### Cited Findings
**Deploy target / dependencies:**
- `vercel.json` contains only security headers (nosniff, Referrer-Policy, X-Frame-Options SAMEORIGIN, CSP `frame-ancestors 'self'; object-src 'none'; base-uri 'self'`, `Permissions-Policy: geolocation=(self), camera=(), microphone=()`) and disabled preview deploys for two branches; no functions/rewrites — `vercel.json:1-33`.
- `package.json` deps: react 19, leaflet, jszip, lucide-react, motion, vite, tailwind; no realtime/messaging libraries — `package.json:12-24`. Original 078014c also had `@google/genai`, `express`, `dotenv` (AI Studio template; `.env.example @ 078014c` references `GEMINI_API_KEY` "AI Studio automatically injects") — removed later.
- Production `/api/shared/config` returned HTTP 404 — `docs/integration-release-register.md:96`; register line 50 also discusses it.
- README: "The shared pilot is loopback-only and disabled by default. There is no public shared backend, background tracking or emergency message delivery." — `README.md:81`; "do not enable it on public Vercel or use ephemeral server storage as a durable database" — `README.md:106`.

**Pilot server (`server/pilot.js`):**
- Throws unless `CORE_SHARED_ENABLED==='1'`; requires `CORE_SHARED_ENROLLMENT_KEY` ≥32 chars and a non-`:memory:` `CORE_SHARED_DB`; port default 4174 — `server/pilot.js:5-10`.
- `Bun.serve({hostname:'127.0.0.1'...})`; rejects any request whose origin isn't `http://127.0.0.1:<port>`; serves only `index.html`, `sw.js`, manifest, icon and `assets/`; DB must be outside `dist`; `umask 0o077`, db chmod 600 — `server/pilot.js:11-34`.
- Client only renders shared mode when `pathname==='/shared' && hostname==='127.0.0.1'` — `src/App.tsx:61-62`.

**Service (`server/shared-service.js`):**
- Limits: `MAX_BODY=64KiB, MAX_OBJECTS=500, MAX_COMMANDS=5000, MAX_MEMBERS=20` — `server/shared-service.js:5`; also 100 accounts (`:109`), 20 sessions global (`:121`), 20 open invites per session (`:129`).
- Schema: `accounts, tokens, sessions, members(role coordinator|participant, location_version), invites, objects(kind, actor, revision, observed, received, data), receipts, events, locations`; `PRAGMA journal_mode=WAL, secure_delete=ON, foreign_keys=ON` — `server/shared-service.js:33-42`.
- Auth: enroll needs operator enrollment key (compared via SHA-256 + `timingSafeEqual`, `:8`), username regex `^[a-z0-9][a-z0-9_.-]{2,39}$`, password 12–128 chars hashed with `Bun.password.hashSync` — `:106-111`; login `:112-116`. Session token = 32 random bytes base64url, stored as SHA-256 digest, 24 h expiry, single active token per actor, cookie `core_shared=…; HttpOnly; SameSite=Strict; Path=/api/shared; Max-Age=86400` (no `Secure`, since HTTP loopback) — `:6`, `:52`.
- CSRF/origin: non-GET requests require `Origin` header equal to loopback origin — `:100-101`.
- Global (not per-client) auth rate limit: 30 attempts/minute — `:53-54`.
- Command model: `{commandId(uuid), objectId(uuid), expectedRevision, kind∈marker|sector|message, operation∈create|update|delete, observedAt, payload}`; strict exact-key records — `:63-67`. Idempotency: receipts keyed by (session, actor, commandId) with canonical-JSON SHA-256 digest; replay returns stored receipt, reuse with different content → 409 — `:68-69`, `:94`. Optimistic concurrency: mismatched revision → 409 "Object changed; refresh and resolve" with `currentRevision` — `:73`. Each command bumps session revision and appends an `events` row — `:90-92`. Deletes are tombstones (`data=null`) — `:91`.
- Snapshot (`GET /api/shared/sessions/:id`) returns session, role, objects, members, locations fresher than 60 s, last 50 events, locationVersion — `:55-62`.
- Location: explicit one-shot POST with `version` that must equal member's `location_version` (rotated on every share, revoke and membership creation), fix must be observed within last 60 s; locations purged after 60 s — `:138-145`, `:47`, `:122`, `:130`.
- Retention: sessions deleted after 7 idle days or 30 days from creation; expired tokens/invites deleted; cleanup runs inside each request transaction plus a 60 s `setInterval` — `:47`, `:152`.
- Endpoints: `/config, /enroll, /login, /logout, /sessions (GET/POST), /join, /sessions/:id (GET/DELETE), /:id/commands, /:id/invites, /:id/members/:actor (DELETE), /:id/location (POST/DELETE)` — `:102-148`.

**Client (`src/components/SharedWorkspace.tsx`):**
- `fetch('/api/shared'+path, {credentials:'same-origin', cache:'no-store'})` with 10 s timeout — `SharedWorkspace.tsx:17-18`.
- Poll every 3000 ms via `setInterval` — `:79`. Since `6170f6e` (CA-R05/R07): polls are skipped while a user action is in flight and an in-flight poll is aborted when an action starts ("A background read must not discard a deliberate user action or overwrite its newer snapshot") — `:68-77`, `:83-86`.
- Offline/pending: a single pending command per actor+session persisted in `localStorage` key `core-awareness.shared.pending.v1.<actor>.<session>`; while pending, new edits are blocked; UI offers "Retry same command" / "Discard pending record" — `:62-69`, `:88-98`, `:115`. Editing disabled when offline — `:81`. Doc: "Browser pending record is not a general-purpose offline queue." — `docs/CA-A04-shared-sessions.md:21`.

**Original MQTT intent (Android scaffold text only):**
- 078014c Android sample `MqttSyncManager.kt` targeted public `tcp://broker.hivemq.com:1883` ("Replace with private mesh/NGO broker"), topics `civtak/ops/alpha/{markers,chat,bft}`, QoS 1 for markers/chat, 0 for BFT, `MemoryPersistence` — `src/data/androidProjectFiles.ts:376-470 @ 078014c`. Web chat header showed "MQTT QoS 1" / "TOPIC: civtak/ops/alpha/chat" — `src/components/BroadcastChatSheet.tsx @ 078014c`.
- At HEAD the scaffold README states "MQTT transport, automatic tracking, data sharing and emergency communications are disabled." and "Native compilation and device behavior are unverified." — `src/data/androidProjectFiles.ts:740-742`.

### Inferences
- The pilot's command/receipt/revision design is solid engineering for a small, trusted, synchronous group; it is request/response + polling, so alarm latency would be up to ~3 s plus request time and zero when the tab is backgrounded or offline.
- Unencrypted plain-TCP public HiveMQ broker in the original Android sample would have been a severe confidentiality problem had it shipped.

### Gaps
- No load/latency measurements for the pilot exist (doc lists "load/failure behavior" as a remote-deployment prerequisite, `docs/CA-A04-shared-sessions.md:25`).

---

## 3. Broadcast chat: senders, targeting, moderation, retention

### Takeaway
"BroadcastChatSheet" at HEAD is a **local-only message log** stored in the browser workspace; nothing is sent. In the shared pilot, messages are a third object kind: any member can create a plain text message (≤2000 chars) visible to all session members; no direct/group targeting, no edit, coordinator-only delete, `isEmergency` forced false server-side, no read receipts.

### Cited Findings
- Header "Local message log" / "Demo message log", badge "LOCAL ONLY", subtitle "Entries are saved locally, never transmitted." — `src/components/BroadcastChatSheet.tsx:72-78`. Own entries labelled "{callsign} — not sent", others "— local entry"/"— simulated" — `:105`.
- Quick entries (48dp "Minimum 48dp Touch Targets for Gloved Use"): emergency-flagged "Medical assistance needed", "Person needs help", "Bridge Submerged"; normal "Arrived at location", "Need Water/Food", "Returning to meeting point", "Area checked", "Communications check" — `:33-42`. Original 078014c list was military-styled ("Need Medevac", "Found Victim", "Arrived at WP", "Returning to Base (RTB)", "Area Clear", "Radio Check Good") under "Pre-Canned Tactical Comms (1-Tap Broadcast)" — `BroadcastChatSheet.tsx @ 078014c`, renamed in 55f87b9.
- Emergency quick entries require `window.confirm('Save this priority note locally? No one will be notified.')` (added 0efe4c5) — `:146`. Emergency entries render red with "LOCAL PRIORITY ENTRY" (was "EMERGENCY DISPATCH" @078014c, "DEMO PRIORITY ENTRY" @55f87b9) — `:121-126`. Free-text entries are always `isEmergency=false` — `:47`.
- Persisted via `commit()` into the local workspace (localStorage), with observation provenance; chirp plays only after successful commit; disabled in demo mode — `src/App.tsx:316-322`. Validation `src/domain/workspace.ts:77`.
- Log moved from floating FAB into workspace settings after R05 screenshots showed it overlapping manual position at 844×390 — `docs/integration-release-register.md:19`; button `src/App.tsx:402`.
- Shared pilot messages: payload `{message}` only; server stamps `senderUid`, `callsign=account name`, `isEmergency:false` — `server/shared-service.js:88`; "Messages cannot be edited" — `:76`; delete requires coordinator role (all deletes do) — `:74`; participant may create — `docs/CA-A04-shared-sessions.md:21`. Client lists `callsign: message` sorted by `receivedAt`, form "Send message" — `src/components/SharedWorkspace.tsx:131`.
- Retention: local messages persist until user deletes workspace / browser eviction (`docs/CA-A08-field-workspace.md:17` "browser storage unencrypted, subject to clearing and eviction"); shared messages live until session expiry (7 idle / 30 days) or session deletion; deleted messages leave tombstones — `server/shared-service.js:47,91`.

### Inferences
- There was no selective targeting, priority channel, or unread semantics beyond a local counter (`unreadChatCount`, `src/App.tsx:103`) in any revision.

### Gaps
- No moderation policy, abuse reporting or content limits beyond length/type found.

---

## 4. Tests, release assurance and docs (intended vs actual)

### Takeaway
The **alarm was never tested** by any automated test. Local message logging is covered by one browser step; shared messaging is covered by an HTTP integration test (idempotent retry across server restart) and a two-profile Playwright test. Docs consistently disclaim dispatch and emergency delivery.

### Cited Findings
- `grep -i alarm tests/` → no hits; no test calls `startSosAlarm`/`playRadioChirp`.
- `tests/release-assurance-browser.cjs:29-35`: opens "Local message log", adds an entry containing a malicious payload, asserts it persists in snapshot and renders as literal text.
- `tests/field-workflow-browser.cjs:120`: asserts settings status shows "No emergency dispatch".
- `tests/shared-sessions.test.js:9` disabled-by-default test; `:14-113` two/three real HTTP clients: wrong enrollment key 403, cross-origin 403, one-use invite, participant can't invite (403) or create sectors/delete (403), duplicate command with different content 409, stale revision 409, message create then server restart and **retry returns identical receipt** (`:73-79`), location share/revoke/version rotation (`:85-105`), retention after `now+=8 days` (`:108`).
- `tests/shared-browser.cjs:50-59`: holds a background poll while sending "Synthetic browser message" and waits for it on the other profile (CA-R05/R07 regression, `057efbb`); `:38-42` offline toggling; `:9` aborts all non-origin requests.
- CI: PR #25 browser suite passed on attempt 2 "following a shared-location timeout on attempt 1" — `docs/integration-release-register.md:121` (a recorded flake in shared tests).
- CA-A07 assurance register item A07-09 asks for browser malicious-text regression including local message — `docs/CA-A07-release-assurance.md:21`; release statement "no real dispatch, live peer tracking, shared sessions…" — `:33`.
- CA-A04 release gate before any remote deployment: HTTPS/secure cookies, hosted transactional DB with migrations/backup, identity and abuse controls, consent/retention policy, access logging/privacy review, load/failure, mobile/accessibility, authorized synthetic exercise; "Do not use ephemeral Vercel filesystem" — `docs/CA-A04-shared-sessions.md:25`.
- CA-A06: "deliberate checked-sector and alarm actions"; "No shared acknowledgement or real team tracking is implemented in local mode"; handover export has "explicit no receipt or sharing" — `docs/CA-A06-field-workflow.md:6,11`. Handover JSON hard-codes `shared:false, acknowledged:false` — `src/App.tsx:171`.
- No human task timings or physical-device outcomes measured — `docs/CA-A06-field-workflow.md:14`; physical Android/iOS and human exercise remain open gates — `docs/integration-release-register.md:100`.
- README: "Local alerts and messages do not dispatch help." — `README.md:80`.
- `docs/CA-A09-services.md` / `CA-A09-source-governance.md` concern *official* warnings (MET MetAlerts CAP/RSS, Entur SIRI SX, NVE) as qualified external sources; "No live acquisition… Official alerts remain authoritative." — `src/components/ServicesPanel.tsx:37`, `docs/CA-A09-source-governance.md:36-51`. These are inbound official-alert directories, not a team alarm.

### Inferences
- "CA-R05/R07 shared-session reliability" concretely means one race fix (poll overwriting an action's newer snapshot / discarding it) plus its regression test; it is not a delivery-guarantee mechanism.

### Gaps
- No test of audio behaviour, autoplay blocking, background tabs, or mobile lock-screen.

---

## 5. Known bugs, limitations, security/privacy and reliability weaknesses

### Takeaway
Main weaknesses: alarm is local and foreground-only; no delivery/ack; pilot is loopback HTTP only, plaintext SQLite, no E2EE, global auth rate limit, polling; local storage unencrypted and single-tab. Session/invite codes are **not** guessable (256-bit tokens, UUID sessions) — that hypothesis is refuted.

### Cited Findings
- Audio: un-awaited `AudioContext.resume()` (`src/utils/audioAlert.ts:9-11`); errors swallowed to console (`:46-48`); `setInterval` siren will be throttled/suspended in background tabs and when the screen locks (browser behaviour; no Wake Lock/vibration/notification code exists — see §1). No volume/override of mute.
- Original 078014c deceptive UX: claimed transmission, MQTT connectivity, and dispatch that did not exist (§1) — removed in 55f87b9 with README "Not an emergency communications, dispatch, navigation or operational tracking service" — `README.md @ 55f87b9`; current `README.md:9`.
- Pilot transport: loopback HTTP only, "Loopback HTTP is not suitable for remote transport"; "Login/creation rate limits and resource caps are pilot constraints, not a distributed abuse defense"; "Retention cleanup occurs on requests; no independent deletion worker" (note: code also has a 60 s timer, `server/shared-service.js:152`) — `docs/CA-A04-shared-sessions.md:21`.
- Global auth limiter: one shared counter for all clients (`server/shared-service.js:53-54`) — any client can lock out all logins for a minute.
- No `Secure` cookie flag (`server/shared-service.js:52`); acceptable only on loopback.
- Data at rest: plaintext SQLite (with `secure_delete=ON`), passwords hashed, tokens/invites stored as SHA-256 digests — `server/shared-service.js:6-8,33,52,130`. No E2EE anywhere.
- Invites: 256-bit random base64url token, stored hashed, expires 1 h, one-use — `server/shared-service.js:6,126-131`; session IDs `randomUUID()` — `:121`.
- Local workspace: "Local storage is not encrypted or atomic across tabs; use one editing tab per identity." — `docs/CA-A04-shared-sessions.md:21`; A07-10 "localStorage check/write is not a cross-tab atomic compare-and-swap… Do not call log tamper-proof" — `docs/CA-A07-release-assurance.md:22`.
- Optional external tiles disclose viewport to provider — `docs/CA-A04-shared-sessions.md:21`.
- Shared CI flake (shared-location timeout) — `docs/integration-release-register.md:121`.
- Android: foreground service scaffold disabled, background location omitted, unbuilt — `src/data/androidProjectFiles.ts:738-743`.

### Inferences
- For Green Core's alarm requirements, the v1 web stack offers nothing for background delivery on mobile; a real alarm would need native push / platform notification channels, which v1 never attempted beyond scaffold text.

### Gaps
- No threat model document for messaging found; no penetration test.

---

## 6. Reusable knowledge vs reusable code (and licence)

### Takeaway
**Licence forbids code reuse without permission**: `LICENSE` is an "all rights reserved" first-party rights notice, explicitly *not* an open-source grant. In addition, the original code was AI-Studio-generated (078014c). Green Core should transfer **knowledge/patterns** only (re-implemented and verified), recording source revision `0f9c13a` and per-item fit/verification as its AGENTS.md requires.

### Cited Findings
- `LICENSE:1-9`: "Copyright … remains with their respective rights holders. All rights reserved. Public availability of this repository is not an open-source licence grant. No additional permission to reproduce, modify, redistribute, sublicense or commercially exploit first-party material is granted…". Commits authored by `RuishiNOR` (git log).
- Generator provenance: 078014c message "Setup project scaffolding… initial state management for markers, peers, and MQTT connectivity"; `.env.example @ 078014c` AI Studio Gemini template; `metadata.json @ 078014c` name "CivOp - Civilian Situational Awareness & COP".

**Transferable patterns (re-implement, don't copy):**
- Idempotent command envelope: client-generated `commandId` UUID + canonical-JSON digest receipt; same id + different content → 409; replay returns original receipt (verified across server restart) — `server/shared-service.js:63-69,94`; `tests/shared-sessions.test.js:73-79`. Directly applicable to alarm send/ack retries.
- Optimistic concurrency with `expectedRevision` and explicit conflict surfacing rather than silent overwrite — `:73`.
- Server-stamped `receivedAt` alongside client `observedAt` (clamped to ≤ now+60 s) to distinguish observation from receipt — `:17,85,90`.
- Location sharing as explicit one-shot consent with 60 s expiry and a rotating `location_version` so stale/queued shares after revocation are rejected — `:138-145`; tests `:85-105`.
- Single persisted pending command per actor with explicit "Retry same command" / "Discard" UX — `src/components/SharedWorkspace.tsx:88-98,115`.
- Poll/action priority: abort background reads when a deliberate action starts — `SharedWorkspace.tsx:72-86` (`6170f6e`).
- Honest wording pattern: every non-delivering action states "No one will be notified"/"no transmission"; handover envelopes carry explicit `shared:false, acknowledged:false` — `src/App.tsx:171,231`; `BroadcastChatSheet.tsx:146`.
- Confirmation before priority/alarm actions; separation of "test alarm" from real alarm.
- Role model coordinator/participant with server-side checks; one-use expiring hashed invites.
- Audio pattern idea (two-tone 880/587 Hz alternating siren, distinct emergency chirp) — trivial to re-derive; no need to copy code.
- 48dp gloved-touch quick-message chips; civilian (non-military) quick-message vocabulary.

**Anti-patterns / lessons:**
- Never simulate dispatch, ack or connectivity (078014c "HQ-COMMAND… RESCUE-4 dispatched", fake "MQTT SYNC").
- Web `setInterval`+Web Audio alarm is foreground-only; polling at 3 s is not alarm-grade.
- Public MQTT broker over plain TCP (078014c Android sample) is unacceptable.
- Global rate limiter enables cross-user lockout.

### Inferences
- Nothing in v1 is "reusable code" for Green Core under the licence and AGENTS.md rule unless the rights holder grants written permission; even then, the alarm code is too trivial and too limited to justify import.

### Gaps
- Green Core's AGENTS.md was not inspected here (outside this repository); its exact recording format is assumed from the assignment brief.
- Whether the rights holder (RuishiNOR) is the same party as Green Core's owner, which would change reuse permissions, is not determinable from the repo.
