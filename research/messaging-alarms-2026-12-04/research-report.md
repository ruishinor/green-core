# Hand off conversations, structure help, defer alarms

**Deliverable A — Comprehensive research and technical assessment.** Repository baseline: `ruishinor/green-core` at commit `da1371b87308b7e791faa9967e770725341bfeb7` (4 December 2026). Predecessor reviewed: CoRe Awareness v1 at `0f9c13a`. Research date: 4 December 2026.

Green Core can let people communicate, ask for help and share selected information with chosen people, without becoming a messaging platform, an alarm service or a dispatch system. The approach is staged, and each stage is gated by a milestone the project already has. **Stage 0, buildable now with no server:** typed private contacts with one-tap `tel:`/`sms:`/`mailto:`/share hand-off to the phone's own apps, a permanent "Ring 113 / 112 / 110" entry, and a prepared "Be om hjelp" text that the user sends from their own phone, optionally with a one-shot location. **Stage 1, after the M2 shared-workspace gate:** structured statuses, help requests and acknowledgements ("Jeg er OK", "Trenger hjelp", "Jeg kommer") between invited workspace members, built on the existing op-log, roles and row-level security. **Stage 2, only after pilot evidence:** Web Push as a wake-up signal and possibly SMS escalation. Native critical alerts, live location sharing and mesh radio stay with the M5 conditions the owner has already set (GC-A01, GC-A02, GC-A05). This shape follows from four findings. Green Core today has no people in it: no deployed identity, membership or push code ([V], repo). No web delivery channel can guarantee or even confirm delivery, and a PWA cannot get past Do Not Disturb or the mute switch ([Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md); [Mozilla autopush](https://mozilla-services.github.io/autopush-rs/http.html)). Running a free-text messaging relay would make the solo developer a GDPR controller and plausibly an ekom provider with confidentiality and lawful-access duties ([Nkom, Oct 2025](https://nkom.no/ekom-markedet/plikter-og-regelverk/plikter-for-tilbydere-av-ekomtjenester/_/attachment/download/5f61806a-4cdc-401b-8d65-9a41d88442f1:3cec7d13472363664279fe1849074e0dd9f47efd/Veileder%20for%20ekomtilbydere%20-%20oktober%202025.pdf)). And family-safety style location features are the main tools of intimate-partner surveillance ([Chatterjee et al., IEEE S&P 2018](https://www.cs.cornell.edu/~rahul/papers/IPV_Spyware.pdf)). The report therefore recommends **adopting** native hand-off and the emergency-number entry, **adapting** CAP 1.2 semantics and field-proven volunteer callout patterns (Red Cross CIM, Apple Check In) for Stage 1, **integrating** official MET/NVE warnings only under the existing "varsel" meaning, **investigating** Web Push, SMS escalation and check-in timers, **deferring** native critical alerts, live location and mesh, and **rejecting** in-app free-text chat, embedded Matrix/XMPP/MLS, automatic contact with 11x centres, automatic fall or crash detection, and any operational AI. Nothing here authorises a deployment. The Vercel quota hold and release policy apply unchanged.

---

## How to read this report

Each key claim carries an evidence label. **[V] Verified fact**: confirmed against a primary source (standard, vendor documentation, legal text) or by direct inspection of the repository at `da1371b`. **[O] Documented observation**: reported by a secondary source (press, practitioner, vendor case study, search-result title) and not independently confirmed. **[I] Inference**: reasoned from cited evidence. **[H] Hypothesis**: a testable proposition that a pilot or experiment should settle. **[J] Professional judgement**: an assessment that weighs evidence and values. **[R] Recommendation**. **[U] Unresolved uncertainty**. **[B] Background, not verified in this research**: a lead from prior knowledge that must be checked before anyone relies on it. Repository facts cite the file path and are verified by inspection of the stated commit unless otherwise noted. The report deliberately does not assume Green Core should host a messaging platform, an incident-management system or a dispatch capability. Each of those was assessed as an option and rejected or bounded on the evidence.

Throughout, "varsel" keeps its established product meaning: an official MET or NVE warning. User-to-user communication uses distinct, plain terms proposed in Section 5.

---

## 1. Green Core has no people, no push and a firm rulebook

### What exists at `da1371b`

The deployed product is a **local-first personal PWA with no sign-in UI** [V]. It is a React 19, Vite 8 and MapLibre client with IndexedDB storage via Dexie, a Workbox service worker, and static hosting on Vercel (`reference-slice/apps/web/package.json`, `vite.config.ts`). Messaging, group messaging, alerts, alarms, SOS or assistance requests, Notification API or push delivery, presence, live location sharing and check-ins are **absent from code** [V]. A search across `apps/web/src` for `Notification`, `PushManager`, `showNotification`, `setAppBadge`, `vibrate`, `BroadcastChannel` and `wakeLock` finds nothing. The service worker (`apps/web/src/sw.ts`, 51 lines) has no `push`, `notificationclick`, `sync` or `periodicsync` handlers, and it is deliberately conservative: "Do not take over an older shell or trigger an implicit reload."

A shared, multi-user layer exists only as a reference server: Hono, better-auth, PostgreSQL 18 and PostGIS. It binds to `127.0.0.1` and **throws if `NODE_ENV === "production"`** (`apps/server/src/config.ts` L19–20) [V]. That server already has the capabilities any group feature would need: invite-only email and password accounts with 12-character minimum passwords, roles `owner`/`coordinator`/`member`/`viewer`, 14-day invitations, a membership audit table that stores "only membership transitions, never email, session tokens or item payloads", idempotent op-log sync with field-level conflicts, and PostgreSQL row-level security on every table (`migrations/001`–`006`, `apps/server/src/sync.ts`, `app.ts` L97–188) [V]. **No client UI uses any of it**, and `sync-client.ts` is not imported by `App.tsx` [V].

Contacts exist only as **private, device-only, free-text records** in a separate `PreparednessDB`. Each record holds a `label` and a `method` of up to 160 characters, with a cap of 200 records, and the store is excluded from backup, export and sharing. The UI says so: "Disse opplysningene inngår ikke i vanlig sikkerhetskopi, eksport eller deling. Kontaktpersoner vises aldri på kartet." (`apps/web/src/preparedness.ts`; `i18n.ts` L75) [V]. Own location is **one-shot and user-initiated only**, through `getCurrentPosition` in the route planner, and is never stored or transmitted (`RoutePlanner.tsx` L71–77) [V]. The hosting header policy already allows `geolocation=(self)` and disables camera and microphone (`apps/web/hosting-headers.json`; GC-ADR-003) [V].

Official warnings exist as a **parser library only**: `parseCap`, `reconcileNotices`, `noticePhase`, and `relation()` returning `"overlaps_warning_area"`. The parsers are not user-facing ("No warning data is user-facing", GC-SRC-002) [V].

### What the roadmap and owner rules already say

The canonical roadmap anticipates only fragments of this domain [V]:

- **WP-4.9 Assignment notifications** is *Deferred*: "Opt-in only after pilot feedback, delivery/permission and platform qualification."
- **WP-4.2 Volunteer onboarding and check-ins** is *Open* (M4): "coarse optional presence, expiry and pause; privacy and pilot authorization first."
- **WP-4.5 Handover and acknowledgement** is *Partial*.
- **GC-A02 temporary location sharing** is an M5 condition that needs "demonstrated pilot need and updated privacy analysis."
- **GC-A01 native shell** is an M5 condition that needs "demonstrated storage/background limitation."
- **GC-A05 Meshtastic/TAK bridge** is an M5 condition.

All of these are in `docs/10-roadmap/product-milestones.md` L190–327. The design README states that "No notification permission request or delivery is justified before the pilot feedback trigger" (`docs/07-design/README.md` L289). It also states that "No person registry, contact permission, phone/address lookup or automated contact is introduced" without an agreed privacy and retention policy (L341–343) [V]. The pilot notice draft states that Green Core "is not an official emergency service, dispatch system or reliable substitute for contacting the relevant authorities" (`docs/09-operations/closed-community-pilot.md` L11) [V].

The UX handbook's C-09 rules, which are specified but not yet implemented, already define the safest communication primitive. Actions are "user-initiated only; never read the clipboard; **never initiate a call, message or share automatically**; `tel:`/`mailto:` hand off to the OS which asks the user; Web Share only on supported platforms from a user gesture … Green Core transmits nothing itself" [V]. Typed phone and email fields are flagged as "later, needs an owner decision" (WP-X1, class DE) [V].

Owner rules that constrain any design [V]:

- **Wording.** Plain, familiar Norwegian or English. No clinical, audit or documentation-style wording (AGENTS.md L61). Remove redundant text rather than rephrasing it. Explanations go behind an (i) control. Privacy, irreversible-action, failure and recovery warnings stay visible in short form (AGENTS.md L58; `ui-contract.md` L93–114). Norwegian says "uten nett", never "offline".
- **AI.** No operational AI without a separately qualified environment (AGENTS.md L34–39).
- **Navigation.** Phones get one bottom bar of five icon tabs (O-2).
- **Saving and notices.** Forms commit only on Save (D-01). Errors never auto-hide (C-10).
- **Deployment.** "Respect any active provider quota hold". The Vercel HTTP 402 `api-deployments-free-per-day` hold is recorded in `docs/09-operations/release-policy.md`.
- **Terminology.** The terminology register has **no entries** for message, chat, alert, alarm, notification, member, invite or share. "Varsel" is already used for official warnings ("Åpne lenkene for å se gjeldende varsler", "varselområdet").

