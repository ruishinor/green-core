# Alerting standards, professional systems and personal assistance alarms (for Green Core group alerts and "I need help" alarms)

Research date: 2026-12-04. About 22 tool calls. Several primary pages (regjeringen.no Nødvarsel announcement, Statsforvalteren test pages, securityworldmarket) failed to load, so some Norwegian facts rest on search-result titles or Wikipedia only. These are flagged.

## 1. Standards: CAP 1.2 and related standards (EDXL, EMSI, ETSI EMTEL, PEMEA, NG112, AML) and Norwegian CAP use

### Takeaway
CAP 1.2 (OASIS Standard, 1 July 2010) already has the vocabulary a closed-group alert needs: `scope=Private` plus `addresses`, `status=Exercise/Test`, `msgType=Ack/Cancel/Update`, urgency, severity and certainty enums, and WGS84 polygon or circle areas. Norwegian public hazard feeds (MET MetAlerts, NVE) are published in CAP, so Green Core can ingest them directly. PEMEA (ETSI TS 103 478) is the EU route by which a third-party app could hand location and data to a PSAP. That requires formal integration with the PSAP and is not something an app can do on its own.

### Cited Findings
- CAP 1.2 approved as an OASIS Standard on 01 July 2010 — [OASIS CAP 1.2](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html)
- CAP enumerations — [OASIS CAP 1.2](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html):
  - `status`: Actual, Exercise, System, Test, Draft
  - `msgType`: Alert, Update, Cancel, Ack, Error
  - `scope`: Public, Restricted, Private
  - `category`: Geo, Met, Safety, Security, Rescue, Fire, Health, Env, Transport, Infra, CBRNE, Other
  - `responseType`: Shelter, Evacuate, Prepare, Execute, Avoid, Monitor, Assess, AllClear, None
  - `urgency`: Immediate, Expected, Future, Past, Unknown
  - `severity`: Extreme, Severe, Moderate, Minor, Unknown
  - `certainty`: Observed, Likely, Possible, Unlikely, Unknown
