# Privacy, security, legal, abuse and human-factors risks (adversarial case) for adding messaging, group alerts, location-attached help requests and personal alarms to a solo-developed Norwegian preparedness PWA

Research date: 4 December 2026. Labels used: **[LAW]** = binding legal text or court judgment; **[GUIDANCE]** = regulator or authority guidance; **[VENDOR]** = platform documentation; **[RESEARCH]** = peer-reviewed or security-research finding; **[OPINION]** = commentary, analysis, or my own inference. Items marked "(background knowledge, not re-verified this session)" come from my prior knowledge. I did not fetch a primary source for them in this session, so the report writer should treat them as needing a citation check.

---

## 1. GDPR / Norwegian law: lawful basis, household exemption, Art. 9, DPIA, processors and transfers, children, ePrivacy/ekom

### Takeaway
Once the developer runs a server-side relay for messages, group membership or location, they are almost certainly a **controller**. The household exemption protects users who talk to their own family. It does not protect the operator of the service. Help requests that carry health details bring in Art. 9. Location combined with any other high-risk criterion triggers a mandatory DPIA under Datatilsynet's list. US-hosted BaaS and push services rely on the EU-US Data Privacy Framework, which survived the General Court in September 2025 but is under appeal at the CJEU. The new Norwegian ekomlov (in force 1 January 2025) also reaches number-independent interpersonal communications services, so in-app messaging can bring confidentiality and lawful-access duties.

