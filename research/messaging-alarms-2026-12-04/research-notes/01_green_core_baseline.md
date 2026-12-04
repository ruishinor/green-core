# Green Core repository baseline for selective messaging, group messaging, alerts and personal assistance alarms

Scope: read-only inspection of `/home/claude/green-core` at commit `da1371b87308b7e791faa9967e770725341bfeb7` (main, 4 Dec 2026; branch `claude/project-thread-ltfkjb` identical), plus the owner's UX handbook copy at `/mnt/project-files/green-core-ux-handbook/`. All paths below are relative to the repo root unless stated. "L" = line number at this commit. No tests were executed: `reference-slice/node_modules` is absent and the sandbox has Node 22.23.5 while the project requires Node >= 24.11 (`reference-slice/package.json` `engines`). Status words follow the repo's own lifecycle (`docs/03-architecture/knowledge-authority.md`: research documented/verified; decisions proposed/accepted/superseded/rejected; implementation planned/implemented/validated/released/blocked/deferred).

**Headline:** messaging, group messaging, alerts/alarms, SOS or assistance requests, push or Notification-API delivery, presence, live location sharing and check-ins are **absent from code**. The roadmap lists only "WP-4.9 Assignment notifications" (**Deferred**) and "WP-4.2 Volunteer onboarding and check-ins" (**Open**, M4). "GC-A02 temporary location sharing" is an M5 conditional item. A design note states "No notification permission request or delivery is justified before the pilot feedback trigger." The shared, multi-user server exists only as a loopback-only reference server that refuses to start in production. The deployed product is a local-first personal PWA with no sign-in UI.

---

## Q1. Tech stack, runtime, build, hosting, backend, database: what is accepted and what is only proposed

### Takeaway
The working code is a TypeScript npm-workspaces monorepo under `reference-slice/`. It contains a React 19 + Vite 8 + MapLibre PWA, with local-first IndexedDB (Dexie) and a Workbox service worker. Vercel hosts it as static files. There is also a Hono + better-auth + PostgreSQL/PostGIS reference server, which is **not deployed and refuses production**. Only three architecture decisions are accepted: GC-ADR-003 (runtime guards and host-neutral headers), GC-ADR-004 (parted county map packages) and GC-ADR-001 (knowledge in Git). GC-ADR-001 states "Application stack remains undecided". The scope doc says the reference slice's "actual implementation, accepted decisions and qualification evidence govern continuation", but this "is not blanket approval of the research architecture".

### Cited Findings
- Monorepo: root `reference-slice/package.json` declares workspaces `packages/*` and `apps/*`, `"engines": {"node": ">=24.11"}`, and scripts `typecheck` (tsc on root plus web), `test` (`vitest run`), `build` (`npm run build -w @gc/web`), `e2e` (`playwright test`) and `migrate`. Dev dependencies: typescript 7.0.2, vitest 5.1.2, @playwright/test 1.65.1, fake-indexeddb 6.2.8, axe-core 4.14.1, @xmldom/xmldom. — `reference-slice/package.json`
- Web app `@gc/web`: react 19.3.1, react-dom, react-aria-components 1.22.1, maplibre-gl 6.20.0, pmtiles 4.5.0, @protomaps/basemaps 5.7.2, terra-draw 1.40.0 (+ maplibre adapter), dexie 4.4.7, proj4, @tmcw/togeojson, workbox-* 7.4.1. Dev dependencies: vite 8.4.0, vite-plugin-pwa 2.0.0, @vitejs/plugin-react. — `reference-slice/apps/web/package.json`
- PWA configuration: `VitePWA({ strategies: "injectManifest", srcDir: "src", filename: "sw.ts", registerType: "prompt", injectRegister: false, ... manifest: { name: "Green Core", lang: "nb", display: "standalone", theme_color: "#1f6f43", icons: [] } })`. — `reference-slice/apps/web/vite.config.ts` L28–31
- Server `@gc/server`: hono 4.13.23, @hono/node-server, pg 8.23.1, better-auth 1.7.29, zod 4.6.7. It runs TypeScript directly with `node src/main.ts` (no build step). — `reference-slice/apps/server/package.json`
- Shared domain package `@gc/domain` (zod schemas) and `@gc/sources` (MET/NVE CAP, DSB parsers). — `reference-slice/packages/domain/src/index.ts`, `reference-slice/packages/sources/src/index.ts`
- The server binds `hostname: "127.0.0.1"` (`apps/server/src/main.ts` L7). `config.ts` L19–20: `if (process.env.NODE_ENV === "production") { throw new Error("Green Core research server is not qualified for production"); }`.
- Database: PostgreSQL with PostGIS (`create extension if not exists postgis; pgcrypto`). README: "PostgreSQL 18 with PostGIS 3.6 (verified 18.6 + 3.6.2). PostgreSQL 16/17 ... not tested." — `apps/server/migrations/001_core.sql`; `reference-slice/README.md` "Requirements"
- Hosting: Vercel project `green-core-web`, alias `green-core-web.vercel.app`. The latest recorded owner-approved production is `dpl_8i72jbbgYjaS5AH2KPWv5Fi3jycA` for main `d04ba4b` (4 Dec 2026), with rollback `dpl_6h3hv9AvB4cosLQLmK7tCBNPt6x1`. — `docs/09-operations/README.md` §"Owner-approved production release — 4 December 2026" (L126–128). `vercel.json` has `"git": {"deploymentEnabled": false}`, so builds are explicit only. — `reference-slice/apps/web/vercel.json`
- "A Vercel web reference-slice deployment exists. This is not evidence of a qualified server, shared workspace or operational release." — `docs/09-operations/README.md` L3
- GC-ADR-003 (accepted 4 Dec 2026, reference slice) sets the following:
  - Server: validated numeric settings (`GC_MAX_BODY_BYTES` 8 MiB, DB timeouts), `/livez` and `/healthz` (503), SIGTERM handling, a 413 body limit, and API headers `nosniff`, `no-referrer`, `X-Frame-Options: DENY`, `CSP default-src 'none'`.
  - Push batches: at most 200 operations / 2 MiB.
  - Hosting: one host-neutral header policy, `apps/web/hosting-headers.json`, mirrored in `vercel.json`. Its Permissions-Policy `camera=(), microphone=(), geolocation=(self), payment=(), usb=()` has allowed geolocation "since 4 December 2026 for 'Din posisjon' in directions".
  - "Does not lift the server's production refusal or loopback binding." Full CSP with `connect-src` is deferred.
  — `docs/04-decisions/GC-ADR-003.md`
- GC-ADR-004 (accepted 4 Dec 2026): county map packages are published as 32 MiB SHA-256-verified parts, cached in Cache Storage, and range-sliced by the service worker. The owner chose Cloudflare R2, then postponed hosting it. The production catalogue is empty. — `docs/04-decisions/GC-ADR-004.md`
- GC-ADR-001: "Application stack remains undecided." — `docs/04-decisions/GC-ADR-001.md` (Consequences)
- AGENTS.md L13: "No stack choice is accepted merely because a scaffold or example uses it."
- Scope: "At the initial research stage no renderer, framework, database, host or synchronisation engine had been selected. The current reference slice implements a web client and isolated reference server; its actual implementation, accepted decisions and qualification evidence govern continuation. This is not blanket approval of the research architecture or operational deployment." — `docs/01-product/scope.md` §"Initial direction"
- Map sources: Kartverket online WMTS (default when online, since 4 Dec), an offline Protomaps PMTiles mainland overview, a Lillestrøm detail fixture, Esri World Imagery behind `VITE_ARCGIS_API_KEY`, and route planning from open data (GC-SRC-010). — `docs/10-roadmap/checkpoint.md` L3–13; `docs/05-sources/GC-SRC-0xx-*.md`
- CI workflows: `docs.yml` ("Documentation CI": application-check, engineering-check, docs; the required gate), `engineering-tools.yml`, `regional-runtime.yml`, `county-packages.yml`, `kartverket-probe.yml`, `production-readback.yml`, `reference-intake.yml`, `regional-acquisition.yml`, `server-restore-rehearsal.yml`. — `.github/workflows/`
- Branch protection: "Active ruleset 28481248 requires PRs, strict up-to-date docs check, thread resolution ... Application validation is not a required ruleset status; manually require actual successful application CI before app merges." — `docs/10-roadmap/checkpoint.md` §"Governance and acceptance"
- Secrets template, development only: `GC_APP_DATABASE_URL`, `GC_OWNER_DATABASE_URL` (two DB roles `gc_app` and `gc_owner`), `BETTER_AUTH_SECRET`, `GC_BASE_URL`, `GC_BOOTSTRAP_OWNER_EMAIL`, and `GC_ENABLE_FAULTS` ("NEVER set in production"). — `reference-slice/.env.example`