**[I]** Any messaging or alarm feature would therefore be the first Green Core feature that needs other people to exist in the product. Its real dependency chain runs through WP-2.1 (host), WP-2.2 (identity), WP-2.3 (membership), WP-2.5 (sync UI), WP-2.7–2.9 (privacy and erasure) and the M2 pilot gate. None of these is complete. This single fact drives the staging recommended below.

---

## 2. What exists, how it works, and what it has demonstrated

### Messaging protocols: mature options assume someone runs a server

**Matrix** is the most mature open, federated, end-to-end-encrypted protocol with public-sector adoption. The Register reported in February 2026 that the UN, the International Criminal Court, the Bundeswehr and its IT supplier BWI, Swiss Post, Austrian healthcare, and the French government's Tchap use it, and that Matrix is in talks with about 35 countries ([The Register, 2026-02-09](https://www.theregister.com/on-prem/2026/02/09/matrix-messaging-gaining-ground-in-government-it/4663932?td=rt-4a)) [O]. Its operating burden is just as real. In August 2025 Matrix disclosed high-severity state-resolution flaws, including CVE-2025-49090. The fix was a **breaking change** that required Room Version 12, a manual upgrade of every room, and updated clients ([The Register, 2025-08-13](https://www.theregister.com/2025/08/13/secure_chat_darling_matrix_admits/); [Matrix.org Project Hydra](https://matrix.org/blog/2025/08/project-hydra-improving-state-res/); [NVD](https://nvd.nist.gov/vuln/detail/cve-2025-49090)) [V]. The matrix.org homeserver also suffered a RAID-failure outage in September 2025 ([The Register](https://www.theregister.com/on-prem/2026/02/09/matrix-messaging-gaining-ground-in-government-it/4663932?td=rt-4a)) [O]. The web SDK is mid-transition, with Element Web being incrementally moved onto the Rust SDK via WebAssembly ([Element, 2026-02-10](https://element.io/blog/an-element-web-for-the-future/)) [O]. **[I]** Every public-sector success is a vendor- or state-operated deployment. That is evidence the protocol is viable, not that a solo developer can embed it. Embedding would need a homeserver, which Vercel's static or serverless hosting cannot run, plus the matrix-js-sdk and crypto WASM payload, plus device verification and key backup UX.

