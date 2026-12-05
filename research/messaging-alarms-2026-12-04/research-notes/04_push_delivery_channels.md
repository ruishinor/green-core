# Push and alert delivery channels for a React/TS PWA on Vercel (possibly wrapped with Capacitor), late 2026

Research date: 2026-12-04. About 20 tool calls were made. Some sources could not be fetched (Apple developer forum thread 854149, PubMed 23757478); those are noted under Gaps. Items marked "[background, unverified this session]" come from prior knowledge and were not re-checked against a source in this session. The report writer should treat them as leads, not facts.

## Web Push: standards, browser and iOS support, headers, limits, failure modes

### Takeaway
Web Push (RFC 8030 + VAPID + aes128gcm encryption) works across Chrome/Android, desktop browsers and Safari. On iOS/iPadOS it only works for Home Screen web apps (16.4+). Payloads are about 4 KB. TTL, Urgency and Topic headers are standard. Safari revokes permission if a push does not produce a visible notification. Declarative Web Push (iOS/iPadOS 18.4, macOS Safari 18.5-era) removes the service-worker dependency on Apple platforms, so it is the most robust Apple-side option. No source guarantees delivery, and the push services give no end-to-end receipt. The app must do its own acknowledgement.

### Cited Findings
- Apple: web push works for Home Screen web apps on iOS 16.4 or later and for web pages in Safari 16 on macOS 13 or later. No Apple Developer Program membership is needed. — [Apple Developer: Sending web push notifications in web apps and browsers](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)
- Apple: permission must be requested from a user gesture (click/tap), and subscribe must be called right away from that gesture's handler. — [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)
- Apple: "Safari doesn't support invisible push notifications… If you don't [show a notification immediately], Safari revokes the push notification permission for your site." — [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)
- Apple push service details:
  - Servers must be able to reach `https://*.push.apple.com`.
  - TTL can hold a message for up to 30 days. Apple notes "The number of notifications the push services stores while the device is offline is limited."
  - The Topic header is up to 32 URL-safe base64 characters and coalesces messages.
  - Urgency is one of very-low/low/normal/high, and `high` means "attempt to deliver immediately".
  - Do not refresh the VAPID JWT more often than once per hour. The JWT exp must be at most 1 day ahead.
  - Do not send more than 100 unacknowledged HTTP/1.1 pipelined requests.
  - Payload limit is 4 KB (`PayloadTooLarge`, HTTP 413).
  - HTTP 410 means "device token has expired". HTTP 429 means TooManyRequests to the same device token.
  - Source: [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)