### Inferences
- A messaging or alarm feature needing a server, push or realtime delivery has **no accepted backend or host**. WP-2.1 "Shared server deployment" is Open (`docs/10-roadmap/product-milestones.md` L165). Any server-dependent design needs a new GC-ADR covering host, push service and data processing, plus owner approval (cost and privacy).
- Vercel serves only static files today. No serverless functions exist (no `api/` directory in `apps/web`), and the Hono server is not deployed anywhere.

### Gaps
- Whether production has been redeployed after `d04ba4b` (#155–#157 merged later) is not recorded in the files inspected. The checkpoint for those merges mentions no deployment.
- No accepted decision names a realtime transport (WebSocket/SSE), a push service (Web Push/VAPID), an email/SMS provider or a hosting region.

---

## Q2. Implementation state of the capability areas

### Takeaway
The **personal, local-only workspace is implemented and broadly tested** with emulated browsers. Physical-device and screen-reader acceptance has not been done. **Shared workspaces, identity, membership, roles, invites and sync exist only as a reference server plus client libraries.** They are tested by integration tests against PostgreSQL, but no UI uses them and they are not deployed. Contacts exist only as **device-only, free-text preparedness records**. There is **no notification, push, presence, location-sharing or messaging code**.

### Capability matrix (with evidence)

| Area | State | Evidence |
| --- | --- | --- |
| Local personal workspace | Implemented + tested (emulated); deployed | IndexedDB DB `green-core` via Dexie, schema v1–v5 (items, outbox, meta, recovery, drafts, templates): `apps/web/src/local-db.ts` L56–75. One fixed `PERSONAL_WORKSPACE_ID = "00000000-0000-4000-8000-000000000001"`: `packages/domain/src/index.ts` L102 |
| Exercise workspace (local, isolated) | Implemented candidate + tests | Separate DB `green-core-exercise-v1` and journal namespace, chosen by `?gc-workspace=exercise`, Web Lock `green-core:exercise-session-v1`: `apps/web/src/workspace-mode.ts`. Design: `docs/07-design/README.md` §"Isolated local exercise workspace" and §"Explicit exercise retention…". Tests: `e2e/exercise-workspace.spec.ts`, `tests/exercise-*.test.ts` |
| Shared workspaces | Reference only (server); **no client UI** | Server table `workspaces.kind in ('personal','shared','exercise')`: `migrations/001_core.sql`. App FAQ: "On this device. Your work is not shared automatically.": `apps/web/src/i18n.ts` L753; `planDisclosure: "Tasks on this device. Not shared with others."` (L676) |
| Local-first write path / outbox | Implemented | "Write path: every user change = (1) update local item, (2) append an op to the outbox": `apps/web/src/repo.ts` L5. Outbox entries `{opId, workspaceId, op, createdAt, attempts, lastError}`: `local-db.ts` |
| Sync (push/pull, idempotent ops, field-level conflicts) | Implemented in server + `sync-client.ts` library; integration-tested; **not wired into the App UI** | Server: `apps/server/src/sync.ts` ("Server-authoritative op log. One op = one transaction. opId is the idempotency key"; per-workspace advisory lock; conflicts table). Client: `apps/web/src/sync-client.ts` exports `syncOnce`, `pushBatch`, `listSyncRecovery`; imported only by `recovery-choice.ts`, not by `App.tsx` (App's imports, `App.tsx` L1–71, contain no sync, account or recovery-review module). Roadmap WP-2.5 "Partial": "User-visible chooser, authoritative recovery, per-operation errors, safe retry, multi-context mixed clients and local account isolation/erasure required" (`product-milestones.md` L170) |
| Conflict resolution / recovery | Partial | Terminal ledger `recovery` table (v3); `RecoveryReviewPanel.tsx` and `recovery-review.ts` exist but are not mounted in App; CRDTs rejected in archived research (see Q3). WP-3.7 Sync details Open; WP-3.5 Re-push after restore Open |
| Personal backup/archive and deleted-item recovery | Implemented + tested | `docs/09-operations/local-workspace-archive.md`; `e2e/archive.spec.ts`, `e2e/deleted-recovery.spec.ts` |
| Offline / service worker / PWA | Implemented | `apps/web/src/sw.ts` (51 lines): Workbox precache, navigation fallback, PMTiles range serving from Cache Storage, parted county packs; `registerType: "prompt"`; "Do not take over an older shell or trigger an implicit reload." **No `push`, `notificationclick`, `sync` or `periodicsync` handlers.** WP-1.2 "Partial" |
| Identity and authentication | Reference only, tested on server | better-auth email+password, `minPasswordLength: 12`, 30-day sessions, invite-only sign-up via `gc_has_invitation` and a bootstrap owner email: `apps/server/src/auth.ts`. WP-2.2 "Partial" (L166). Pilot checklist: "Identity verification and recovery, invitation expiry, revocation and device logout — Reference only": `docs/09-operations/closed-community-pilot.md` L36 |
| Membership, roles, invites | Reference only, tested | Roles `owner, coordinator, member, viewer` (`packages/domain` L147; SQL check). `canWrite`, `canManageMembers`. Invitations: email + role, 14-day expiry, unique case-insensitive (migration 005). Owner-only role change/removal (004). `membership_audit` trigger table storing "only membership transitions, never email, session tokens or item payloads" (006). Routes: `POST /api/workspaces`, `GET /api/workspaces`, `POST /api/workspaces/:ws/invitations`, `GET/PATCH/DELETE /api/workspaces/:ws/members[/:member]`, `GET /api/workspaces/:ws/membership-audit` (`apps/server/src/app.ts` L97–188). README: "No collaboration UI, ownership transfer, identity proof, real account use or operational release is authorized by this reference API." WP-2.3 "Partial" |
| Access control / private-shared boundary | Server: API checks + PostgreSQL RLS (`gc_is_member`, `gc_role`, policies on all tables); client: separate stores | RLS: `001_core.sql`, `002_membership_conflict_rls.sql`. "Workspace isolation enforced twice: API checks + PostgreSQL row-level security" (`reference-slice/README.md` table). Account-scoped IndexedDB namespace `AccountGreenCoreDB` with explicit erasure: `apps/web/src/account-db.ts` (README §"Account-scoped local cache foundation": "a storage and request-binding foundation, not an authenticated shared-workspace UI"). Server rejects `PERSONAL_PLANNING_FIELDS` in sync ops ("personal-only task planning"): `sync.ts` |
| Contacts / contact management | Implemented as **private, device-only, free text** | `PreparednessDB` (`green-core-preparedness-{mode}-v1`). Record `kind: "contact"` = `{id, label(1–100), method: string ≤160, note?, templateEligible?}`; total cap 200 records: `apps/web/src/preparedness.ts`. "Local-only, separate from map item storage, outbox, shared sync and ordinary archive." UI string: "Disse opplysningene inngår ikke i vanlig sikkerhetskopi, eksport eller deling. Kontaktpersoner vises aldri på kartet." (`i18n.ts` L75). O-6: "Contacts are typed in by hand." No typed phone/email fields; `tel:`/`mailto:` not implemented (grep found none) |
| Task "Who to contact" | Implemented (device-only links) | `TaskPrivateLinks = {taskId, placeId?, contactIds[]}` in `PreparednessDB.taskLinks`; template `contactRefs`: `preparedness.ts`, `local-db.ts` L35–43; O-4 in `docs/07-design/ui-contract.md` L22 |
| Map elements ("Markeringer") | Implemented + tested | `ItemKind = ["area","line","point","note","task","resource"]`, plus `Verification`, `SourceType`, `WorkStatus`, `Style`: `packages/domain/src/index.ts` L22–34. Terra-draw drawing, map card with Edit/Delete/Hide; UI label "Markeringer" in `i18n.ts` |
| Tasks and assignments | Personal tasks implemented; **shared assignment absent** | `workStatus` none/open/in_progress/done/cancelled; personal-only `relatedItemId, priority, dueAt, prerequisiteTaskIds, ...` (L63). Exercise-only synthetic assignments to fixed fictional roles `["teamA","teamB","coordination","support"]`: `exercise-planning-types.ts` L10–11. WP-4.1 "Partial … shared claim/assignee/review remain open"; no `assignee` field in the schema |
| Coordinator board | Local read-only count only | `CoordinationOverview.tsx` + `coordination-projection.ts`; design: "does not infer assignment, acknowledgement, attendance, availability or synchronization … The shared coordinator board remains gated on the account lifecycle and pilot qualification" (`docs/07-design/README.md` L285). WP-4.3 Candidate |
| Own location | One-shot, user-initiated only | `navigator.geolocation.getCurrentPosition(..., { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 })` for "Din posisjon" in directions: `apps/web/src/RoutePlanner.tsx` L71–77. No `watchPosition`, no storage or transmission of position. Copy: "Lagret posisjon, ikke en måling av hvor du er nå." (`i18n.ts` L152). Scope: "Avoid collecting sensitive person registries, medical data or continuous tracking initially" (`docs/01-product/scope.md`) |
| Location sharing | **Absent; deferred to M5** | "GC-A02 temporary location sharing: demonstrated pilot need and updated privacy analysis." (`product-milestones.md` L320) |
| Notifications (Notification API / push / badges / vibration) | **Absent** | grep for `Notification`, `PushManager`, `showNotification`, `setAppBadge`, `vibrate`, `BroadcastChannel`, `wakeLock` across `apps/web/src` returned nothing. In-app notices exist only as an ARIA announcer (`ui/announce.tsx`, C-10) and transient Undo/status notices |
| Server-side APIs | Reference only | Routes listed above plus `POST /api/workspaces/:ws/push`, `GET /pull`, `GET /conflicts`, `POST /export`, `GET /retention-review`, `GET /api/account/access`, `/api/auth/*`, `/livez`, `/healthz` (`app.ts` L39–321) |
| External warnings (MET/NVE CAP) | Parser library only, **not user-facing** | `packages/sources/src/index.ts`: `parseMetAlerts`, `parseCap`, `reconcileNotices` (Update/Cancel), `noticePhase` (cancelled/upcoming/in_effect/expired/unknown), `relation() → "overlaps_warning_area" | "outside_warning_area"`. No app imports `@gc/sources`. GC-SRC-002: "No warning data is user-facing." WP-2.4 "Open"; WP-3.3 "Partial" |
| Infrastructure abstractions | Minimal | `SyncDeps {baseUrl, fetch, headers}` injection (`sync-client.ts` L7). Host-neutral header manifest + `scripts/hosting-headers.mjs netlify|nginx`. `createPool` in `db.ts`. Source polling scaffolding `packages/sources/src/{poll-policy,source-scheduler,source-session,source-cache,snapshot-guard,source-state}.ts` with tests. No message bus, queue or notification abstraction |
| Mobile vs desktop | Implemented layout rules | O-2/D-10: phones get one bottom bar of five icon tabs; desktop gets top tabs (`ui/PerspectiveTabs.tsx`). Playwright profiles: desktop Chromium, mobile Chromium (Pixel), mobile WebKit (iPhone). Physical devices not tested (GC-Q07) |
| Security/privacy safeguards | Several, all scoped | No-store private responses, body limit, RLS, invite-only, audit without PII, separate private stores excluded from export/sync, exercise isolation, header policy, `geolocation=(self)` only, no clipboard reading. Pilot governance draft only (`closed-community-pilot.md`) |

### Cited Findings (additional)
- Perspectives: Map, List (Items), Plan, Overview (Brief), Resources. `useState<"map" | "list" | "plan" | "brief" | "library">` — `apps/web/src/App.tsx` L217; IA in `docs/07-design/ui-contract.md` and handbook Part 2.
- Glossary: "**Saved locally:** persisted on the current device, not necessarily shared. **Shared:** accepted by the server, not necessarily seen by other members." — `docs/11-glossary/README.md`
- M2 exit gate: "M1 accepted; qualified server/restore/identity/access/recovery/privacy, MET/NVE notices and pilot agreement" — `product-milestones.md` L296. M1 Personal workspace is "Partial".
- P3: "Shared operation remains separately gated by identity, access, recovery and actual privacy/physical-device qualification." — `product-milestones.md` L93–94
- Pilot notice draft: "Green Core is intended to help a small invited civilian group organise geographic information and activities. It is not an official emergency service, dispatch system or reliable substitute for contacting the relevant authorities." — `docs/09-operations/closed-community-pilot.md` L11
- Test inventory: 68 vitest files in `reference-slice/tests/`, 68 Playwright specs in `reference-slice/e2e/` (including `e2e/journeys/*`, `e2e/a11y/structure.spec.ts`), and Python repo tests in `tests/` (`check_docs.py` link/required-file check, `test_agent_tools.py`, `test_graph_csv.py`, `test_shelter_staging.py`). Server integration tests are `tests/server.test.ts` and `tests/server-runtime.test.ts` (they need PostgreSQL and `GC_TEST_ADMIN_URL` + `GC_ALLOW_TEST_DB_RESET=1`).
- Latest recorded local evidence (4 Dec): "desktop-chromium full suite 113 passed, 2 skipped, 1 failed (`journeys/drag-order.spec.ts:5`, fails identically on unchanged main)". Known pre-existing hosted failure: mobile-webkit `overlap-selection.spec.ts:5`, so the "Required docs gate therefore red on main". — `docs/10-roadmap/checkpoint.md` L13, L23

### Inferences
- Selective or group messaging would be the **first feature that needs people to exist** in the product: recipients, members, identities. Today the deployed product has none. The real dependency chain is WP-2.1 host → WP-2.2 identity → WP-2.3 membership → WP-2.5 sync UI → WP-2.7–2.9 privacy and erasure → M2 pilot gate.
- A *personal* (local-only) assistance-alarm feature could build on what exists: the private `PreparednessDB` contacts with free-text `method`, OS hand-off via `tel:`/`sms:`/`mailto:` (specified in handbook C-09 but not built), and one-shot geolocation. It would not need the server. Even so, it touches the privacy boundary and needs owner decisions on typed contact fields (handbook Part 5B, "needs an owner decision").
- The op-log design (`ops`, `items`, field-level conflicts, `PERSONAL_PLANNING_FIELDS` rejection) is item-centric. Messages would be a new record type and a new server table/policy. Reusing `items` would put messages under item semantics (versioning, conflicts, exports, GeoJSON), which is probably wrong for chat.

### Gaps
- The server tests were not run, and their current pass state at `da1371b` was not checked.
- No measurement exists of how many real devices have installed the PWA. This matters for iOS Web Push, which works only for Home-Screen-installed PWAs. The manifest has `icons: []`, which may affect installability.

---

## Q3. Every existing mention of messaging, chat, alerts, alarms, warnings, varsel, push, notification, assistance, SOS, help request, emergency, 112/113, CAP, check-in, with exact wording and status

### Takeaway
Canonical docs mention notifications only as **deferred** (WP-4.9) or **not justified yet** (design README). Check-ins are **Open/M4**, location sharing is **M5 conditional**, and "Incident response, contact, notification and escalation" is outstanding in the pilot governance list. Official warnings (MET/NVE CAP) exist as parser code with strict "overlap ≠ impact" semantics and are not user-facing. The archived Perplexity research (historical, **not accepted**) contains the most specific prior design thinking. It explicitly rejects a "Send help to this point" button and live tracking, proposes check-ins "Jeg er OK / Jeg trenger hjelp / Ikke hjemme" expiring after 24 h, proposes a permanent "Ring 112/110/113" entry, and says no push for iOS in the web-only phase.

### Cited Findings: canonical docs (authoritative)
- **WP-4.9 Assignment notifications | M4 | — | Deferred | "Opt-in only after pilot feedback, delivery/permission and platform qualification."** — `docs/10-roadmap/product-milestones.md` L197
- **WP-4.2 Volunteer onboarding and check-ins | M4 | GC-R26 | Open | "Guest link/QR, own-item permissions, coarse optional presence, expiry and pause; privacy and pilot authorization first."** — `product-milestones.md` L190
- **WP-4.3 Coordinator board | M4 | Candidate | "Local scoped task-status overview #114 candidate; shared read-mostly offline-capable board remains open; no implied official authority."** — L191
- **WP-4.5 Handover and acknowledgement | Partial | "… Attributed raster map, shared acknowledgement and device/print qualification remain."** — L193
- **WP-2.4 Official MET and NVE warnings | P4/M2 | Open | "Qualified poller (WP-3.1), source issuer/validity/link, visible extent and relation wording, freshness/unavailable states; synthetic parser evidence is not live layer acceptance."** — L168. WP-3.1 Source polling Open; WP-3.3 "MET CAP and NVE RSS fixtures" Partial; WP-3.4 Landslide/avalanche Open; WP-3.11 Service disruption Open; WP-3.12 Transport disruptions conditional.
- **WP-3.8 Recovery rehearsal | Open | "Restore, re-push and member communication in pilot"** — L183
- **M5 conditions: "GC-A01 native shell: demonstrated storage/background limitation." "GC-A02 temporary location sharing: demonstrated pilot need and updated privacy analysis." "GC-A03 track recording …" "GC-A05 Meshtastic/TAK bridge: repeated disconnected need and qualified isolation/licence." "GC-A06 institutional interoperability: named organization and defined exchange."** — L318–327. Archive register: "GC-A01, Native app shell (Capacitor) for background location, push and Bluetooth, M5, Deferred".
- Design README (WP-4.3/4.6 candidate): **"Named stops require a separately defined identity and portable representation. No notification permission request or delivery is justified before the pilot feedback trigger."** — `docs/07-design/README.md` L289
- Design README (preparedness places): **"No person registry, contact permission, phone/address lookup or automated contact is introduced. A dedicated preparedness-friend contact workflow requires an agreed privacy and retention policy before collecting third-party data."** — `docs/07-design/README.md` L341–343
- Design README (templates): "Household places, checklist grouping, trusted contacts, exercise workspace isolation and pilot acceptance remain outstanding." — L281
- WP-4.7 Household preparedness: "Third-party contact collection and retention require privacy decision; validation open." — `product-milestones.md` L195
- Pilot governance (draft, not accepted): **"Incident response, contact, notification and escalation | Owner approval and rehearsal outstanding"**; "Report access mistakes, lost devices, wrong assignments and inaccurate information promptly through an approved channel."; "No sensitive person registries or real emergency dispatch."; "Do not enter medical details, identity documents, sensitive information about other people or continuous location histories."; "Treat external warnings and maps as contextual information, not a confirmed impact or safety guarantee." — `docs/09-operations/closed-community-pilot.md` L11–41
- Scope: "Capabilities may support independent civilian assistance and preparedness without assuming official authority or access to restricted systems. Avoid collecting sensitive person registries, medical data or continuous tracking initially." "Deferred pending evidence: native/mesh, continuous tracking, automated safety determinations, institutional integrations, complex command structures. A warning intersection is relevance, not verified physical impact or safety." — `docs/01-product/scope.md`
- Glossary: "**Warning:** published advisory; spatial overlap does not establish actual impact." "**Observation:** reported information, not necessarily independently corroborated." — `docs/11-glossary/README.md`
- AGENTS.md L14: "Preserve map-first accessibility, information provenance, explicit private/shared boundaries and recoverability. Do not conflate warning geometry with verified impact."
- P4 roadmap: "Distinguish source extent, affected geometry, report freshness and user-authored observations. Accept: source/date/status visible, stale/unavailable not reported as normal, no silent import or transmission of authored workspace data, no inference that a warning proves impact. Offline last-known information remains explicitly dated. Do not enable unqualified feeds." — `product-milestones.md` L96–105; also L200–211.
- GC-SRC-002 MetAlerts: "a human in authority must read, understand and accept the legally binding terms; that cannot be delegated to an AI. Browser/mobile applications should use a controlled caching backend rather than directly contacting the API." "Prefer the documented RSS plus immutable CAP messages for a future qualified integration" "No warning data is user-facing." "No polling interval, publication, impact claim or operational acceptance is established." — `docs/05-sources/GC-SRC-002-metalerts.md`
- GC-SRC-003 NVE flood CAP: fixture with "CAP 1.2, Actual/Public Alert and two information blocks"; the adapter "reads the retained polygonal CAP subset". — `docs/05-sources/GC-SRC-003-nve-flood-cap.md`
- Sources README: "Invalid XML, declarations that define entities, malformed coordinate tokens and unsupported message types are refused … This is input-boundary validation for the existing fixtures, not CAP schema…" — `docs/05-sources/README.md` L49
- GC-SRC-007 manual directory lists Varsom ("Official natural hazard warnings") and municipal "meldinger fra vaktsentralen" links only (manual navigation). — `docs/05-sources/GC-SRC-007-manual-contextual-directory.md` L9, L14
- Poll contract guard: "… restart-persistent retry floor, operator notification or qualified live …" listed as not established. — `docs/05-sources/poll-contract-guard.md` L27
- Code-level: `ExtentSemantics = "provider_defined_warning_area" | "administrative" | "observed" | "reported" | "inferred"`; `relation()` returns `"overlaps_warning_area" | "outside_warning_area"` — `packages/sources/src/index.ts` L10, L205–206. Test fixtures `tests/fixtures/synthetic_cap_update.xml`, `synthetic_cap_cancel.xml`, `metalerts_current.json`, `nve_flood_cap_item.xml`.
- In-app text: `officialSources: "Offisielle kilder", sourcesNotFetched: "Åpne lenkene for å se gjeldende varsler."` — `apps/web/src/i18n.ts` L223. About text (owner-supplied, GC-UX-214–215): "See what is happening, organize and share information, plan together and coordinate activities. Be better prepared." — `i18n.ts` (`aboutDescription`). This aspiration says "share information", but sharing is not implemented.
- UX handbook C-09 / Part 5B: "Rules: user-initiated only; never read the clipboard; **never initiate a call, message or share automatically**; `tel:`/`mailto:` hand off to the OS which asks the user; Web Share only on supported platforms from a user gesture" and "Native actions: phone numbers render as `tel:` links and emails as `mailto:` links (no automatic dialling or sending; the OS asks). Web Share (`navigator.share`) is offered as 'Share…' only when `navigator.canShare?.({ text })` is true and only from a user gesture; it hands text to the OS share sheet and Green Core transmits nothing itself." — `research/ux-handbook-2026-12-03/05-resources-testing-programme-process.md` L45; `02-ia-and-design-system.md` §C-09 (L381–385). Status: handbook rules D-01..D-14 were adopted, but C-09 native actions are **not implemented** (no `tel:`/`mailto:` in code).
- UX handbook: "**Contact fields (later, needs an owner decision):** typed phone/email fields enable `tel:`/`mailto:` links and validation. Today `method` is free text; render it as a link only when it parses unambiguously as a phone number or email." — `05-resources-testing-programme-process.md` §"Resource library" Target. WP-X1 "Categories, typed contacts, multiple workspaces, community templates" class **DE (deferred)**, "Demonstrated need" — `registers/work-packages.json`.
- Checkpoint, Workspace ownership (GC-UX-211–213): "No automatic sharing, clipboard reading, provider request or new contact storage … richer typed phone/email fields, persistent address association and deliberate private contact export remain separate decisions." — `docs/10-roadmap/checkpoint.md` L50–52
- Root README: "An agent working on polygon opacity should not need to process the entire research programme concerning emergency management, collaboration, external warnings and infrastructure dependencies." — `README.md` L67

### Cited Findings: archived research (historical; "not canonical accepted instructions", `docs/06-handbook/README.md`)
- "| 'Send help to this point' button | Implies a response capability nobody guarantees | 'Jeg kan hjelpe' offers on a task; the persistent note 'Ring 112/110/113 ved fare' |" and "| Live tracking of members | Privacy risk; implies supervision; batteries | Voluntary check-ins with a chosen named area (M4) |" and "| Automatic 'affected households' counts from overlaps | A warning area is not an impact (Volume 03 S-5) | 'N objekter i varselområdet', worded as geometry |" — `research-archive/perplexity-2026-12-01/handbook/08-collaboration-and-coordination.md` L13–16
- "### 5.2 Check-ins — 'Jeg er OK' / 'Jeg trenger hjelp' / 'Ikke hjemme', optionally with a chosen named area, never a GPS fix by default … Check-ins expire after 24 hours (`validUntil`) … Who can see them: workspace members only. Coordinators see a summary ('12 av 30 har sjekket inn'). Consider letting each member hide their check-in from viewers" — same file, L79–81 (labelled "M4 design, not built")
- Proposed task lifecycle: "open ──'Jeg tar den'──▶ in_progress (assignee = me) ──'Ferdig'──▶ done … 'Gi fra meg' … coordinator 'Gjenåpne' … 'Avlys'"; "Assignment needs an `assignee` field (not in the schema yet …)"; "Two people pressing 'Jeg tar den' offline is an ordinary conflict on `assignee`. The second sees 'Allerede tatt av Anna'." — same file §5.1
- Pilot guidance: "4. That Green Core is not an emergency channel, and how members reach 112/110/113 and the municipality." — same file L98
- CRDTs rejected: "a *visible* conflict on a safety-relevant field ('Vei stengt' vs 'Vei åpen') is better than an automatic merge nobody noticed … CRDTs remain a good fit for the free-text note body if real-time co-writing is ever wanted (M5, conditional)." — same file
- "| An official warning channel | … | Official content is shown as a **read-only mirror** with its source, issue time and a link to the original. Green Core never rewrites or re-issues a warning |" and "| An emergency service or dispatcher | Emergencies go to 112/110/113 | A permanent 'Ring 112/110/113 i nødsituasjoner' entry. No feature implies Green Core will alert authorities |" — `research-archive/.../handbook/01-product-specification.md` L16–17
- "No push notifications in the web-only phase for iOS unless the app is installed to the Home Screen [D]; the M4 design uses in-app 'since you last looked' first." — same file L154
- Threat model: "T-4 | Hostile member (stalker, abusive partner) inside the group | … | No live location; check-ins coarse and expiring; owners can remove members …" and "Check-ins (M4) | Yes, potentially location | Server + devices | Coarse, chosen place; expire after 24 h" — `research-archive/.../handbook/10-security-privacy-licensing-validation.md` L14, L34. Also: "The worst outcomes … are an ex-partner in the group, a screenshot shared in the wrong chat, or a careless feature that quietly sends locations somewhere."
- Meshtastic: "**M5 conditional** … Web Bluetooth is not available on iOS … message size is tiny, so only short text/points fit" — `.../09-external-awareness-and-integrations.md` L61
- Requirements matrix: "GC-R26, Volunteer coordination: join an activity by link/QR as a guest; pause presence, M4, Design"; "GC-R28, Handover and summaries: brief (what/so what/next), acknowledgement, M4, Design"; "GC-R11 … Partial (parsers tested; no UI)"; "GC-R12, Know whether my items overlap a warning area, worded as 'overlaps provider-defined warning area'". — `research-archive/perplexity-2026-12-01/registers/requirements-traceability-matrix.csv`

### Inferences
- No document mentions "selective messaging", "group messaging", "chat", "SOS", "alarm" or "personal assistance alarm" as a product requirement. These are **new scope**, so under AGENTS.md ("Ask the owner only for consequential scope, governance, legal, cost, privacy or irreversible changes") they need explicit owner direction and a new decision record.
- The nearest canonical anchors are WP-4.2 (check-ins, presence), WP-4.9 (assignment notifications, deferred), WP-4.5 (acknowledgement), GC-A01/GC-A02 (M5) and the pilot "Incident response, contact, notification and escalation" row. A handbook should map new work to these IDs and not invent a parallel backlog ("Do not create another competing backlog", `product-milestones.md` L23).
- The archived "Jeg trenger hjelp" check-in is the closest prior concept to a personal assistance alarm. The archive frames it as **coarse, expiring, members-only, never GPS by default** and pairs it with a standing "Ring 112/110/113" statement, so it is not a dispatch channel.

### Gaps
- No canonical record of an owner decision on any 112/113 wording in the shipped app. grep found no "112" or "nød" emergency string in `i18n.ts`.
- No source record (GC-SRC) for Nødvarsel/cell broadcast, the DSB public warning system, or any SMS or push provider.

---

## Q4. Product-language and UX rules any new feature must respect

### Takeaway
There are binding owner rules dated 2 Dec 2026 (AGENTS.md L58, L61) and 3 Dec 2026 (O-1..O-7 plus adopted D-01..D-14, N-1..N-7, `docs/07-design/ui-contract.md`). There is a 4 Dec declutter pass and a terminology register. Key constraints: plain everyday Norwegian/English, no audit or clinical wording, remove redundant text rather than rephrasing it, explanations go behind an (i) tooltip, keep privacy, irreversible-action, failure and recovery warnings visible, "uten nett" never "offline" in Norwegian, use `Markeringer` for authored map layers, never invent sources/dates/signatures, and never conflate warning geometry with impact.

### Cited Findings
- AGENTS.md L58 (owner clarification, 2 Dec 2026), verbatim excerpts:
  - "**remove** redundant or patronizing UI text; do not rephrase it. Default surfaces contain concrete content, actions, actual states and necessary warnings only."
  - "Optional explanatory copy is short, hidden by default, available by pointer hover, keyboard focus and click/touch on a contextual information control. Do not narrate what users can infer from the interface."
  - "Use `Markeringer` for authored map layers and specific names for points, lines, areas, notes and tasks."
  - "No generic credibility/uncertainty/verification narration in ordinary workspaces; retain real source, time, and confirmation metadata in explicit details and actual briefings."
  - "present actual sources as author/organization and year (APA 7; n.d./u.å. if unknown), with a working source link. Never invent a source, date, or team signature."
  - "Team member signatures, when actually implemented and authorized, belong to the relevant task. Do not add synthetic attribution to personal records."
  - "Preserve privacy, irreversible-action, actual failure and recovery warnings, and necessary instructions during active drawing."
- AGENTS.md L61 (owner decision, 2 Dec 2026): "clinical, audit/evidence-referencing and documentation-style wording is not acceptable in the ordinary user-facing application, in any supported language. Write for the person's immediate task in familiar Norwegian or English. Explain unavoidable technical terms in context; do not hide safety, uncertainty, privacy, storage, sharing, or recovery limits."
- AGENTS.md: "Copy, wording, spelling and editorial style checks are advisory, never merge blockers. Functional correctness, accessibility, accurate data and permissions remain real requirements."
- AGENTS.md L34–39: "Keep AI assistance in development by default … No autonomous runtime, external model transmission or deployment without a separately qualified environment and explicit release policy." "If AI-generated operational planning is ever separately authorized, require a human-approved printable fallback chart … This is not authorization to provide operational AI or real resource data." Engineering register: "GC-E09 Runtime | GC-Q06 deferred; no unqualified autonomous host or operational AI" (`product-milestones.md` L275).
- UI contract decisions (3 Dec 2026), `docs/07-design/ui-contract.md`:
  - D-01 "Ordinary forms commit only on Save. Drafts are journalled locally for recovery … Direct manipulation … commits at once with Undo."
  - D-02 "Save feedback is inline and announced, never a blocking dialog. Failures stay visible with Retry."
  - D-12 ordinary editor fields; D-13 "Each change ships a journey test that would have caught the defect, and screenshots at 390 and 1280 px."; D-14 "WCAG 2.2 AA".
  - N-1..N-7 navigation rules, including "N-6 Nothing can be dismissed while a write is pending."
  - O-2 phone bottom bar with five icon tabs; O-4 templates and contacts via device-only toggles; O-6 "Contacts are typed in by hand. An address uses address search or a free-text label."
- 4 Dec declutter pass: "Close is a small square × in the top-right corner"; "Explanations go in the (i) tooltip. Visible text is one or two short sentences at most; privacy and irreversible-action warnings stay visible in short form."; "Irreversible deletes are one button followed by a confirmation with Slett / Avbryt."; "The task status notice stays 5 seconds (deletion Undo keeps 10 s)"; "Sections have a subdued heading band". — `ui-contract.md` L93–114
- Words: "Use the terminology register … Task status is always Ikke gjort / Gjort / Avbrutt / Påbegynt … Norwegian text says 'uten nett', never 'offline'." — `ui-contract.md` L116–120
- Checks for every UI change: name affected journeys J-1..J-10; run unit, journey and `e2e/a11y/structure.spec.ts`; review at 390 and 1280 px in light/dark and with keyboard; "Device, screen-reader and usability sessions need people. Prepare them; never report them as done unless a person ran them." — `ui-contract.md` L122–130
- Notices (C-10): "success notices may auto-hide after 10 s but pause while hovered or focused; notices with an action (Undo) stay ≥ 10 s; errors never auto-hide. Notices never move focus." One polite and one assertive live region. — handbook `02-ia-and-design-system.md` §C-10; implemented as `apps/web/src/ui/announce.tsx` ("Persistent announcer … notices never move focus", ui-contract C-10)
- Design principles: "Create privately, disclose deliberately. Show provenance and uncertainty without clutter." "Primary actions are blue, not green." "Use arbeidsområde for Norwegian workspace". — `docs/07-design/README.md` L9–15
- Terminology register (`registers/terminology.csv`, identical in repo and `/mnt/project-files`). Relevant rows (nb approved / en / rejected):
  - arbeidsområde / workspace / ~~arbeidsflate~~
  - elementer / items / ~~objekter~~
  - **Kontakt / Contact / ~~Kontaktperson~~**
  - Sted / Location / ~~Posisjon, Koordinater~~
  - meg / me / ~~lokal bruker~~
  - Endret av / Changed by
  - Sist endret / Last changed
  - Ressurser / Resources / ~~Bibliotek~~
  - Beredskapssted / Preparedness place
  - Øvingsområde / Exercise workspace
  - uten nett / offline; på nett / online
  - Lagre / Save / ~~Bekreft~~
  - Forkast endringer / Discard changes
  - Fortsett å redigere / Keep editing
  - Nyttige kilder / Useful sources (keep "Offisielle kilder" in Settings › About)
  - Last ned / Download
  - Slettede elementer / Deleted items / ~~Papirkurv~~
  - Mal / Template
  - Vis i kartet / Show on map
  - Velg i kartet / Pick on map
  
  **No entries exist for message, chat, alert, alarm, notification, varsel, member, invite or share.**
- "Velg på kartet" appears in the 4 Dec code and checkpoint (L7 "'Din posisjon', hovedfokus and 'Velg på kartet' shortcuts") while the register says "Velg i kartet". Commit `941a52f` is titled "Use hovedfokus and Velg på kartet". The latest owner usage appears to differ from the register.
- Existing UI copy for private data: "Disse opplysningene inngår ikke i vanlig sikkerhetskopi, eksport eller deling. Kontaktpersoner vises aldri på kartet." (`i18n.ts` L75). The handbook-proposed private-group label is "Only on this device. Not included in exports." UI section names: "Ting og steder" and "Private steder og kontakter" (with lock) — `ui-contract.md` L77, L113.
- Edit attribution: "Ordinary local edit metadata uses Me/Meg with minute timestamp … ReferenceName is optional local item content, never an authorization credential" (`checkpoint.md` L46–48). Handbook: "In shared workspaces (future), 'Changed by' shows the member's display name from the account, never the free-text reference." (`05-resources…md` §Names)
- Release policy and quota hold: "Routine commit, docs edit or test fix | GitHub CI only; no requested deployment"; "Provider quota or billing restriction | Stop deployment requests …". Hold: "The preceding session observed Vercel HTTP 402, `api-deployments-free-per-day` … No billing changes, alternate accounts, repeated preview requests or quota bypass." "Do not enable a server, operational sharing or a new data source as part of a web-only release. Do not claim operational readiness from a successful provider build." — `docs/09-operations/release-policy.md`
- AGENTS.md L53: "Production requires a validated significant change, milestone or explicit release approval; ask before routine promotion. Respect any active provider quota hold even when a generic task says to deploy."

### Inferences
- Alarm and alert UI copy is in direct tension with "remove redundant text" and the plain-language rules. Safety limits ("not an emergency service; call 112/113") fall under "do not hide safety … limits", so they must stay visible in short form, with detail behind (i).
- New terms (melding/message, varsel/alert, alarm, hjelp, mottakere/recipients, gruppe/group) must be added to the terminology register with approved and rejected variants. There is a clash risk: "varsel" already means official MET/NVE warnings in this product's language ("Åpne lenkene for å se gjeldende varsler", "varselområdet"). Reusing "varsel" for user-to-user alerts would conflate community alerts with official warnings, which the docs repeatedly warn against.

### Gaps
- No owner decision exists on alarm or notification sounds, vibration, Do-Not-Disturb, or how urgent notices relate to C-10 (the assertive region exists for urgent announcements).

---

## Q5. Engineering conventions: work packages, decision format, test families, preflight, skills, docs organisation

### Takeaway
New work is traced to the existing WP IDs in `docs/10-roadmap/product-milestones.md` (single canonical backlog). Decisions are `docs/04-decisions/GC-ADR-NNN.md` (next free: **GC-ADR-005**). Sources are `docs/05-sources/GC-SRC-NNN-<slug>.md` (next free: **GC-SRC-012**). Original research is preserved separately (`research/<topic>-YYYY-MM-DD/` or `research-archive/`). Recipes go in `docs/06-handbook/` but only when runnable and linked to real code. A new research report fits `research/` (as the UX handbook was placed) with a short intake note in `docs/02-research/`.

### Cited Findings
- Decision record format, using GC-ADR-003/004 as templates:
  - Title `# GC-ADR-NNN — <title>`
  - `Status: accepted for … (date)`, with extends/supersedes noted
  - Sections `## Context`, `## Decision`, `## Alternatives` (or "Alternatives considered"), `## Consequences` (including evidence: test files)
  
  AGENTS.md: "Record accepted decisions with stable IDs, rationale, alternatives and supersession; preserve original research separately. Never invent evidence or silently treat proposals as accepted." Existing IDs: GC-ADR-001 Canonical knowledge in Git; GC-ADR-002 Portable engineering execution layer; GC-ADR-003 Runtime guards and host-neutral web hosting; GC-ADR-004 County detail map packages delivered in verified parts. All are accepted, and none is superseded or rejected.
- Other stable ID families:
  - WP-x.y (delivery); P0–P4 (priority lenses); M0–M5 (milestones)
  - GC-R (requirements, archived matrix); GC-A01..A06 (M5 conditions)
  - GC-Q01..Q14 (qualification register); GC-E01..E09 (engineering)
  - GC-UX-nnn (UX findings: 1xx/2xx coordinated milestone, 3xx handbook); UX-01..18 (mobile audit)
  - O-1..O-7, D-01..D-14, N-1..N-7, C-01..C-17 (UI contract/handbook); J-1..J-10 (journeys)
  - Handbook WP letters WP-A1…WP-X1 (`registers/work-packages.json`, classes IB/CR/IC/DM/GS/RD/DV/DE)
  - GC-SRC-NNN (sources)
- Handbook per-package procedure: "Read files and handbook part; check open PRs → Write journey test first → Implement with inventory components → Run unit, journey, structure tests on three projects → Review screenshots 390/1280 light/dark → Record base/head SHA, commands, outcomes, screenshots, limits". — `registers/work-packages.json` `per_package_procedure`
- Knowledge authority: product scope, accepted decisions and handbook live in "Git-tracked docs on main"; "Research originals and source evidence | Controlled research archive and registered references"; "Secrets, real member and operational information | Separately governed storage, not Git or agent prompts". — `docs/03-architecture/knowledge-authority.md`
- Research intake rule: "For each finding record ID, source link, access date, source version, finding, evidence confidence, applicability confidence, limitations, alternatives and disposition. Mark documentary verification separately from execution. A research recommendation does not establish an accepted architecture." — `docs/02-research/README.md`. Existing files: `docs/02-research/intake-2026-12-01.md`, `cross-project-transfer.md`.
- Handbook folder: "ELI18 development handbook. Planned volumes: … collaboration; external awareness; security/licensing/validation …". "Each recipe should explain what, why, prerequisites, exact versioned resources, steps, files, expected outcomes, mistakes, failure recovery, tests and evidence. Distinguish runnable verified examples from untested examples … Do not generate speculative volumes merely to populate this folder." Existing file: `docs/06-handbook/disposable-validation.md`. — `docs/06-handbook/README.md`
- Precedent for a large research handbook: `research/ux-handbook-2026-12-03/` (01–05 parts + `registers/*.csv|json`), with the README saying "Original research, preserved unchanged … evidence and direction, not runtime evidence. The canonical, implementable subset is the UI contract". The canonical subset was distilled into `docs/07-design/ui-contract.md`. Another precedent: `research/agent-skills-audit.md`.
- `tests/check_docs.py` requires `README.md`, `AGENTS.md`, `docs/index.md`, `docs/01-product/scope.md`, `docs/03-architecture/knowledge-authority.md`, `docs/04-decisions/GC-ADR-001.md`, `docs/10-roadmap/checkpoint.md`. It checks relative Markdown links in `docs/**`, `agents/**`, `data/graph_memory/**` and `research/agent-skills-audit.md`. A broken link in a new docs file fails the required docs gate. Spelling and markdownlint are advisory (`cspell.json`, `.markdownlint-cli2.jsonc`).
- Candidate preflight (`agents/playbooks/candidate-preflight.md`):
  1. Establish repo, base and status.
  2. Classify the change (docs, UI copy, domain, generated asset, persistence, offline, dependency, deployment).
  3. "Trace canonical input to generator, schema, identity, asset, manifest, consumers, cache and tests".
  4. Run checks or record what was not run.
  5. Record the candidate and stage explicitly.
  6. On red, classify the first failure; "After two avoidable failures in the same family, stop one-at-a-time patches".
  7. Reconcile remote writes.
  
  Evidence goes in `agents/templates/candidate-evidence.md`.
- Five entry points: Resume, Investigate, Implement, Verify, Ship. Twelve skills in `agents/skills/*/SKILL.md`: grill-mission, setup-green-core, diagnose-bug, implement-feature, review-checklist, create-test, resume-project, qualify-source, verify-ui, code-walk, domain-modeling, investigate. 22 playbooks in `agents/playbooks/` (feature, prototype, shipping, candidate-preflight, multi-phase-plan, …). — `agents/README.md`
- Context levels: "Level 0: standing rules; Level 1: current checkpoint, live refs, open PRs and exact-revision validation; Level 2: relevant requirements, glossary, source records and accepted decisions; Level 3: affected code, tests and artifacts; Level 4: historical research only as needed." — AGENTS.md
- Test families:
  - vitest unit/integration: `reference-slice/tests/*.test.ts`, 68 files, with `fake-indexeddb`. Server tests need a disposable PostgreSQL.
  - Playwright browser: `reference-slice/e2e/*.spec.ts`, `e2e/journeys/*.spec.ts`, `e2e/a11y/structure.spec.ts`; three projects (desktop Chromium, mobile Chromium, mobile WebKit) in `playwright.config.ts`.
  - Python repo tests: `tests/*.py`.
  - Component probes: `scripts/intake-probes.cjs`.
  - Synthetic fixtures: `reference-slice/tests/fixtures/` (README).
- Schema evolution convention: "Every schema change is a new version with an upgrade function; never edit a released version block." (`local-db.ts` L1–2). Server migrations are append-only numbered SQL (`001_…` to `006_…`), with "Preserve the original migration" comments (002). Archive format versioning: personal archive v1..v9 ("archive @9", checkpoint L25), exercise archive `green-core/exercise-local@1`.
- Checkpointing: chronological dated sections at the top of `docs/10-roadmap/checkpoint.md` with owner quote and time (Oslo), what changed, tests and evidence, and limits.

### Inferences
- Suggested placement for the new work, following precedent:
  - Original research report → `research/messaging-alarms-YYYY-MM-DD/` (parts + registers), linked from `docs/02-research/` with an intake note.
  - Accepted architecture → `docs/04-decisions/GC-ADR-005.md` (and onward).
  - Any external provider (Web Push service, SMS gateway, Nødvarsel) → `docs/05-sources/GC-SRC-012-<slug>.md`, or a dependency qualification record.
  - Runnable implementation recipe → `docs/06-handbook/<topic>.md`, only after code exists.
  - UI rules → amend `docs/07-design/ui-contract.md`.
  - WP rows → `product-milestones.md`, extending WP-4.2/4.9 or adding new IDs.
  - Pilot governance → `docs/09-operations/closed-community-pilot.md`.
- Because `check_docs.py` scans only `research/agent-skills-audit.md` under `research/`, links inside a new `research/` folder are not link-checked. Links from `docs/` into it are checked.

### Gaps
- No documented file-naming convention for `docs/06-handbook/` beyond `disposable-validation.md` (kebab-case). The 14 planned volume titles have no numbered filenames assigned.

---

## Q6. Components to retain, extend or refactor; constraints

### Takeaway
To retain: the local-first outbox and op model, the private/shared store separation (`PreparednessDB` vs `GreenCoreDB`), the RLS + API double check, the invite-only auth, the membership audit, the account-scoped IndexedDB, the C-10 announcer, the prompt-type service worker, and the host-neutral header policy. To extend: the domain `Role`/`canWrite`, server migrations (append-only), `hosting-headers.json` (Permissions-Policy and any `connect-src`), `sw.ts` (push/notificationclick if ever approved), and the preparedness contact schema (typed fields need an owner decision). Constraints: no real member data or secrets in Git/CI/agents; synthetic fixtures only; loopback-only server; no deployment without explicit approval; respect the Vercel free-tier quota hold; the M1 personal workspace gate comes before shared features.

### Cited Findings
- AGENTS.md L17–18: "Do not commit credentials, local environment files, real member/operational data or unqualified large datasets. Use synthetic fixtures, least privilege and explicit access boundaries." "Do not deploy a documentation scaffold."
- Pilot: "No actual member data may enter the development repository, CI, agent context or test fixtures." — `closed-community-pilot.md` (final paragraph)
- Free-tier and quota: Vercel HTTP 402 `api-deployments-free-per-day` observed; consolidated previews only. — `release-policy.md`. The R2 choice was justified as "free within 10 GB storage, no egress fee" (`GC-ADR-004.md`), which shows cost sensitivity.
- Third-party-data caution: "A dedicated preparedness-friend contact workflow requires an agreed privacy and retention policy before collecting third-party data." (`docs/07-design/README.md` L342–343); "Separate access removal, local erasure, account deletion, shared record disposition, backup expiry and downloaded copies. Do not promise remote recall." (`closed-community-pilot.md`)
- Retention: "No duration selected; do not implement destructive expiry by assumption". — `closed-community-pilot.md` checklist
- M1 precedence: "P4 directory/source qualification and safe shared-engineering corrections may proceed independently, but do not displace the personal-workspace exit gate." — `product-milestones.md` L301–303
- Server write serialisation: `pg_advisory_xact_lock` per workspace; push ≤ 500 ops per request (domain `PushRequest`), client batches ≤ 200 ops / 2 MiB; statement timeout 30 s. — `sync.ts`, `packages/domain` L115, GC-ADR-003
- Handbook Part 5B: "Multiple workspaces: Deferred. The current single personal + single exercise model is adequate." — `05-resources…md` §Workspace ownership
- Header policy is tested (`tests/hosting-headers.test.ts`). The Permissions-Policy currently disables camera and microphone. Any feature needing them (voice or photo messages) must change `hosting-headers.json` and `vercel.json` together.
- `sw.ts` is deliberately conservative: "Do not take over an older shell or trigger an implicit reload." Service-worker update qualification is WP-1.2 "Partial" (A/B worker tests `e2e/worker-generation.spec.ts`, `p2-p3-offline.spec.ts`).

### Inferences
- **Retain:**
  - `GreenCoreDB` (items, outbox, recovery)
  - `PreparednessDB` as the private boundary for contacts
  - `account-db.ts` for per-account caches
  - server `ops`/`items`/`conflicts` and RLS helpers `gc_is_member`/`gc_role`
  - `membership_audit` pattern (no PII)
  - `ui/announce.tsx`
  - `CopyContent.tsx` (user-initiated only)
  - `RoutePlanner` one-shot geolocation pattern (explicit user action, failure state)
  - `@gc/sources` CAP parsing and phase/relation semantics (for any official-alert surfacing)
  - `poll-policy`/`source-scheduler` scaffolding
- **Extend (with decisions):**
  - new server migration(s) for messages/recipients/receipts
  - new zod schemas in `@gc/domain`
  - new Dexie version(s), both local stores
  - new routes behind the existing auth and membership middleware (`app.ts` L50–72)
  - `Role` capabilities (e.g. who may send to the whole group)
  - terminology register
  - UI contract
  - archive and export exclusions, which every exporter must respect (precedent: preparedness and exercise exclusions)
- **Refactor risk:** `App.tsx` is 1,428 lines and the handbook D-11 prefers small components in `apps/web/src/ui/`, so new surfaces should be separate components, not more App state.

### Gaps
- No load, cost or quota model exists for any notification or messaging provider.
- No measured data on PWA install rate or storage persistence on target devices. EXP-02 in the archive is "Open".

---

## Q7. UX handbook (owner project files) terminology and IA relevant to contacts, sharing, notifications and alerts

### Takeaway
The handbook at `/mnt/project-files/green-core-ux-handbook/` matches the repo copy (`research/ux-handbook-2026-12-03/`) for parts 02 and 05 and for `terminology.csv` and `work-packages.json` (byte-identical, checked with `cmp`). Only README.md differs (repo README adds status caveats). The handbook defines five perspectives and places contacts in Resources' private group. It specifies user-initiated-only copy/share/native hand-off, defers typed contacts and multiple workspaces, and has **no** notifications, messaging or alerts IA.

### Cited Findings
- Proposed structure: "Top bar: [Workspace name ✎] [status ●] [☾] [Files ▾] [⚙]"; perspectives "Map — where … List — everything I have recorded … Plan — tasks only … Overview — what matters now: counts, outstanding tasks, past-date items, useful sources, download. Resources — my things, places and contacts: search, add, show on map, copy." "Files ▾ — Import, Export, Backup and restore, Deleted items, Exercise workspace". "Settings ⚙ — Language, Appearance, Help (FAQ), About". — `02-ia-and-design-system.md` §"Proposed structure"
- Moves: "Preparedness places and contacts → **Resources** only"; "Task ↔ place link → the task editor's **Location** field". — same section
- Resource library target: "**One view, two clearly labelled groups** … 'Things and places' (map resources, shared-capable) and 'Private: household places and contacts' (with a lock icon and the text 'Only on this device. Not included in exports.'). The boundary becomes visible instead of implicit." "The privacy boundary is justified: contacts and household meeting places are more sensitive than a map note … Merging the stores would erase that boundary." — `05-resources-testing-programme-process.md` §"Resource library (amendment E)"
- "**Contacts are entered by hand (owner decision, 3 Dec 2026).** Contact details are never fetched from a register or directory." — same
- "a task's Location can point at a resource or preparedness place … preparedness places need a local reference field in the task's local metadata, never synced, because the target is private [INF]". — same
- Journeys: J-1..J-10 (task create/edit, status, reorder, preparedness meeting place from an address, template, official sources + notes, draw area, find on map, offline outside region, recover edit). None covers messaging or alerts. — `02-ia-and-design-system.md` §Journeys
- Work packages register: WP-X1 "Categories, typed contacts, multiple workspaces, community templates", class "DE" (deferred), depends on "Demonstrated need". — `registers/work-packages.json`
- Handbook status labels (OBS, SRC, EXP, DOC, STD, INF, JDG, HYP, UNK). The repo README says "It is a self-review by one AI system; no independent reviewer or user study took part." — `research/ux-handbook-2026-12-03/README.md`

### Inferences
- In the existing IA, the natural homes are: incoming messages or alarms on **Overview** ("what matters now"); recipients and groups via **Resources** (contacts); task-linked messages from **Plan**/task editor; and settings under **Settings**. A sixth perspective would conflict with O-2 ("one bottom bar with five icon tabs") and needs an owner decision.
- Selective messaging to *contacts* (people outside the product) can only mean OS hand-off (`sms:`/`tel:`/`mailto:`/Web Share) under C-09 rules, because contacts are not accounts. Messaging to *members* requires the unbuilt shared-workspace stack.

### Gaps
- The handbook `evidence/` folder (screenshots, scripts) was not inspected; it is not relevant to messaging.
- I did not read `findings.json` and `traceability.csv` in full. A keyword grep of the handbook Markdown found no messaging, alert or notification items beyond the C-09 copy/share rules.