- CAP scope semantics: "Restricted" limits distribution to users with a known operational need, and the free-text `<restriction>` element is used only with that scope. "Private" limits distribution to specified addresses, and `<addresses>` (space-delimited, with entries that contain whitespace double-quoted) is required — [OASIS CAP 1.2](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html)
- CAP area geometry: `<polygon>` is WGS84 "lat,lon" pairs, at least 4 pairs, first equal to last, and several polygons are allowed. `<circle>` is "lat,lon radius_km". `<geocode>` is a valueName/value pair and should be paired with a polygon or circle. There are optional `<altitude>` and `<ceiling>` elements (feet) — [OASIS CAP 1.2](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html)
- CAP allows an XML-Signature enveloped signature on `<alert>`. Processors must not reject a message only because they cannot verify its signature, and should tell the user the validation failed — [OASIS CAP 1.2](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html)
- CAP 1.2 is also ITU-T X.1303bis (03/2014) — [ITU-T X.1303bis](https://itu.int/en/ITU-D/Emergency-Telecommunications/Documents/2020/T-REC-X.1303bis-201403-.pdf). There is a US IPAWS profile of CAP 1.2 — [OASIS IPAWS profile](https://docs.oasis-open.org/emergency/cap/v1.2/ipaws-profile/v1.0/cap-v1.2-ipaws-profile-v1.0.html). Canada publishes the CAP-CP rule set — [Public Safety Canada](https://www.publicsafety.gc.ca/cnt/rsrcs/pblctns/capcp-ntro-rl-st/index4-en.aspx)
- Open-source CAP parsers exist: Go [`thetannerryan/cap`](https://pkg.go.dev/github.com/thetannerryan/cap) and Rust [`oasiscap` crate](https://docs.rs/crate/oasiscap/latest/source/src/protobuf/prost.rs)
- MET Norway MetAlerts 2.0 provides CAP XML per alert (each CAP id issued only once), an RSS 2.0 list, and GeoJSON (beta, "not suitable for high-volume production"). It can be filtered by `lat`/`lon`, `county`, `event` (rain, snow, wind, icing, lightning…), `geographicDomain` (land/marine) and `lang` (no/en). Clients should download each CAP file once and cache it, or risk throttling — [MetAlerts 2.0](https://api.met.no/weatherapi/metalerts/2.0/)
- MetAlerts awareness levels: Red is extreme weather with probability above 50%, usually named (`incidentName`). Orange is severe weather, or extreme weather below 50%. Yellow is less severe weather, or severe weather below 50% — [MetAlerts 2.0](https://api.met.no/weatherapi/metalerts/2.0/)
- MetAlerts excludes flood warnings. These come from NVE at api.nve.no, also in CAP format — [MetAlerts 2.0](https://api.met.no/weatherapi/metalerts/2.0/). MET has a CAP profile document (marked draft) — [MET CAP profile](https://docs.api.met.no/doc/metalerts/CAP-v1-profile). The dataset is listed on data.norge.no — [Farevarsler fra MET](https://data.norge.no/en/datasets/16cebbd3-eba2-419d-a567-c1565f784527/farevarsler-fra-met)
- PEMEA: ETSI EMTEL published TS 103 478 in March 2018. It lets a user keep a preferred emergency app while the app sends accurate location and other data to the most appropriate PSAP across Europe. At release, 21 emergency apps had committed to comply — [ETSI press release 2018-03](https://www.etsi.org/newsroom/news/1289-2018-03-news-etsi-releases-standard-on-pan-european-mobile-emergency-application). The current version is V1.3.1 (2025-07) — [ETSI TS 103 478 v1.3.1 PDF](https://www.etsi.org/deliver/etsi_ts/103400_103499/103478/01.03.01_60/ts_103478v010301p.pdf), [iTeh catalogue](https://standards.iteh.ai/catalog/standards/etsi/35c60e75-7394-4ca1-9526-bc4e03358412/etsi-ts-103-478-v1-3-1-2025-07)
- EU Delegated Regulation (EU) 2023/444, adopted 16 Dec 2022, supplements the EECC (Directive 2018/1972) on access to 112. It requires:
  - equivalent access for end users with disabilities, with real-time text meeting the two-way interactive requirement
  - routing to the most appropriate PSAP
  - each member state to set location accuracy criteria and report them by 5 March 2024
  - a roadmap to packet-switched/NG112 PSAP systems by 5 Nov 2023
  — [Regjeringen EØS-notat 2023/444](https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2023/mai/delegert-kommisjonsforordning-om-effektiv-tilgang-til-nodtjenester-gjennom-nodkommunikasjon-mot-det-felleseuropeiske-nodnummeret-112/id2985481/)
- Norway already sets metre-level location accuracy requirements for emergency calls in the ekomforskrift (§ 6-2a, 2018), supervised by Nkom. Calls are routed by municipality number to the 11x centre tied to the serving base station, using a table Telenor maintains — [Regjeringen EØS-notat](https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2023/mai/delegert-kommisjonsforordning-om-effektiv-tilgang-til-nodtjenester-gjennom-nodkommunikasjon-mot-det-felleseuropeiske-nodnummeret-112/id2985481/). Nkom has published a final report on its emergency-call supervision — [Nkom sluttrapport nødanropstilsyn](https://wWw.nkom.no/telefoni-og-telefonnummer/nodnummer-nodanrop-og-lokalisering/_/attachment/download/98194a79-c6c9-4a98-be4a-9eb1c196dda5:40486b05a0e92231fd3eb747e986ccf1aab45e45/Sluttrapport%20n%C3%B8danropstilsyn%20V2.pdf). A new ekomforskrift was announced — [Regjeringen "Ny ekomforskrift"](https://www.regjeringen.no/no/aktuelt/ny-ekomforskrift/id3080691/)
- AML in Norway: the Hjelp 113 app relies on the handset's Advanced Mobile Location. The phone sends its position automatically when an emergency call starts and during the call. The centre receives position only during an emergency call — [Norsk Luftambulanse Hjelp 113 FAQ](https://norskluftambulanse.no/en/hjelp-113-frequently-asked-questions/)

### Inferences
- Green Core alerts can be modelled internally on CAP: `scope=Private` with group or person IDs in `addresses`, `status=Exercise` for drills, and `msgType=Ack` for acknowledgements, which CAP already defines. This keeps an export or gateway path open to municipal or professional systems that speak CAP. Avoid `scope=Public` semantics entirely.
- Using CAP's three-axis urgency/severity/certainty model avoids inventing a private vocabulary. For laypeople, collapse it to a coloured level (MET's yellow/orange/red is the national mental model) and keep the CAP fields under the hood.
- PEMEA and NG112 integration needs agreement with the PSAP or emergency service, so it is long-term only. Near term, the right pattern is to trigger the native dialer (112/113/110) so that handset AML supplies location, as Hjelp 113 does.

### Gaps
- EDXL-DE 2.0, EDXL-SitRep 1.0, EDXL-HAVE 2.0, EMSI/TSO (ISO/TR 22351:2015) and the NENA i3 details were not fetched this session. They are known OASIS/ISO/NENA standards, but no specifics are cited here.
- NVE varsom CAP feed details (endpoint, levels) were not verified beyond MET's pointer to api.nve.no.
- The MetAlerts licence text was not retrieved. MET data is generally CC BY 4.0 / NLOD, but this was not verified here.
- Whether any Norwegian 11x centre accepts PEMEA traffic as of late 2026 was not found.

## 2. Nødvarsel / EU-Alert and other Norwegian public warning

### Takeaway
Nødvarsel is Norway's cell-broadcast public warning system (EU-Alert framework). It is run with the police, DSB and Sivilforsvaret over Telenor, Telia and Ice. Wikipedia gives a launch date of 10 Jan 2023, while the task brief says 2024, so this conflict needs checking. National tests run alongside the tyfon (siren) tests. Green Core should not try to replicate population alerting. It should complement Nødvarsel by surfacing official warnings and coordinating the follow-up "milling" within trusted groups.

### Cited Findings
- Nødvarsel uses cell broadcast to phones in a specific area via chosen cell towers. Partners are the Police, DSB, Sivilforsvaret, Telenor, Telia and Ice. Wikipedia gives the launch as 10 January 2023 and says it implements the EU public-warning requirement (EECC art. 110, EEA-relevant) — [Wikipedia: Nødvarsel](https://en.wikipedia.org/wiki/N%C3%B8dvarsel). **Conflict:** the brief says it launched in 2024. A regjeringen.no article titled "Nytt system for nødvarsel til befolkningen er etablert" exists, but its date was not retrieved — [Regjeringen](https://www.regjeringen.no/no/aktuelt/nytt-system-for-nodvarsel-til-befolkningen-er-etablert/id2958586/)
- Evidence of national tests (titles only, as pages failed to load):
  - "Fortest av nødvarsel på mobil tirsdag" (Dec 2024) — [Statsforvalteren Øst](https://www.statsforvalteren.no/ostfold-buskerud-oslo-og-akershus/samfunnssikkerhet-og-beredskap/nyheter---samfunnssikkerhet-og-beredskap/2024/12/fortest-av-nodvarsel-pa-mobil-tirsdag/)
  - "Nasjonal test av nødvarsel – høy lyd på mobiler i hele landet" — [Regjeringen](https://www.regjeringen.no/no/aktuelt/nasjonal-test-av-nodvarsel-hoy-lyd-pa-mobiler-i-hele-landet/id2980604/)
  - January 2025 national warning test including Nødvarsel — [Statsforvalteren Nordland](https://www.statsforvalteren.no/nordland/samfunnssikkerhet-og-beredskap/nyheter---samfunnssikkerhet-og-beredskap/2025/01/nasjonal-varslingsprove-med-test-av-nodvarsel/)
  - a headline reporting "9 av 10 fikk nødvarsel på mobil" — [Security World Market](https://www.securityworldmarket.com/no/Nyheter/Bedriftsnyheter/9-av-10-fikk-nodvarsel-pa-mobil)
- Official English FAQ site: emergencyalert.no — [emergencyalert.no FAQ](https://www.emergencyalert.no/faq/)

### Inferences
- If roughly 10% do not receive cell broadcast (per the headline, unverified), a trusted-group relay ("did everyone in the family get the Nødvarsel?") is a plausible complementary role for Green Core. The app must never look like the official source. It should quote the official source and link to it.

### Gaps
- No verified data on Nødvarsel alert classes, languages, or how often it has been used operationally (versus tests) through 2026.
- The 2023 versus 2024 launch date is unresolved. The 10 Jan 2023 "national warning test" may have been the first live test, with formal establishment later.

## 3. Professional and volunteer systems (Nødnett, Norwegian SAR tools, IPAWS, open-source dispatch)

### Takeaway
Norwegian volunteer rescue already uses dedicated callout systems. Red Cross uses "CIM" with app plus SMS fallback, response and change-response, and separate normal and exercise modes. Hjelp 113 (Norsk Luftambulanse, about 2 million downloads) works because it does not replace 113. It dials the real number and shows coordinates. Resgrid (Apache-2.0) is the most reusable open-source dispatch and callout codebase found.

### Cited Findings
- Red Cross Norway's CIM varslingssystem:
  - sends alerts to registered recipients by app push or SMS, and recipients answer, and can change their answer, in the app or by SMS
  - push is described as free and more robust than SMS when the network is under load
  - has a normal mode and an exercise mode
  - access is via rodekors.org login, tied to the volunteer's role registered in the member register DiBa
  — [Røde Kors: Tilgang til CIM-appen](https://www.rodekors.no/globalassets/_tilbud-og-aktiviteter/_beredskap-og-hjelpekorps/_beredskap/cim/tilgang-til-cim-appen-v2.pdf)
- Hjelp 113 (Norsk Luftambulanse) dials 110/112/113 and other numbers (Giftinformasjonen, Mental Helse). It shows the user's coordinates (default degrees and decimal minutes, the format AMK receives) and the nearest registered defibrillator. Position reaches the centre through AML during the call. Other details:
  - needs "always" location permission
  - suggests 112 when the user dials 110 or 113 abroad
  - no satellite support
  - iOS may offload rarely used apps and Android may revoke location permission, so users should open it now and then
  - "If the app fails in a critical situation, call the emergency number directly"
  — [Hjelp 113 FAQ](https://norskluftambulanse.no/en/hjelp-113-frequently-asked-questions/)
- Hjelp 113 has nearly two million downloads (headline) — [Security World Market](https://www.securityworldmarket.com/no/Nyheter/Bedriftsnyheter/appen-hjelp-113-naer-to-millioner-nedlastninger)
- Norsk Folkehjelp has a final report on its "akutthjelper" (first responder) scheme, dated 31 May 2023 — [Norsk Folkehjelp sluttrapport](https://folkehjelp.no/files/Redningstjeneste-og-forstehjelp/Sluttrapport-akutthjelper-31-05-2023.pdf). Red Cross also has an akutthjelper brochure — [Røde Kors Hedmark](https://www.rodekors.no/globalassets/_distrikt-og-lokalforeninger/dk-hedmark/dok/akutthjelperbrosjyre-30112018.pdf). Content not fetched.
- Resgrid Core is Apache License 2.0. Features:
  - calls and incidents, with dispatch to personnel, units, roles or groups (manual or automatic)
  - personnel status, availability and certifications
  - units with AVL
  - targeted messaging and P2P, group, unit and command chat
  - shifts, calendar/RSVP, documents
  - Personnel, Units, Stations and Commanders apps and an API
  - can be self-hosted, as the hosted version runs the same codebase; the code appears to be .NET
  — [GitHub resgrid/core](https://github.com/resgrid/core), [Resgrid docs](https://resgrid-core.readthedocs.io/). The IDB lists Resgrid as an open-source public-good solution — [IDB](https://knowledge.iadb.org/en/code-development/open-source-solutions/resgrid)
- Nødnett: DSB's official description pages — [DSB: What is Nødnett](https://www.dsb.no/en/nodnett/About-N_84dnett/What-is-N_72dnetnet/). The Felles sambandsreglement 2022 does not describe how terminal emergency buttons behave and refers to DSB's "Nødnett i bruk" for that — [DSB Felles sambandsreglement 2022](https://www.dsb.no/siteassets/rapporter-og-publikasjoner/handboker/felles-sambandsreglement-2022.pdf)
- IPAWS uses a CAP 1.2 profile — [OASIS IPAWS profile](https://docs.oasis-open.org/emergency/cap/v1.2/ipaws-profile/v1.0/cap-v1.2-ipaws-profile-v1.0.html)

### Inferences
- The CIM pattern (push first, SMS fallback, a mutable response state of coming / not coming / delayed, an exercise mode, and access tied to a verified role register) is a field-proven template for Green Core's volunteer-team alerts.
- Resgrid's licence permits reuse and modification, including commercial use with attribution and a NOTICE file. Its domain model (status, staffing, call, dispatch to groups) can be borrowed even if the code is not.

### Gaps
- Not verified this session: Rescue Response, SARApp, D4H, IamResponding, Locus/Sentinel, Ushahidi, Sahana Eden, OpenCAD. As general background, Ushahidi is AGPL-3.0, Sahana Eden is MIT, and OpenCAD is GPL-3.0, but these licences were **not** checked here and must be confirmed.
- TETRA emergency-button semantics (pre-emptive priority, emergency group call, open-mic duration) were not found in an accessible Norwegian source.
- Which tool NARF uses, and whether Norsk Folkehjelp also uses CIM, was not found.

## 4. Personal assistance alarms (lone-worker, social alarms/SCAIP, consumer safety apps, check-in timers)

### Takeaway
Professional personal alarms are standardised around a monitored receiving centre, not peer recipients. Examples are BS 8484:2022 for lone-worker services, BS 9518 / EN 50518 for ARCs, and the EN 50134 series with SCAIP (CLC/TS 50134-9:2018, SS 91100:2014) for social care alarms. Consumer apps show the peer-to-peer pattern Green Core is considering. Apple Check In is the best-documented dead-man's-switch design: a timer or arrival-based check-in with a 15-minute response window, then automatic sharing of location, battery, signal and last-unlock data with a chosen contact.

### Cited Findings
- BS 8484:2022 "Provision of lone worker services – Code of practice":
  - published 31 March 2022, replacing BS 8484:2016 (withdrawn 31 Mar 2023)
  - NSI enforces it from 31 Mar 2023
  - monitoring must be by an ARC conforming to BS 9518 plus BS 5979 or BS EN 50518
  - it covers lone-worker devices and apps (LWD/LWA)
  - all activations are now "alarm activations"
  - it sets target response times for every activation
  - it revised the definitions of verification, false alert and verified alarm, and deleted a paragraph requiring police response
  — [NSI Technical Bulletin 0063](https://documents.nsi.org.uk/wp-content/uploads/2022/08/NSI-Technical-Bulletin-No-0063-Publication-of-BS-8484_2022.pdf)
- SCAIP (Social Care Alarm Internet Protocol): Swedish standard SS 91100:2014, with test specification SIS-TR 91101:2014. It was carried into CENELEC as CLC/TS 50134-9:2018 "Social alarm systems – Part 9: IP communications protocol" — [SIS SS 91100](https://www.sis.se/en/produkter/health-care-technology/aids-for-disabled-or-handicapped-persons/general/ss911002014/), [SIS-TR 91101](https://forum.sis.se/en/produkter/health-care-technology/aids-for-disabled-or-handicapped-persons/general/sistr911012014), [CLC/TS 50134-9:2018](https://standards.iteh.ai/catalog/standards/clc/c68b7193-129e-4ad8-b440-0becc5cb38f4/clc-ts-50134-9-2018). RISE (Sweden) certifies digital social alarms — [RISE](https://ri.se/en/what-we-do/services/digital-social-alarms). UK TSA has protocol guidance for the move to digital — [TSA guidance v6](https://www.tsa-voice.org.uk/downloads/digital_social_alarm_protocol_guidance_-_v6.pdf). UK government has digital telecare commissioning guidelines — [GOV.UK](https://www.gov.uk/government/publications/digital-telecare-commissioning-guidelines-personal-alarm-devices/digital-telecare-commissioning-guidelines-personal-alarm-devices)
- Apple Check In (iOS 17+, sender and recipient) — [Apple Personal Safety guide](https://support.apple.com/guide/personal-safety/ips56b5bc469/web):
  - Two modes:
    - Timer: at expiry the user is prompted to end the check-in or add 15/30/60 minutes. No response sends the contact a link.
    - Travel: destination, mode and arrival radius are set. If the phone stops progressing, the user has 15 minutes to respond before the contact is notified.
  - It also triggers if the user places an Emergency SOS call and does not respond to the follow-up.
  - A lost phone is treated as "not responding".
  - Data levels: Limited (current location, battery and signal for iPhone and Watch) or Full (adds route travelled and the location of the last iPhone unlock and last Apple Watch removal).
- Apple crash detection false alarms (Nov 2022 to Jan 2023) — [GearJunkie](https://gearjunkie.com/news/apples-crash-detection-911-false-alarms); see also [MacRumors 2023-01-14](https://www.macrumors.com/2023/01/14/apple-feedback-on-false-911-calls/), [MacRumors 2023-02-03](https://www.macrumors.com/2023/02/03/apple-responds-to-false-crash-detection-report/):
  - feature on by default on iPhone 14
  - Pitkin County, CO received 15–20 automated calls a day
  - Summit County, CO had no real emergencies among them
  - in Lincoln County, WY, a helicopter was launched for a false alert
  - dispatchers must call back every alert and send responders if no one answers
  - alarms may go unheard under winter clothing
  - updates iOS 16.1.2/16.2 and watchOS 9.2 were said not to help much
  - quote from Summit County 911: "diverting essential resources … toward a feature on a phone"

### Inferences
- Green Core's "I need help" alarm is peer-monitored: family, neighbours or volunteers stand in for an ARC. BS 8484's insistence on an accredited ARC with target response times shows that peer alarms have no guaranteed responder. The design and wording must not imply professional monitoring.
- The check-in timer pattern is proven at scale and should follow Apple's design. The user sets the window, can extend in 15/30/60-minute steps, and gets a grace prompt before escalation. Escalation shares a defined, minimal data bundle (location, battery, signal, last activity). A lost phone counts as non-response.
- Automatic detection (fall, crash, man-down) has a documented false-positive cost. If Green Core ever adds it, it should alert peers only, never 11x automatically, and should have a loud countdown.

### Gaps
- Not verified this session: bSafe, Life360 SOS, Google Personal Safety safety check, Samsung SOS, and Norwegian trygghetsalarm/velferdsteknologi (Helsedirektoratet's digital trygghetsalarm transition, the national "velferdsteknologiens ABC", KoKom guidance). No cited numbers on Norwegian municipal trygghetsalarm volumes or false alarm rates.
- EN 50134-1/-2/-3/-5/-7 part details were not retrieved.

## 5. Design lessons: warning response, message design, false alarms, acknowledgement and escalation, bystander effect, accessibility

### Takeaway
Warning research shows that people "mill": they seek confirmation from family and neighbours before acting. Messages work best when they state source, hazard, location, guidance and time, are consistent and confident, and are repeated across channels. Under stress, readers take in only a few words and rarely open links. False and automatic alarms impose real costs on responders. Group alerts therefore need explicit responder assignment and acknowledgement rather than broadcast-and-hope.

### Cited Findings
- National Academies (2018), *Emergency Alert and Warning Systems* — [NASEM ch. 1](https://www.nationalacademies.org/read/24935/chapter/3):
  - Milling has five steps: understanding, believing, personalizing, deciding, and searching/confirming (citing Lindell & Perry; Sorensen & Mileti).
  - People "will not act if they do not believe that they, their families, or their group are targets of the warning".
  - Effective message contents are guidance, time, location, hazard/consequences and source. People must trust the source, and they "turn to their neighbors and family to verify".
  - Messages should be confident and internally and externally consistent.
  - "Messages frequently repeated work best to decrease" the time from alert to protective action. Multi-channel delivery outperforms fewer channels.
  - START research found WEA messages work better if they state time until impact.
  - Some recipients read only a few words of WEA-like messages under stress and are unlikely to open links.
  - The most common first reaction to short alerts was "confusion and fear accompanied by a desire to acquire more information", and most could not tell whether they were personally affected.
  - Prior WEA research had not examined 360-character messages.
  - People forwarded geotargeted alerts outside the zone, causing wrong protective actions elsewhere.
- Wood, Mileti et al. on milling and imminent-threat messages — [START: Milling and Public Warnings](https://www.start.umd.edu/publication/milling-and-public-warnings), [Wood GSA 2015 handout: optimizing imminent threat alerts](https://gsa.confex.com/gsa/2015CD/webprogram/Handout/Paper255188/1.GSA%202015%20M.Wood%20%28Optimizing%20imminent%20threat%20alerts%29.pdf), [Imminent Threat Public Messages for Mobile (DHS/START report)](https://drulibrary.uoregon.edu/sites/default/files/rpds/entry/file_for_download/Imminent_Threat_Public_Messages_for_Mobile.pdf), [GovTech: Longer messages needed for WEA](https://www.govtech.com/em/disaster/Longer-Messages-Needed-Wireless-Emergency-Alerts.html). Their specific numerical findings were not extracted this session.
- Red Cross CIM separates exercise mode from normal mode, and CAP has `status=Exercise/Test` — [Røde Kors CIM](https://www.rodekors.no/globalassets/_tilbud-og-aktiviteter/_beredskap-og-hjelpekorps/_beredskap/cim/tilgang-til-cim-appen-v2.pdf), [OASIS CAP 1.2](https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2.html)
- False-alarm externalities from automatic emergency features are documented, including a helicopter launch and dispatch overload; see the Apple crash detection findings in section 4 — [GearJunkie](https://gearjunkie.com/news/apples-crash-detection-911-false-alarms)
- EU 2023/444 requires equivalent emergency access for people with disabilities, including real-time text — [Regjeringen EØS-notat](https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2023/mai/delegert-kommisjonsforordning-om-effektiv-tilgang-til-nodtjenester-gjennom-nodkommunikasjon-mot-det-felleseuropeiske-nodnummeret-112/id2985481/)

### Inferences
- Green Core's trusted-group channel is a structured milling channel. That is a strength because people verify with family and neighbours anyway. Each group alert should carry source (who sent it and on whose authority), hazard, place (map polygon or point), what to do, and until when, in that order, with the action in the first few words.
- To counter diffusion of responsibility in group alarms, require a one-tap "I'm responding / I can't" acknowledgement. Show who has claimed the alarm to everyone, and escalate on a timer to the next ring (household, then neighbours, then team) or to a prompt to call 113/112 if no one has acknowledged within N minutes. This mirrors CIM's response-state model and CAP's `msgType=Ack`.
- To cut false activations, use hold-to-activate or slide plus a short audible countdown-to-cancel for manual SOS, and send a cancel message (CAP `msgType=Cancel`) to every recipient on abort. Never auto-dial 11x from automatic detection.
- For accessibility, use haptics plus sound plus a full-screen visual. Provide text-first flows for deaf users (113 SMS is not generally available; Norway has a separate solution for the deaf, not verified here). Meet WCAG 2.2 AA contrast and target sizes.

### Gaps
- No specific citations retrieved on: the bystander effect in digital group alerts, alert-fatigue metrics, quantified countdown-to-cancel effectiveness, or Mileti & Sorensen (1990) original wording.
- The specific Wood et al. (2018) result on 90 versus 280/360 versus 1,380 characters is not cited here. Background knowledge says longer messages (about 1,380 characters) reduced milling in experiments, but this was not verified this session.

## 6. Hard boundary: legal and safety risk of appearing to replace 112/113/110; disclaimers; MDR; ekomlov

### Takeaway
Established Norwegian practice, as in Hjelp 113, is that the app routes the user to the real emergency number and lets the handset's AML deliver location. It explicitly says to call the number directly if the app fails. Emergency-access obligations under the EECC, EU 2023/444 and ekomforskriften fall on electronic communications providers and PSAP routing, and peer apps cannot meet them. Green Core's help alarm must therefore be framed as "alert my people" alongside, never instead of, 112/113/110.

### Cited Findings
- Hjelp 113 FAQ disclaimers — [Hjelp 113 FAQ](https://norskluftambulanse.no/en/hjelp-113-frequently-asked-questions/):
  - "If the app fails in a critical situation, call the emergency number directly."
  - The centre only gets the user's position during an emergency call.
  - The centre's own map and coordinates are authoritative.
  - Defibrillator data comes from a national registry, and the foundation takes no responsibility for it.
  - The user should check periodically that the app still works, because OS app offloading and permission revocation can break it.
- Norway regulates emergency-call location accuracy in ekomforskriften § 6-2a (2018), supervised by Nkom. Routing to the right 11x centre is done in the telecom network by municipality number, and a formal "most appropriate PSAP" requirement was proposed in new ekom rules — [Regjeringen EØS-notat](https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2023/mai/delegert-kommisjonsforordning-om-effektiv-tilgang-til-nodtjenester-gjennom-nodkommunikasjon-mot-det-felleseuropeiske-nodnummeret-112/id2985481/). Nkom publishes a guide for ekom providers (Oct 2025) — [Nkom veileder for ekomtilbydere okt 2025](https://nkom.no/ekom-markedet/plikter-og-regelverk/plikter-for-tilbydere-av-ekomtjenester/_/attachment/download/5f61806a-4cdc-401b-8d65-9a41d88442f1:3cec7d13472363664279fe1849074e0dd9f47efd/Veileder%20for%20ekomtilbydere%20-%20oktober%202025.pdf). A new ekomforskrift draft (Dec 2024) exists — [Regjeringen](https://regjeringen.no/contentassets/0111de0d5d524296aae662e35869f898/ny-ekomforskrift-for-kunngjoring-201224-2.pdf)
- BS 8484:2022 removed a paragraph requiring police response and puts verification at an ARC before escalation — [NSI Bulletin 0063](https://documents.nsi.org.uk/wp-content/uploads/2022/08/NSI-Technical-Bulletin-No-0063-Publication-of-BS-8484_2022.pdf)
- Automatic 911 calls from consumer devices drew public criticism from PSAPs and pressure on the vendor — [GearJunkie](https://gearjunkie.com/news/apples-crash-detection-911-false-alarms)

### Inferences
- Recommended framing:
  - The SOS screen's primary action is "Call 113 / 112 / 110" via the native dialer, so AML works.
  - "Alert my group" is secondary or runs in parallel.
  - Onboarding states that Green Core is not monitored and does not contact emergency services.
  - Show the reminder "If life is in danger, call 113 first."
- If Green Core were to auto-call or auto-SMS 11x centres, it would create PSAP burden and liability risk, as the Apple crash detection case shows. Integration should only come through PEMEA or agreements with the agencies.
- EU MDR (2017/745): a plain peer-notification alarm without a medical purpose (no diagnosis, monitoring of physiological processes, or fall detection claimed for patients) is likely outside the MDR. Claims like "fall detection for elderly" or "health monitoring" could pull it into MDR or medical-device scope. This is an inference to verify with MDCG 2019-11 software qualification guidance, which was not fetched.

### Gaps
- No primary source was retrieved on Norwegian liability law for a private alerting app (skadeserstatningsloven, product liability), on "unnlatt hjelp" (straffeloven § 287) as it relates to group members, or on GDPR/helse data aspects of location and check-in data.
- MDR applicability guidance (MDCG 2019-11 rev. 2025) was not fetched.
- Whether Nkom or DSB have issued any statement on private apps that present "emergency" functions was not found.
- Whether the Norwegian 113 SMS / text service for deaf users (e.g. "Nødmeldetjenesten for døve") is current was not verified.