- Apple: Badging API (`navigator.setAppBadge` / `clearAppBadge`) is supported for Home Screen web apps. Users control badging per app in Notifications settings (iOS 16.4+). — [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)
- Mozilla autopush behaviour:
  - Standard payload limit is 4096 bytes. When messages are bridged through FCM, data "may be limited to only 2744 bytes".
  - Topic lets a newer undelivered message replace an older one. Example: `TTL: 86400`.
  - 404 means an invalid subscription. 410 means the subscription is no longer available.
  - 201 means only that the message was delivered to the node or bridge the client is connected to. Autopush "can't provide delivery receipts or guarantee end-to-end delivery".
  - Source: [Mozilla autopush-rs HTTP docs](https://mozilla-services.github.io/autopush-rs/http.html)
- RFC 8030 (Generic Event Delivery Using HTTP Push) is the base protocol, and it defines TTL, Urgency and Topic. — [RFC 8030](https://www.rfc-editor.org/rfc/rfc8030). Mozilla made TTL mandatory early on and later relaxed it. — [Mozilla Services blog: TTL header requirement](https://blog.mozilla.org/services/2016/02/20/webpushs-new-requirement-ttl-header/)
- Declarative Web Push (WebKit blog, 27 March 2025):
  - Testable on iOS 18.4, iPadOS 18.4 and the macOS 15.5 beta.
  - A message carries top-level `"web_push": 8030`, a `notification` object with a required title (plus body, lang, dir, silent…), a required `navigate` URL and an optional `app_badge`.
  - The browser shows it without running JavaScript. A service worker is optional. If one exists, it gets a PushEvent and can replace the notification. If the replacement fails, the original is shown "with no penalty".
  - Because declarative messages are always visible, the silent-push revocation penalty does not apply.
  - If ITP or the user removes the service worker, unmodified notifications still display on iOS.
  - Browsers without support handle such messages through the JS path as before.
  - Source: [WebKit: Meet Declarative Web Push](https://webkit.org/?p=16535); [WebKit Features in Safari 18.4](https://webkit.org/?p=16574); [WWDC25 session 235](https://developer.apple.com/videos/play/wwdc2025/235/)
- EU DMA PWA saga:
  - Apple announced in February 2024 that iOS 17.4 would disable Home Screen web apps in the EU. — [MacRumors, 2024-02-15](https://www.macrumors.com/2024/02/15/ios-17-4-web-apps-removed-apple/)
  - Apple reversed this on 1 March 2024. — [MacRumors, 2024-03-01](https://www.macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps/)
  - Open Web Advocacy's 2025 review says no browser vendor had shipped its own engine on iOS in the 21 months after the DMA took effect. Apple now allows dual-engine apps. The UK CMA designated Apple with Strategic Market Status on 22 Oct 2025 and planned investigations into PWAs and browser engines in H1 2026. OWA links Apple's implementation of push for iOS Safari to the UK regulator's final report. — [OWA 2025 review](https://open-web-advocacy.org/blog/owa-2025-review/)
- Known iOS PWA failure considerations, from a public (unmeasured) test plan:
  - Subscriptions may be revoked if pushes are handled silently.
  - The plan logs 410 Gone to tell expiry apart from loss.
  - Conditions to test: locked phone, Low Power Mode, Focus, PWA not opened for 24 h or more, restart, Wi-Fi vs cellular.
  - Proposed pass bar: loss of 2% or less and p95 latency of 30 s or less while idle. No results have been published.
  - Source: [GitHub mgwedd/eido issue #40](https://github.com/mgwedd/eido/issues/40)
- Notification permission UX (Chrome):
  - Chrome 80 (2020) introduced the quieter permission UI and auto-enrols sites with very low accept rates, separately for mobile and desktop.
  - Example CrUX data for Google News (202001): Accept 82.3%, Block 4.8%, Ignore 5.0%, Dismiss 7.9%. This is a single high-intent site and not representative.
  - Guidance: prompt in context after a user action, and never right after the page loads.
  - Source: [Chrome Developers: notification permission data in CrUX (2020-02-11)](https://developer.chrome.com/blog/notification-permission-data-in-crux/); [Chromium blog: quieter permission UI](https://blog.chromium.org/2020/01/introducing-quieter-permission-ui-for.html)
  - Google research on reducing unwanted permission prompts. — [USENIX Security 2021, "Shhh...be quiet!"](https://www.usenix.org/conference/usenixsecurity21/presentation/bilogrevic)
- Android OEM background killing: dontkillmyapp.com ranks Huawei, Xiaomi, OnePlus and Samsung worst (5/5), followed by Meizu, Asus, Ulefone/RugOne and Oppo (4). They "prefer battery life over proper functionality of your apps". The page does not specifically discuss FCM high-priority push. — [dontkillmyapp.com](https://dontkillmyapp.com/)

### Inferences
- For an iOS user to receive anything, they must install the PWA to the Home Screen and grant permission from a tap inside the installed app. That makes onboarding a reliability factor in itself.
- Always send visible notifications and prefer the Declarative Web Push JSON format. It degrades gracefully to service-worker handling on Chrome/Firefox and avoids silent-push revocation on Safari.
- Per-channel TTL and Urgency settings:
  - Urgent alarms: `Urgency: high` and a short TTL (e.g. 60–300 s), so a stale alarm is not shown hours later. Back this with escalation to SMS or a call.
  - Ordinary messages: `normal`/`low`, a long TTL and a `Topic` per conversation so updates collapse.
- A 201 from any push service is not proof of delivery. Use an app-level acknowledgement: the service worker or client POSTs a receipt when the notification is shown or clicked, and a missing ack within N seconds triggers a fallback.
- Handle 404/410 by deleting the subscription. Re-subscribe on every app open with `pushManager.getSubscription()`.
- [background, unverified this session] Chrome/Android Web Push travels over FCM. Android Doze can delay normal-priority messages. Chrome maps `Urgency: high` to high-priority FCM. Chrome also enforces user-visible-only behaviour (a generic "site updated in background" notification is shown if none is displayed).
- [background, unverified this session] Web Notification `actions` buttons are supported in Chromium but not in Safari. `requireInteraction` is not honoured on iOS. `vibrate` is unsupported on iOS and ignored on many desktops.

### Gaps
- No peer-reviewed, recent (2024–2026) measurement of Web Push delivery latency or loss rates was found. The only formal study found was a 2013 APNs latency study for anesthesia providers. The PubMed page could not be fetched, so its figures are not reported. — [ResearchGate](https://www.researchgate.net/publication/237148004_Communication_Latencies_of_Apple_Push_Notification_Messages_Relevant_for_Delivery_of_Time-Critical_Information_to_Anesthesia_Providers)
- There was no current (2026) confirmation of whether Declarative Web Push shipped in macOS Safari for regular websites, and no confirmation of its status in Chrome or Firefox.
- No authoritative 2025–2026 cross-site opt-in or rejection rates were found. The Chrome figure is a 2020 single-site example.
- The current caniuse status of Periodic Background Sync and Background Sync was not fetched. [background, unverified] Both are Chromium-only, and Periodic Sync needs an installed PWA and a site-engagement score. Safari and Firefox do not support either.
- Whether iOS drops subscriptions after long non-use is anecdotal. No authoritative source was found.

## Libraries and notification services (web-push, ntfy, Gotify, UnifiedPush, FCM, OneSignal, Novu, Apprise)

### Takeaway
For a small project, the npm `web-push` library plus self-stored subscriptions gives zero-cost, vendor-neutral delivery to all browsers. Message content is encrypted end-to-end (RFC 8291), so Apple, Google and Mozilla see only metadata. ntfy is a strong free or self-hostable side channel, especially on Android, but its free hosted server routes through FCM and rate-limits. Little vendor pricing was verified in this session.

### Cited Findings
- ntfy.sh:
  - The author promises free use without signup.
  - The default rate limit is "60 requests as a burst, and then 1 request per 10 seconds", with extra IP-ban protections.
  - All ntfy.sh messages are also published to FCM to drive Android notifications.
  - The Android "instant delivery" mode keeps a constant connection and uses "about 0-1% of battery in 17h" (author's own measurement).
  - The iOS app is described as "very bare bones and quite frankly a little buggy".
  - Server logs contain topic names and IP addresses. The default message cache is 12 h.
  - The server and web UI can be self-hosted.
  - Source: [ntfy FAQ](https://docs.ntfy.sh/faq/); [ntfy terms](https://docs.ntfy.sh/terms/)
- Apple web push needs no Apple Developer Program membership. — [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)

### Inferences
- `web-push` (npm) on a Vercel function needs no third-party account. Store subscriptions in your own database, and the push content stays E2E-encrypted.
- Under GDPR, the endpoint URL (which identifies a device at Apple/Google/Mozilla) plus send metadata (timing, IP of the sending server) still goes to US-based push services. For Norway/EEA, document this in the privacy notice and record of processing.
- Keep payloads minimal for sensitive alarms, e.g. "New alarm – open app". The data is encrypted, but it is held at the push service under TTL.
- ntfy, Gotify and UnifiedPush suit Android-heavy or self-hosted setups. They do not help on iOS, where any web app ultimately depends on APNs.

### Gaps
- Current 2026 free-tier limits for FCM, OneSignal, Novu, Gotify and Apprise were not verified in this session. [background, unverified] FCM is free with no message charge. OneSignal has a free tier with unlimited mobile push and limited web-push subscribers. Novu is open source (self-host), with a cloud free tier of about 10k–30k events per month. Gotify is self-hosted and Android-only, with no iOS app. Apprise is a Python fan-out library, not a delivery service. Check current pricing pages before citing.
- The UnifiedPush ecosystem status in 2026 was not researched.
- No paid ntfy.sh plan pricing was verified.

## Critical alerts and DND bypass (iOS, Android, PWA limits)

### Takeaway
A PWA cannot bypass Do Not Disturb or the iOS mute switch, cannot loop an alarm sound, and cannot force a full-screen or wake-screen UI. Those require native code:
- iOS: a Capacitor or native app with Apple's manually approved Critical Alerts entitlement, which is limited to health, safety, security and emergency uses. Time Sensitive needs no entitlement but respects the mute switch.
- Android: a native notification channel with DND bypass that the user permits, plus a full-screen intent. Since Android 14, full-screen intents are only auto-granted to calling and alarm apps.

### Cited Findings
- Critical Alerts entitlement eligibility (newly.app, May 2026, secondary source):
  - Granted only for health/medical (glucose monitors, patient monitoring, medication), public safety/emergency (first responders, severe weather), and home/personal security (intrusion, SOS).
  - Promotional, social or "merely time-sensitive" alerts do not qualify.
  - The Account Holder applies via Apple's request form. Review is manual, takes "days to a few weeks", and Apple often asks for more justification.
  - After approval, the app requests the `criticalAlert` authorization option, and the user opts in separately and can disable it per app.
  - Critical Alerts override both the mute switch and Focus. Time Sensitive breaks through Focus but respects the ringer/mute switch and needs no entitlement.
  - Source: [newly.app: How to get the Apple Critical Alerts entitlement (31 May 2026)](https://newly.app/articles/critical-alerts-entitlement)
- Apple developer forum threads show developers struggling to get the entitlement or with approval timing. One is an on-call pager app whose use case did not fit the form's categories. — [Apple forums 106042](https://developer.apple.com/forums/thread/106042); [Apple forums 794822](https://developer.apple.com/forums/thread/794822); [Apple forums 854149](https://developer.apple.com/forums/thread/854149) (could not be fetched)
- Apple's documentation on the critical interruption level and the user-facing critical alert setting. — [UNNotificationInterruptionLevel.critical](https://developer.apple.com/tutorials/data/documentation/usernotifications/unnotificationinterruptionlevel/critical.md); [criticalAlertSetting](https://developer.apple.com/tutorials/data/documentation/usernotifications/unnotificationsettings/criticalalertsetting.md)
- OneSignal on iOS Focus modes and interruption levels. — [OneSignal docs](https://documentation.onesignal.com/docs/ios-focus-modes-and-interruption-levels)
- Android 14 full-screen intents (AOSP docs):
  - `USE_FULL_SCREEN_INTENT` is restricted and "meant to be granted by default only to apps that provide calling and alarm functionality". Google Play revokes it at install from other apps.
  - Apps check with `canUseFullScreenIntent()` and can send users to `ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT` ("Manage full screen intents", Special app access). Users can revoke it.
  - When denied, the app shows a heads-up notification for 60 s instead.
  - OEMs define which apps qualify.
  - Source: [AOSP: Full-screen intent limits](https://source.android.com/docs/core/permissions/fsi-limits?hl=en); [Play Console help: foreground service and full-screen intent requirements](https://support.google.com/googleplay/android-developer/answer/13392821); [Android 14 behavior changes](https://developer.android.com/about/versions/14/behavior-changes-14)
- Safari "doesn't support invisible push notifications", so background processing without a visible notification is impossible on iOS. — [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)

### Inferences
- Urgent personal-assistance alarms, if delivered only by PWA push, are subject to Focus/DND, the mute switch, OEM battery killers and Doze. That is not acceptable as the sole channel for life-safety use.
- A Capacitor wrapper unlocks three things:
  - Android: a native channel with `setBypassDnd` (the user must allow it in channel settings), a custom looping alarm sound via a foreground service, and a full-screen intent (which Play policy may revoke unless the app is calling/alarm-type).
  - iOS: Time Sensitive with no entitlement.
  - iOS: Critical Alerts, only if Apple approves. A community/neighbour assistance alarm app might qualify under "personal safety/SOS", but approval is discretionary.
- Escalation design: push (high urgency), then app ack timeout (e.g. 30–60 s), then SMS, then an automated voice call to the next person on the chain, with a manual `tel:` link to emergency services (113 for medical in Norway). Emergency numbers should be a one-tap `tel:` link, not automated.
- [background, unverified this session] PWAs cannot play looping audio in the background, cannot vibrate from a service worker on iOS, cannot wake the screen beyond what the OS notification does, and cannot schedule local alarms (the Notification Triggers API was abandoned).

### Gaps
- Apple's own official eligibility text for Critical Alerts was not fetched. The source used here is a secondary article (May 2026).
- Android `setBypassDnd` / `ACCESS_NOTIFICATION_POLICY` docs were not fetched this session.
- No confirmation was found on whether Apple has ever granted Critical Alerts to a community or volunteer-assistance app.

## Fallback channels: SMS, voice, email, tel:

### Takeaway
SMS to Norway costs about USD 0.06–0.07 per segment from mainstream global CPaaS providers (Twilio USD 0.0697 as of November 2026). Cheaper aggregators are listed from under a cent, but their deliverability and sender-ID compliance vary. Telenor introduced tiered A2P pricing in 2025. SMS is a good escalation channel for urgent alarms: it needs no app, no permission prompt, and is not affected by PWA install status. It still respects DND/mute.

### Cited Findings
- Twilio to Norway: outbound SMS USD 0.0697 per segment for both international long numbers and alphanumeric sender IDs. The alphanumeric sender ID is free but send-only. Inbound costs USD 0.0075 on international numbers. Failed messages carry a USD 0.001 processing fee. Carrier fees may apply. "Pricing current as of November 2026". — [Twilio SMS pricing Norway](https://www.twilio.com/en-us/sms/pricing/no)
- An aggregator comparison (published 3 May 2025, prices "as of 2024-2025", USD per SMS to Norway):
  - Twilio 0.0651, Sinch 0.0616, Plivo 0.05837, MessageBird 0.0252, BulkSMS 0.0405+, Decision Telecom 0.0747, Infobip 0.1, ClickSend 0.0092+, Telnyx 0.004+, Messente 0.0017+.
  - Norway's updated Electronic Communications Act took effect on 1 Jan 2025, and URL registration is required for Norway "as of 2024".
  - Very low "+" prices are starting rates and should be treated cautiously.
  - Source: [sent.dm Norway SMS pricing](https://www.sent.dm/resources/norway-sms-pricing)
- Telenor introduced tiered SMS pricing in Norway and Denmark (January 2025). — [GatewayAPI blog, 2025-01-29](https://gatewayapi.com/blog/telenor-introduces-tiered-sms-pricing-in-norway-and-denmark-what-does-this-mean-for-you/)
- LINK Mobility publishes Norway sender-ID regulatory guidelines. — [LINK Mobility docs: Sender ID Norway](https://docs.linkmobility.com/regulatory-guidelines/sender-id/norway)
- Telenor offers a direct SMS Access API. — [Telenor developer: SMS Access](https://developer.telenor.no/api/communication/smsaccess)

### Inferences
- The volume of urgent alarms is likely low (tens to hundreds per month), so SMS cost (about NOK 0.7 per segment via Twilio) is negligible compared with the reliability gain. Use a Nordic provider (46elks, LINK Mobility, GatewayAPI, Sveve) for EEA data residency, or Twilio for a single global API.
- An `sms:` URI handoff (the user's own phone sends the SMS) costs nothing and needs no gateway. It does require the user to act, so it fits "notify my contacts" but not automated escalation.
- An Android phone used as an SMS gateway (httpSMS, SMS Gateway for Android) is a free option. Its availability depends on that phone being powered and online, and it may conflict with operator terms for A2P traffic. It suits a prototype, not a safety-critical path.

### Gaps
- 46elks, Vonage, Sveve and LINK Mobility per-SMS prices to Norway for 2026 were not retrieved this session. Check each pricing page.
- Voice-call (TTS) pricing to Norway was not researched.
- httpSMS and SMS Gateway for Android were not researched this session.

## Realtime in-app delivery and Vercel limits

### Takeaway
Vercel Hobby functions run for at most 300 s, cron runs only once per day (with ±59 min precision), and Hobby is limited to 1M invocations and 4 active-CPU hours per month. Long-lived SSE or WebSocket connections and minute-level escalation timers are therefore not viable on Hobby alone. Use a managed realtime service (Supabase Realtime, Ably, Pusher) or a queue/scheduler for escalation timers, or upgrade to Pro.

### Cited Findings
- Vercel Hobby (docs last updated 2026-11-12):
  - Free tier: 1,000,000 function invocations, 4 active-CPU hours, 360 GB-hrs provisioned memory, 100 GB Fast Data Transfer and 1,000,000 CDN requests per month.
  - Max function duration is 300 s. Pro defaults to 300 s, is configurable to 800 s, with an extended beta up to 1800 s.
  - Runtime logs are kept for 1 hour.
  - Exceeding limits generally means waiting 30 days.
  - Hobby includes 50,000 Workflow events per month.
  - Source: [Vercel Hobby plan](https://vercel.com/docs/plans/hobby.md)
- Vercel cron (docs updated 2026-07-15):
  - Hobby: 100 cron jobs, minimum interval once per day, precision per hour (±59 min). More frequent expressions fail deployment.
  - Pro: once per minute with per-minute precision.
  - Cron Jobs are "legacy" and will migrate to "Schedules" (timezones, queue targets, runtime-created schedules).
  - Source: [Vercel Cron usage and pricing](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing.md)

### Inferences
- An escalation "if no ack in 60 s, send SMS" cannot rely on Hobby cron. Options:
  - A Supabase pg_cron/Edge Function or a database-scheduled job.
  - Vercel Workflows/Schedules (check Hobby availability).
  - An external scheduler such as Upstash QStash delayed messages.
  - Short in-function waits (under 300 s), which waste CPU budget.
- Realtime in-app delivery: Supabase Realtime (Postgres changes / broadcast over WebSocket) gives foreground delivery. When the tab is closed or backgrounded, push is the only channel. On iOS, a backgrounded PWA's WebSocket is suspended quickly.
- Polling is a degraded fallback for foreground use only.

### Gaps
- Supabase Realtime free-tier limits for 2026 (concurrent connections, messages) were not verified.
- Vercel's 2026 position on WebSockets and SSE streaming duration was not specifically fetched. [background, unverified] Vercel Functions do not host WebSocket servers, and SSE streams end at the function's max duration.
- Background Sync and Periodic Background Sync support were not verified via caniuse this session.

## Offline, degraded network and delivery guarantees

### Takeaway
None of the push services guarantee end-to-end delivery or give receipts. Reliability must be built at the application layer: idempotent message IDs, at-least-once sending with dedup, explicit acknowledgements, TTL-bounded store-and-forward, and multi-channel escalation.

### Cited Findings
- Autopush: 201 means delivered only to the node or bridge. It "can't provide delivery receipts or guarantee end-to-end delivery". — [Mozilla autopush-rs](https://mozilla-services.github.io/autopush-rs/http.html)
- Apple: an offline device's messages are stored up to TTL (at most 30 days), with a limited number stored. Apple attempts delivery "the next time the device activates". — [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md)
- Topic header coalescing means only the latest message per topic is delivered after reconnect. — [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md); [Mozilla autopush-rs](https://mozilla-services.github.io/autopush-rs/http.html)

### Inferences
- Pattern:
  1. The server writes the message to the database (the source of truth) with a UUID and created_at (server time).
  2. Fan-out sends push with the same ID.
  3. The service worker or client calls `/ack {id, stage: shown|opened}`.
  4. The client also syncs from the database on open, so push is only a "wake up" signal and the database is authoritative.
  5. Dedupe by ID on the client.
  6. Use server timestamps, and compute alarm age with server time to avoid client clock skew.
- Do not use Topic collapsing for distinct alarms. It would drop earlier alarms.
- For an alarm, set a short TTL. Missed or expired alarms should be visible in-app as "missed".

### Gaps
- No academic measurements of at-least-once push ack patterns were found this session.

## Measured push latency/reliability and alert fatigue

### Takeaway
Rigorous, recent, public measurements of Web Push latency and loss on iOS and Android are essentially absent. Evidence on alert fatigue was not gathered in this session. Plan an in-house measurement (send-to-ack telemetry) during a pilot.

### Cited Findings
- A 2013 study measured APNs latencies for time-critical messages to anesthesia providers. Its figures could not be retrieved this session. — [PubMed 23757478](https://pubmed.ncbi.nlm.nih.gov/23757478/); [ResearchGate](https://www.researchgate.net/publication/237148004_Communication_Latencies_of_Apple_Push_Notification_Messages_Relevant_for_Delivery_of_Time-Critical_Information_to_Anesthesia_Providers)
- An arXiv paper on evaluating push notification systems with latency penalties exists. It concerns IR evaluation of push recommendations, not transport reliability. — [arXiv 1606.03066](https://arxiv.org/pdf/1606.03066)
- A public developer test plan proposes 2% or lower loss and p95 of 30 s or less as acceptance thresholds for iOS PWA push. These are unmeasured. — [GitHub eido #40](https://github.com/mgwedd/eido/issues/40)

### Inferences
- Build telemetry from the start: `sent_at`, push service response code, `sw_received_at`, `shown_at` and `acked_at` per recipient. This gives your own latency and loss distribution per platform.
- Limit "urgent" priority to real alarms, and let users mute ordinary group chatter separately. This addresses alert fatigue and keeps the urgent channel trusted, though no source was gathered this session to back it.

### Gaps
- No clinical or HCI alert-fatigue evidence (e.g. smartphone notification studies, clinical alarm fatigue literature) was retrieved.
- No 2024–2026 measured Web Push or FCM delivery latency study was found.