### Cited Findings
- **[LAW] Household exemption is narrow.** In *Jehovan todistajat* (C-25/17, judgment 10 July 2018), the CJEU held that a religious community can be a (joint) controller of personal data its members collect, and that the household exemption does not cover activity whose purpose is to make data accessible to an unrestricted number of people or that reaches outside the private sphere — [CJEU press release / FRA case page](https://fra.europa.eu/en/caselaw-reference/cjeu-case-c-2517-judgment); [Curia](https://curia.europa.eu/jcms/jcms/p1_1189415/en). Earlier rulings point the same way: *Lindqvist* C-101/01 (2003) [summary](https://www.thomashelbing.com/en/wissen/dsgvo-hub/rechtsprechung/1.4.43-eugh-lindqvist) and *Ryneš* C-212/13 (2014) [summary](https://www.thomashelbing.com/en/wissen/dsgvo-hub/rechtsprechung/1.4.20-eugh-rynes).
- **[LAW] GDPR Recital 18** says the Regulation still applies to controllers or processors that provide the means for personal or household activities. That is the position of an app operator — [Recital 18 text (luxgap)](https://luxgap.com/lois/rgpd/cons-18/?lang=en).
- **[GUIDANCE] Datatilsynet DPIA list** ("Processing operations subject to the requirement of a data protection impact assessment", based on WP248). Relevant items:
  - Item 7, location data combined with at least one other criterion (sensitive or highly personal data; systematic monitoring).
  - Item 4, innovative technology combined with sensitive data.
  - Item 13, commercial products or services that predict health, behaviour, **location or route**.
  - The list is non-exhaustive, and controllers must still assess high risk — [Datatilsynet DPIA list PDF](https://www.datatilsynet.no/globalassets/global/dokumenter-pdfer-skjema-ol/regelverk/veiledere/dpia-veileder/dpialist280119.pdf); [Datatilsynet: when a DPIA is required](https://www.datatilsynet.no/rettigheter-og-plikter/virksomhetenes-plikter/vurdering-av-personvernkonsekvenser/nar-ma-man-gjennomfore-en-vurdering-av-personvernkonsekvenser/). The PDF itself carries no visible date; the filename suggests 28 January 2019.
- **[GUIDANCE] WP248 rev.01** (the DPIA guidelines endorsed by the EDPB) is available in Norwegian on Datatilsynet's site. Its criteria include vulnerable data subjects (children, people in distress), sensitive data and systematic monitoring — [WP248 Norwegian](https://www.datatilsynet.no/globalassets/global/dokumenter-pdfer-skjema-ol/regelverk/edpbartikkel29gruppen/Veileder-i-vurdering-av-personvernkonsekvenser-wp-248-norsk.pdf).
- **[LAW] EU-US Data Privacy Framework status.**
  - The General Court dismissed *Latombe v Commission* on 3 September 2025 and upheld the July 2023 adequacy decision.
  - Latombe appealed to the CJEU on 31 October 2025, and the appeal is pending.
  - WilmerHale advises organisations to keep mapping US data flows, maintain SCCs as a fallback, and watch EO 14086 and FISA 702 — [WilmerHale, 1 Dec 2025](https://www.wilmerhale.com/en/insights/blogs/wilmerhale-privacy-and-cybersecurity-law-blog/20251201-european-court-of-justice-to-review-challenge-to-eu-us-data-privacy-framework); [IAPP](https://iapp.org/news/a/european-general-court-dismisses-latombe-challenge-upholds-eu-us-data-privacy-framework); [Bird & Bird](https://cm.twobirds.com/en/insights/2025/euus-data-privacy-framework-survives-legal-challenge-what-the-latombe-decision-means-for-internation).
  - I found no source confirming a CJEU judgment on the appeal by December 2026 (see Gaps).
- **[GUIDANCE] Ekomloven (new Act, in force 1 January 2025) and NI-ICS.** Nkom's provider guide (October 2025) treats "nummeruavhengige person-til-person-kommunikasjonstjenester" as within the ekom rules:
  - They are **exempt from registration** (§ 2-1).
  - All ekom providers have **confidentiality (taushetsplikt) about users' use of services** (§ 3-10) and must **enable lawful access** to end-user information and traffic (§ 3-12).
  - Providers of publicly available person-to-person services must publish terms of supply (§ 4-3 with ekomforskriften § 4-1). For NI-ICS, the terms must say whether emergency-service access is supported.
  - The guide does not define the threshold (e.g. "normally provided for remuneration"). It also does not address the ancillary-feature carve-out or security duties, and it tells providers to contact Nkom for scope questions — [Nkom Veileder for ekomtilbydere, Oct 2025](https://nkom.no/ekom-markedet/plikter-og-regelverk/plikter-for-tilbydere-av-ekomtjenester/_/attachment/download/5f61806a-4cdc-401b-8d65-9a41d88442f1:3cec7d13472363664279fe1849074e0dd9f47efd/Veileder%20for%20ekomtilbydere%20-%20oktober%202025.pdf); [Regjeringen: changes from 1 Jan 2025](https://www.regjeringen.no/no/aktuelt/endringer-i-lover-og-forskrifter-fra-1.-januar-2025-fra-digitaliserings-og-forvaltningsdepartementet/id3079637/).
- (Background knowledge, not re-verified this session) **[LAW]**
  - **EECC Directive 2018/1972 Art. 2(5)–(7):** an "interpersonal communications service" excludes services where interpersonal communication is "a minor ancillary feature that is intrinsically linked to another service". The definition is tied to services "normally provided for remuneration", and the CJEU and BEREC read remuneration broadly to include data or advertising.
  - **GDPR Art. 9(2)(a)/(c):** health data in a help request needs explicit consent, or the vital-interests ground where the person is incapable of consenting.
  - **Art. 28:** a data processing agreement (DPA) is required with each processor (Supabase, Vercel, push gateways).
  - **Norwegian personopplysningsloven § 5:** sets the age of digital consent at 13.
  - **Ekomloven § 3-15 (formerly § 2-7b):** storage or access on the user's device needs consent unless strictly necessary for a service the user requested.

### Inferences
- **[OPINION]** "Users are just private individuals helping each other" is a misleading assumption for the operator. Under Recital 18 and C-25/17, the developer who designs the group, membership and alarm logic decides purposes and means, so the developer is a controller (possibly a joint controller with group admins). The developer must have a lawful basis, an Art. 13 notice, data-subject rights handling, a record of processing (ROPA), breach notification within 72 hours, and DPAs.
- **[OPINION]** A "help request with location plus free text" will routinely carry health data (for example "fallen, broken hip, diabetic"). Art. 9 applies even when no health field exists. Mitigation: no free-text medical fields, a prominent warning, short retention, and preferring structured non-health codes (for example "need help, not injured / injured").
- **[OPINION]** Datatilsynet's DPIA list item 7, combined with vulnerable subjects (elderly people, children, people in an emergency) and systematic monitoring (continuous sharing), makes a **DPIA mandatory in practice** for continuous location sharing or personal alarms. One-shot location attached to a single help request is more defensible but still worth a documented DPIA.
- **[OPINION]** Transfers: Supabase (choose the EU region, e.g. Frankfurt), Vercel functions, FCM/APNs/Mozilla push and any AI API are US companies, so data is exposed to the FISA 702 risk regardless of region. With a pending CJEU appeal, a fallback (SCCs plus a transfer impact assessment, TIA) and end-to-end-encrypted payloads reduce exposure.
- **[OPINION]** Ekom/NI-ICS: a group-chat feature inside a free preparedness app might fit the "minor ancillary feature" exception, but that is a legal judgment. If it does not, § 3-10 confidentiality and § 3-12 lawful-access duties attach. A solo developer cannot practically meet lawful-intercept and police data-request handling. This is a strong argument for **not** building general-purpose free-text messaging and keeping any communication structured and ancillary (alarm, status, "I'm OK").

### Gaps
- Whether the CJEU ruled on the Latombe appeal by December 2026, and any noyb challenge — not found.
- A Nkom statement on when in-app chat in a non-commercial or free app counts as an NI-ICS — not found; Nkom's guide says to ask Nkom.
- A specific Datatilsynet guidance page on apps and location sharing among private persons — not retrieved.
- EDPB Guidelines 01/2020 (connected vehicles) and 07/2020 (controller/processor) were not fetched this session. Use them for the "location data is highly personal; the provider is a controller" points.

---

## 2. Security threat model and controls

### Takeaway
The dominant real-world failure for Supabase-backed apps is **broken or missing Row-Level Security**, not exotic cryptography. A September 2026 UpGuard scan found 16,326 Supabase databases with readable tables, most containing personal data. Alarm and messaging features add forgery, replay, spoofing, membership-hijack and push-metadata risks. Each needs explicit server-side controls that a solo developer must design, test and keep maintained.

### Cited Findings
- **[RESEARCH] UpGuard, "Everything Everywhere: systemic data exposure in Supabase apps" (23 Sept 2026).**
  - From about 300,000 domains showing Supabase use, **16,326 databases exposed readable tables** (about 5%, my calculation).
  - **55.8%** exposed personal info: names 42.8%, emails 38.8%, phones 25.8%, addresses 16.0%. **9.7%** exposed hard credentials and **8.2%** passwords or PINs.
  - Root causes: RLS is on by default only for tables created in the Table Editor UI, **not for tables created via the API/SQL (as AI coding agents do)**; policies that exist but don't restrict enough; public anon keys treated as secret.
  - UpGuard traces the problem to CVE-2025-48757 (Lovable-generated apps with no RLS) — [UpGuard](https://www.upguard.com/labs/research/everything-everywhere-systemic-data-exposure-in-supabase-apps); [NVD CVE-2025-48757](https://nvd.nist.gov/vuln/detail/CVE-2025-48757); [Cybernews](https://cybernews.com/news/16000-supabase-databases-exposed/); [Superblocks write-up of 170+ Lovable apps](https://www.superblocks.com/blog/lovable-rls-breach).
- **[VENDOR] Web Push on iOS:**
  - Works only for **Home Screen web apps on iOS 16.4+**.
  - The permission request must come from a user gesture.
  - **Safari does not support invisible pushes and revokes push permission if the service worker doesn't display a notification.**
  - Payloads are limited to 4 KB.
  - The push service may hold a notification for up to the TTL (max 30 days) and then **delete it permanently** if it can't deliver. Offline storage per device is limited.
  - A 410 response means the subscription expired.
  - Push endpoints are bearer-like capability URLs stored server-side with VAPID keys — [Apple Developer: Sending web push notifications](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md).
- **[INCIDENT] Life360/Tile (2024):**
  - Attackers reached the **Tile customer-support platform** and extorted Life360. Exposed: names, addresses, emails, phones and device IDs.
  - Separately, 442,519 Life360 user records were scraped in March 2024 **by abusing a login endpoint**.
  - Lesson: support/admin tooling and auth endpoints (account enumeration) are the attack surface, not just the core service — [The Register, 13 Jun 2024 (updated 22 Jul 2024)](https://www.theregister.com/2024/06/13/tile_life360_extortion/).
- (Background knowledge, not re-verified this session)
  - **OWASP ASVS 5.0** (released May 2025) chapters on Authentication, Session Management, Authorization, Validation and Business Logic, Logging, Data Protection, Secure Communication and Configuration are the relevant baseline.
  - **OWASP MASVS** applies to the mobile/PWA client: storage, crypto, auth, network, privacy.
  - **OWASP Top 10 for LLM Applications:** LLM01 Prompt Injection applies if AI summarises or triages help requests.

### Inferences — threat model (attack → control)
- **[OPINION]** Threats and the control for each:
  - **Account takeover → fake "I'm safe" or false alarms, or reading members' locations.** Passkeys/WebAuthn or MFA; re-auth before changing alarm contacts; notify all devices on new login.
  - **Spoofed or forged alarm.** Server-side identity binding only (never trust a client `sender_id`); write-only RLS insert policies with `auth.uid() = sender_id`; optionally Ed25519 per-device signatures.
  - **Replay.** Nonces, server timestamps, idempotency keys, short validity windows.
  - **Unauthorised group membership.** Single-use, expiring invite tokens; admin approval; a member list visible to all; alerts to existing members on join.
  - **Insider abuse (the developer or a compromised service_role key).** Never ship `service_role` to the client; minimal admin tooling; append-only audit log; E2EE for message and location payloads so the operator cannot read them.
  - **Metadata leakage.** Even with E2EE, the server sees who alerts whom and when. Minimise and auto-delete.
  - **Push endpoint leakage.** Store endpoints encrypted, and treat them as sensitive because they reveal the browser vendor and allow sending to that user.
  - **Lock-screen exposure.** Generic notification text ("New alert in Green Core"), with no names, locations or health details in the push payload.
  - **Prompt injection.** Never let AI output trigger alarms or membership changes; treat user text as untrusted.
  - **Supply chain.** Lockfiles, Dependabot, minimal dependencies, SRI on CDN scripts, a strict CSP.
- **[OPINION]** E2EE trade-off: E2EE (e.g. MLS or libsodium sealed boxes per group) cuts the breach and insider impact and weakens the "controller can read" exposure. But **key recovery** for non-technical users on PWAs, where iOS can evict storage, is very hard: lost device means lost history and broken group membership. It also makes abuse moderation impossible, because the operator cannot see reported content without user-forwarded evidence. For a solo developer it is a large, error-prone build.
- **[OPINION]** RLS must be enforced with automated tests in CI (for example pgTAP or Supabase's own security advisor/linter). Given the UpGuard numbers, "RLS will be fine" is the most dangerous assumption in this stack.

### Gaps
- No published incident specific to a preparedness or alarm app built on Supabase was found.
- OWASP ASVS 5.0 chapter numbers were not re-verified this session.

---

## 3. Abuse: stalking, coercive control, harassment, false alarms

### Takeaway
Peer-reviewed research shows that **benign "family safety" and location-sharing apps are the main tools of intimate partner surveillance (IPS)**, because they are dual-use. Antivirus tools almost never flag them. A location-sharing or "personal alarm" feature in a preparedness app is a dual-use tool by design and must be built against the abuser-with-physical-access threat model.

### Cited Findings
- **[RESEARCH] Chatterjee, Doerfler, Orgad, Havron, Palmer, Freed, Levy, Dell, McCoy, Ristenpart, "The Spyware Used in Intimate Partner Violence" (IEEE S&P 2018).**
  - A crawl of 9,224 Google Play apps yielded **280 on-store apps confirmed usable for IPS**, versus only 23 off-store overt spyware apps. The majority of IPS-relevant apps are dual-use.
  - Family-locator, find-my-friends and find-my-phone apps are repurposed by abusers using the victim's credentials or physical access.
  - Major AV flagged at most 13% of on-store apps, and the authors say AV "universally fail[s] to identify dual-use apps as a threat".
  - Recommendations: visible (not covert) operation, persistent notifications and clear notification when data is forwarded; safety planning, because removal can escalate danger — [paper PDF](https://www.cs.cornell.edu/~rahul/papers/IPV_Spyware.pdf); [Cornell news](https://news.cornell.edu/node/302176).
- **[INCIDENT] Life360 sold precise location data** of tens of millions of users to data brokers (The Markup, 6 Dec 2021) and faced a 2023 class action over the practice — [The Markup 2021](https://themarkup.org/privacy/2021/12/06/the-popular-family-safety-app-life360-is-selling-precise-location-data-on-its-tens-of-millions-of-user); [The Markup 2023](https://themarkup.org/privacy/2023/06/01/life360-sued-for-selling-location-data).
- **[INCIDENT] Tile trackers:** a class action alleges the trackers were used by stalkers (one plaintiff says her ex tracked her thousands of times) and that the company failed to protect victims — [ABC13](https://abc13.com/amp/post/tile-device-woman-stalked-by-ex-amazon-stalking-and-harassment/13701804/); [IAPP](https://iapp.org/news/b/class-action-claims-bluetooth-tracker-helped-stalkers-locate-victims). These are allegations in litigation, not findings.

### Inferences
- **[OPINION]** Assumption to challenge: "only trusted family members will be in groups". In coercive relationships the abuser *is* the household member and controls the phone. Required safeguards if location is shared:
  - No covert mode.
  - A persistent, visible "you are sharing location with X" indicator.
  - Time-limited sharing by default (e.g. 1h/8h; "always" requires repeated reconfirmation).
  - Periodic "safety check" prompts listing who can see you.
  - One-tap stop/leave that does **not** notify others immediately (or offers a delay).
  - No location history retained server-side.
  - Re-authentication to add a viewer.
  - Notification to the tracked person whenever a viewer is added.
- **[OPINION]** Group alerts enable **harassment, spam and false-alarm ("swatting-like") abuse**. A malicious or compromised member can trigger repeated alarms and draw people to a location. Controls: per-user and per-group rate limits, alarm cooldowns, clear "cancel/false alarm" flows, the ability to mute or remove a member, and an admin audit trail.
- **[OPINION]** A hard rejection condition: **if the app cannot guarantee that every location share is visible and revocable by the tracked person, don't ship location sharing.**

### Gaps
- Freed et al. (CHI 2018, "A Stalker's Paradise") and the Clinical Computer Security Lab's later work were not fetched; cite them as supporting the same findings.
- No Norway-specific data on app-enabled partner surveillance was found.

---

## 4. Dependability: false sense of security, free tier, silent failure, liability

### Takeaway
A free-tier, PWA-based alarm has several **silent** failure modes. Supabase pauses free projects after 7 days of low activity. iOS web push works only from a Home Screen install and can be revoked. Push messages can expire undelivered. Do Not Disturb/Focus and battery optimisation suppress delivery. If users believe "my group will be alerted", any of these turns a convenience feature into a safety hazard.

### Cited Findings
- **[VENDOR] Supabase free plan:**
  - Projects are **paused after low activity over a 7-day period**. A few requests per day typically prevents it.
  - The owner is emailed about one week before the pause and again when it happens, and restore is manual via the Dashboard within 1 year.
  - Paid (Pro) projects are not paused for inactivity — [Supabase docs: Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing).
  - Many community "keep-alive" workarounds exist (GitHub Actions, browser extensions), which shows the problem is common — [example repo](https://github.com/travisvn/supabase-pause-prevention).
- **[VENDOR] Web push constraints (Apple):** iOS 16.4+ Home Screen apps only; the permission is revoked if a push is not shown; undelivered notifications expire per TTL and are removed permanently; offline storage per device is limited; 410 for expired subscriptions — [Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md).
- **[OPINION/community] Developers report iOS PWA push subscriptions silently becoming invalid**:
  - [WebKit bug 273063](https://bugs.webkit.org/show_bug.cgi?id=273063).
  - [Apple dev forum on Safari token expiration](https://developer.apple.com/forums/thread/786360).
  - [Discourse: iOS PWA push subscription silently failing](https://meta.discourse.org/t/push-notification-subscription-in-ios-pwa-silently-failing-because-of-sw-not-controlling-the-app/402645/4?tl=en).

### Inferences
- **[OPINION]** Failure modes:
  - The project is paused during a quiet week. This is exactly the profile of a preparedness app, which is idle until a crisis.
  - Quota exhausted during a crisis spike (many users at once).
  - Serverless cold starts.
  - Push subscription silently expired.
  - The recipient's phone is on DND/Focus, in battery saver, or without network or power during the very outage the app prepares for.
  - Push relies on third-party services (Apple/Google/Mozilla) and the internet. In a power or telecom outage, which is the main Norwegian preparedness scenario (DSB's "egenberedskap" advice), **none of these features work**.
- **[OPINION]** Personal-assistance alarms ("trygghetsalarm") in Norway are a regulated, municipality-provided welfare technology with 24/7 response centres. A hobby PWA labelled "alarm" invites confusion with those services and creates a duty-of-care expectation. Under Norwegian tort law (skadeserstatningsloven, culpa), liability is uncertain, and a disclaimer is not a full shield, especially against consumers. Product naming matters: avoid "alarm/nødalarm"; use "notify my group (best effort)".
- **[OPINION]** Required honesty measures:
  - Never position the feature as a substitute for 112/113/110.
  - Always show "Call 112" first.
  - Show delivery and read receipts so the sender knows when *nobody* has seen it, with automatic escalation: "No one has acknowledged — call 112 / phone someone".
  - Run a periodic self-test ("test alert") that verifies the push subscription.
  - Use a paid tier or keep-alive with monitoring.
  - Fall back to SMS/phone via the user's native apps (`sms:`/`tel:` links that don't depend on the server).

### Gaps
- No documented incident of a consumer safety app failing to deliver an emergency alert with harm, quantified, was found this session.
- Vercel Hobby limits were not fetched; Vercel's terms restrict Hobby to non-commercial use (background knowledge).
- Nkom/DSB guidance on app-based alerting versus Nødvarsel (cell broadcast, live since 2024) was not fetched.

---

## 5. Human factors

### Takeaway
Group alerts in small volunteer groups face alert fatigue, diffusion of responsibility ("someone else will respond") and stress-impaired interaction. Badly tuned, they make people slower to respond to real alarms.

### Cited Findings
- I found no peer-reviewed source this session specific to group-alert diffusion of responsibility in apps. The general bystander-effect literature (Darley & Latané 1968) is background knowledge, not re-verified.
- **[VENDOR/OPINION]** Practitioner material on notification alert fatigue — [SuprSend on alert fatigue](https://suprsend.com/post/alert-fatigue) (vendor blog, low evidentiary weight).

### Inferences
- **[OPINION]** Design implications:
  - Require **explicit acknowledgement ("I'm responding")** and show who has responded, which counters diffusion of responsibility.
  - Use named assignment ("Kari is first contact") rather than broadcast-only.
  - Keep alarm categories severely limited (2–3).
  - No routine or marketing notifications on the alarm channel.
  - Big targets, a confirm-then-send pattern with a cancel window (e.g. a 5-second countdown) to reduce accidental alarms, and a clear "false alarm — cancel" broadcast.
  - Accessibility: WCAG 2.2 AA, screen-reader labels, high contrast, works one-handed.
  - Small-group social dynamics: alarm-sending visibility can embarrass people. Members may avoid sending ("don't want to bother anyone"), or be pressured into sharing location.
- **[OPINION]** Run tabletop or drill exercises: a feature never practised will not be used correctly under stress.

### Gaps
- No CHI or CSCW study on volunteer-group emergency alerting apps was retrieved. A follow-up search is needed if the report needs empirical numbers.

---

## 6. Maintenance burden and total cost of ownership for a solo developer

### Takeaway
Operating messaging, location sharing and alarms means an ongoing operational and legal role, not just shipping a feature. That role includes:
- Abuse reports and moderation.
- Data-subject requests.
- Police or legal requests (and possibly ekom lawful-access duties).
- Breach response within 72 hours.
- DPIA upkeep, processor and transfer monitoring (DPF appeal).
- Push and key maintenance, RLS regression testing.
- Paying to avoid free-tier pausing.

### Cited Findings
- Supabase free-tier pausing requires paying (Pro) or running keep-alive jobs — [Supabase](https://supabase.com/docs/guides/platform/free-project-pausing).
- Transfer-mechanism uncertainty requires ongoing monitoring and fallback SCCs — [WilmerHale](https://www.wilmerhale.com/en/insights/blogs/wilmerhale-privacy-and-cybersecurity-law-blog/20251201-european-court-of-justice-to-review-challenge-to-eu-us-data-privacy-framework).
- NI-ICS providers carry confidentiality and lawful-access duties, plus published terms that must state emergency-access support — [Nkom guide Oct 2025](https://nkom.no/ekom-markedet/plikter-og-regelverk/plikter-for-tilbydere-av-ekomtjenester/_/attachment/download/5f61806a-4cdc-401b-8d65-9a41d88442f1:3cec7d13472363664279fe1849074e0dd9f47efd/Veileder%20for%20ekomtilbydere%20-%20oktober%202025.pdf).
- Support and admin tooling is a breach vector (Tile, 2024) — [The Register](https://www.theregister.com/2024/06/13/tile_life360_extortion/).

### Inferences — decision conditions
- **[OPINION] Selective free-text messaging / group chat: REJECT for now.**
  - Highest legal exposure (NI-ICS, moderation, lawful access, Art. 9 leakage via free text).
  - Duplicates existing secure messengers (Signal/WhatsApp) that users already have.
  - Better: deep-link to the user's own messenger or SMS with a pre-filled message, so no server is involved.
- **[OPINION] Group alerts (structured, e.g. "I'm OK / need help / not reachable"): DEFER or TIGHTLY BOUND.**
  - Acceptable only with: paid non-pausing backend; RLS tests in CI; invite-only groups with visible member lists; rate limits; generic lock-screen text; acknowledgements; an always-visible "Call 112"; a DPIA; EU region plus DPAs; documented retention (e.g. alerts auto-deleted after 7–30 days).
- **[OPINION] Location-attached help request (one-shot): BOUNDED.**
  - User-initiated per request only, never background.
  - Coarse by default, precise opt-in.
  - Auto-expire within 24h; no history.
  - Visible list of who received it.
  - Better still: put the location only in a locally generated SMS or share-sheet text that never touches the server.
- **[OPINION] Continuous location sharing: REJECT.** It is a dual-use stalking vector, a DPIA-list trigger, and infeasible to make abuse-safe solo.
- **[OPINION] Personal assistance alarm (trygghetsalarm-like): REJECT as an "alarm".** It cannot meet dependability expectations on free-tier PWA infrastructure. It creates a false sense of security and confusion with municipal services. At most offer "notify my contacts (best effort)" with explicit limits and native call/SMS fallback.
- **[OPINION] Cross-cutting rejection triggers:**
  - No budget for a paid backend.
  - No time for a DPIA and RLS testing.
  - The feature depends on push to be safe.
  - Any free-text health field.
  - Children as users without parental consent flows (under 13 in Norway).
  - AI features able to act on alerts.

### Gaps
- Quantified TCO (hours per month) for small-scale messaging operations was not found.
- Supabase Pro pricing and Vercel plan limits for 2026 were not fetched.
