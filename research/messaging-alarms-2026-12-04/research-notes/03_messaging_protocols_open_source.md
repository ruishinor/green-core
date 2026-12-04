# Open-source messaging protocols, platforms and components for selective 1:1 / small-group messaging in Green Core (map-first, local-first PWA, React/TS, Vercel free tier, solo developer)

Retrieval date for all sources: 2026-12-04 (unless the source carries its own date, given inline). Research budget was limited (~15 tool calls), so many items in the brief are listed under Gaps rather than verified. Items from prior knowledge that were NOT re-verified this session are explicitly marked "unverified" and kept out of Cited Findings.

## 1. Matrix (protocol, servers, SDKs, public-sector use, security, hosting/embedding)

### Takeaway
Matrix is the most mature open, federated, E2EE-capable protocol with real public-sector adoption in Europe (Bundeswehr/BWI, France's Tchap, Swiss Post, Austrian healthcare, UN, ICC), and its server/client ecosystem is actively released in 2026. But it carries protocol-level complexity (a 2025 breaking security fix required a new room version and manual room upgrades), the web SDK story is mid-transition (Element Web being incrementally re-architected onto the Rust SDK via WebAssembly), and it requires running a homeserver — none of which fits Vercel's free tier. For a solo developer it is an "integrate an external Matrix deployment" option, not an "embed cheaply" option.

### Cited Findings
**Adoption / public sector (mostly vendor-adjacent or press reporting of vendor statements)**
- The Register (Feb 2026, FOSDEM-timed) reports Matrix is used by: the UN (in-house air-gapped comms tool), the International Criminal Court (moving to openDesk, which uses Element for chat), the Bundeswehr and its IT supplier BWI (adopting openDesk via ZenDiS), Swiss Post, the Austrian healthcare system, the French government (Tchap chat and Visio in La Suite), the Ukrainian government, and a new Dutch peer-to-peer network. Per co-founder Matthew Hodgson, Matrix is in talks with ~35 countries; ten more governments sent representatives to the 2025 Matrix conference. No user totals are given. — [The Register, 2026-02-09](https://www.theregister.com/on-prem/2026/02/09/matrix-messaging-gaining-ground-in-government-it/4663932?td=rt-4a)
- Same article: Matrix 2.0 (faster sync/startup, multi-user VoIP via Element Call) was released in late 2024, but the Foundation had not yet published a final formal Matrix 2.0 specification as of Feb 2026, though the code is in use. Element sells paid Element Pro and Element Server Suite Pro alongside the FOSS versions. — [The Register, 2026-02-09](https://www.theregister.com/on-prem/2026/02/09/matrix-messaging-gaining-ground-in-government-it/4663932?td=rt-4a)
- The Register also links to a Sept 2025 matrix.org homeserver outage after a RAID failure (a reliability datapoint for anyone relying on the matrix.org public server). — [The Register, 2026-02-09](https://www.theregister.com/on-prem/2026/02/09/matrix-messaging-gaining-ground-in-government-it/4663932?td=rt-4a)
- France's DINUM became the first government to join the Matrix.org Foundation (Oct 2025). — [Matrix.org blog](https://matrix.org/blog/2025/10/dinum/) (title only seen in search results; not fetched)
- Vendor case pages exist for BwMessenger/Bundeswehr, BundesMessenger, and NATO NI2CE Messenger (vendor claims; not fetched) — [Element BwMessenger](https://element.io/matrix-in-germany/projects/bwmessenger); [Element: NATO NI2CE](https://element.io/blog/nato-ni2ce-messenger-utilises-the-power-of-decentralised-communication/); [Element: Bundeswehr case study](https://element.io/case-studies/bundeswehr); [EU OSOR: Matrix pilot BwMessenger](https://interoperable-europe.ec.europa.eu/collection/open-source-observatory-osor/news/matrix-pilot-bwmessenger)
- Heise reports Swedish authorities communicating interoperably across Matrix messenger and Rocket.Chat (i.e. Rocket.Chat's Matrix federation used in practice). — [heise](https://heise.de/-11316951) (search result title; not fetched)

**Security (independent/press + Matrix's own disclosures)**
- In Aug 2025 Matrix disclosed two "high severity" protocol vulnerabilities (one is CVE-2025-49090) in state resolution. Fixing required a *breaking* change: servers must support Room Version 12 (spec v1.16), each room must be manually upgraded to v12, and clients must upgrade. Server release 2025-08-11; matrix.org moved to room v12 in Sept 2025. Risk was characterised as low for single-instance/non-federated deployments ("nothing you need to do urgently"), higher for open federation; Element said not critical and not seen exploited. — [The Register, 2025-08-13](https://www.theregister.com/2025/08/13/secure_chat_darling_matrix_admits/); [Matrix.org: Project Hydra](https://matrix.org/blog/2025/08/project-hydra-improving-state-res/); [NVD CVE-2025-49090](https://nvd.nist.gov/vuln/detail/cve-2025-49090)

**Ecosystem activity in 2026 (Matrix's own weekly blog)**
- Week of 2026-08-14: Synapse v1.159.0rc1 (2026-08-11); continuwuity (community Rust homeserver, successor of conduwuit) v26.7.3 security release with two vulnerability fixes (one "very high priority" for SMTP-enabled servers) and v26.8.0-alpha.1 targeting lower resource load, faster federation, sticky events and sliding-sync fixes; Element X iOS 26.08.2 and Android 26.08.1 (adds push for live-location-share start, MSC4505). No Dendrite, conduwuit or Tuwunel releases that week. — [This Week in Matrix 2026-08-14](https://matrix.org/blog/2026/08/14/this-week-in-matrix-2026-08-14/)
- Live location sharing exists as a Matrix feature (MSC4505 push notifications for live-location-share starts in Element X Android). — [This Week in Matrix 2026-08-14](https://matrix.org/blog/2026/08/14/this-week-in-matrix-2026-08-14/)

**Web SDK / embedding**
- Element Web (launched 2015 with matrix-js-sdk) is not being rewritten but incrementally refactored (FOSDEM 2026): UI is being split into shared, logic-free components (Vite + Storybook), MVVM architecture where models can be JS SDK, Rust SDK or in-memory stores; integrating the Rust SDK into Element Web via WebAssembly (including sync) is a "key long-term goal". No bundle-size or benchmark numbers were given. — [Element blog: An Element Web for the future, 2026-02-10](https://element.io/blog/an-element-web-for-the-future/)
- A Rust crypto WASM binding for JS exists (`matrix-rust-sdk-crypto-web` / `@matrix-org/matrix-sdk-crypto-wasm`). — [GitHub matrix-rust-sdk-crypto-web](https://github.com/matrix-org/matrix-rust-sdk-crypto-web) (search result only)
- matrix-js-sdk was at v41.5.0 on unpkg at time of search. — [unpkg matrix-js-sdk@41.5.0](https://app.unpkg.com/matrix-js-sdk@41.5.0/files/README.md) (version seen in URL only)

### Inferences
- For Green Core, the realistic Matrix path is: (a) run or rent a homeserver (Synapse needs Postgres + a long-running process; continuwuity is a lighter single-binary Rust option) — impossible on Vercel serverless alone; (b) use matrix-js-sdk + crypto-wasm in the PWA, which adds a substantial WASM payload and the full device-verification / key-backup UX burden; or (c) simply deep-link users to Element/Element X with a pre-created room. Option (c) gives E2EE and public-sector credibility for near-zero code.
- The 2025 room-v12 episode shows that adopting Matrix means inheriting protocol-upgrade operations work; a non-federated private homeserver reduces exposure (per the Register's risk breakdown).
- Public-sector deployments (BwMessenger, Tchap, TI-Messenger) are professionally run by vendors/state IT; they are evidence of protocol viability, not of solo-developer feasibility.

### Gaps
- Not verified this session: matrix.org account/registration policies and terms on third-party apps using matrix.org accounts; Matrix hosting costs (e.g. Element Server Suite pricing, cheapest managed hosts in EU/Norway); Synapse RAM footprint; MLS-in-Matrix status (MSC2883/"MIMI"); sliding sync now native in Synapse (unverified recall: the sliding-sync proxy was retired in favour of native Simplified Sliding Sync in Synapse during 2024–25).
- Not verified: German Gematik TI-Messenger specifics (unverified recall: TI-Messenger is a Matrix-based standard for healthcare mandated by gematik with multiple certified vendors); the 2022 Royal Holloway/ETH "Practically-exploitable Cryptographic Vulnerabilities in Matrix" paper and the 2024 libolm deprecation/timing side-channel issue — both are relevant to E2EE trust but were not fetched.
- No measured bundle size for matrix-js-sdk + crypto WASM was found; needs a local `npm pack`/bundlephobia check.
- Widget API (embedding Green Core map inside Element as a widget) not researched.

## 2. XMPP (Prosody, ejabberd, Converse.js, OMEMO)

### Takeaway
XMPP remains alive and actively maintained in 2026: Converse.js v14.0.0 (June 2026) is an embeddable browser client with OMEMO 2 support via a WASM crypto module, and Prosody 13.0.x is receiving security releases. It is lighter to self-host than Matrix but still needs a persistent server, and browser OMEMO has its own operational caveats.

### Cited Findings
- Converse.js v14.0.0 released 2026-06-26: adds OMEMO 2 (`urn:xmpp:omemo:2`, XEP-0420 Stanza Content Encryption); OMEMO now uses a WebAssembly crypto module (libomemo), so sites with strict CSP must add `'wasm-unsafe-eval'`; CJS build removed (ESM only, `<script type="module">`); PubSub API methods added. — [newreleases.io: converse.js v14.0.0](https://newreleases.io/project/github/conversejs/converse.js/release/v14.0.0)
- NLnet has funded a Converse.js OMEMO project. — [NLnet: Converse.js-OMEMO](https://nlnet.nl/project/Converse.js-OMEMO/) (search result only)
- Prosody 13.0.x series is current, with 13.0.4 and a 13.0.5 security release announced. — [Prosody 13.0.5 release notes](https://prosody.im/doc/release/13.0.5); [prosody-dev ANN 13.0.5](https://groups.google.com/g/prosody-dev/c/g_j6RTqCS-0) (search results only)
- XMPP Standards Foundation publishes monthly newsletters through 2026 (e.g. May and June 2026 editions), indicating an active ecosystem. — [XMPP Newsletter May 2026](https://xmpp.org/2026/06/the-xmpp-newsletter-may-2026/)

### Inferences
- Converse.js can be dropped into a React PWA as an embedded/overlay chat, but it brings its own UI framework (Lit-based) and styling; tight map-first integration would need custom work.
- Prosody is small enough to run on a ~EUR 4–5/month EU VPS (Hetzner etc.), but that is still an always-on server outside Vercel. (Cost figure is an inference, not sourced.)

### Gaps
- ejabberd status, Converse.js licence (unverified recall: MPL-2.0) and bundle size, and any emergency-services XMPP deployments were not researched.

## 3. Delta Chat / chatmail / webxdc; SimpleX; Signal Protocol; Briar; Meshtastic; others

### Takeaway
Delta Chat has moved decisively away from "email client" toward a key-identified, encrypted-only messenger over community chatmail relays (Nov 2026), with mini-apps (webxdc) as an extension model — interesting as an external app to deep-link to, not as an embeddable SDK. Off-grid options (Briar, Meshtastic/MeshCore LoRa) are seeing grassroots emergency use but are complements, not web-integrable messaging backends.

### Cited Findings
- Delta Chat (blog post 2026-11-07, reported 2026-11-09): new profiles automatically connect to multiple community-run chatmail relays (joins the fastest, then adds two more, three total); incoming fetched from all, outgoing falls back if one fails; profiles no longer show an email address and are identified only by encryption key; Delta Chat will drop unencrypted email entirely, making encryption mandatory, legacy unencrypted chats read-only; remains interoperable with OpenPGP (RFC 9580)/PGP-MIME clients; Autocrypt v2 added post-quantum support in May 2026; forward secrecy "planned"; new pinned messages (including mini-apps), channel reactions. — [AlternativeTo, 2026-11-09](https://alternativeto.net/news/2026/11/delta-chat-drops-unencrypted-email-adds-decentralized-onboarding-across-community-relays/)
- Delta Chat publicly presented moving "from e-mail messaging to peer-to-peer realtime networking" (webxdc realtime) at FOSDEM 2025. — [FOSDEM 2025](https://fosdem.org/schedule/event/fosdem-2025-5853-delta-chat-from-e-mail-messaging-to-peer-to-peer-realtime-networking) (search result only)
- SimpleX Chat is at 6.5.x in 2026. — [APKMirror: SimpleX Chat 6.5.2](https://www.apkmirror.com/?p=13889936) (search result title only)
- Briar is being promoted for disaster connectivity when networks fail (Philippines press, June 2026). — [Manila Bulletin, 2026-06-09](https://mb.com.ph/2026/06/09/when-the-lines-go-down-how-briar-can-keep-people-connected-in-times-of-disaster) (search result only; not fetched)
- Meshtastic and MeshCore are described by an emergency-management practitioner as open projects enabling inexpensive, decentralised LoRa mesh networks that "carry short text messages and small amounts of data" without cellular or internet, and community members are building such networks in jurisdictions often without informing emergency managers (Aug 2026). — [The Emergency Management Network, 2026-08-21](https://emnetwork.substack.com/p/the-mesh-is-already-here)
- Other documented Meshtastic emergency uses (search-result level, not fetched): ARDC grant for Meshtastic for wildfire fighters in Argentina; Seeed/Philippines disaster-resilience deployments (vendor blog, July 2025); a European cave-rescue association (ECRA) Meshtastic communications document (March 2026); an arXiv paper (2509.22568) on the topic. — [ARDC](https://www.ardc.net/?p=10166); [Seeed Studio, 2025-07-03](https://www.seeedstudio.com/blog/2025/07/03/empowering-disaster-resilience-in-the-philippines-with-sensecap-t1000-e-meshtastic-solutions/); [ECRA PDF](https://caverescue.eu/wp-content/uploads/2026/03/ECRA-Communications-Meshtastic-1.00.pdf); [arXiv 2509.22568](https://arxiv.org/pdf/2509.22568)

### Inferences
- Delta Chat is attractive for Green Core as a recommended external app (no phone number, EU community relays, encrypted-only), and webxdc could in principle host a small Green Core "mini-app" shared inside a Delta Chat group — but there is no web-embeddable Delta Chat client for a PWA.
- Meshtastic offers a Web Bluetooth/Web Serial JS client path (unverified) that a PWA could use to send short text when the internet is down; this is a niche, hardware-dependent extension.

### Gaps
- Not verified: libsignal licence (unverified recall: AGPL-3.0; Signal does not permit third-party clients on its servers), Wire/Wire's MLS rollout, Berty/Wesh status, Briar Mailbox, SimpleX licence (AGPL) and server costs, Rocket.Chat/Mattermost/Zulip licences and free-tier status. These should be checked if the report writer needs them.

## 4. MLS (RFC 9420) implementations usable from a browser

### Takeaway
MLS is standardised (RFC 9420) and there are browser-usable implementations (ts-mls in pure TypeScript, MIT; OpenMLS and AWS mls-rs in Rust, compilable to WASM), but ts-mls explicitly has not been audited, and MLS alone is only a group-key layer: a solo developer would still have to build delivery service, authentication service, device management and key-package distribution.

### Cited Findings
- ts-mls: MIT licence; aims to be a full RFC 9420 implementation; runs in browsers, Node.js 20+ and serverless; core dependency `@hpke/core` with optional `@noble/*` and `@hpke/*` packages per ciphersuite; supports classical suites 1–7 plus ML-KEM, X-Wing hybrid and ML-DSA post-quantum suites; README states it "has not undergone a formal security audit" and "may contain undiscovered vulnerabilities", recommending independent review for production. — [ts-mls README (v1.6.2)](https://cdn.jsdelivr.net/npm/ts-mls@1.6.2/README.md)
- OpenMLS (Rust) is maintained on GitHub and has Dart bindings published on pub.dev (v4.0.0); AWS maintains mls-rs (0.55.x on docs.rs). — [OpenMLS GitHub](https://github.com/openmls/openmls); [pub.dev openmls](https://pub.dev/packages/openmls); [awslabs/mls-rs](https://github.com/awslabs/mls-rs); [docs.rs mls-rs 0.55.1](https://docs.rs/crate/mls-rs/0.55.1)

### Inferences
- Building E2EE on MLS for Green Core would be a research-grade project; for a solo dev it is a poor trade versus either (a) server-trusted messaging with transport TLS + RLS, or (b) delegating E2EE to an existing app/protocol.

### Gaps
- No academic MLS security analyses were fetched this session; no data on ts-mls bundle size or adoption.

## 5. Local-first sync / CRDT and BaaS realtime backends (free tiers, lock-in, residency)

### Takeaway
A minimal message/event table on a BaaS is cheapest to build. Supabase's free tier (as of 2026-12-04) includes 200 concurrent realtime connections and 2M realtime messages/month, ample for small authorised groups, with Postgres RLS for access control — but free projects pause after a week of inactivity, a real hazard for a preparedness app. Convex and InstantDB are hosted-only (lock-in); ElectricSQL is MIT and self-hostable on Postgres.

### Cited Findings
- Supabase Free plan (pricing page retrieved 2026-12-04): 500 MB database per project; 50,000 MAU; 5 GB egress; Realtime 200 concurrent peak connections and 2 million messages/month; 500,000 Edge Function invocations; two active projects; projects pause after one week of inactivity. Pro: USD 25/month; Realtime 500 concurrent peak connections (then USD 10 per 1,000) and 5M messages (then USD 2.50 per million). Regions listed on a separate page (not fetched). — [Supabase pricing](https://supabase.com/pricing?from=yinji.org)
- Convex: free tier 1M function calls and 64 MB storage/month (per third-party guide); described as fully managed with no self-hosting option; no offline writes. InstantDB: free tier 10K monthly rows; no supported self-host path as of 2026; partial offline via optimistic updates. ElectricSQL: sync layer MIT-licensed, self-hostable on any Postgres, full offline/local-first with SQLite client. (Third-party guide dated 2026-03-09; figures not verified against vendor pages.) — [PkgPulse, 2026-03-09](https://www.pkgpulse.com/guides/convex-vs-instantdb-vs-electricsql-real-time-sync-2026)
- Conflict: the PkgPulse claim that Convex has "no self-hosting option" should be treated with caution — Convex's docs have a production limits page, and Convex open-sourced its backend (unverified recall, 2025). — [Convex limits docs](https://docs.convex.dev/production/state/limits) (not fetched)

### Inferences
- For small authorised groups, a `messages` table (sender, group_id, body, geo-ref, created_at) with Supabase RLS restricting reads to group members, plus Realtime postgres-changes or broadcast, is probably the smallest viable implementation, and it reuses whatever auth Green Core already has. E2EE would not be provided; messages are readable by the backend operator.
- Inactivity pausing on the free tier is a material reliability risk for an emergency app that may sit idle; a cron ping or a Pro plan mitigates it.
- Local-first libraries (Automerge, Yjs, Jazz, Evolu, Triplit, PowerSync, Replicache/Zero) can give offline-queued messages that sync later; message streams are append-only so CRDT merge complexity is low, and a simple outbox in IndexedDB may suffice.

### Gaps
- Not verified this session: Firebase Spark limits (unverified recall: RTDB 100 simultaneous connections, Firestore 50K reads/20K writes per day); Appwrite, PocketBase, Cloudflare Durable Objects/PartyKit free limits; PowerSync, Jazz, Triplit, Evolu, InstantDB current pricing pages; Supabase EU region list (unverified recall: Frankfurt, London, Paris, Stockholm available; no Norway region); bundle sizes of Yjs/Automerge.

## 6. Embed vs build vs deep-link; moderation, metadata, retention, key-management UX

### Takeaway
Evidence gathered points to three tiers: deep-link out (near zero cost, E2EE delegated to Signal/Delta Chat/Element), build a minimal server-trusted message table on the shared BaaS (low cost, full control, no E2EE), or embed a full protocol (Matrix/XMPP: high operational and UX burden — homeserver, upgrades like room v12, device verification). The public-sector Matrix successes are all vendor-operated deployments.

### Cited Findings
- Matrix's own security update shows protocol upgrades can require coordinated server+client+per-room action, illustrating the ops burden of embedding a full federated protocol. — [The Register, 2025-08-13](https://www.theregister.com/2025/08/13/secure_chat_darling_matrix_admits/)
- Delta Chat's rationale for dropping unencrypted email: unencrypted email leaks content and metadata to providers, and mixed secure/insecure UIs confuse users — a general lesson on avoiding mixed-security UX. — [AlternativeTo, 2026-11-09](https://alternativeto.net/news/2026/11/delta-chat-drops-unencrypted-email-adds-decentralized-onboarding-across-community-relays/)
- Converse.js OMEMO requires CSP `'wasm-unsafe-eval'` — an example of hidden integration costs of browser E2EE. — [newreleases.io: converse.js v14.0.0](https://newreleases.io/project/github/conversejs/converse.js/release/v14.0.0)
- Community-built mesh networks are appearing outside official emergency structures, often without the knowledge of emergency managers. — [The Emergency Management Network, 2026-08-21](https://emnetwork.substack.com/p/the-mesh-is-already-here)

### Inferences
- Recommended layering for a solo developer: (1) deep-links/Web Share API for E2EE conversations (sms:, tel:, Signal/WhatsApp share URLs, Element matrix.to links) — zero backend; (2) a small in-app message/event table on the existing BaaS for app-context messages (e.g. "I'm at the meeting point" pinned to the map), with RLS and a short retention policy; (3) optionally, a Matrix room per group on a hosted EU homeserver later, if E2EE in-app becomes a hard requirement.
- An in-app server-trusted table creates moderation and retention obligations (abuse reports, blocking, deletion, GDPR data-subject requests) that deep-linking avoids.

### Gaps
- No empirical study was found (in the limited budget) comparing small teams' success with embedding Matrix vs building minimal chat vs deep-linking.
- Web Share API / sms: URI support details on iOS PWAs and Signal/WhatsApp share-intent URL formats were not verified.
- Academic work on Matrix metadata leakage (homeserver sees room membership, timing) and key-verification UX usability studies were not fetched.