**XMPP** is alive. Converse.js 14.0.0 (June 2026) added OMEMO 2 through a WebAssembly crypto module, which forces sites with strict CSP to allow `'wasm-unsafe-eval'` ([newreleases.io](https://newreleases.io/project/github/conversejs/converse.js/release/v14.0.0)) [V]. Prosody 13.0.x receives security releases ([Prosody 13.0.5](https://prosody.im/doc/release/13.0.5)) [O]. **[I]** That CSP concession conflicts directly with GC-ADR-003's host-neutral header policy, and Converse.js brings its own UI framework into a map-first app.

**Delta Chat** moved in November 2026 to encrypted-only, key-identified profiles over multiple community chatmail relays ([AlternativeTo, 2026-11-09](https://alternativeto.net/news/2026/11/delta-chat-drops-unencrypted-email-adds-decentralized-onboarding-across-community-relays/)) [O]. Its reason for dropping unencrypted email is a general lesson: mixed secure and insecure UIs confuse users. **[I]** Delta Chat, Signal, WhatsApp and Element are destinations to hand off to, not SDKs to embed. Webxdc mini-apps are a curiosity for later [J].

**MLS (RFC 9420)** has browser-usable implementations. ts-mls is pure TypeScript under the MIT licence, but its README says it "has not undergone a formal security audit" ([ts-mls README](https://cdn.jsdelivr.net/npm/ts-mls@1.6.2/README.md)) [V]. OpenMLS and AWS mls-rs are Rust ([OpenMLS](https://github.com/openmls/openmls); [mls-rs](https://github.com/awslabs/mls-rs)) [V]. **[I]** MLS is only the group-key layer. Delivery, authentication, device management and key recovery would remain a research-grade build.

**Backend-as-a-service realtime.** Supabase's free tier offers 200 concurrent realtime connections and 2 million realtime messages a month, but **free projects pause after a week of inactivity**. Pro costs USD 25 a month ([Supabase pricing](https://supabase.com/pricing?from=yinji.org); [Supabase pausing](https://supabase.com/docs/guides/platform/free-project-pausing)) [V]. A September 2026 UpGuard scan found **16,326 Supabase databases with readable tables, 55.8% of them exposing personal information**. Root causes were RLS not enabled on tables created through SQL or the API, and over-permissive policies ([UpGuard](https://www.upguard.com/labs/research/everything-everywhere-systemic-data-exposure-in-supabase-apps)) [O, security research]. Convex, InstantDB and ElectricSQL figures come from a single third-party guide and are unverified ([PkgPulse](https://www.pkgpulse.com/guides/convex-vs-instantdb-vs-electricsql-real-time-sync-2026)) [O]. **[J]** Green Core already owns a tested Postgres, RLS and op-log design. Adding a second backend vendor for messages would split the trust boundary and duplicate access control, so a BaaS is not the natural path.

### Delivery channels: none can promise delivery and the web cannot break through

**Web Push** (RFC 8030 with VAPID and encrypted payloads) reaches Chromium, Firefox and Safari ([RFC 8030](https://www.rfc-editor.org/rfc/rfc8030)) [V]. Apple's documented constraints [V] ([Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)):

- On iOS and iPadOS it works **only for Home Screen web apps on 16.4 or later**.
- Permission must be requested from a user gesture.
- Safari "doesn't support invisible push notifications" and **revokes permission** if a push does not show a notification.
- Payloads are limited to 4 KB.
- Undelivered messages are held for at most the TTL (up to 30 days), and the stored number is limited.
- HTTP 410 means an expired subscription.

Mozilla's push service states that a 201 response means delivery only to its node, and that it "**can't provide delivery receipts or guarantee end-to-end delivery**" ([autopush-rs](https://mozilla-services.github.io/autopush-rs/http.html)) [V]. **Declarative Web Push** (iOS/iPadOS 18.4) lets the browser display a notification without running JavaScript, which removes the silent-push revocation penalty ([WebKit](https://webkit.org/?p=16535)) [V]. Its support status in Chrome and Firefox, and in macOS Safari for ordinary websites, was not confirmed [U].

Developers report iOS PWA subscriptions **silently becoming invalid** ([WebKit bug 273063](https://bugs.webkit.org/show_bug.cgi?id=273063); [Apple forum](https://developer.apple.com/forums/thread/786360); [Discourse](https://meta.discourse.org/t/push-notification-subscription-in-ios-pwa-silently-failing-because-of-sw-not-controlling-the-app/402645/4?tl=en)) [O]. Android OEM battery management is ranked worst on Huawei, Xiaomi, OnePlus and Samsung ([dontkillmyapp.com](https://dontkillmyapp.com/)) [O]. **No recent peer-reviewed measurement of Web Push latency or loss exists** in the evidence gathered [U]. The only acceptance thresholds found are a developer's untested target of 2% loss or less and a p95 of 30 s or less ([eido #40](https://github.com/mgwedd/eido/issues/40)) [O].

**Breaking through DND or the mute switch requires native code** [V]:

- **iOS Critical Alerts** need a manually approved entitlement limited to health, public-safety and personal-security uses. Review is discretionary ([newly.app, May 2026](https://newly.app/articles/critical-alerts-entitlement), secondary; [Apple forums](https://developer.apple.com/forums/thread/794822)) [O].
- **Android 14 full-screen intents** are granted by default only to calling and alarm apps ([AOSP](https://source.android.com/docs/core/permissions/fsi-limits?hl=en); [Android 14 changes](https://developer.android.com/about/versions/14/behavior-changes-14)) [V].
- **PWA limits.** A PWA cannot loop alarm audio in the background, vibrate from a service worker on iOS, or schedule local alarms [B]. Notification `actions` and `requireInteraction` are not honoured on iOS Safari [B].

**SMS** to Norway via Twilio costs **USD 0.0697 per segment** (November 2026) ([Twilio](https://www.twilio.com/en-us/sms/pricing/no)) [V]. Aggregator quotes vary widely ([sent.dm](https://www.sent.dm/resources/norway-sms-pricing)) [O]. Telenor introduced tiered A2P pricing in 2025 ([GatewayAPI](https://gatewayapi.com/blog/telenor-introduces-tiered-sms-pricing-in-norway-and-denmark-what-does-this-mean-for-you/)) [O], and Norwegian sender-ID rules apply ([LINK Mobility](https://docs.linkmobility.com/regulatory-guidelines/sender-id/norway)) [O]. SMS needs no app or permission prompt but still respects DND [I].

**ntfy.sh** is free without signup but rate-limited, publishes every message to FCM, and describes its own iOS app as "a little buggy" ([ntfy FAQ](https://docs.ntfy.sh/faq/)) [V]. FCM pricing, OneSignal, Novu and Gotify limits were not verified [B].

**Vercel Hobby** caps functions at 300 s and cron at **once per day with ±59-minute precision**, with 1 million invocations and 4 active-CPU hours a month ([Vercel Hobby](https://vercel.com/docs/plans/hobby.md); [Vercel cron](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing.md)) [V]. **[I]** "If nobody acknowledges within 60 seconds, escalate" therefore cannot run on Hobby alone. Whether Vercel Functions can host long-lived WebSocket or SSE connections was not checked; they are believed not to [B].

**[I] Consequence.** Reliability can only be built in the application, not bought from a channel: idempotent IDs, the database as the source of truth, push as a wake-up signal only, explicit acknowledgements, a short TTL with "missed" shown in the app, and multi-channel escalation. A help request delivered only by PWA push is unacceptable as a life-safety path.

### Alerting standards and professional systems: the vocabulary and patterns already exist

**CAP 1.2** (OASIS, 2010; ITU-T X.1303bis) already covers a closed-group alert ([OASIS CAP 1.2](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html); [ITU-T X.1303bis](https://itu.int/en/ITU-D/Emergency-Telecommunications/Documents/2020/T-REC-X.1303bis-201403-.pdf)) [V]:

- `scope=Private` with required `<addresses>`
- `status=Exercise` and `Test`
- `msgType=Ack`, `Cancel` and `Update`
- the three-axis urgency, severity and certainty model
- WGS84 polygon and circle areas

MET MetAlerts 2.0 publishes CAP per alert, with yellow/orange/red awareness levels, and asks clients to download and cache each CAP file once ([MetAlerts 2.0](https://api.met.no/weatherapi/metalerts/2.0/)) [V]. Green Core's `@gc/sources` already parses this format [V, repo].

**PEMEA (ETSI TS 103 478, V1.3.1, 2025)** lets a third-party emergency app send location and data to the appropriate European PSAP, but only through formal integration with the PSAP ([ETSI 2018](https://www.etsi.org/newsroom/news/1289-2018-03-news-etsi-releases-standard-on-pan-european-mobile-emergency-application); [TS 103 478 v1.3.1](https://www.etsi.org/deliver/etsi_ts/103400_103499/103478/01.03.01_60/ts_103478v010301p.pdf)) [V]. Norway regulates emergency-call location accuracy (ekomforskriften § 6-2a) and routes 11x calls in the telecom network ([Regjeringen EØS-notat 2023/444](https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2023/mai/delegert-kommisjonsforordning-om-effektiv-tilgang-til-nodtjenester-gjennom-nodkommunikasjon-mot-det-felleseuropeiske-nodnummeret-112/id2985481/)) [V]. Whether any Norwegian centre accepts PEMEA traffic was not found [U].

**Nødvarsel** is Norway's cell-broadcast public warning system, run by the police, DSB and Sivilforsvaret over Telenor, Telia and Ice ([Wikipedia](https://en.wikipedia.org/wiki/N%C3%B8dvarsel)) [O]. Its launch date is unresolved [U]: Wikipedia says 10 January 2023, while the brief and one research note say 2024. A headline claiming "9 av 10 fikk nødvarsel på mobil" exists, but its article was not retrieved ([Security World Market](https://www.securityworldmarket.com/no/Nyheter/Bedriftsnyheter/9-av-10-fikk-nodvarsel-pa-mobil)) [O, unverified].

**Hjelp 113** (Norsk Luftambulanse, nearly two million downloads per a headline) is the national model of a well-behaved emergency app [V] ([Hjelp 113 FAQ](https://norskluftambulanse.no/en/hjelp-113-frequently-asked-questions/); [download headline](https://www.securityworldmarket.com/no/Nyheter/Bedriftsnyheter/appen-hjelp-113-naer-to-millioner-nedlastninger)):

- It **dials the real number**, so that the handset's Advanced Mobile Location supplies position during the call.
- It shows coordinates in the format the emergency medical centre (AMK) uses.
- It says: "If the app fails in a critical situation, call the emergency number directly."
- It warns that OS app offloading and permission revocation can break it.

**Red Cross Norway's CIM** callout system is the closest field-proven template for small-group alerts [V] ([Røde Kors CIM](https://www.rodekors.no/globalassets/_tilbud-og-aktiviteter/_beredskap-og-hjelpekorps/_beredskap/cim/tilgang-til-cim-appen-v2.pdf)):

- It sends push or SMS to registered recipients.
- Recipients answer, and **can change their answer**, by app or SMS.
- Push is described as more robust than SMS under network load.
- It has separate **normal and exercise modes**.
- Access is tied to a verified role in the member register.

**Resgrid** is an Apache-2.0 dispatch and callout suite: calls, personnel status, targeted, group and unit messaging, and AVL ([GitHub resgrid/core](https://github.com/resgrid/core)) [V]. It is a domain model to learn from, not a component to adopt [J].

### Personal assistance alarms: professional systems assume a monitored receiving centre

**BS 8484:2022** for lone-worker services requires monitoring by an alarm-receiving centre conforming to BS 9518 and BS 5979 or EN 50518, with target response times for every activation ([NSI Bulletin 0063](https://documents.nsi.org.uk/wp-content/uploads/2022/08/NSI-Technical-Bulletin-No-0063-Publication-of-BS-8484_2022.pdf)) [V]. Social-care alarms use SCAIP: SS 91100:2014, carried into CLC/TS 50134-9:2018 ([SIS](https://www.sis.se/en/produkter/health-care-technology/aids-for-disabled-or-handicapped-persons/general/ss911002014/); [CLC/TS 50134-9](https://standards.iteh.ai/catalog/standards/clc/c68b7193-129e-4ad8-b440-0becc5cb38f4/clc-ts-50134-9-2018)) [V]. **[I]** A peer-monitored alarm, where family or neighbours stand in for an alarm-receiving centre, has no guaranteed responder. Its wording must not imply professional monitoring. Norwegian municipal trygghetsalarm services are regulated welfare technology with 24/7 response [B]; the specifics were not retrieved.

**Apple Check In** is the best-documented peer "dead man's switch" ([Apple Personal Safety guide](https://support.apple.com/guide/personal-safety/ips56b5bc469/web)) [V]:

- Timer and travel modes.
- A **15-minute grace period** before the contact is notified.
- Extensions of 15, 30 or 60 minutes.
- A lost phone is treated as not responding.
- A defined data bundle (location, battery, signal, and optionally last unlock) goes to a chosen contact.

**Automatic detection has a documented false-alarm cost.** Apple crash detection generated 15–20 automated calls a day in Pitkin County, Colorado, and a helicopter was launched for a false alert in Wyoming ([GearJunkie](https://gearjunkie.com/news/apples-crash-detection-911-false-alarms); [MacRumors](https://www.macrumors.com/2023/01/14/apple-feedback-on-false-911-calls/)) [O].

### Human factors: people "mill", so the trusted group is a feature

The US National Academies' 2018 review finds that people pass through understanding, believing, personalising, deciding and **searching for confirmation, turning to "their neighbors and family to verify"** before acting. Effective messages state guidance, time, location, hazard and source. Under stress, recipients read only a few words and rarely open links. Repetition across channels shortens the time to action ([NASEM 2018](https://www.nationalacademies.org/read/24935/chapter/3); [START](https://www.start.umd.edu/publication/milling-and-public-warnings)) [V]. **[I]** A small trusted group is a structured milling channel. That is the most defensible social role for Green Core: helping a household or a volunteer group confirm, coordinate and follow up, alongside official warnings and the 11x services, never in place of them.

No peer-reviewed evidence was retrieved on diffusion of responsibility in digital group alerts or on alert-fatigue metrics [U]. The bystander-effect literature is background [B]. **[J]** Explicit acknowledgement ("Jeg kommer"), visible responders, named first contacts and a very small set of urgent categories are prudent design defaults, but they should be validated in pilot drills, not assumed.

---

## 3. CoRe Awareness v1 left lessons, not code

The predecessor's alarm **never transmitted anything** [V]. The generated prototype (`078014c`, October 2026) showed an "EMERGENCY SOS BEACON" banner reading "TRANSMITTING DISTRESS COORDINATES", a fake "MQTT broker connected (QoS 1)" indicator, and a staged `setTimeout` reply from "HQ-COMMAND": "RESCUE-4 dispatched to your coordinate". All of it was in-browser state (`src/App.tsx:147-170, 293-307 @ 078014c`). CA-A01 (`55f87b9`) removed every simulated transmission and dispatch claim. By HEAD (`0f9c13a`) the alarm is a confirm-gated Web Audio siren hidden under "Developer and demonstration tools", captioned "Sound only; no transmission." The confirmation prompt reads "Sound a local test alarm on this device? No emergency service or team will be notified." (`src/App.tsx:228-233`; `FieldPanel.tsx:80`) [V]. **[I]** The project's own trajectory, from a large SOS button to a demoted test tool, is a recorded judgement that **a non-delivering alarm button is a safety hazard**.

The **licence forbids code reuse**: "All rights reserved. Public availability of this repository is not an open-source licence grant" (`LICENSE:1-9`) [V]. The original code was AI Studio-generated. Only patterns transfer, re-implemented and verified, with source revision `0f9c13a` recorded [R]. Whether the rights holder is the same party as Green Core's owner is undetermined [U]. It is moot for patterns.

The **transferable patterns** come from the loopback-only CA-A04 shared pilot, which is tested and well engineered for a small, trusted group [V] (`server/shared-service.js`; `tests/shared-sessions.test.js`):

- **Idempotent command envelope.** A client-generated `commandId` plus a canonical-JSON digest receipt. A replay returns the identical receipt, even across a server restart. Reusing an ID with different content returns 409. Green Core's op-log `opId` already embodies this.
- **Optimistic concurrency** with `expectedRevision` and visible conflict.
- **Server-stamped `receivedAt`** alongside the client's `observedAt`, which separates when something was observed from when the server received it.
- **One-shot location sharing** with a 60-second expiry and a rotating `location_version`, so queued or stale shares after revocation are rejected.
- **A single persisted pending command** with "Retry same command" and "Discard" options.
- **Background polls aborted** when a deliberate action starts.
- **Honest wording.** Every non-delivering action says "No one will be notified", and handover envelopes carry `shared:false, acknowledged:false`.
- **Separation of test alarm from real alarm.**
- **Civilian quick-entry vocabulary** with 48 dp targets.

The **anti-patterns** to carry forward as explicit prohibitions [R]:

- simulated dispatch, acknowledgement or connectivity
- 3-second polling presented as alarm-grade
- a foreground-only `setInterval` siren treated as an alarm
- a public plaintext MQTT broker (the unbuilt Android sample targeted `tcp://broker.hivemq.com:1883`)
- a global authentication rate limiter that lets any client lock out everyone

The alarm itself was never tested automatically, and audio behaviour under autoplay blocking, background tabs and lock screens is unmeasured [V].

---

## 4. Implications: law, security, abuse, dependability and cost

### Legal and privacy

**The operator is a controller.** GDPR Recital 18 keeps the Regulation applicable to those who "provide the means" for household activity ([Recital 18](https://luxgap.com/lois/rgpd/cons-18/?lang=en)) [V]. In *Jehovan todistajat* (C-25/17), the CJEU held that an organising body can be a joint controller of data its members collect ([FRA case page](https://fra.europa.eu/en/caselaw-reference/cjeu-case-c-2517-judgment); [Curia](https://curia.europa.eu/jcms/jcms/p1_1189415/en)) [V]. **[I]** Once Green Core relays messages, membership or location through a server, the developer needs:

- a lawful basis
- an Art. 13 privacy notice
- data-subject rights handling
- a record of processing
- 72-hour breach notification
- data processing agreements with each processor

The duties to notify within 72 hours and to sign processor agreements (Art. 28) are background [B].

**A DPIA is likely mandatory.** Datatilsynet's DPIA list includes location data combined with another criterion (item 7), innovative technology with sensitive data (item 4), and services predicting location or route (item 13) ([Datatilsynet DPIA list](https://www.datatilsynet.no/globalassets/global/dokumenter-pdfer-skjema-ol/regelverk/veiledere/dpia-veileder/dpialist280119.pdf); [WP248 Norwegian](https://www.datatilsynet.no/globalassets/global/dokumenter-pdfer-skjema-ol/regelverk/edpbartikkel29gruppen/Veileder-i-vurdering-av-personvernkonsekvenser-wp-248-norsk.pdf)) [V]. **[J]** Help requests with location, sent among people who may be elderly, children or in distress, make a DPIA mandatory in practice for Stage 1 and beyond.

**Health data arrives through free text.** A help request typed as "fallen, broken hip, diabetic" carries health data even without a health field. Art. 9 then requires explicit consent or vital interests [B]. **[R]** Use structured, non-medical help codes and no free-text medical field. This matches the pilot rule "Do not enter medical details" [V, repo].

**In-app messaging may be an ekom service.** Under the ekomlov in force from 1 January 2025, Nkom treats number-independent interpersonal communications services as ekom services ([Nkom guide, Oct 2025](https://nkom.no/ekom-markedet/plikter-og-regelverk/plikter-for-tilbydere-av-ekomtjenester/_/attachment/download/5f61806a-4cdc-401b-8d65-9a41d88442f1:3cec7d13472363664279fe1849074e0dd9f47efd/Veileder%20for%20ekomtilbydere%20-%20oktober%202025.pdf)) [V]. Such services are exempt from registration but carry confidentiality about use (§ 3-10), a duty to enable lawful access (§ 3-12), and published terms stating whether emergency access is supported (§ 4-3). The guide does not settle whether a free app's ancillary chat is in scope, and it tells providers to ask Nkom [U]. The EECC's "minor ancillary feature" carve-out is background [B]. **[J]** This uncertainty is the strongest legal reason to keep any in-app communication **structured and ancillary**, tied to tasks, statuses and help requests, rather than general free text.

**Transfers to US services carry live legal risk.** The EU-US Data Privacy Framework survived the General Court in *Latombe* (3 September 2025), but an appeal to the CJEU has been pending since 31 October 2025 ([WilmerHale](https://www.wilmerhale.com/en/insights/blogs/wilmerhale-privacy-and-cybersecurity-law-blog/20251201-european-court-of-justice-to-review-challenge-to-eu-us-data-privacy-framework); [IAPP](https://iapp.org/news/a/european-general-court-dismisses-latombe-challenge-upholds-eu-us-data-privacy-framework)) [V]. Its outcome by December 2026 is unknown [U]. Push endpoints and send metadata go to Apple, Google or Mozilla whatever the hosting region [I].

**Medical device regulation can be triggered by claims.** Claims such as "fall detection for elderly" could bring the EU MDR into scope. This was not checked against MDCG 2019-11 [U].

### Security

**[J]** The dominant real-world risk is not exotic cryptography but **broken authorisation**: missing or permissive RLS, as the UpGuard findings show, and abuse of support tooling or login endpoints. Attackers extorted Life360 via Tile's support platform and scraped 442,519 Life360 records through a login endpoint ([The Register, 2024](https://www.theregister.com/2024/06/13/tile_life360_extortion/)) [O]. Green Core's server already enforces access twice, at the API and in RLS [V, repo]. **[R]** Any new table for statuses, help requests or receipts must ship with RLS tests in CI, mirroring the existing server integration tests. Two further controls follow:

- **Bind the sender on the server.** Never trust a client `sender_id`.
- **Make sends idempotent and short-lived.** Use the `opId` pattern, server timestamps and short validity windows so replayed or stale help requests are rejected.

Push endpoints must be treated as sensitive capability URLs. Lock-screen text stays generic, for example "Ny hendelse i Green Core", never names, places or health details [I, from [Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)]. OWASP ASVS 5.0 and MASVS are the appropriate baselines [B].

**E2EE trade-off [J].** End-to-end encryption reduces the damage from a breach or a malicious insider. On PWAs, though, iOS can evict storage, which makes key recovery very hard for non-technical users, and E2EE prevents moderation of reported abuse. For Stage 1's structured, short-lived records, server-trusted storage with strict RLS, minimisation and auto-deletion is the better trade. E2EE stays delegated to the external messengers users hand off to.

### Abuse

Chatterjee et al. found **280 on-store apps usable for intimate-partner surveillance against 23 overt spyware apps**. Most are dual-use family locators, and antivirus flagged at most 13% of them ([IEEE S&P 2018](https://www.cs.cornell.edu/~rahul/papers/IPV_Spyware.pdf)) [V]. Life360 sold precise location data to brokers ([The Markup, 2021](https://themarkup.org/privacy/2021/12/06/the-popular-family-safety-app-life360-is-selling-precise-location-data-on-its-tens-of-millions-of-user)) [O]. Tile faces litigation alleging stalking use; these are allegations, not findings ([IAPP](https://iapp.org/news/b/class-action-claims-bluetooth-tracker-helped-stalkers-locate-victims)) [O]. The archived Green Core threat model already names "T-4 Hostile member (stalker, abusive partner) inside the group" [V, archive, not canonical].

**[R]** Any location sharing must be visible, revocable by the person shared, time-limited, and never kept as history. If that cannot be guaranteed, location sharing must not ship. Group help requests also enable harassment and false-alarm abuse. They need per-user and per-group rate limits, cool-downs, a "Sendt ved en feil" cancel that reaches every recipient, and owner or coordinator removal of members.

### Dependability and false sense of security

**[I]** A preparedness app is idle until a crisis. That is exactly the usage profile that pauses free BaaS projects ([Supabase](https://supabase.com/docs/guides/platform/free-project-pausing)) [V], lets push subscriptions lapse unnoticed, and meets recipients in DND, battery-saver or power cuts. In a power or telecom outage, the main Norwegian preparedness scenario, **no internet-dependent feature works**. **[J]** The gravest risk of any "alarm" is not that it fails but that people believe it works. Every Stage 1 and Stage 2 design must therefore:

- keep "Ring 113" first and visible
- show delivery and acknowledgement state honestly, including "Ingen har sett den ennå"
- prompt the sender to phone someone when nobody acknowledges
- offer a self-test that checks the device can actually receive

### Economics and sustainability

**[I]** Stage 0 costs nothing to operate: no server, no processor, no quota. Stage 1 reuses the reference server, but it inherits WP-2.1's unresolved hosting cost. GC-ADR-004's choice of Cloudflare R2 "free within 10 GB" shows the owner's cost sensitivity [V, repo].

Stage 2 adds costs that depend on choices not yet made:

- **Push:** the `web-push` npm library needs no third-party account [I].
- **SMS:** about NOK 0.7 per segment at the Twilio rate above [I].
- **Paid hosting tier:** needed if escalation timers require minute-level scheduling. Vercel Pro offers per-minute cron ([Vercel cron](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing.md)) [V]. Supabase Pro costs USD 25 a month if a BaaS were ever chosen [V].

The larger cost is **human operating load** for a solo developer [J]: DPIA upkeep, data-subject requests, abuse handling, breach response, watching transfer mechanisms, maintaining push keys and RLS regression tests. No quantified total cost of ownership was found [U].

---

## 5. Recommended architecture: four stages behind existing gates

### Stage 0 — Hand-off and honesty, no server (M1-compatible)

**[R]** Build the C-09 native actions that were already specified, inside the private `PreparednessDB` boundary.

- **Typed contacts.** Contacts gain optional typed phone and email fields. This is an owner decision, because WP-X1 is deferred. Until then, the free-text `method` renders as a link only when it parses unambiguously, as the handbook already proposes.
- **One-tap actions.** Each contact offers Ring (`tel:`), Send SMS (`sms:` with a prefilled body), E-post (`mailto:`) and Del… (`navigator.share`). Every action comes from a user gesture, and the OS always asks before anything is sent.
- **Hjelpekontakter.** An ordered, device-only list of contacts to ask first.
- **"Be om hjelp" sheet.** One action opens a sheet with "Ring 113" (and 112, 110) as the **first and largest** action. Below it sits a prepared plain-language text, for example "Jeg trenger hjelp. Ring meg." The user edits it and sends it through their own SMS or messenger to chosen help contacts. A location is added only if the user taps "Legg til posisjon". That uses the existing one-shot `getCurrentPosition` pattern, puts the location **only in the outgoing text**, and stores nothing.
- **What Green Core does not do.** It never calls, sends or shares automatically. It never stores who was asked. It never claims that anyone was notified.

This delivers selective sharing with specifically authorised people, meaning those the user personally chooses each time, with **zero operator data, zero processors and zero push dependence**. It also works over SMS when mobile data is degraded, as long as some cellular service exists [I].

The **exercise workspace** marks the same sheet "Øving" and hands off nothing to emergency numbers [R].

### Stage 1 — Structured statuses, help requests and acknowledgements among members (after M2)

**[R]** Once identity, membership, the sync UI and pilot privacy are qualified, extend WP-4.2 with three new record families. They are **not** map `items`, which would wrongly apply versioning, GeoJSON export and conflict semantics to communication, as the baseline notes [I]:

1. **Status.** "Jeg er OK", "Trenger hjelp" or "Ikke hjemme", optionally with a coarse, chosen named place, and **24-hour expiry**. This follows the archived M4 design.
2. **Help request.** Recipients are chosen explicitly from workspace members. It carries a structured need code, an optional one-shot location that is coarse by default, and a validity of minutes, not days.
3. **Response.** "Jeg kommer", "Jeg kan ikke" or "Sett". Responses can be changed, as in CIM.

Internally these follow CAP semantics: `scope=Private` with recipient addresses, `status=Exercise` in the exercise workspace, `msgType=Ack` for responses and `Cancel` for "Trenger ikke hjelp lenger" and "Sendt ved en feil". No CAP export is built until a named partner requires it (GC-A06) [R].

Records travel through the existing **outbox and op-log**: idempotent `opId`, server-stamped receive time, per-workspace lock, RLS by membership and role. A **validity check is mandatory on both client and server**, because a help request queued offline for hours must not arrive as if it were current [I]. Expired requests appear as "Utløpt" or "Ikke levert", never silently [R]. Delivery inside the app is pull-based: on open, on focus, and on an interval while the app is in the foreground. This is honest about being foreground-only. Incoming items appear on **Overview** ("what matters now") and on the task or map card they relate to, which needs **no sixth tab** (O-2) [R]. The sender sees per-recipient state ("Levert til appen", "Sett", "Jeg kommer"). After a configurable silence the sender is told plainly to phone someone or call 113 [R]. Coordinators can see summaries ("12 av 30 har gitt status") but cannot see private notes. Retention is short and decided by the owner. Per the pilot checklist, no destructive expiry is implemented by assumption [V, repo].

Task-centred coordination such as "Jeg tar den" and "Allerede tatt av Anna" belongs to WP-4.1 and WP-4.5 as task fields, not messaging [R].

### Stage 2 — Wake-up delivery, only after pilot evidence (WP-4.9)

**[R]** If pilot evidence shows that pull-only delivery is insufficient, add Web Push **as a wake-up signal only**:

- **Format.** Declarative payloads where supported, generic lock-screen text, `Urgency: high` with a short TTL for help requests, and no `Topic` collapsing for distinct requests.
- **Acknowledgement.** The service worker posts back "shown" and "opened", and the database remains authoritative.
- **Permission.** Ask in context, from a tap, never on load ([Chrome Developers](https://developer.chrome.com/blog/notification-permission-data-in-crux/)).
- **Health.** A periodic self-test, deletion of subscriptions on 404/410, and re-subscription on open.
- **Telemetry.** Send-to-acknowledge timings for each platform, which produces the measurement the literature lacks.

SMS escalation via an EEA-resident gateway is a separate owner decision, covering budget, processor agreement and sender ID. An escalation timer needs a minute-level scheduler that Hobby lacks.

### Stage 3 — Conditional on M5 evidence

These stay where the owner put them:

- **Native shell (GC-A01).** Android DND-bypass channels, iOS Time Sensitive notifications, and Critical Alerts only if Apple approves.
- **Temporary location sharing (GC-A02).** Only with the visibility and revocation guarantees above.
- **Meshtastic bridge (GC-A05).** Web Bluetooth is unavailable on iOS, per the archive [V].
- **Institutional exchange through CAP or PEMEA (GC-A06).**

### Proposed terminology (for the terminology register; owner approval required)

| nb (proposed) | en (proposed) | Use | Reject |
|---|---|---|---|
| varsel / farevarsel | warning | **Reserved** for official MET/NVE warnings (existing usage) | any user-to-user use |
| Be om hjelp | Ask for help | Action that opens the help sheet | Alarm, Nødalarm, SOS, Trygghetsalarm, Varsle |
| forespørsel om hjelp | help request | The record in Stage 1 | nødmelding, alarm, hendelse |
| Hjelpekontakter | Help contacts | Ordered private list (Stage 0) | Nødkontakter, ICE |
| Status: Jeg er OK / Trenger hjelp / Ikke hjemme | Status: I'm OK / Need help / Not at home | Member status (Stage 1) | innsjekk, tilstedeværelse, presence |
| Jeg kommer / Jeg kan ikke / Sett | I'm coming / I can't / Seen | Responses | Kvitter, bekreft mottak, acknowledge |
| Trenger ikke hjelp lenger / Sendt ved en feil | No longer need help / Sent by mistake | Cancel | Falsk alarm, Avbryt alarm |
| Mottakere | Recipients | Chosen people | Distribusjonsliste |
| Ikke sendt / Ikke levert / Utløpt | Not sent / Not delivered / Expired | Honest state | Feilet (alone) |
| Ring 113 / 112 / 110 | Call 113 / 112 / 110 | Emergency hand-off (113 medical, 112 police, 110 fire) | Nødknapp |
| Øving | Exercise | Exercise-mode prefix | Test-alarm in ordinary UI |

**[J]** "Kontakt" remains the approved term; "Kontaktperson" is already rejected [V, repo]. All of the above are proposals and need register rows with rejected variants, as AGENTS.md requires. The visible safety line, in short form per the declutter rules, would be: "Green Core ringer ikke nødetatene. Ring 113 hvis liv er i fare." Detail goes behind (i) [R].

---

## 6. Capability-by-capability disposition

The table records the disposition, the gate, the key evidence, and the condition under which the recommendation becomes inappropriate.

| # | Capability | Disposition | Gate / WP | Key evidence | Becomes inappropriate if |
|---|---|---|---|---|---|
| 1 | Native hand-off (`tel:`/`sms:`/`mailto:`/Web Share) from private contacts | **Adopt** | New M1 row; extends C-09 | C-09 rules [V]; zero operator data [I] | OS or browser stops honouring user-gesture hand-off; owner rejects typed contact actions |
| 2 | Permanent "Ring 113 / 112 / 110" entry | **Adopt** | New M1 row; owner wording | Hjelp 113 practice and AML [V]; archive "Ring 112/110/113" [V, archive] | Placement causes accidental calls in usability testing; owner chooses a link to official guidance instead |
| 3 | Typed phone and email contact fields | **Adapt** (owner decision) | WP-X1 (deferred) → new M1 row | Handbook "needs an owner decision" [V] | Owner keeps free-text-only contacts; then render links only on unambiguous parse |
| 4 | Hjelpekontakter: ordered, device-only list | **Adapt** | New M1 row, PreparednessDB | Private store boundary [V]; third-party data policy gate (design README L342) [V] | No agreed privacy and retention policy for third-party contact data |
| 5 | Prepared "Be om hjelp" text with optional one-shot location in the outgoing text only | **Adapt** | New M1 row | One-shot location pattern [V]; adversarial note favours local SMS text [O] | Usability shows users believe Green Core sent it; location prefill becomes default rather than opt-in |
| 6 | Exercise-mode marking for help flows | **Adopt** | WP-4.2 / exercise workspace | CIM exercise mode [V]; CAP `status=Exercise` [V]; existing exercise isolation [V] | none foreseen |
| 7 | Member statuses (OK / need help / not at home, 24 h expiry) | **Adapt** | Extend WP-4.2; after M2 | Archive M4 design [V, archive]; CIM [V] | M2 not qualified; DPIA finds coarse place still too revealing |
| 8 | Help request to chosen members with responses and changeable answers | **Investigate further**, then adapt | New M4 row; after M2 | CIM [V]; NASEM milling [V]; diffusion risk [B] | Pilot shows false sense of security; no DPIA; no RLS tests in CI |
| 9 | In-app inbox on Overview and card-level indicators | **Adopt** (with Stage 1) | WP-4.3 / Stage 1 | IA: Overview = "what matters now" [V]; O-2 five tabs [V] | Owner prefers a dedicated perspective (would conflict with O-2) |
| 10 | Server-side validity and expiry of queued requests; "Utløpt" state | **Adopt** (with Stage 1) | Stage 1 | Outbox can hold ops offline [V]; push TTL semantics [V] | none foreseen |
| 11 | Idempotent send, server timestamps, receipts (v1 pattern) | **Adopt** (pattern) | Stage 1 | v1 receipts tested across restart [V]; Green Core `opId` [V] | none foreseen |
| 12 | Delivery and acknowledgement telemetry | **Adopt** (with Stage 2) | WP-4.9 | No published push reliability data [U] | Telemetry itself becomes surveillance; keep aggregate and short-lived |
| 13 | Web Push (VAPID, Declarative format) as wake-up signal | **Investigate further** → defer | WP-4.9 | iOS Home Screen only, revocation, no receipts [V] | Treated as the sole safety channel; iOS install rate in pilot is low |
| 14 | Badging API | **Defer** | WP-4.9 | Supported on iOS Home Screen apps [V] | none |
| 15 | SMS escalation via gateway | **Investigate further** → defer | WP-4.9 + owner budget | Twilio USD 0.0697/segment [V]; Hobby cron limits [V] | No budget or processor agreement; no minute-level scheduler |
| 16 | Personal check-in timer (Apple Check In style) | **Investigate further** | New M4 investigation | Apple Check In [V]; PWA cannot schedule local alarms [B] | Requires server timer plus push to be safe; unreliable delivery → false reassurance |
| 17 | Free-text in-app chat or selective messaging | **Reject** (now) | n/a; revisit only on owner scope change | NI-ICS duties [V/U]; Art. 9 via free text [B]; duplicates existing messengers [J] | Nkom confirms ancillary exemption **and** owner accepts moderation and legal load **and** pilot shows hand-off fails |
| 18 | Embedded Matrix client or homeserver | **Reject** (embed); **Integrate** as a link only | n/a | Room v12 breaking upgrade [V]; homeserver needed [I] | An institution runs a homeserver and asks for a room link (GC-A06) |
| 19 | Embedded XMPP or Converse.js | **Reject** | n/a | CSP `wasm-unsafe-eval` [V] conflicts with GC-ADR-003 | none foreseen |
| 20 | Custom E2EE (MLS, ts-mls) | **Reject** | n/a | ts-mls unaudited [V]; key recovery on PWAs [J] | none foreseen within solo capacity |
| 21 | Second BaaS (Supabase, Convex, etc.) for messaging | **Reject** | WP-2.1 decides the host | Pause after 7 days [V]; RLS exposure data [O]; existing Postgres and RLS [V] | WP-2.1 itself selects such a platform for the whole server |
| 22 | ntfy, Gotify, UnifiedPush | **Reject** for core; may be mentioned as a user's own tool | n/a | FCM routing, iOS weakness [V] | none |
| 23 | Official MET/NVE warnings ("varsel") | **Integrate** | WP-2.4 / WP-3.1 (existing) | CAP parsers exist [V]; MET caching guidance [V] | Unqualified poller or direct browser polling (GC-SRC-002) |
| 24 | Nødvarsel "did everyone get it?" follow-up | **Investigate further** | Stage 1 status prompt | Cell broadcast reach claim unverified [O]; milling research [V] | Users read it as an official re-issue; launch and reach facts stay unresolved |
| 25 | CAP 1.2 semantics for internal help and status model | **Adapt** | GC-ADR-007 | CAP enums [V] | none; export only with a named partner |
| 26 | PEMEA, NG112 or any automatic contact with 11x centres | **Reject** | GC-A06 only with agency agreement | PSAP integration required [V]; false-alarm burden [O] | A Norwegian emergency centre formally invites integration |
| 27 | Automatic fall, crash or man-down detection | **Reject** | n/a | Crash-detection false alarms [O]; MDR risk [U] | none foreseen |
| 28 | Continuous or live location sharing | **Defer** (GC-A02) / reject without guarantees | M5 | IPS dual-use [V]; DPIA item 7 [V] | Not visible and revocable by the shared person, or history kept |
| 29 | Native shell for Critical Alerts and DND bypass | **Defer** | GC-A01 (M5) | Entitlement discretionary [O]; Android 14 FSI limits [V] | Apple refuses entitlement; Play revokes full-screen intent |
| 30 | Meshtastic or LoRa bridge | **Defer** | GC-A05 (M5) | Grassroots emergency use [O]; no Web Bluetooth on iOS [V, archive] | none |
| 31 | Local in-app siren sound (v1 idea) | **Defer**; foreground only, never presented as an alarm | Stage 1 option | Foreground-only audio [V, v1] | Implies background alerting |
| 32 | Dispatch or incident-management suite (Resgrid-style) | **Reject** as incorporation; transfer status-model patterns only | n/a | Apache-2.0 [V]; scope rule "no dispatch" [V] | none |
| 33 | AI triage, summarisation or automatic actions on help requests | **Reject** | Owner rule GC-E09 | AGENTS.md L34–39 [V] | Separate qualified environment and explicit release policy |

**Reasoning summary [J].** The dispositions follow one test: does the capability **work without Green Core being trusted to deliver**? Items 1–6 pass, because the user's own phone and network do the sending and the user can see what happened. Items 7–16 depend on Green Core's servers or on push, so each is gated on the shared-workspace qualification already in the roadmap and on pilot evidence. Items 17–33 either duplicate services users already trust, impose duties a solo operator cannot discharge, or create harms (stalking, false alarms, false reassurance) that the evidence shows are common.

---

## 7. Adversarial review: counterarguments, failure modes and reversal conditions

### Counterarguments, steelmanned

**"Users want to talk inside the app, next to the map. Hand-off fragments context."** This is the strongest objection [J]. It is partly answered by Stage 1: structured statuses, help requests and task claims live on Overview and on cards, so the *coordination facts* stay in context while *conversation* moves to Signal, SMS or WhatsApp. It is also partly conceded. If pilot users repeatedly copy map details into external chats, that is evidence for task-anchored short notes as a bounded Stage 1 extension. Such notes would be structured, attached to a task, short-lived and moderated by coordinators, and would need a fresh check of the NI-ICS scope with Nkom.

**"Deferring push makes help requests useless when the app is closed."** True [V: iOS suspends backgrounded PWAs; push is the only background path]. That is exactly why Stage 0 routes urgent requests through **SMS and phone calls sent by the user's own device**. Those reach recipients whether or not they have Green Core installed. Stage 1 in-app requests are explicitly coordination aids, not alerting.

**"Even Stage 0's prepared location text is a stalking aid."** It is less of one than any server feature [J]. It is user-initiated each time, goes only to recipients the user picks, and nothing is kept. An abuser with physical access could send it, but they could equally type the coordinates. The safeguard is that location is never prefilled by default.

**"A large 'Ring 113' button will cause accidental emergency calls."** `tel:` hand-off asks the OS, which then shows the dialer or a confirmation; behaviour on each platform is [B] and must be tested. **[R]** Place it inside the "Be om hjelp" sheet, not on the map surface, and test for accidental activation at 390 px with real people (D-13). If testing shows a problem, use a two-step tap.

**"The CAP-aligned model is over-engineering."** CAP is used here as vocabulary, not as a wire format [J]. Its `Ack`, `Cancel` and `Exercise` concepts are precisely the states the feature needs, and they cost nothing to name correctly.

**"Being this cautious will make Green Core irrelevant; people will use WhatsApp anyway."** **[J]** That outcome is acceptable. Green Core's distinctive value is map-first preparedness, provenance and planning. Its communication role is to make the right person one tap away with the right information, not to compete with messengers.

### Failure modes that would invalidate the design

| Failure mode | Stage | Effect | Mitigation | Residual risk |
|---|---|---|---|---|
| Total power or telecom outage | All | Nothing internet- or cellular-based works | Printed household plan; offline map; Meshtastic deferred | High; out of app scope |
| Recipient's phone in DND, mute or battery saver | 0–2 | SMS and push silent | Phone call hand-off; "nobody has seen it" prompt | Medium |
| Offline-queued help request delivered hours late | 1 | Responders act on stale need | Validity window enforced on client and server; "Utløpt" | Low if tested |
| Sender believes Green Core notified someone | 0–2 | False reassurance, delayed 113 call | "Ring 113" first; honest states; "Ikke sendt" language; usability testing | Medium; must be measured |
| Silent push subscription expiry (iOS) | 2 | Missed wake-ups | Self-test; 410 handling; re-subscribe on open; pull on open | Medium [O] |
| RLS regression exposes statuses or locations | 1–2 | Privacy breach of vulnerable people | RLS tests in CI; DPIA; minimisation; short retention | Low–medium |
| Malicious member floods help requests | 1–2 | Harassment, alarm fatigue | Rate limits; cool-downs; owner removal; audit without PII | Low–medium |
| Abuser inside household controls the victim's phone | 0–3 | Coercive monitoring | No live location; visible lists of who sees what; no history | Medium; inherent to dual-use |
| Hosting free tier pauses or quota exhausted during crisis | 1–2 | Service unavailable exactly when needed | Paid non-pausing tier before Stage 2; monitoring | Depends on owner budget |
| Exercise request mistaken for real (or the reverse) | 1 | Wasted response or ignored real request | Separate workspace; "Øving" marking; CAP `status=Exercise` | Low |
| Solo developer unavailable | 1–2 | Unpatched issues, unanswered rights requests | Keep Stage 1 small; Stage 0 needs no operations | Medium |

### Conditions under which the overall recommendation flips

**[J]** The "no in-app free-text messaging" position should be revisited only if all three of the following hold:

1. Nkom confirms that the feature falls outside NI-ICS duties, or the owner accepts those duties.
2. The owner funds a non-pausing host, a DPIA, legal review and moderation capacity.
3. Pilot evidence shows that hand-off and structured records fail real users.

Deferring push should be revisited when pilot telemetry shows that pull-only delivery misses time-critical coordination and the Home Screen install rate makes Web Push reachable. The rejection of automatic 11x contact should change only on a formal invitation from a Norwegian emergency centre. If the M2 shared-workspace gate is abandoned, Stage 0 becomes the whole answer, and that is a coherent product.

---

## 8. Decision records, work packages and owner decisions

> **Reconciliation with the companion handbook (added at publication, 4 December 2026).** The ELI18 handbook (Deliverable B) was written in parallel from the same evidence and refines this section for implementation. Where they differ, treat the handbook as the more specific *proposal*; neither is accepted until the owner decides. Differences: (1) the handbook splits notification work into GC-ADR-008 (Web Push) and GC-ADR-009 (escalation scheduler and SMS fallback); (2) it assigns concrete work-package numbers (WP-0.4, WP-1.14, WP-1.15, WP-2.9b, WP-4.10 to WP-4.16) where this report names new rows by milestone only; (3) it proposes *hjelpekrets* (help circle), *hjelpemelding* (help message) and *gruppebeskjed* (group alert) where this report proposes *Hjelpekontakter* and *forespørsel om hjelp*. Both agree on *Be om hjelp*, *innsjekk*, reserving *varsel* for official warnings, and rejecting *alarm*, *nødalarm* and *SOS*. The final words are owner decision OD-02 in the handbook.

### Proposed decision records (all **proposed**, none accepted)

| ID | Title | Scope | Depends on |
|---|---|---|---|
| **GC-ADR-005** | Communication boundary: hand off conversations, do not host them | Green Core does not provide general free-text messaging or dispatch. It is not an emergency service. "Varsel" is reserved for official warnings. User-to-user terms are as proposed in §5. Records the rejections in §6 (items 17–22, 26, 27, 32, 33). | Owner scope decision |
| **GC-ADR-006** | Private contact actions and the "Be om hjelp" sheet | Typed optional phone and email in PreparednessDB. C-09 hand-off. Hjelpekontakter. Emergency-number entry. One-shot location only in outgoing text. No storage of sends. Exercise behaviour. | GC-ADR-005; typed-contact owner decision |
| **GC-ADR-007** | Structured statuses, help requests and responses in shared workspaces | New record families outside `items`. CAP-aligned fields. Validity and expiry. Idempotent ops and server timestamps. RLS and role rules. Retention. Overview placement. DPIA prerequisite. | WP-2.1–2.9, M2 gate |
| **GC-ADR-008** | Notification delivery and escalation | Web Push as wake-up only (declarative format, generic text, app-level acknowledgement, telemetry). Processor and transfer register. SMS escalation option. Scheduler. Header and CSP changes to GC-ADR-003. | GC-ADR-007; pilot evidence; WP-4.9 trigger |

A source record (next free **GC-SRC-012**) would cover any push service or SMS gateway that is eventually qualified. GC-SRC-002 already governs MetAlerts [V, repo].

### Proposed work-package extensions to `docs/10-roadmap/product-milestones.md`

Following the rule "Do not create another competing backlog" [V, repo], these extend existing rows or add rows under existing milestones. **The exact next free WP numbers were not checked [U]**, so new rows are named by milestone only.

| Row | Milestone | Status (proposed) | Content | Gate |
|---|---|---|---|---|
| New M1 row: Contact actions | M1 | Open | Typed optional phone and email; `tel:`/`sms:`/`mailto:`/share from Resources' private group; journey test plus 390/1280 px screenshots (D-13) | GC-ADR-006 accepted |
| New M1 row: Be om hjelp sheet | M1 | Open | Emergency-number entry; Hjelpekontakter; prepared text; opt-in one-shot location; exercise marking; usability test with people (never reported done unless run) | GC-ADR-006; owner wording |
| Extend **WP-4.2** | M4 | Open | Member statuses with 24 h expiry and coarse chosen place; pause; coordinator summary | GC-ADR-007; M2 |
| New M4 row: Help requests and responses | M4 | Candidate | Help request to chosen members; Jeg kommer / Jeg kan ikke / Sett; cancel; validity; "nobody has seen it" prompt; rate limits; RLS tests | GC-ADR-007; DPIA |
| Extend **WP-4.5** | M4 | Partial | Shared acknowledgement reused for handover and help responses | GC-ADR-007 |
| Extend **WP-4.9** | M4 | Deferred | Web Push wake-up, self-test, telemetry; SMS escalation option | GC-ADR-008; pilot trigger |
| New M4 investigation: Check-in timer | M4 | Open (investigation) | Feasibility of an Apple Check In style timer without false reassurance | Evidence only |
| Extend pilot governance row "Incident response, contact, notification and escalation" | M2 | Owner approval outstanding | Drill script; member guidance on 112/110/113; abuse reporting route | Owner |
| Extend **GC-A01 / GC-A02 / GC-A05** notes | M5 | Conditional | Cross-reference this assessment's conditions | unchanged |

**[R]** The research itself should be filed as `research/messaging-alarms-2026-12-04/`, with an intake note in `docs/02-research/`. The UI rules distilled from §5 should go into `docs/07-design/ui-contract.md` once accepted, and the terminology rows into `registers/terminology.csv`. Nothing in this report requires or authorises a deployment, and the Vercel quota hold stands.

### Owner decisions required

| # | Decision | Options | Recommended |
|---|---|---|---|
| 1 | Accept this as new product scope at all | Yes, staged / Stage 0 only / Not now | Yes, Stage 0 now; later stages as gated |
| 2 | User-to-user terminology distinct from "varsel" | Proposed table in §5 / alternatives | Approve the proposed terms or amend |
| 3 | Typed phone and email contact fields (lifts part of WP-X1) | Approve / free-text parse only | Approve, optional fields |
| 4 | Emergency-number wording and placement | In help sheet / also in Settings › About / none | In help sheet, plus a short line in About |
| 5 | Whether one-shot location may be inserted into outgoing text | Opt-in / never | Opt-in per send |
| 6 | Third-party contact data privacy and retention policy | Define now / defer Hjelpekontakter | Define now (device-only, no export) |
| 7 | Host and processors for the shared stack (WP-2.1), including region | Owner choice | Unchanged; prerequisite for Stage 1 |
| 8 | DPIA and legal review ownership, including asking Nkom about NI-ICS scope | Owner / external advisor | Before Stage 1 implementation |
| 9 | Retention periods for statuses, help requests, receipts and telemetry | Durations | Statuses 24 h; requests short (e.g. ≤ 7 days); owner sets values |
| 10 | Budget for non-pausing hosting, SMS and minute-level scheduling | Amounts / none | Only if Stage 2 is triggered |
| 11 | Minimum user age and handling of children | 13+ / adults only in pilot | Adults only in pilot (age-13 rule is [B]) |
| 12 | Whether a native shell is ever in scope | Keep GC-A01 conditional | Keep conditional |

---

## Conclusion

The research changes the question from "which messaging technology should Green Core adopt?" to "**what can Green Core promise without being trusted to deliver?**" On the evidence, the answer is more than expected. The phone's own dialer and SMS already form a dependable, universally installed, end-to-end channel that needs no operator, no processor and no push. A local-first app that puts the right contact, the right words, an optional location and "Ring 113" one tap away delivers most of the value of a "personal alarm" with none of the false reassurance. The genuinely new capability Green Core can add is not transport. It is **shared, structured, expiring coordination facts** among invited people, such as who is OK, who needs help and who is coming, sitting next to the map and the tasks they concern, where milling research says people already look for confirmation.

The implication for sequencing is sharp. Stage 0 is low-risk, needs no server, and fits the M1 personal-workspace gate, so it can proceed on owner approval of terminology and typed contacts. Everything that makes Green Core a carrier of other people's urgent information inherits the full weight of controller duties, a DPIA, possible ekom obligations, abuse resistance and operational reliability on infrastructure that pauses when idle. It should therefore wait for the shared-workspace qualification and pilot evidence the roadmap already demands. The most valuable unknown to resolve next is empirical rather than technical: whether real pilot members, under drill conditions, understand what was and was not sent.

---

## References

**Green Core and predecessor (documented observations from repository inspection)**

- `ruishinor/green-core` @ `da1371b87308b7e791faa9967e770725341bfeb7`. Files cited include `AGENTS.md`; `docs/01-product/scope.md`; `docs/04-decisions/GC-ADR-001.md`, `GC-ADR-003.md` and `GC-ADR-004.md`; `docs/05-sources/GC-SRC-002-metalerts.md`; `docs/07-design/README.md` and `ui-contract.md`; `docs/09-operations/closed-community-pilot.md` and `release-policy.md`; `docs/10-roadmap/product-milestones.md` and `checkpoint.md`; `registers/terminology.csv`; `research/ux-handbook-2026-12-03/`; `research-archive/perplexity-2026-12-01/`; `reference-slice/apps/web/src/*`; `reference-slice/apps/server/*`; `reference-slice/packages/*`.
- `ruishinor/CoRe-Awareness` @ `0f9c13a` (and `078014c`, `55f87b9`). Files cited include `LICENSE`; `README.md`; `server/pilot.js`; `server/shared-service.js`; `src/App.tsx`; `src/utils/audioAlert.ts`; `src/components/*`; `docs/CA-A04-shared-sessions.md`; `tests/shared-sessions.test.js`. Licence: all rights reserved; patterns only.

**Standards, law and regulators**

- OASIS. (2010). *Common Alerting Protocol v1.2*. https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html
- ITU-T. (2014). *X.1303bis*. https://itu.int/en/ITU-D/Emergency-Telecommunications/Documents/2020/T-REC-X.1303bis-201403-.pdf
- IETF. (2016). *RFC 8030 Generic Event Delivery Using HTTP Push*. https://www.rfc-editor.org/rfc/rfc8030
- ETSI. (2018). *Standard on pan-European mobile emergency application*. https://www.etsi.org/newsroom/news/1289-2018-03-news-etsi-releases-standard-on-pan-european-mobile-emergency-application ; ETSI. (2025). *TS 103 478 V1.3.1*. https://www.etsi.org/deliver/etsi_ts/103400_103499/103478/01.03.01_60/ts_103478v010301p.pdf
- Regjeringen. (2023). *EØS-notat: Delegert kommisjonsforordning (EU) 2023/444*. https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2023/mai/delegert-kommisjonsforordning-om-effektiv-tilgang-til-nodtjenester-gjennom-nodkommunikasjon-mot-det-felleseuropeiske-nodnummeret-112/id2985481/
- Nkom. (2025). *Veileder for ekomtilbydere – oktober 2025*. https://nkom.no/ekom-markedet/plikter-og-regelverk/plikter-for-tilbydere-av-ekomtjenester/_/attachment/download/5f61806a-4cdc-401b-8d65-9a41d88442f1:3cec7d13472363664279fe1849074e0dd9f47efd/Veileder%20for%20ekomtilbydere%20-%20oktober%202025.pdf
- Regjeringen. (2025). *Endringer i lover og forskrifter fra 1. januar 2025*. https://www.regjeringen.no/no/aktuelt/endringer-i-lover-og-forskrifter-fra-1.-januar-2025-fra-digitaliserings-og-forvaltningsdepartementet/id3079637/
- Datatilsynet. (n.d.). *DPIA list*. https://www.datatilsynet.no/globalassets/global/dokumenter-pdfer-skjema-ol/regelverk/veiledere/dpia-veileder/dpialist280119.pdf ; *WP248 (Norwegian)*. https://www.datatilsynet.no/globalassets/global/dokumenter-pdfer-skjema-ol/regelverk/edpbartikkel29gruppen/Veileder-i-vurdering-av-personvernkonsekvenser-wp-248-norsk.pdf
- CJEU. (2018). *C-25/17 Jehovan todistajat*. https://fra.europa.eu/en/caselaw-reference/cjeu-case-c-2517-judgment ; https://curia.europa.eu/jcms/jcms/p1_1189415/en
- GDPR Recital 18. https://luxgap.com/lois/rgpd/cons-18/?lang=en
- WilmerHale. (2025, 1 December). *European Court of Justice to review challenge to EU-US DPF*. https://www.wilmerhale.com/en/insights/blogs/wilmerhale-privacy-and-cybersecurity-law-blog/20251201-european-court-of-justice-to-review-challenge-to-eu-us-data-privacy-framework ; IAPP. https://iapp.org/news/a/european-general-court-dismisses-latombe-challenge-upholds-eu-us-data-privacy-framework
- NSI. (2022). *Technical Bulletin 0063: BS 8484:2022*. https://documents.nsi.org.uk/wp-content/uploads/2022/08/NSI-Technical-Bulletin-No-0063-Publication-of-BS-8484_2022.pdf
- SIS. (2014). *SS 91100*. https://www.sis.se/en/produkter/health-care-technology/aids-for-disabled-or-handicapped-persons/general/ss911002014/ ; CENELEC. (2018). *CLC/TS 50134-9*. https://standards.iteh.ai/catalog/standards/clc/c68b7193-129e-4ad8-b440-0becc5cb38f4/clc-ts-50134-9-2018
- MET Norway. (n.d.). *MetAlerts 2.0*. https://api.met.no/weatherapi/metalerts/2.0/

**Platforms and vendors**

- Apple. (n.d.). *Sending web push notifications in web apps and browsers*. https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md
- WebKit. (2025). *Meet Declarative Web Push*. https://webkit.org/?p=16535
- Mozilla. (n.d.). *autopush-rs HTTP API*. https://mozilla-services.github.io/autopush-rs/http.html
- Android Open Source Project. (n.d.). *Full-screen intent limits*. https://source.android.com/docs/core/permissions/fsi-limits?hl=en ; Android. *Android 14 behaviour changes*. https://developer.android.com/about/versions/14/behavior-changes-14
- newly.app. (2026, 31 May). *How to get the Apple Critical Alerts entitlement*. https://newly.app/articles/critical-alerts-entitlement
- Chrome Developers. (2020). *Notification permission data in CrUX*. https://developer.chrome.com/blog/notification-permission-data-in-crux/
- Vercel. (2026). *Hobby plan*. https://vercel.com/docs/plans/hobby.md ; *Cron usage and pricing*. https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing.md
- Supabase. (2026). *Pricing*. https://supabase.com/pricing?from=yinji.org ; *Project pausing*. https://supabase.com/docs/guides/platform/free-project-pausing
- Twilio. (2026). *SMS pricing Norway*. https://www.twilio.com/en-us/sms/pricing/no ; sent.dm. (2025). *Norway SMS pricing*. https://www.sent.dm/resources/norway-sms-pricing ; GatewayAPI. (2025). https://gatewayapi.com/blog/telenor-introduces-tiered-sms-pricing-in-norway-and-denmark-what-does-this-mean-for-you/ ; LINK Mobility. https://docs.linkmobility.com/regulatory-guidelines/sender-id/norway
- ntfy. (n.d.). *FAQ*. https://docs.ntfy.sh/faq/
- dontkillmyapp.com. (n.d.). https://dontkillmyapp.com/
- Apple. (n.d.). *Personal Safety User Guide: Check In*. https://support.apple.com/guide/personal-safety/ips56b5bc469/web
- Norsk Luftambulanse. (n.d.). *Hjelp 113 FAQ*. https://norskluftambulanse.no/en/hjelp-113-frequently-asked-questions/
- Norges Røde Kors. (n.d.). *Tilgang til CIM-appen*. https://www.rodekors.no/globalassets/_tilbud-og-aktiviteter/_beredskap-og-hjelpekorps/_beredskap/cim/tilgang-til-cim-appen-v2.pdf
- Resgrid. (n.d.). *resgrid/core*. https://github.com/resgrid/core

**Messaging ecosystems**

- The Register. (2026, 9 February). *Matrix messaging gaining ground in government IT*. https://www.theregister.com/on-prem/2026/02/09/matrix-messaging-gaining-ground-in-government-it/4663932?td=rt-4a
- The Register. (2025, 13 August). *Matrix admits…*. https://www.theregister.com/2025/08/13/secure_chat_darling_matrix_admits/ ; Matrix.org. (2025). *Project Hydra*. https://matrix.org/blog/2025/08/project-hydra-improving-state-res/ ; NVD. *CVE-2025-49090*. https://nvd.nist.gov/vuln/detail/cve-2025-49090
- Element. (2026, 10 February). *An Element Web for the future*. https://element.io/blog/an-element-web-for-the-future/
- newreleases.io. (2026). *converse.js v14.0.0*. https://newreleases.io/project/github/conversejs/converse.js/release/v14.0.0 ; Prosody. *13.0.5*. https://prosody.im/doc/release/13.0.5
- AlternativeTo. (2026, 9 November). *Delta Chat drops unencrypted email*. https://alternativeto.net/news/2026/11/delta-chat-drops-unencrypted-email-adds-decentralized-onboarding-across-community-relays/
- ts-mls. (2026). *README v1.6.2*. https://cdn.jsdelivr.net/npm/ts-mls@1.6.2/README.md ; OpenMLS. https://github.com/openmls/openmls ; AWS. *mls-rs*. https://github.com/awslabs/mls-rs
- PkgPulse. (2026, 9 March). *Convex vs InstantDB vs ElectricSQL*. https://www.pkgpulse.com/guides/convex-vs-instantdb-vs-electricsql-real-time-sync-2026
- The Emergency Management Network. (2026, 21 August). *The mesh is already here*. https://emnetwork.substack.com/p/the-mesh-is-already-here

**Research, incidents and public warning**

- National Academies of Sciences, Engineering, and Medicine. (2018). *Emergency Alert and Warning Systems*. https://www.nationalacademies.org/read/24935/chapter/3 ; START. *Milling and Public Warnings*. https://www.start.umd.edu/publication/milling-and-public-warnings
- Chatterjee, R., et al. (2018). *The Spyware Used in Intimate Partner Violence*. IEEE S&P. https://www.cs.cornell.edu/~rahul/papers/IPV_Spyware.pdf
- UpGuard. (2026, 23 September). *Everything Everywhere: systemic data exposure in Supabase apps*. https://www.upguard.com/labs/research/everything-everywhere-systemic-data-exposure-in-supabase-apps
- The Register. (2024, 13 June). *Tile/Life360 extortion*. https://www.theregister.com/2024/06/13/tile_life360_extortion/ ; The Markup. (2021). https://themarkup.org/privacy/2021/12/06/the-popular-family-safety-app-life360-is-selling-precise-location-data-on-its-tens-of-millions-of-user ; IAPP. https://iapp.org/news/b/class-action-claims-bluetooth-tracker-helped-stalkers-locate-victims
- GearJunkie. (2023). *Apple's crash detection 911 false alarms*. https://gearjunkie.com/news/apples-crash-detection-911-false-alarms ; MacRumors. (2023, 14 January). https://www.macrumors.com/2023/01/14/apple-feedback-on-false-911-calls/
- Wikipedia. (n.d.). *Nødvarsel*. https://en.wikipedia.org/wiki/N%C3%B8dvarsel ; Security World Market. (n.d.). *9 av 10 fikk nødvarsel på mobil*. https://www.securityworldmarket.com/no/Nyheter/Bedriftsnyheter/9-av-10-fikk-nodvarsel-pa-mobil ; *Hjelp 113 nær to millioner nedlastninger*. https://www.securityworldmarket.com/no/Nyheter/Bedriftsnyheter/appen-hjelp-113-naer-to-millioner-nedlastninger
- WebKit Bugzilla 273063. https://bugs.webkit.org/show_bug.cgi?id=273063 ; Apple Developer Forums 786360. https://developer.apple.com/forums/thread/786360 ; Discourse Meta. https://meta.discourse.org/t/push-notification-subscription-in-ios-pwa-silently-failing-because-of-sw-not-controlling-the-app/402645/4?tl=en ; GitHub mgwedd/eido #40. https://github.com/mgwedd/eido/issues/40
