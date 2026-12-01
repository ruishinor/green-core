# CoRe Awareness (Community Response Awareness) — Independent Discovery Research

Stages 1–4 (needs, solutions, patterns, synthesis). Research date: 1 December 2026. Civilian orientation is used as a transferability criterion, not a restriction on sources.

## How to read this document

| Marker | Meaning |
|---|---|
| **[V]** | Verified fact. Stated in the cited source, as read during this run. |
| **[I]** | Inference. Reasoned from one or more verified facts. |
| **[A]** | Assumption. Taken for granted so the work could continue, and can be tested. |
| **[H]** | Hypothesis. A design proposition that needs validation. |
| **[J]** | Judgment. An analytical opinion of this research team. |
| **[U]** | Unknown. Not established by the evidence gathered. |

Priority labels use **P1** (foundational, most leverage), **P2** (high value, depends on P1), **P3** (valuable later or conditional) and **Watch**. No effort, cost or calendar estimates are given, because none could be grounded in evidence.

Domain codes: D01 civilian/household preparedness · D02 community response/resilience · D03 volunteer & field-team coordination · D04 SAR support & evacuation · D05 event management & field logistics · D06 outdoor/distributed group coordination · D07 distributed operations across fragmented jurisdictions · D08 local/municipal situational awareness · D09 dynamic resource, critical-infrastructure and public-service awareness · D10 end-to-end lifecycle.

### Contents

- [A. Executive discovery assessment](#a-executive-discovery-assessment)
- [B. User needs and jobs-to-be-done catalogue](#b-user-needs-and-jobs-to-be-done-catalogue)
- [C. Comparative product intelligence and visual reference library](#c-comparative-product-intelligence-and-visual-reference-library)
- [D. Progressive UX/UI and interaction architecture](#d-progressive-uxui-and-interaction-architecture)
- [E. Capability register (D01–D10)](#e-capability-register-d01d10)
- [F. Open-source and technology-transfer register](#f-open-source-and-technology-transfer-register)
- [G. Lifecycle and information architecture](#g-lifecycle-and-information-architecture)
- [H. Technical architecture implications](#h-technical-architecture-implications)
- [I. Multidisciplinary, retrospective, adversarial and lateral findings](#i-multidisciplinary-retrospective-adversarial-and-lateral-findings)
- [J. Prioritized opportunity portfolio](#j-prioritized-opportunity-portfolio)
- [K. Evidence, limitations and source register](#k-evidence-limitations-and-source-register)

### Method in brief

- **Scope.** This run is outward-looking only. The CoRe Awareness application, its repositories, branches, history, audits and release status were deliberately **not** inspected, and no applicability assessment against the current product was carried out. Every recommendation here is a candidate, to be tested against the product in a later stage.
- **Sources.**
  - Vendor documentation and training material: CalTopo, Felt, Google My Maps, uMap, ArcGIS Field Maps/QuickCapture, onX, Komoot, ForeFlight, Apple HIG, Garmin.
  - Academic and governmental evaluations: Endsley, ISCRAM, NHESS, DTIC, NAO, FEMA, DSB, HRS.
  - Nordic operational documents: FAKS guidelines, FORF SARTopo guidance, DSB evaluations, Lillestrøm and Oslo municipal sources.
  - Game and cross-industry design writing: Apex Legends, Dota 2 CHI paper, RTS UI, ECDIS, EFB human-factors guidance, John Deere, incident.io, Open MCT.
  - GitHub repository metadata, read through the GitHub API: licences, activity and module structure.
- **Weighting.** Effort followed the commissioning weights: UX/UI and cognitive ergonomics 45%, SME workflows 25%, OSS/tech transfer 20%, synthesis/adversarial 10%. These weights are commissioning priorities. They are not evidence of importance.
- **Constraints honoured.**
  - No targeting, combat or covert-surveillance capability is proposed.
  - Military and tactical sources (TAK, CoT, MIL-STD-1472, Admiralty code, FMN) are used only for transferable human-factors or interoperability principles.
  - No map library, database, CRDT, mesh, role tier or UI framework is assumed.

---

## A. Executive discovery assessment

### A.1 What the outside world says, in twelve discoveries

1. **The map is not the situation picture.**
   - A Norwegian multi-agency study separates the common operational picture, the "what" shown on a GIS map, from common situational understanding, the "so what". It quotes a dispatcher: "the understanding is what can happen next" ([Safety Science, 2021](https://www.sciencedirect.com/science/article/pii/S0925753521002253)) **[V]**.
   - An earlier review found that the same information is not equally relevant to every actor, and that narrative matters ([Safety Science, 2013](https://www.sciencedirect.com/science/article/abs/pii/S0925753513002725)) **[V]**.
   - Implication: CoRe should pair the map with an explicit, time-stamped "what changed / what it means / what next" layer, rather than adding more layers **[J]**.
2. **Lightweight signals beat annotations for shared awareness under load.**
   - In an analysis of 8 Dota 2 replays, 729 of 756 communication events were pings and 27 were drawn annotations ([CHI 2017](https://pub-581aa5465e9d48588599e591c640cba1.r2.dev/papers/2017-chi2017-dota2.pdf)) **[V]**.
   - Apex Legends designed its contextual ping by having developers play with muted microphones for a month ([Game Developer](https://www.gamedeveloper.com/design/respawn-played-with-muted-mics-to-get-i-apex-legends-i-smart-comms-system-just-right)) **[V]**.
   - Implication: a typed, one-gesture "observation ping" is the cheapest unit of shared awareness. Drawing and notes are its richer, less frequent sibling **[H]**.
3. **The benchmark task — draw an area, give it a semi-transparent colour, add a note and keep using the map — is best served by "commit first, refine optionally".**
   - CalTopo defaults polygon fill to 20% and opens a Style Picker ([CalTopo training](https://training.caltopo.com/all_users/objects/lines-and-polys)) **[V]**.
   - uMap opens the properties panel when the shape is finished ([OSM wiki](https://wiki.openstreetmap.org/wiki/UMap/Guide/Draw_a_polygon)) **[V]**.
   - Felt's tool repeats the last-used tool and Enter finishes a shape ([Felt help](https://help.felt.com/annotations/draw-on-the-map)) **[V]**.
   - Apple and Google place cards use partial-height sheets, so the map stays usable at the short and medium detents ([Interface Lineage](https://interfacelineage.com/map-place-card)) **[V]**.
   - No single product combines all four behaviours **[I]**. Section D.9, Wireflow 4, specifies a combined pattern **[H]**.
4. **Norway already has a national SAR coordination tool. CoRe should complement it, not imitate it.**
   - FAKS (Felles aksjonsstøtteverktøy) has been used operationally in all police districts and at HRS since spring 2025 ([HRS](https://www.hovedredningssentralen.no/na-er-felles-aksjonsstotteverktoy-i-bruk-over-hele-landet/), [BarentsWatch](https://www.barentswatch.no/lukkede-tjenester/felles-aksjonsstoette/)) **[V]**.
   - It is a closed service with strict access control, it "is not an archive system", and it had been used in about 200 incidents by June 2025 ([Nasjonalt geodataråd](https://kartverket.no/globalassets/geodataarbeid/nasjonalt-geodatarad/oppsummering-geodatarad-mote-2-170625.pdf)) **[V]**.
   - Opportunity: the space *around* FAKS — before activation, community-level, municipal, events, recovery and handover — rather than a competing SAR console **[J]**.
5. **Privacy law has already stopped a beloved map tool in Norwegian rescue.**
   - In June 2022 the Police Directorate banned SARTopo in rescue operations, citing privacy, information security and post-incident investigation duties ([Dagbladet](https://www.dagbladet.no/nyheter/advarte-ett-ar-for-torjus-dode/80658471), [Norsk Folkehjelp](https://folkehjelp.no/nyheter/oppdatert-informasjon-om-sartopo)) **[V]**.
   - FORF's mitigation rules forbid names and identifying information on the map. Missing-person context may appear only as an Initial Planning Point, statistical rings and neutral points of interest ([FORF guidance](https://www.forf.no/file/veiledning-endring-i-bruk-av-sartopo-under-og-etter-redningsaksjoner-310125.pdf)) **[V]**.
   - Implication: CoRe needs *person-free geometry by default* and a separate, governed channel for personal data, to be acceptable to Norwegian partners at all **[J]**.
6. **Tools that are not used daily are not used in a crisis.**
   - In a WebEOC survey (83 responses), 53% were dissatisfied, and mapping had never been used by 75% of federal and 60% of municipal respondents ([HAL/Inria](https://inria.hal.science/hal-04175110/document)) **[V]**.
   - The flexible-COP literature argues that tools must be used in everyday operations ([academia.edu](https://www.academia.edu/72493321/Building_a_flexible_common_operational_picture_to_support_situation_awareness_in_crisis_management)) **[V]**.
   - HRS writes that digital tools "should make work simpler, not more complicated" ([HRS](https://www.hovedredningssentralen.no/en-redningstjeneste-tilpasset-var-tid/)) **[V]**.
   - Implication: D01/D05/D06 everyday use cases (household plan, events, group trips) are a *readiness strategy*, not scope creep **[J]**.
7. **Offline is a social and physical problem as much as a sync problem.**
   - Maui's after-action report: broadband-dependent field software failed as power failed, and maps must keep working during outages ([Maui County AAR](https://www.mauicounty.gov/2023-Wildfire-After-Action-Report)) **[V]**.
   - Saskatoon SAR phones kept recording tracks offline and uploaded them only when near Starlink ([SaskToday](https://www.sasktoday.ca/saskatoon-today/saskatoon-news/when-the-radios-go-down-sask-rescuers-and-military-prepare-for-unexpected-13054321)) **[V]**.
   - Team Rubicon printed 8×11-inch pocket maps ([Esri](https://www.esri.com/about/newsroom/blog/team-rubicon-hurricane-melissa-aid-effort)) **[V]**.
   - Lillestrøm designates six libraries as information points if mobile and internet services fail ([Lillestrøm kommune](https://www.lillestrom.kommune.no/politikk-og-administrasjon/beredskap/informasjonspunkt/)) **[V]**.
   - Implication: offline design should include visible queue state, deliberate "prepare this area" downloads, printable products and *physical* fallback places **[H]**.
8. **Web-platform limits on iOS shape what "offline-first" can promise.**
   - Background Sync and Web Bluetooth are not supported in Safari or iOS Safari ([caniuse Background Sync](https://caniuse.com/background-sync), [caniuse Web Bluetooth](https://caniuse.com/web-bluetooth)) **[V]**.
   - Safari's intelligent tracking prevention can delete script-writable storage after seven days of Safari use without interaction. Home-screen web apps have their own counter ([OpenPWA](https://openpwa.net/reference/storage/safari-seven-day-cap/), [WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)) **[V]**.
   - Implication: a pure-PWA CoRe can promise "works offline once prepared, syncs when reopened". It cannot promise background upload or mesh radio on iPhone without a native shell **[I]**.
9. **Warnings fail at the joints between organisations, not at the sensor.**
   - Valencia 2024: the Es-Alert went out at 20:12, about ten hours after AEMET's red warning and eight hours after flooding began; 224 people died ([CIMA Foundation](https://www.cimafoundation.org/valencia-flood-early-warning-systems-ews-offer-more-than-just-response-time/)) **[V]**.
   - Ahr 2021: 35% of respondents in North Rhine-Westphalia and 29% in Rhineland-Palatinate said they received no warning ([NHESS](https://nhess.copernicus.org/articles/23/973/2023/)) **[V]**.
   - Implication: CoRe's value for warnings is translating official CAP polygons (MET, NVE) into "does this affect me / my group / my task, and what do I do". It is not issuing warnings **[J]**.
10. **Unverified crowd information can cause harm quickly.**
    - Facebook Safety Check was activated by firecrackers in Bangkok and linked to an unrelated 2015 bombing video ([BBC](https://www.bbc.co.uk/news/world-asia-38448140)) **[V]**.
    - Citizen's OnAir broadcast an innocent man as an arson suspect to roughly 860,000 users ([Vox](https://www.vox.com/recode/2021/5/18/22442024/citizen-app-manhunt-california-fires-arson)) **[V]**.
    - Implication: verification state must be a first-class, visible property of every shared object. Shared objects should be about places and conditions, never accusations against persons **[J]**.
11. **Location sharing is a liability unless it is scoped and time-boxed.**
    - The Strava heatmap revealed military "patterns of life" ([Wired](https://www.wired.com/story/strava-heat-map-military-bases-fitness-trackers-privacy/)) **[V]**.
    - Life360 sold near-real-time location data on 35 million users to about a dozen brokers ([The Markup](https://themarkup.org/privacy/2022/04/01/following-markup-investigation-u-s-regulators-questioned-life360s-data-practices)) **[V]**.
    - Zenly's "ghost mode" made disappearing a single tap ([The Glimpse](https://www.theglimpse.co/p/location-sharing-in-a-skeptical-world)) **[V]**.
    - Implication: position sharing should be per-activity, expiring, visible to the sharer, and pausable in one tap **[H]**.
12. **The reusable open-source foundation is strong, but licences hide traps.**
    - Permissive: Terra Draw (MIT; adapters for MapLibre, Leaflet, OpenLayers, Google, Mapbox, ArcGIS) ([GitHub](https://github.com/JamesLMilner/terra-draw)). PMTiles (BSD-3) with an OPFS offline plugin ([makinacorpus](https://github.com/makinacorpus/maplibre-offline-pmtiles)). Yjs and Automerge (MIT). ODK Central (Apache-2) **[V]**.
    - Restricted: tldraw requires a production licence key ([tldraw](https://tldraw.dev/community/license)). Geoman's cut, split and union are Pro features at €999–1,499 per seat per year ([Geoman pricing](https://geoman.io/pricing)). RxDB's OPFS and SQLite storage are premium ([RxDB](https://rxdb.info/premium/)). uMap, KoboToolbox and Ushahidi are AGPL-3 **[V]**.

### A.2 Positioning hypothesis

CoRe's most defensible role is **[H]**: *the everyday-to-emergency geographic notebook and coordination layer for communities, volunteers, events and municipalities. It is easy enough to use weekly, safe enough for Norwegian privacy expectations, and able to hand structured, person-free geography to official systems (FAKS, CIM, municipal GIS) when they take over.*

**Strongest alternative.** Position CoRe as a full multi-agency COP that competes with WebEOC, CIM or Origo Beredskap.

**Why not.**
- Incumbents already hold municipal crisis management: CIM was used by 85% of municipalities in 2020 ([DSB Kommuneundersøkelsen](https://www.dsb.no/ros-og-beredskap/kommuner/kommuneundersokelsen/)) **[V]**.
- National SAR tooling is owned by HRS and BarentsWatch **[V]**.
- Evidence suggests heavyweight COPs go unused ([HAL/Inria](https://inria.hal.science/hal-04175110/document)) **[V]**.

**Reconsider if** municipal or volunteer partners explicitly ask CoRe to be their system of record, and governance (data-processing agreements, archiving) can be met.

### A.3 Top opportunities, condensed from Section J

| ID | Opportunity | Domains | Priority |
|---|---|---|---|
| OP-01 | "Commit-first" drawing and annotation with non-modal sheet, default semi-transparent style, global undo | D03–D08 | P1 |
| OP-02 | Typed observation ping: one gesture, location plus category plus optional photo/note, with verification state | D02–D06, D08 | P1 |
| OP-03 | Person-free geometry by default, separate governed person data, privacy rules built into the input UI | All | P1 |
| OP-04 | Visible local-first persistence: queue counter, per-object sync state, "prepare area offline", export/print | All | P1 |
| OP-05 | Official-warning translation layer (MetAlerts and NVE CAP) with "affects my place/group/task" | D01, D02, D08, D09 | P1 |
| OP-06 | Activity (shared space) with scoped, expiring presence and one-tap pause | D03, D05, D06 | P1 |
| OP-07 | Area-task model: segment → assignment → status, with lock/claim and review, link-based briefing without an account | D03, D04, D05 | P2 |
| OP-08 | "What changed since you last looked" and timeline replay as a handover/AAR primitive | D07, D08, D10 | P2 |
| OP-09 | Norwegian open-data layer kit (Kartverket, DSB shelters, Vegvesen, Entur, NVE, address search) | D01, D08, D09 | P2 |
| OP-10 | Attention model borrowed from ECDIS Bridge Alert Management (emergency/alarm/warning/caution) | All | P2 |
| OP-11 | Structured export to EDXL-SitRep / EMSI-like / GeoJSON / GPX / KML for handover to official systems | D07, D10 | P3 |
| OP-12 | Native-shell path (Capacitor/Tauri-class) for background location, BLE mesh radios and durable storage | D04, D06 | Watch |

---

## B. User needs and jobs-to-be-done catalogue

The research population was deliberately broad: households, mutual-aid organisers, volunteer rescuers, municipal preparedness coordinators, event logisticians, hikers and hunters, humanitarian information managers, dispatchers, aviation and maritime operators, and gamers. Needs are expressed in the form *"When [situation], I want to [motivation], so I can [outcome]"*. Evidence is cited per row.

### B.1 Core JTBD

| ID | When… | I want to… | So I can… | Evidence | Domains |
|---|---|---|---|---|---|
| J01 | I open the app for the first time, or rarely | see something useful about *my* place immediately, without setup | trust it and come back | Google crisis alerts surface automatically when an affected area is in view ([Google Maps help](https://support.google.com/maps/answer/9985621?hl=en)) **[V]**. Rarely used tools go unused in crisis ([HAL](https://inria.hal.science/hal-04175110/document)) **[V]** | D01, D08 |
| J02 | something happens near me | mark it in one gesture with what kind of thing it is | others know quickly, without typing | Ping dominance in team games ([CHI 2017](https://pub-581aa5465e9d48588599e591c640cba1.r2.dev/papers/2017-chi2017-dota2.pdf)) **[V]**. QuickCapture big-button capture ([Esri](https://doc.esri.com/en/arcgis-quickcapture/latest/get-started/introduction-quickcapture.html)) **[V]** | D02–D06 |
| J03 | I need to describe an area (flooded field, search sector, parking zone) | draw it, colour it so the map underneath stays visible, add a note, carry on | communicate extent, not just a point | CalTopo default 20% fill ([CalTopo](https://training.caltopo.com/all_users/objects/lines-and-polys)). Origo Beredskap "draw an affected area and immediately view buildings, roads, residents" ([Geodata](https://www.geodata.no/kommuneplattformen-origo-beredskap)) **[V]** | D03–D08 |
| J04 | I am handed a task | see where, what, by when, hazards and who to contact, even without an account | start immediately instead of queueing at a command post | FAKS removed manual collection at the command post ([HRS](https://www.hovedredningssentralen.no/na-er-felles-aksjonsstotteverktoy-i-bruk-over-hele-landet/)). SAR-OPS QR/WhatsApp dossier, no install needed ([SAR-OPS](https://saroperations.com/en/)) **[V]** | D03–D05 |
| J05 | an official warning is issued | know whether it affects my home, family, group or task, and what to do | act in time | Warning-chain failures in the Ahr and Valencia floods ([NHESS](https://nhess.copernicus.org/articles/23/973/2023/), [CIMA](https://www.cimafoundation.org/valencia-flood-early-warning-systems-ews-offer-more-than-just-response-time/)). NL-Alert content elements: sender, threat, location, advice ([Journal of Risk Research](https://www.tandfonline.com/doi/full/10.1080/13669877.2017.1351477)) **[V]** | D01, D02, D08 |
| J06 | I lose coverage | keep capturing and see what has not been sent | not lose work, and not falsely believe others saw it | Enketo queue counter ([KoboToolbox](https://support.kobotoolbox.org/enketo.html)). Field Maps location stored locally until connected ([Esri](https://www.esri.com/arcgis-blog/products/field-maps/field-mobility/work-offline-with-field-maps)) **[V]** | All |
| J07 | I make a mistake (wrong vertex, deleted area, wrong layer) | undo instantly, without a dialog | keep working under stress | Komoot Ctrl+Z/Ctrl+Shift+Z ([Komoot](https://www.komoot.com/help/routeplanner)). CalTopo Esc undoes a vertex ([CalTopo](https://training.caltopo.com/all_users/objects/lines-and-polys)). Terra Draw undo-redo behaviour in source **[V]** | All |
| J08 | the situation evolves across teams and places | see what changed since I last looked, and by whom | avoid re-reading everything | COP as "reflector and collector", knowledge management against "combinatorial explosions" ([academia.edu](https://www.academia.edu/22201362/Multiple_Vantage_Points_of_the_Common_Operational_Picture_Supporting_International_Teamwork)) **[V]** | D07, D08 |
| J09 | I hand over a shift or close an activity | produce a summary, timeline and export | the next person or agency continues without loss | FAKS closes automatically after 14 days and is not an archive ([HRS guidelines](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf), [geodataråd](https://kartverket.no/globalassets/geodataarbeid/nasjonalt-geodatarad/oppsummering-geodatarad-mote-2-170625.pdf)). Pilemalm: COP repository plus timeline playback for after-action review ([ISCRAM 2021](https://idl.iscram.org/files/sofiepilemalm/2021/2343_SofiePilemalm_etal2021.pdf)) **[V]** | D10 |
| J10 | I share my position with a group | control who sees it, for how long, and stop in one tap | stay safe without being tracked forever | Strava, Life360, Zenly evidence (A.1 #11). OwnTracks quiet/manual/significant/move modes ([OwnTracks](https://owntracks.org/booklet/features/location/)) **[V]** | D03, D05, D06 |
| J11 | I am a household preparing | know my plan, my "preparedness friends", nearest shelter or information point, what to stock | cope for a week | Norway raised self-preparedness from three days to one week in May 2024 ([DSB](https://www.dsb.no/ros-og-beredskap/totalforsvaret/egenberedskap/)). "Preparedness friend" campaign ([DSB evaluation 2025](https://www.dsb.no/contentassets/61439f51db3e45ce8350f8901ab75451/181225_evaluering-egenberedskapsuka-2025.pdf)). EU 72-hour baseline ([EUR-Lex](https://eur-lex.europa.eu/eli/C/2026/5910/oj)) **[V]** | D01 |
| J12 | I coordinate mutual aid | match requests to volunteers without exposing addresses | help people while protecting them | Groups used zip code or neighbourhood instead of addresses ([CHI 2025](https://dl.acm.org/doi/10.1145/3706598.3714192)). Spreadsheet intake and dispatch ([CSCW](http://robertsoden.io/files/mutual-aid-cscw.pdf)) **[V]** | D02 |
| J13 | I run a municipal situation picture | compile field observations from many services into one picture and a report | brief crisis management | Oslo TRiO map-based reporting compiled with CIM logs into a citywide situation report ([Oslo kommune](https://www.oslo.kommune.no/get-file/1134058/b4a6da474995fcff4c55efdc9604d8366786190c1d424c9d3f7d873a929d4d17)) **[V]** | D08 |
| J14 | road, rail or power status changes | see disruptions on the same map as my plan | re-route people and resources | Storm Hans: many actors each kept their own map; common symbols and standards were needed ([DSB Hans evaluation](https://www.dsb.no/siteassets/rapporter-og-publikasjoner/rapporter/evalueringsrapport_hans.pdf)) **[V]** | D09 |
| J15 | I read out a location by radio or phone | give one that cannot be misheard | rescuers arrive at the right place | 45 wrong what3words locations in 12 months reported by Mountain Rescue England and Wales ([BBC](https://www.bbc.co.uk/news/technology-57156797)). Military Grid Reference System vs UTM mismatch in a joint exercise ([SaskToday](https://www.sasktoday.ca/saskatoon-today/saskatoon-news/when-the-radios-go-down-sask-rescuers-and-military-prepare-for-unexpected-13054321)). Hjelp 113 shows coordinates to read aloud ([Norsk Luftambulanse](https://norskluftambulanse.no/hjelp113/)) **[V]** | D04, D06 |

### B.2 Latent and negative needs (things users need *not* to happen)

| ID | Need | Evidence |
|---|---|---|
| N01 | Not to be overwhelmed by layers and objects | CalTopo: hundreds of objects slow the map ([CalTopo](https://training.caltopo.com/all_users/objects)) **[V]**. COP "combinatorial explosion" ([academia.edu](https://www.academia.edu/22201362/Multiple_Vantage_Points_of_the_Common_Operational_Picture_Supporting_International_Teamwork)) **[V]** |
| N02 | Not to have personal data on a shared map | FORF rules ([FORF](https://www.forf.no/file/veiledning-endring-i-bruk-av-sartopo-under-og-etter-redningsaksjoner-310125.pdf)) **[V]** |
| N03 | Not to have the tool fail when the old method was removed | London Ambulance 1992: paper backup removed, rigid allocation ([City, University of London](https://www.staff.city.ac.uk/~veselin/EE3421/LASFailure.pdf)) **[V]** |
| N04 | Not to be steered by confident-looking machine suggestions | Ranked recommendations were faster but produced errors when cues conflicted; status displays were safer than command displays ([Maritime Safety Innovation Lab](https://maritimesafetyinnovationlab.org/wp-content/uploads/2023/02/Automation-Bias-in-Intelligent-Time-Critical-Decision-Support-Systems.pdf)) **[V]** |
| N05 | Not to be blamed or exposed by crowd content | Citizen misidentification, Facebook Safety Check (A.1 #10) **[V]** |
| N06 | Not to double-work the same area | HOT Tasking Manager locks a task for 2 hours; lost locks cause conflicts ([LearnOSM](https://learnosm.org/en/coordination/tasking-manager/)) **[V]** |
| N07 | Not to lose detail at task boundaries | Roads terminating and buildings duplicated at task edges; effects concentrate in the first 5% and up to about 20% inward ([Transactions in GIS](https://onlinelibrary.wiley.com/doi/full/10.1111/tgis.70288)) **[V]** |
| N08 | Not to be unable to act because of login or installation | SAR-OPS: no account needed to view a dossier ([SAR-OPS](https://saroperations.com/en/)). Spontaneous volunteers are unaffiliated ([IJDRR](https://www.sciencedirect.com/science/article/abs/pii/S2212420921005070)) **[V]** |

### B.3 Population segments and what they teach

| Segment | Representative evidence | Transferable lesson |
|---|---|---|
| Households (D01) | DSB: stored drinking water rose from 21% (2017) to 47% (2024); more than 4 in 5 agree households should cope for a week ([DSB](https://www.dsb.no/ros-og-beredskap/totalforsvaret/egenberedskap/)) **[V]** | Motivation exists. The gap is practical, local and social ("whom can I help, who helps me") **[I]** |
| Mutual-aid groups (D02) | Slack, WhatsApp, Airtable, spreadsheets; privacy workarounds ([CSCW](http://robertsoden.io/files/mutual-aid-cscw.pdf)) **[V]** | Meet groups in the tools they already use: links, export, chat-friendly share cards **[H]** |
| Volunteer rescuers (D03/D04) | 3,000+ SARTopo users in FORF organisations (1,500 personal, 1,500 team) ([FORF](https://www.forf.no/file/veiledning-endring-i-bruk-av-sartopo-under-og-etter-redningsaksjoner-310125.pdf)) **[V]** | A large, map-literate Norwegian user base that values CalTopo-like interaction **[I]** |
| Municipal coordinators (D08) | 92% used physical meetings and 85% used CIM in crisis management (2020) ([DSB](https://www.dsb.no/ros-og-beredskap/kommuner/kommuneundersokelsen/)) **[V]** | Meetings remain the primary medium. The map must feed briefings **[I]** |
| Outdoor groups (D06) | onX collaborative folders, offline markups sync on reconnect ([onX](https://www.onxmaps.com/hunt/tutorials/introduction-to-map-tools)) **[V]** | Consumer outdoor apps already solve "shared folder of map objects", which is the everyday on-ramp **[I]** |
| Humanitarian information managers (D07) | 3W uses agreed templates, standard vocabulary and p-codes ([OCHA](https://knowledge.base.unocha.org/wiki/spaces/imtoolbox/pages/214499412/Who+does+What+Where+3W)) **[V]** | Shared vocabulary beats shared software across organisations **[J]** |
| Aviation and maritime operators (cross-industry) | ECDIS alert levels; EFB tests of declutter and north-up/heading-up ([Admiralty](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue), [FAA HF](https://hfcc.dot.gov/publications/docs/GeneralGuidance/zz_FAA_GeneralGuidanceDoc_Appendix_C.html)) **[V]** | Mature, standardised attention and orientation conventions **[I]** |
| Gamers (lateral) | Contextual ping wheel with confirm/cancel ([LoopBreak](https://www.loopbreak.gg/features/apex-legends-ping-system-deep-dive/)) **[V]** | Low-cost typed signals and acknowledgement loops **[I]** |

---
## C. Comparative product intelligence and visual reference library

### C.1 Product landscape (selected; the full source list is in K)

| Product / system | Origin domain | Mechanism worth studying | Weakness or limit documented | Transfer verdict |
|---|---|---|---|---|
| CalTopo / SARTopo | SAR, backcountry | Object types: markers, lines, polygons, buffers, bearing lines, range rings, sectors, folders. +Add or right-click entry. Auto-calculated size, elevation and profile. Snap to OSM, hydrography or existing objects ([CalTopo](https://training.caltopo.com/all_users/objects)). Segments vs assignments numbered by operational period ([CalTopo course](https://training.caltopo.com/firstresponse/course/segment)) **[V]** | Hundreds of objects slow the map **[V]**. Banned in Norwegian rescue in 2022 on privacy grounds ([Dagbladet](https://www.dagbladet.no/nyheter/advarte-ett-ar-for-torjus-dode/80658471)) **[V]** | Transfer interaction concepts. Avoid its data-governance model |
| FAKS (Norway) | National SAR | One platform for police, HRS and volunteers. Briefings, maps, search areas and assignment status on phone or tablet ([HRS](https://www.hovedredningssentralen.no/na-er-felles-aksjonsstotteverktoy-i-bruk-over-hele-landet/)). Must-have / wished-for / discard requirement triage. Developers trained on missing-person profiles and five-point orders ([Røde Kors](https://www.rodekors.no/hjelpekorps/nyheter/2025/utrullingen-av-faks/)) **[V]** | Closed. Not an archive. Auto-closes after 14 days ([HRS guidelines](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf)) **[V]** | Interoperate and hand over. Copy its co-design and rollout method |
| Felt | Collaborative web GIS | Tool repeats. Enter finishes. Shift snaps to 45°. Shift-click multi-select. Select all of the same type. Convert drawings to a data layer ([Felt help](https://help.felt.com/annotations/edit-annotations)) **[V]** | Cannot merge or split polygons **[V]** | Extract interaction patterns |
| Google My Maps | Consumer mapping | Simple draw → name → save. Limits: 2,000 features per layer, 10,000 per map ([Google](https://support.google.com/mymaps/answer/3433053)) **[V]** | Naming dialog interrupts the flow **[I]** | Baseline familiarity. Counter-example for the modal step |
| uMap (AGPL-3) | OSM community | Ctrl+E edit, Ctrl+P polygon. Properties panel opens on finish. Holes and extract shape ([OSM wiki](https://wiki.openstreetmap.org/wiki/UMap/Guide/Draw_a_polygon)). Modules: journal, selection, permissions, importer, table editor (GitHub) **[V]** | AGPL obligations if code is reused **[V]** | Extract concepts. Code reuse only with AGPL acceptance |
| Apple Maps / MapKit HIG | Consumer | Muted style to let content stand out. Clustering. Overlays above roads vs above labels. Selected-state outline plus colour variation ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/maps)) **[V]** | Platform-specific | Adopt as design principles |
| Apple/Google bottom sheet | Consumer | Short/medium/full detents. Map usable underneath. `largestUndimmedDetent`. Android half-expanded ratio 0.5 ([Interface Lineage](https://interfacelineage.com/map-place-card)) **[V]** | Keyboard and scroll conflicts ([Vaul write-up](https://emilkowal.ski/ui/building-a-drawer-component)) **[V]** | Adopt the pattern |
| ArcGIS Field Maps / QuickCapture / Survey123 | Enterprise field GIS | Offline map areas. Location stored locally until connected. Big-button capture ([Esri](https://www.esri.com/arcgis-blog/products/field-maps/field-mobility/work-offline-with-field-maps), [QuickCapture](https://doc.esri.com/en/arcgis-quickcapture/latest/get-started/introduction-quickcapture.html)) **[V]** | Proprietary. Licence cost [U] | Transfer concepts |
| Origo Beredskap (Geodata, NO) | Municipal crisis GIS | Draw affected area → buildings, roads and residents inside it. Preconfigured map layouts per incident type. Transfer area to alerting. Public map ([Geodata](https://www.geodata.no/kommuneplattformen-origo-beredskap)) **[V]** | Vendor claims, no independent evaluation found [U] | Competitive reference. "Area → impact" concept |
| Oslo TRiO + CIM + Beredskapsportalen | Municipal | Map-based observation reporting by many municipal services and partners, compiled into a weekly situation report ([Oslo](https://www.oslo.kommune.no/get-file/1134058/b4a6da474995fcff4c55efdc9604d8366786190c1d424c9d3f7d873a929d4d17)) **[V]** | Separate tools stitched by staff **[I]** | Strong precedent for D08 observation intake |
| WebEOC | US EOC | Board-based incident management | 53% dissatisfied. Mapping widely unused. Workarounds ([HAL](https://inria.hal.science/hal-04175110/document), [GovTech](https://www.govtech.com/em/emergency-blogs/disaster-zone/use-of-webeoc-is-insanity-defined.html)) **[V]** | Anti-pattern reference |
| ATAK-CIV / WinTAK / WebTAK; WFTAK | Defence → civil | CoT event with `uid`, `type`, `time`, `start`, `stale`. Positions carry horizontal/vertical error `ce`/`le` ([Corvus](https://corvusintell.com/blog/c2-systems/cot-message-schema-deep-dive/)). Bloodhound bearing, layer opacity and order, offline areas ([WFTAK](https://wftak.wildfire.gov/pages/what-is-wftak)) **[V]** | GPL-3 civil build. Distribution via tak.gov with paperwork ([tak.gov](https://tak.gov/solutions/emergency)). CoT has no delete message; objects expire by `stale` **[V]** | Transfer the "stale time" concept. Interoperate only if partners use TAK |
| HOT Tasking Manager (BSD-2) | Humanitarian mapping | Grid tasks. Lock plus 2-hour timer. Mapped → validated / invalidated. No self-validation ([LearnOSM](https://learnosm.org/en/coordination/tasking-manager/)) **[V]** | Edge effects at task borders ([TGIS](https://onlinelibrary.wiley.com/doi/full/10.1111/tgis.70288)) **[V]** | Adapt the state machine |
| SAR-OPS | Commercial SAR | Task dossier by QR or WhatsApp link, no account. Live point turns grey when signal stops and hollow when more than 50 m from the task. Live points deleted after 12 hours. Links expire in 1 hour ([SAR-OPS](https://saroperations.com/en/)) **[V]** | Vendor self-description; no independent study **[V]** | Extract concepts: link briefing, stale/off-task glyphs |
| Ushahidi (AGPL-3) | Crisis crowdsourcing | Verification button; reports published as "credible but unverified" ([arXiv review](https://ar5iv.labs.arxiv.org/html/2008.05174)) **[V]** | Few verifiers; ad hoc approval **[V]** | Lesson: verification needs capacity, not just a field |
| LogIE (Logistics Cluster) | Humanitarian logistics | Crowdsourced field data → validation → multi-layer map → API streams ([LogIE](https://logcluster.org/en/logie/about)) **[V]** | No measured outcomes published **[V]** | Concept: validation pipeline as a product stage |
| Varsom / Regobs (NVE) | Natural-hazard observations | Category-first entry (snow / ice / water-soil). Confirm time and position. Offline maps for Norway and Svalbard. Account required to submit ([Varsom](https://www.varsom.no/en/about/regobs/)) **[V]** | Account friction for casual reporters **[I]** | Interoperate via API (licence [U]) |
| onX | Hunting / outdoor | Content sorting and filtering by type and icon. Collaborative folders. Offline markups sync on reconnect. Track trim ([onX](https://www.onxmaps.com/hunt/tutorials/introduction-to-map-tools)) **[V]** | Sharing paywalled **[V]** | Extract "My content" organisation |
| Komoot | Route planning | Auto-inserted waypoints. Drag the line to add a waypoint. Undo/redo. Single-key shortcuts for map controls ([Komoot](https://www.komoot.com/help/routeplanner)) **[V]** | — | Adopt route-editing grammar |
| Garmin inReach MapShare | Satellite messaging | Consented remote locate. Location requests may take 60+ minutes ([Garmin](https://support.garmin.com/en-US/?faq=QTmpEI7V9Y0wJjwvBzIcC9)) **[V]** | High latency **[V]** | Design for multi-minute latency in some channels |
| Apple Emergency SOS via satellite | Consumer | Questionnaire-first SOS. Responders receive location with elevation, Medical ID and battery level ([Apple](https://support.apple.com/en-gb/101573)) **[V]** | Requires iPhone 14 or later, clear sky **[V]** | Transfer "structured questions before free text" |
| Hjelp 113 / 112 Suomi | National emergency apps | Show coordinates to read aloud. Nearest defibrillator. Location-based warnings as a statutory channel in Finland since 2021 ([Norsk Luftambulanse](https://norskluftambulanse.no/hjelp113/), [112.fi](https://112.fi/en/-/112-suomi-mobile-application-as-an-official-channel-for-public-warnings)) **[V]** | — | Interoperate. Don't duplicate emergency calling |
| Google Maps crisis alerts | Consumer | Crisis sheet: About, Help & information, Navigation impact. Report a road closure ([Google](https://support.google.com/maps/answer/9985621?hl=en)) **[V]** | Fires visible only at some zooms; sometimes none shown **[V]** | Adopt the "crisis sheet" IA |
| ForeFlight | Aviation | Auto Highlight dims irrelevant airspace ([ForeFlight](https://foreflight.com/blog/10-essential-foreflight-map-features)) **[V]** | — | Adopt relevance dimming |
| ECDIS (Bridge Alert Management) | Maritime | Emergency / alarm / warning / caution with distinct colour and sound cadence. Look-ahead vector against the safety contour ([Admiralty](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue)) **[V]** | Alarm fatigue is a known problem **[V]** | Adopt the four-level model |
| John Deere Operations Center | Agriculture | As-applied coverage maps reveal misses and overlaps. Field card summary ([Koenig](https://support.koenigequipment.com/how-to-monitor-field-work-and-application-data-in-john-deere-operations-center)) **[V]** | — | Transfer "coverage evidence" to search and canvassing |
| incident.io | Software incident response | Roles: IC, tech lead, comms lead, scribe. Live timeline. Auto-drafted post-mortem ([incident.io](https://incident.io/blog/incident-management-best-practices-2026.md)) **[V]** | Vendor content | Transfer role/timeline structure |
| NASA Open MCT (Apache-2) | Mission control | Composable views. Timelines. Mobile monitoring helps handover ([NASA](https://nasa.github.io/openmct/about-open-mct/)) **[V]** | Telemetry-oriented | Transfer the handover concept |
| Apex Legends / Dota 2 / RTS | Games | Contextual ping, wheel, acknowledgement. Hotkeys shown in the UI. Idle and alert indicators ([Game Developer RTS](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts)) **[V]** | Game contexts are low-stakes **[J]** | Transfer signalling grammar |

### C.2 Benchmark task comparison: "draw an area, semi-transparent colour, note, keep using the map"

Steps are counted from documented flows. Where a flow is not documented, the count is marked [U]. Counts are documentary reconstructions, not timed tests **[A]**.

| Product | Entry | Finish | Default transparency | Note entry | Map usable while editing? | Undo |
|---|---|---|---|---|---|---|
| CalTopo | +Add → Polygon, or right-click; shortcut Shift-P ([CalTopo](https://training.caltopo.com/all_users/objects/lines-and-polys)) | Double-click / finish | Yes, 20% fill **[V]** | Dialog fields after drawing **[V]** | Dialog-based [U on mobile] | Esc per vertex **[V]** |
| Felt | Toolbar, tool persists | Enter | [U] | Attributes panel | Yes (side panel) [I] | [U] |
| uMap | Ctrl+P | Click the last point | Configurable [U default] | Properties panel opens automatically **[V]** | Side panel [I] | Journal module exists **[V]** |
| Google My Maps | Draw line → polygon | Double-click → name → Save ([Google](https://support.google.com/mymaps/answer/3433053)) | Default style [U] | Modal naming **[V]** | Partly [I] | [U] |
| Origo Beredskap | "Draw affected area" | — | [U] | — | Impact list shown immediately **[V]** | [U] |

**Synthesis [H].** No product documented all five qualities: one-gesture entry, auto-commit with a semi-transparent default, note-ready non-modal sheet, map interaction preserved, and global undo. That gap is CoRe's clearest UX opportunity (OP-01).

### C.3 Visual reference library (structural pattern cards)

The ASCII sketches below show structure only. They are not visual designs, and no pixel dimensions are implied.

**VR-01 Partial-height sheet over a live map** (Apple/Google place card; Vaul snap points)

```
┌──────────────────────────────┐
│  map (pan/zoom still live)   │
│        ▲ new area (20%)      │
│                              │
├──────── drag handle ─────────┤  ← short detent: title + 3 actions
│ Area 3  ● colour  ✎ note  ⋯  │
└──────────────────────────────┘   medium detent adds note field; full = details
```

Evidence: [Interface Lineage](https://interfacelineage.com/map-place-card), [Vaul](https://vaul.emilkowal.ski/api).

**VR-02 Contextual ping wheel** (Apex, Dota; marking menus)

```
            [Hazard]
   [Need help]  ●  [Resource]
            [Seen here]
   press-hold → slide → release ; tap = default "seen here"
```

Radial menus are faster than linear menus for small sets of options ([Callahan 1988](https://www.cs.umd.edu/~ben/papers/Callahan1988empirical.pdf)). Marking menus let expert users flick without looking ([Autodesk Research](https://damassets.autodesk.net/content/dam/autodesk/research/publications-assets/pdf/user-learning-and-performance.pdf)) **[V]**.

**VR-03 Relevance dimming** (ForeFlight Auto Highlight; DTIC declutter)

```
 selected task area: full colour      others: 1/3 saturation & luminance
```

DTIC faded non-priority tracks to one-third saturation and luminance instead of hiding them ([DTIC](https://apps.dtic.mil/sti/tr/pdf/ADA408836.pdf)) **[V]**.

**VR-04 Queue / sync state chip** (Enketo; Field Maps)

```
 [⟳ 3 waiting to send]  → tap → list of unsent items, retry, export ZIP
```

Evidence: [KoboToolbox](https://support.kobotoolbox.org/enketo.html).

**VR-05 Crisis sheet** (Google Maps)

```
 ⚠ Flood warning — orange — until Thu 18:00 (MET/NVE)
 [Affects: Home ✓  Group "Sørum trip" ✓  Task 204 ✗]
 What to do · About · Sources · Report road closure
```

Evidence: [Google](https://support.google.com/maps/answer/9985621?hl=en), [MET CAP profile](https://docs.api.met.no/doc/metalerts/CAP-v1-profile.html).

**VR-06 Live position freshness glyphs** (SAR-OPS; CoT stale)

```
 ● live   ◐ stale (no update)   ○ off-task (>distance)   ✕ expired (hidden)
```

Evidence: [SAR-OPS](https://saroperations.com/en/), [CoT schema](https://corvusintell.com/blog/c2-systems/cot-message-schema-deep-dive/).

**VR-07 Task grid with state** (HOT Tasking Manager)

```
 ▢ ready  ▣ claimed (timer)  ▤ done  ✓ reviewed  ✗ returned  ⚑ problem
```

Evidence: [LearnOSM](https://learnosm.org/en/coordination/tasking-manager/).

**VR-08 Symbol frames by theme** (Norwegian emergency symbol research; Kartverket preparedness symbols)

```
 ○ circle = theme A   □ square = theme B   ⬠ pentagon = theme C   (frame encodes theme; glyph encodes object)
```

The study grew from 110 to 135 symbols and used frames by theme ([CaGIS](https://www.tandfonline.com/doi/abs/10.1080/15230406.2021.1994469)). Kartverket publishes a "Beredskapssymboler" package, owned by Kartverket and themed public safety, transport, nature and others ([Geonorge](https://register.geonorge.no/symbol/Symbolpackages/Details?sortOrder=symbolname_desc&text=&systemid=765ad2b6-5994-44ff-9ae0-2d759edc309f)) **[V]**.

**VR-09 Four-level attention banner** (ECDIS BAM)

```
 EMERGENCY (red, continuous) > ALARM (red, repeating) > WARNING (orange, sparse) > CAUTION (yellow, silent)
```

Evidence: [Admiralty](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue).

**VR-10 Coverage evidence** (John Deere as-applied; LPCSAR tracks linked to assignments)

```
 assignment polygon + recorded tracks → covered (hatched) vs gaps (clear)
```

Evidence: [Koenig](https://support.koenigequipment.com/how-to-monitor-field-work-and-application-data-in-john-deere-operations-center), [La Plata County SAR](https://laplatasar.org/search-management-mapping/).

---
## D. Progressive UX/UI and interaction architecture

### D.1 Three alternative product concepts

| Concept | Core idea | Strengths | Risks | Evidence anchors |
|---|---|---|---|---|
| **K1 "Map notebook"** | Personal and group geographic notebook. Everything starts as a private note, a ping or a shape, and can be shared into an activity | Everyday use (D01, D05, D06) builds habit. Low privacy risk by default | May feel too light for coordinators | onX folders ([onX](https://www.onxmaps.com/hunt/tutorials/introduction-to-map-tools)); "must be used every day" ([academia.edu](https://www.academia.edu/72493321/Building_a_flexible_common_operational_picture_to_support_situation_awareness_in_crisis_management)) |
| **K2 "Activity board"** | Everything lives in an *activity*: an event, search, cleanup or trip with members, areas, tasks, timeline and closure | Matches the FAKS-like operational structure and the D10 lifecycle | Activation friction for small, informal use | FAKS operation start/close ([HRS guidelines](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf)); incident.io timeline ([incident.io](https://incident.io/blog/incident-management-best-practices-2026.md)) |
| **K3 "Situation briefing"** | Narrative-first: a living brief ("what / so what / next") with the map as evidence | Addresses the COP ≠ shared-understanding gap | Needs editorial effort. Risk of stale narrative | [Safety Science 2021](https://www.sciencedirect.com/science/article/pii/S0925753521002253); NOU 2023:17 asks for upward *and downward* sharing ([NOU 2023:17](https://www.legeforeningen.no/contentassets/84ccbb6e0c2f470cbb45cce12507f45d/totalberedskapskommisjonen-nou-2023-17.pdf)) |

**Recommendation [J].** Combine K1 and K2 in one model: *notebook items* that can be promoted into *activities*. Treat K3 as a view generated from the activity (brief and "since you last looked"), not as a separate product.

| Integrity element | Content |
|---|---|
| Strongest alternative | K2 alone |
| Why not | Activation friction kills everyday use, and everyday use is the readiness mechanism (A.1 #6) |
| Trade-off | Two entry modes increase conceptual load |
| Mitigation | One object model; "share into activity" is a property change, not a copy |
| Confidence | Medium |
| Reconsider if | Testing shows users cannot tell private from shared items |

### D.2 Information architecture (object-first)

```
Place context (where I am / where I look)
 ├─ Official layer: warnings (CAP), closures, shelters, info points, infrastructure status
 ├─ My items: pings, shapes, routes, notes, tracks          (private by default)
 └─ Activities (shared spaces)
      ├─ Members & roles (scoped presence, expiring)
      ├─ Items shared into the activity (with state: unverified/confirmed/disputed/retracted)
      ├─ Areas → Tasks (ready/claimed/active/done/reviewed/returned/problem)
      ├─ Timeline (every change, who, when, from where, sync state)
      └─ Brief (what / so what / next; "since you last looked"; handover; export)
```

Design rules **[H]**:

1. **One object grammar.** Every map item has kind, geometry, style, note, author, time, scope (private / activity / public), state and provenance. This follows the CoT discipline of identity, type, time and stale time ([CoT schema](https://corvusintell.com/blog/c2-systems/cot-message-schema-deep-dive/)) **[I]**.
2. **Scope is visible on every object.** A lock or people glyph shows it, and changing scope is an explicit action.
3. **The official layer is visually and semantically separate from user content.** The basemap uses a muted style so that content stands out ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/maps)) **[V]**.

### D.3 Progressive disclosure model

Nielsen Norman Group advises against more than two disclosure levels and recommends visible access to advanced functions ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/)) **[V]**. The proposal uses two levels plus expert accelerators **[H]**:

| Level | What is visible | Examples |
|---|---|---|
| L0 (always) | Map, search, "+" (create), my location, layer toggle, activity switcher, sync chip | — |
| L1 (in context) | Sheet with the 3–4 most common actions for the current object or mode | Area: colour, note, share, more |
| L2 ("More" / full sheet) | All properties, history, export, advanced geometry (buffer, holes, split) | — |
| Accelerators | Keyboard shortcuts shown in tooltips and menus; long-press wheel; right-click context menu | CalTopo Shift-P / Shift-L ([CalTopo](https://training.caltopo.com/all_users/objects/lines-and-polys)); RTS "show hotkeys in UI" ([Game Developer](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts)) |

### D.4 Responsive layouts (structure only)

| Context | Layout | Rationale |
|---|---|---|
| Phone, portrait | Full-bleed map. Bottom sheet with detents. FAB "+". Top search. Sync chip near search | Platform conventions **[V]** ([Interface Lineage](https://interfacelineage.com/map-place-card)) |
| Phone, landscape / tablet | Side sheet (left) plus map. Sheet does not cover the selected object | Prevents occlusion of the item being edited **[I]** |
| Desktop / command post | Three regions: list or timeline (left), map (centre), detail/brief (right). Keyboard-first | Open MCT composable layouts ([NASA](https://nasa.github.io/openmct/about-open-mct/)); ICS board replacement ([Versaterm](https://www.versaterm.com/resource/time-to-move-beyond-the-ics-board-for-fire-incident-command/)) **[V]** |
| Wall / big screen | Read-only brief plus map; auto-cycling "since last" | Gjerdrum: SARTopo on a large screen gave the first shared overview ([HRS Gjerdrum report](https://www.hovedredningssentralen.no/wp-content/uploads/2025/03/NY-Rapport-Gjerdrum-Hovedredningssentralen-03-06-2021.pdf)) **[V]** |
| Print / PDF | Map extent plus legend plus task list plus timestamp plus "valid as of" | Team Rubicon pocket maps ([Esri](https://www.esri.com/about/newsroom/blog/team-rubicon-hurricane-melissa-aid-effort)); SAR-OPS PDF reports ([SAR-OPS](https://saroperations.com/en/)) **[V]** |

### D.5 Design-system principles

1. **Status over command.** Show states, evidence and options rather than "do X" recommendations. Ranking suggestions caused errors when cues conflicted ([Maritime Safety Innovation Lab](https://maritimesafetyinnovationlab.org/wp-content/uploads/2023/02/Automation-Bias-in-Intelligent-Time-Critical-Decision-Support-Systems.pdf)) **[V→J]**.
2. **Four attention levels only**, following ECDIS BAM: emergency, alarm, warning, caution. Caution is silent ([Admiralty](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue)) **[V→H]**.
3. **De-emphasise, don't hide.** Out-of-focus content fades rather than disappearing ([DTIC](https://apps.dtic.mil/sti/tr/pdf/ADA408836.pdf), [ForeFlight](https://foreflight.com/blog/10-essential-foreflight-map-features)) **[V→H]**.
4. **Semi-transparent area fill by default, with a solid outline.** The underlying map must remain legible. CalTopo's 20% default is a field-proven reference, not a validated optimum **[V/U]**.
5. **Time is a visual variable.** Ageing is shown by desaturation or outline style. Expiry ("stale") hides an item from the default view but keeps it in the timeline **[H]**, adapted from CoT `stale` **[V]**.
6. **Uncertainty is shown sparingly and textually first.** A review of 40 studies found no superior uncertainty-visualisation method ([PubMed](https://pubmed.ncbi.nlm.nih.gov/40138239/)). Texture encoding slowed users and shifted choices without improving accuracy ([Frontiers](https://www.frontiersin.org/journals/computer-science/articles/10.3389/fcomp.2020.00032/full)) **[V]**. Use explicit labels ("approx. ±200 m", "unverified") before graphical encodings **[J]**.
7. **Colour is never the only carrier.** Shape, frame, pattern and text duplicate it. This is required by WCAG 2.1, which Norwegian regulation applies to apps ([Uutilsynet](https://www.uutilsynet.no/regelverk/universell-utforming-av-apper/230)) **[V]**.

### D.6 Symbology strategy

| Option | Licence / status | Fit |
|---|---|---|
| Kartverket "Beredskapssymboler" | Published in the Geonorge symbol register; owner Kartverket ([Geonorge](https://register.geonorge.no/symbol/Symbolpackages/Details?sortOrder=symbolname_desc&text=&systemid=765ad2b6-5994-44ff-9ae0-2d759edc309f)); reuse terms [U] | Highest Nordic familiarity. Includes waiting place, roadblock (natural/human), assembly area, meeting point, emergency shelter, SAR dog, rescue vessel and more **[V]** |
| OCHA Humanitarian Icons 2026 | 389 SVG icons in 19 categories, single colour, 16 px to print ([OCHA](https://un-ocha.github.io/humanitarian-icons-2026-BDU/)); earlier sets on GitHub ([UN-OCHA](https://github.com/UN-OCHA/humanitarian-icons)); CC0 status of the 2026 set to be confirmed [U] | Broad humanitarian coverage, community and relief themes |
| NAPSG / DHS incident symbology | 1,427 SVG symbols; Tool 1.0 URLs deprecate 1 March 2027 ([NAPSG](https://symbology.napsgfoundation.org/)); licence not stated [U] | US incident vocabulary |
| milsymbol / MIL-STD-2525 / APP-6 | MIT library | **Reject for civilian UI.** It encodes affiliation (friend/hostile) **[J]** |

**Recommendation [H].**
- Use a small core vocabulary of about 20 to 30 kinds, chosen through card-sorting with target users rather than taken from a standard.
- Map each core kind to the Kartverket symbol where one exists, and to OCHA icons otherwise.
- Use frame shape to encode theme (hazard / need / resource / place / task), as the Norwegian symbol study did ([CaGIS](https://www.tandfonline.com/doi/abs/10.1080/15230406.2021.1994469)) **[V]**.
- Validate legibility outdoors.

### D.7 Field ergonomics

| Factor | Evidence | Design consequence |
|---|---|---|
| Touch target size | MIL-STD-1472: 15×15 mm ungloved, 20×20 mm gloved; gloves reduce hit rate ([Springer](https://link.springer.com/chapter/10.1007/978-3-319-40406-6_7)). EFB guidance: 20 mm safety-critical, 15 mm non-critical mobile ([Nottingham](https://nottingham-repository.worktribe.com/OutputFile/757850)) **[V]** | Use these as *starting hypotheses* for primary field actions, and validate with gloves and in cold. Do not impose them as a universal UI standard **[J]** |
| Vertex editing on touch | Terra Draw: full touch support for select, point, line and polygon; non-ideal for circle and rectangle; freehand unsupported; default pointer distance 40 px ([Terra Draw modes](https://github.com/JamesLMilner/terra-draw/blob/main/guides/4.MODES.md)) **[V]**. Geoman: arrow-key nudge ([Geoman](https://geoman.io/docs/maplibre/accessibility)) **[V]** | Offer "tap to place" plus an "offset crosshair" for precision; avoid freehand as the primary method on phones **[H]** |
| One-handed and gloved use | — [U for direct civilian studies] | Primary actions in the thumb zone; long-press wheel as an alternative to small buttons **[H]** |
| Cold, rain, sunlight, battery | Nordic PPDR device requirements include Nordic weather and usability ([DSB NCCOM](https://www.dsb.no/nodnett/aktuelt-nodnett/white-paper-2.0)). OwnTracks "move" mode battery cost ([OwnTracks](https://owntracks.org/booklet/features/location/)) **[V]** | High-contrast theme; battery-aware location modes; dark mode for night |
| Location readback | what3words misreads ([BBC](https://www.bbc.co.uk/news/technology-57156797), [PLOS ONE](https://journals.plos.org/plosone/article/file?id=10.1371/journal.pone.0292491&type=printable)); UTM vs MGRS confusion ([SaskToday](https://www.sasktoday.ca/saskatoon-today/saskatoon-news/when-the-radios-go-down-sask-rescuers-and-military-prepare-for-unexpected-13054321)) **[V]** | "Read location aloud" card: nearest address plus decimal coordinates plus UTM32/33, with an explicit format label. No proprietary word grid **[H]** |
| Stress and fatigue | HRS: rescue leaders juggle more systems and channels ([HRS](https://www.hovedredningssentralen.no/en-redningstjeneste-tilpasset-var-tid/)). Maui dispatch overload ([Maui AAR](https://www.mauicounty.gov/2023-Wildfire-After-Action-Report)) **[V]** | Fewer modes; consistent placement; never ask for confirmation of reversible actions **[J]** |

### D.8 Accessibility

- **Regulatory baseline [V].** Norwegian apps must meet WCAG 2.1 requirements: 29 for private and 42 for public bodies. Testing with VoiceOver and TalkBack is expected ([Uutilsynet](https://www.uutilsynet.no/regelverk/universell-utforming-av-apper/230)).
- **Map accessibility patterns [V].**
  - Keyboard crosshair mode and `aria-live` announcements for map changes ([Erie County guide](https://www3.erie.gov/diss/sites/www3.erie.gov.diss/files/2026-05/accessibility-guide-for-interactive-web-maps.pdf)).
  - Geoman announces drawing state through `aria-live` and supports arrow-key nudging ([Geoman](https://geoman.io/docs/maplibre/accessibility)).
- **Proposal [H].**
  - Every map object is also reachable as a list item with the same actions: a list/map duality.
  - Drawing can be done by crosshair plus Enter/Space per vertex.
  - Announcements: "Vertex 3 placed", "Area closed, 1.2 hectares, saved", "Undo available".
  - Warnings are always offered as text with a plain-language action.
- **EU population-preparedness guidance [V]** asks for accessibility "from the design stage", including for people with intellectual or psychosocial disabilities ([EUR-Lex](https://eur-lex.europa.eu/eli/C/2026/5910/oj)). This implies plain-language modes and icons with labels, not only screen-reader support **[I]**.

### D.9 Wireflows

Each wireflow uses the mandated fields. "RB" means research basis. All wireflows are hypotheses **[H]** to be validated as stated in each one.

#### WF-01 Initial discovery and first useful action

| Field | Content |
|---|---|
| Objective | Within the first session, the user sees a locally relevant fact and performs one meaningful action |
| Context | First launch, possibly at home, possibly during an unfolding event |
| Entry point | Install or link open. Location permission requested only after a reason is shown |
| Visible information | Map centred on the location if permitted, otherwise on a municipality search. Official layer: active warnings, nearest shelter and information point, closures |
| Actions | "Save my places (home, school, work)"; "Mark something"; "Join an activity" (if opened from a link) |
| Interaction sequence | 1 Map loads with active warnings → 2 a card shows "Nothing active near you" or the warning summary → 3 one-tap "Save this as Home" → 4 optional suggestion of "preparedness friends" |
| Feedback | Saved place appears with a private lock glyph |
| Error behaviour | Location denied: municipality or address search via Kartverket address API, no registration needed ([Kartverket](https://www.kartverket.no/api-og-data/eiendomsdata/brukarrettleiing-adresse-api)). Offline at first launch: a cached-shell message explains what is unavailable |
| Mobile/desktop | Mobile-first; desktop shows the same card in the side panel |
| Accessibility | Card content readable as text; no map-only information |
| Technical prerequisites | MetAlerts CAP/GeoJSON ([MET](https://api.met.no/weatherapi/metalerts/2.0/documentation)), NVE warnings ([NVE](https://api.nve.no/doc/flomvarsling/)), DSB shelters ([Geonorge](https://kartkatalog.geonorge.no/metadata/uuid/dbae9aae-10e7-4b75-8d67-7f0e8828f3d8)), info points (municipal source; Lillestrøm lists six libraries) |
| RB | Google crisis alerts ([Google](https://support.google.com/maps/answer/9985621?hl=en)); DSB preparedness friend ([DSB](https://www.dsb.no/contentassets/61439f51db3e45ce8350f8901ab75451/181225_evaluering-egenberedskapsuka-2025.pdf)); everyday use (A.1 #6) |
| Validation | First-session task test: proportion of first-time users who save a place or mark an item without help. Comprehension of "private vs shared" |

#### WF-02 Finding geographic information

| Field | Content |
|---|---|
| Objective | Find a place, address, feature or own item quickly |
| Context | Any |
| Entry point | Top search field; "/" or Ctrl+K on desktop |
| Visible information | Unified results grouped by: my items, activity items, addresses (Kartverket), place names, official features (shelters, info points) |
| Actions | Go to; route to; share; mark |
| Interaction sequence | Type → grouped results with type icons → select → map flies to it, selection outline, sheet at short detent |
| Feedback | Result count by group; "offline: searching local data only" chip |
| Error behaviour | No results: suggest coordinate entry (decimal, UTM) and "drop a pin here" |
| Mobile/desktop | Same; desktop adds keyboard navigation of results |
| Accessibility | Results list fully keyboard and screen-reader operable |
| Technical prerequisites | Local index of own and activity items; online geocoder (Kartverket address and place-name APIs; Pelias or Photon as OSS options) |
| RB | Kartverket address API ([Kartverket](https://www.kartverket.no/api-og-data/eiendomsdata/brukarrettleiing-adresse-api)); Apple HIG selectable features ([Apple](https://developer.apple.com/design/human-interface-guidelines/maps)) |
| Validation | Time to locate a named place and an own item; offline search success |

#### WF-03 Creating a marker with a note

| Field | Content |
|---|---|
| Objective | Place a point and attach a short note with minimal steps |
| Context | Field or desk |
| Entry point | Long-press on the map (wheel) or "+" → Point; desktop right-click or shortcut |
| Visible information | Pin at the press point; sheet at short detent with kind chips and a note field |
| Actions | Choose kind (default "Note"), type note, add photo, set scope |
| Interaction sequence | Long-press → wheel → release on a kind → pin committed immediately (saved locally) → sheet shows "Add note…" with keyboard *not* auto-opened on mobile, so the map stays visible; tap to type |
| Feedback | "Saved on this device" → "Shared" when synced; undo toast for a few seconds |
| Error behaviour | Accidental long-press: undo or swipe the sheet down to discard (counts as undo) |
| Mobile/desktop | Desktop: right-click → kind → note field focused (keyboard cost is low there) |
| Accessibility | "Add point at map centre" command for keyboard and screen-reader users |
| Technical prerequisites | Local persistence; Terra Draw point mode or equivalent |
| RB | Apex ping ([Game Developer](https://www.gamedeveloper.com/design/respawn-played-with-muted-mics-to-get-i-apex-legends-i-smart-comms-system-just-right)); QuickCapture ([Esri](https://doc.esri.com/en/arcgis-quickcapture/latest/get-started/introduction-quickcapture.html)); marking menus ([Autodesk](https://damassets.autodesk.net/content/dam/autodesk/research/publications-assets/pdf/user-learning-and-performance.pdf)) |
| Validation | Completion and error rate one-handed and gloved; accidental-creation rate |

#### WF-04 Drawing, styling and annotating an area (benchmark task)

| Field | Content |
|---|---|
| Objective | "Draw an area on a map, give it a semi-transparent colour, add a note and continue using the map" |
| Context | Any; must work on a phone |
| Entry point | "+" → Area; desktop shortcut (e.g. A / Shift-P equivalent); wheel option "Area" |
| Visible information | Crosshair or tap-to-place vertices; live area/perimeter; "Done", "Undo vertex", "Cancel" in a compact bar |
| Actions | Place vertices; close by tapping the first vertex or "Done"/Enter/double-tap; pick colour; write note |
| Interaction sequence | 1 Enter area mode → 2 tap vertices (pan/zoom remain enabled between taps) → 3 close → **4 area auto-saved with the last-used colour at semi-transparent fill plus solid outline** → 5 sheet at short detent: colour swatches (one tap), "Add note", "Share", "More" → 6 tap "Add note" → sheet to medium detent, map still interactive above → 7 close the sheet or tap the map: the area stays selected for a moment, then deselects; the tool returns to browse (or stays armed if the user enabled "repeat tool", as in Felt) |
| Feedback | Area label with size; sync chip; undo toast "Area created — Undo" |
| Error behaviour | Self-intersection: warn inline and allow anyway, or auto-fix (Terra Draw validation available). Too few vertices: "Need 3 points". Mis-tap: "Undo vertex" / Esc (CalTopo pattern). Interrupted (call, app switch): draft geometry persisted and restored |
| Mobile/desktop | Desktop: Enter finishes, Esc undoes a vertex, Shift for angle snapping (Felt), side panel instead of sheet |
| Accessibility | Crosshair drawing with keyboard; `aria-live` vertex count; colour names announced; fill never the only encoding (outline pattern available) |
| Technical prerequisites | Drawing engine with touch polygon support (Terra Draw MIT: select/polygon full touch support); local-first store; style schema with fill opacity |
| RB | CalTopo 20% fill and Esc ([CalTopo](https://training.caltopo.com/all_users/objects/lines-and-polys)); uMap panel on finish ([OSM wiki](https://wiki.openstreetmap.org/wiki/UMap/Guide/Draw_a_polygon)); Felt repeat/Enter/Shift ([Felt](https://help.felt.com/annotations/draw-on-the-map)); sheet detents ([Interface Lineage](https://interfacelineage.com/map-place-card)); Terra Draw touch matrix ([Terra Draw](https://github.com/JamesLMilner/terra-draw/blob/main/guides/4.MODES.md)) |
| Validation | Moderated test against CalTopo, Felt and My Maps on phone and desktop: completion, time, errors, perceived map continuity, legibility of the underlying map through the fill outdoors |

```
[+] → Area ─▶ tap,tap,tap ─▶ close ─▶ (auto-saved, 20%-ish fill) ─▶ sheet: ● ● ● ● | ✎ Note | Share | ⋯
                                                     │                          │
                                                undo toast                 note at medium detent;
                                                                           map still pannable
```

#### WF-05 Selecting and editing existing objects

| Field | Content |
|---|---|
| Objective | Select one or more objects and change geometry, style or text safely |
| Context | Map dense with items |
| Entry point | Tap an object; Shift-click or lasso on desktop; list multi-select |
| Visible information | Selection outline plus colour variation; vertex handles only after "Edit shape" |
| Actions | Edit shape, move, style, note, scope, delete, duplicate; "select all of this kind" (Felt) |
| Interaction sequence | Tap → sheet (short) → "Edit shape" → handles and midpoints → drag → "Done" |
| Feedback | Live measurement; "edited by you · not yet shared" |
| Error behaviour | Overlapping objects: a tap opens a small disambiguation list. Concurrent edit by another member: show "Updated by X just now", keep both versions in history |
| Mobile/desktop | Desktop: Delete key, arrow nudge, multi-select |
| Accessibility | List view selection; arrow-key nudge (Geoman pattern) |
| Technical prerequisites | Select mode with draggable/midpoint/delete flags (Terra Draw select mode has these flags in source) |
| RB | Felt edit ([Felt](https://help.felt.com/annotations/edit-annotations)); Apple selection styling ([Apple](https://developer.apple.com/design/human-interface-guidelines/maps)) |
| Validation | Wrong-object selection rate in dense scenes; recovery from accidental drag |

#### WF-06 Route or movement planning

| Field | Content |
|---|---|
| Objective | Plan a route or path for self, group or task, aware of closures and hazards |
| Context | Trip, evacuation route, delivery round, search route |
| Entry point | "Route to" from any object or search result; "+" → Route |
| Visible information | Route line, distance, elevation profile, closures and warnings intersecting the route |
| Actions | Add/drag waypoints; choose mode (walk/drive/off-trail straight line); avoid area; share |
| Interaction sequence | Start → end → auto-route → drag the line to add a waypoint (Komoot) → intersections highlighted: "Crosses closure on Fv. 171 (Vegvesen)" |
| Feedback | Warnings attached to the route as chips |
| Error behaviour | Offline: straight-line or drawn route with a "no routing offline" notice (OpenMapX documents this limitation explicitly ([OpenMapX](https://docs.openmapx.org/features/offline-maps/))) |
| Mobile/desktop | Desktop keyboard shortcuts for undo/redo |
| Accessibility | Turn list as text; route summary readable |
| Technical prerequisites | Router (Valhalla, OSRM, GraphHopper are permissive; openrouteservice is GPL-3); Vegvesen DATEX ([Vegvesen](https://dataut.vegvesen.no/en/dataservice/trafikkmeldinger-api)) |
| RB | Komoot ([Komoot](https://www.komoot.com/help/routeplanner)); Maui evacuation routes ([Maui AAR](https://www.mauicounty.gov/2023-Wildfire-After-Action-Report)) |
| Validation | Detection rate of closure intersections; comprehension of the offline limitation |

#### WF-07 Understanding a local warning or resource

| Field | Content |
|---|---|
| Objective | Understand what an official warning means for me and what to do |
| Context | Warning active; may be stressful; may have arrived via cell broadcast first |
| Entry point | Warning banner; map polygon tap; notification |
| Visible information | Crisis sheet: sender, hazard, level, valid time, area, advice; "Affects: Home / Group X / Task Y"; sources |
| Actions | See advice; share; mark me safe in the activity (opt-in); go to nearest shelter or info point |
| Interaction sequence | Tap banner → sheet (medium) with "Affects" row → "What to do" in plain language from the CAP `instruction` field |
| Feedback | Last updated; "Update"/"Cancel" CAP messages reflected (MET requires references) |
| Error behaviour | Feed unavailable: show the last known state with age; link to official sites |
| Mobile/desktop | Same |
| Accessibility | Text-first; plain-language summary; colour plus label for level |
| Technical prerequisites | MET CAP profile (polygon, multi-language info blocks, msgType Alert/Update/Cancel) ([MET](https://docs.api.met.no/doc/metalerts/CAP-v1-profile.html)); NVE CAP feed ([NVE](https://api.nve.no/doc/flomvarsling/)) |
| RB | NL-Alert content elements ([JRR](https://www.tandfonline.com/doi/full/10.1080/13669877.2017.1351477)); Ahr and Valencia (A.1 #9); 112 Suomi ([112.fi](https://112.fi/en/-/112-suomi-mobile-application-as-an-official-channel-for-public-warnings)) |
| Validation | Comprehension test: correct protective action; correct "affects me" judgement |

#### WF-08 Joining a shared activity

| Field | Content |
|---|---|
| Objective | Join a group, event or operation from a link or QR code with minimal friction and clear privacy terms |
| Context | Volunteers arriving, trip participants, spontaneous helpers |
| Entry point | Link or QR code; invitation |
| Visible information | Activity name, organiser, purpose, what will be shared (position? for how long?), expiry |
| Actions | Join as guest (view plus pings) or with an account; choose position sharing (off / while active / until time) |
| Interaction sequence | Open link → consent card → join → activity map with members, areas and brief |
| Feedback | "You are visible to 14 members until 18:00" chip; one-tap pause |
| Error behaviour | Expired link: request a new one; offline: queue the join request |
| Mobile/desktop | Same |
| Accessibility | Consent in plain language |
| Technical prerequisites | Capability-scoped invite tokens; role model (CoMapeo uses creator/coordinator/member/blocked roles with per-document read/write own/others permissions, MIT ([GitHub](https://github.com/digidem/comapeo-core))) |
| RB | SAR-OPS no-account links ([SAR-OPS](https://saroperations.com/en/)); spontaneous volunteer registration and briefing ([IJDRR](https://www.sciencedirect.com/science/article/abs/pii/S2212420921005070)); Zenly ghost mode |
| Validation | Join time; correct understanding of what is shared |

#### WF-09 Assigning a geographic task

| Field | Content |
|---|---|
| Objective | Turn an area into a task, assign it to a team or person, and track it |
| Context | Coordinator at desk or tablet |
| Entry point | Select area → "Make task"; or "Split area into tasks" |
| Visible information | Task ID (stable), area, instructions, hazards, contact, due time, status |
| Actions | Assign; claim (self-assign); start; complete; return; flag problem; review |
| Interaction sequence | Area → "Make task" → template (search / canvass / clean / deliver / check) → assign → assignee gets a dossier link → status changes flow to the timeline |
| Feedback | Task grid colouring (VR-07); claimed timer |
| Error behaviour | Duplicate claim: first claim wins, the second user sees "claimed by X 3 min ago". Lost connection while claimed: claim persists with a "last heard" age |
| Mobile/desktop | Desktop for creation; mobile for execution |
| Accessibility | Task list view |
| Technical prerequisites | Task state machine; dossier rendering; optional GPX export |
| RB | CalTopo segments vs assignments ([CalTopo](https://training.caltopo.com/firstresponse/course/segment)); HOT TM states and locks ([LearnOSM](https://learnosm.org/en/coordination/tasking-manager/)); FAKS digital briefings ([HRS](https://www.hovedredningssentralen.no/na-er-felles-aksjonsstotteverktoy-i-bruk-over-hele-landet/)); edge effects ([TGIS](https://onlinelibrary.wiley.com/doi/full/10.1111/tgis.70288)) |
| Validation | Assignment latency; double-assignment rate; boundary-gap incidence |

#### WF-10 Rapid field observation

| Field | Content |
|---|---|
| Objective | Report what I see in seconds, with a photo, even offline |
| Context | Walking, gloved, poor coverage |
| Entry point | Long-press → wheel; hardware or lock-screen shortcut in a native shell [U for PWA] |
| Visible information | Category wheel (hazard / need / resource / seen-here); camera |
| Actions | Release on category; optional photo; optional voice note (native) |
| Interaction sequence | Long-press → category → auto-saved at GPS or press location, with accuracy → optional photo → done |
| Feedback | Queue chip increments; item shows "unverified" |
| Error behaviour | Poor GPS accuracy: show the accuracy ring and ask "use pressed point instead?" |
| Mobile/desktop | Primarily mobile |
| Accessibility | Voice-over labels on wheel segments; alternative list |
| Technical prerequisites | Local persistence, media queue, EXIF stripping by default (privacy) |
| RB | Ping research (A.1 #2); Regobs category-first ([Varsom](https://www.varsom.no/en/about/regobs/)); Oslo TRiO ([Oslo](https://www.oslo.kommune.no/get-file/1134058/b4a6da474995fcff4c55efdc9604d8366786190c1d424c9d3f7d873a929d4d17)) |
| Validation | Seconds to report; category agreement between reporters (inter-rater) |

#### WF-11 Local persistence and synchronisation

| Field | Content |
|---|---|
| Objective | The user always knows what is saved locally, what is shared, and what failed |
| Context | Intermittent connectivity |
| Entry point | Sync chip (always visible); per-object state |
| Visible information | "All shared" / "3 waiting" / "Offline since 14:02" / "Sync problem" |
| Actions | Open queue; retry; export queued items (file); request persistent storage |
| Interaction sequence | Tap chip → queue list with item, age and error → retry or export |
| Feedback | Per-item state change; no silent drops |
| Error behaviour | Storage nearly full: warn early; storage evicted (iOS ITP): detect on launch and explain |
| Mobile/desktop | Same |
| Accessibility | State in text |
| Technical prerequisites | `navigator.storage.persist()` and `estimate()` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist), [web.dev](https://web.dev/articles/storage-for-the-web)); local-first store; no reliance on Background Sync on iOS ([caniuse](https://caniuse.com/background-sync)) |
| RB | Enketo queue and export ([KoboToolbox](https://support.kobotoolbox.org/enketo.html)); Field Maps local storage ([Esri](https://www.esri.com/arcgis-blog/products/field-maps/field-mobility/work-offline-with-field-maps)); local-first ideals ([Ink & Switch](https://www.inkandswitch.com/essay/local-first/)) |
| Validation | Field test with forced offline periods: data-loss incidents (target zero), user accuracy in stating what others can see |

#### WF-12 Recovering from accidental or interrupted actions

| Field | Content |
|---|---|
| Objective | Any reversible action can be undone without a confirmation dialog; interrupted work resumes |
| Context | Stress, mis-taps, app switching |
| Entry point | Undo toast; Ctrl+Z; history in the object sheet; "Recently deleted" |
| Visible information | Last action description |
| Actions | Undo, redo, restore, discard draft |
| Interaction sequence | Action → toast "Deleted area 3 — Undo" → tap → restored (also in the shared state, as a compensating change) |
| Feedback | Restored item highlighted |
| Error behaviour | Undo after sync: a compensating operation, visible in the timeline; never a silent rewrite |
| Mobile/desktop | Both; shake-to-undo not relied upon |
| Accessibility | Undo reachable by keyboard and screen reader |
| Technical prerequisites | Operation log or CRDT history; draft persistence |
| RB | Komoot undo ([Komoot](https://www.komoot.com/help/routeplanner)); CalTopo Esc per vertex; Terra Draw undo-redo behaviour (source); Figma offline reapply ([Figma](https://www.figma.com/blog/how-figmas-multiplayer-technology-works/)) |
| Validation | Recovery success after induced errors; dialog count per task |

#### WF-13 Evolving situation across teams and locations

| Field | Content |
|---|---|
| Objective | Keep shared understanding as the situation changes, without re-reading everything |
| Context | Multi-team, multi-site; coordinator and field |
| Entry point | "Since you last looked" banner; brief view; timeline |
| Visible information | Changes grouped by area or task: new, changed, resolved, disputed; who/when; map highlights of changed items |
| Actions | Acknowledge; comment; mark confirmed/disputed; update the brief |
| Interaction sequence | Open → banner "12 changes since 13:40" → step through (map flies to each) → acknowledge |
| Feedback | Acknowledgement visible to the author (closing the loop, as in an Apex ping confirm) |
| Error behaviour | Conflicting reports: both shown, state "disputed", with sources |
| Mobile/desktop | Desktop: timeline column; mobile: stepper |
| Accessibility | Change list as text |
| Technical prerequisites | Per-user read cursor; event log |
| RB | COP vs understanding ([Safety Science](https://www.sciencedirect.com/science/article/pii/S0925753521002253)); downward sharing ([NOU 2023:17](https://www.legeforeningen.no/contentassets/84ccbb6e0c2f470cbb45cce12507f45d/totalberedskapskommisjonen-nou-2023-17.pdf)); Storm Hans fragmented maps ([DSB](https://www.dsb.no/siteassets/rapporter-og-publikasjoner/rapporter/evalueringsrapport_hans.pdf)) |
| Validation | Situation-awareness probes (SAGAT-style queries, Endsley ([Endsley 1995](https://frankritter.com/ist521/papers/endsley95.pdf))) with and without the change view |

#### WF-14 Handover and activity review

| Field | Content |
|---|---|
| Objective | Hand over a shift or close an activity with a complete, exportable record |
| Context | Shift change; end of operation; transfer to an official system |
| Entry point | Activity → "Handover" or "Close" |
| Visible information | Auto-assembled brief: objectives, open tasks, unresolved items, hazards, members on duty, timeline highlights |
| Actions | Edit brief; assign successor; export (PDF, GeoJSON, GPX/KML, structured sitrep); set retention; replay timeline |
| Interaction sequence | Handover → review the draft brief → confirm successor → successor acknowledges → read-only snapshot stored |
| Feedback | "Handover acknowledged by Y" |
| Error behaviour | Successor unavailable: the brief stays pending and the organiser is notified |
| Mobile/desktop | Desktop preferred for review; mobile acknowledge |
| Accessibility | Brief as structured text |
| Technical prerequisites | Snapshot and export; retention policy |
| RB | ICS 201 briefing and 214 log ([FEMA ICS forms](https://training.fema.gov/emiweb/is/icsresource/assets/ics%20forms%20descriptions.pdf)); Pilemalm timeline playback ([ISCRAM](https://idl.iscram.org/files/sofiepilemalm/2021/2343_SofiePilemalm_etal2021.pdf)); incident.io scribe/timeline ([incident.io](https://incident.io/blog/incident-management-best-practices-2026.md)); FAKS not an archive ([geodataråd](https://kartverket.no/globalassets/geodataarbeid/nasjonalt-geodatarad/oppsummering-geodatarad-mote-2-170625.pdf)) |
| Validation | Successor answers key questions correctly after reading only the brief |

#### Discovered wireflows (beyond the mandated 14)

| ID | Flow | Why it emerged | Key mechanism | RB |
|---|---|---|---|---|
| WF-15 | **Prepare an area for offline use** | Offline maps must be preloaded (TAK, Varsom, Field Maps) | Select extent → size estimate → download PMTiles to OPFS → readiness check ("ready ✓") | [makinacorpus plugin](https://github.com/makinacorpus/maplibre-offline-pmtiles); [OpenMapX integrity checks](https://docs.openmapx.org/features/offline-maps/); [ATAK civ](https://commsgearreport.com/atak-for-civilian-teams/) |
| WF-16 | **Pause / limit my visibility** | Location-privacy failures | One-tap pause; per-activity expiry; "who can see me" list | [Wired](https://www.wired.com/story/strava-heat-map-military-bases-fitness-trackers-privacy/); [The Glimpse](https://www.theglimpse.co/p/location-sharing-in-a-skeptical-world) |
| WF-17 | **Read my location aloud** | Location misreads by voice | Card: address plus decimal coordinates plus UTM, with format labels; copy and share | [BBC](https://www.bbc.co.uk/news/technology-57156797); [Hjelp 113](https://norskluftambulanse.no/hjelp113/) |
| WF-18 | **Person-sensitive entry guard** | SARTopo ban; FORF rules | When a note looks like it contains a name or national-ID pattern in a shared scope: inline hint "Avoid names on shared maps" plus a link to the governed channel | [FORF](https://www.forf.no/file/veiledning-endring-i-bruk-av-sartopo-under-og-etter-redningsaksjoner-310125.pdf) |
| WF-19 | **Print / pocket map** | Paper fallback | Choose extent, layers and tasks → PDF with legend and "valid as of" | [Esri/Team Rubicon](https://www.esri.com/about/newsroom/blog/team-rubicon-hurricane-melissa-aid-effort); [LAS failure](https://www.staff.city.ac.uk/~veselin/EE3421/LASFailure.pdf) |

### D.10 Anti-bloat guardrails

1. **The L0 budget is fixed.** A new always-visible control requires removing one. This is a team rule, not an evidence-derived number **[J]**.
2. **No feature without a JTBD row** (Section B) and a validation measure.
3. **FAKS-style triage** for every proposal: *must have / wished for / discard* ([Røde Kors](https://www.rodekors.no/hjelpekorps/nyheter/2025/utrullingen-av-faks/)) **[V]**.
4. **No second disclosure level inside L2** (NN/g) **[V]**.
5. **No domain-specific modes.** SAR, event and household use share one object grammar, with templates, not separate apps **[J]**.
6. **Performance is a feature.** Object counts that slow the map must be managed through clustering, folders and stale-hiding (CalTopo slow-down; Google My Maps limits of 2,000/10,000) **[V]**.
7. **Integrations replace features.** Don't build chat (WhatsApp is the "triangle of technology" partner ([IUCC](https://cris.iucc.ac.il/en/publications/whatsapp-as-communication-infrastructure-in-volunteer-based-ems/))). Don't build emergency calling (Hjelp 113, 112) **[J]**.

---
## E. Capability register (D01–D10)

Legend: ● primary relevance, ○ secondary relevance. "Basis" gives the strongest evidence. Priority follows the J portfolio.

| ID | Capability | D01 | D02 | D03 | D04 | D05 | D06 | D07 | D08 | D09 | D10 | Basis | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| CAP-01 | Commit-first drawing (point/line/area) with non-modal sheet and default semi-transparent style | ○ | ● | ● | ● | ● | ● | ○ | ● | ○ | ○ | C.2; WF-04 | P1 |
| CAP-02 | Typed observation ping (wheel), photo, accuracy ring | ○ | ● | ● | ● | ● | ● | ○ | ● | ○ | ○ | Dota/Apex; QuickCapture; TRiO | P1 |
| CAP-03 | Global undo/redo, drafts, recently deleted | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | Komoot; CalTopo; Terra Draw | P1 |
| CAP-04 | Visible local-first persistence: queue, per-item state, export of the queue | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | Enketo; Field Maps; Maui AAR | P1 |
| CAP-05 | Prepare area offline (vector/raster package, integrity check, storage estimate) | ○ | ● | ● | ● | ○ | ● | ○ | ● | ○ | ○ | PMTiles/OPFS; OpenMapX | P1 |
| CAP-06 | Official warnings layer (MET and NVE CAP) with "affects my places/groups/tasks" | ● | ● | ○ | ○ | ● | ● | ○ | ● | ● | ○ | MET CAP; NVE; Ahr; Valencia | P1 |
| CAP-07 | Scope model: private / activity / public, visible on every object | ● | ● | ● | ● | ● | ● | ● | ● | ○ | ● | FORF; Life360; Strava | P1 |
| CAP-08 | Person-free geometry plus governed person channel; PII hinting | ○ | ● | ● | ● | ○ | ○ | ● | ● | ○ | ● | SARTopo ban; FORF rules | P1 |
| CAP-09 | Activities: join by link/QR, guest role, expiring presence, one-tap pause | ○ | ● | ● | ● | ● | ● | ○ | ○ | ○ | ● | SAR-OPS; CoMapeo roles; Zenly | P1 |
| CAP-10 | Verification state (unverified / confirmed / disputed / retracted) with source type | ○ | ● | ● | ● | ○ | ○ | ● | ● | ● | ● | Ushahidi; LogIE; Admiralty code | P1 |
| CAP-11 | Area → task with stable IDs, claim lock, states, review, dossier link | | ○ | ● | ● | ● | ○ | ○ | ○ | | ● | CalTopo; HOT TM; FAKS | P2 |
| CAP-12 | Coverage evidence: tracks linked to tasks, gaps visualised | | | ● | ● | ○ | ○ | | | | ● | LPCSAR; John Deere; USCG | P2 |
| CAP-13 | "Since you last looked" change digest plus acknowledgement | | ● | ● | ○ | ● | ○ | ● | ● | ● | ● | COP literature; Apex confirm | P2 |
| CAP-14 | Living brief (what / so what / next), handover and acknowledgement | | ○ | ● | ● | ● | | ● | ● | ○ | ● | Safety Science 2021; ICS 201 | P2 |
| CAP-15 | Timeline replay and snapshot archive; retention settings | | ○ | ○ | ● | ● | | ● | ● | ○ | ● | Pilemalm; FAKS not an archive | P2 |
| CAP-16 | Norwegian open-data layer kit (topo, shelters, fire stations, roads, transit, address search) | ● | ○ | ○ | ○ | ● | ● | ○ | ● | ● | | Kartverket; DSB WFS; Vegvesen; Entur | P2 |
| CAP-17 | Four-level attention model and notification policy | ○ | ● | ● | ● | ● | ● | ● | ● | ● | | ECDIS BAM | P2 |
| CAP-18 | Relevance dimming / focus mode (task, area, layer) | | ○ | ● | ● | ● | ○ | ● | ● | ○ | | ForeFlight; DTIC | P2 |
| CAP-19 | Location readback card (address, decimal, UTM) | ● | ○ | ● | ● | ○ | ● | | | | | BBC/PLOS what3words; Hjelp 113 | P2 |
| CAP-20 | Household plan: places, preparedness friends, checklists linked to map | ● | ○ | | | | | | ○ | | | DSB; EU 72 h | P2 |
| CAP-21 | Mutual-aid request/offer matching with coarse location (neighbourhood) | ○ | ● | ○ | | | | ○ | ○ | | ○ | CHI 2025; CSCW | P3 |
| CAP-22 | Area impact summary (addresses/buildings inside the polygon) | | ○ | ○ | ● | ○ | | | ● | ● | | Origo Beredskap; Kartverket address API | P3 |
| CAP-23 | Infrastructure status overlay (roads, transit, outages where available) | ○ | ○ | | ○ | ● | ○ | ○ | ● | ● | | Vegvesen DATEX; Entur SIRI/GTFS-RT | P3 |
| CAP-24 | Structured export: GeoJSON, GPX, KML, PDF, EDXL-SitRep-like | | ○ | ● | ● | ● | ● | ● | ● | ○ | ● | OASIS EDXL; ISO/TR 22351 | P3 |
| CAP-25 | Print / pocket map with "valid as of" | ○ | ● | ● | ● | ● | ● | ○ | ● | | ○ | Team Rubicon; LAS failure | P2 |
| CAP-26 | Physical fallback points (information points, shelters, meeting places) | ● | ● | | ○ | ● | | | ● | ○ | | Lillestrøm info points | P1 (data), P2 (UI) |
| CAP-27 | Optional TAK/CoT bridge or Meshtastic link (native shell only) | | | ○ | ● | ○ | ● | ○ | | | | Meshtastic ATAK plugin; Web Bluetooth gap | Watch |
| CAP-28 | Track recording with battery-aware modes | | | ● | ● | ○ | ● | | | | ○ | OwnTracks modes; onX tracks | P2 |
| CAP-29 | Templates per activity type (search, cleanup, event, trip, canvass) | | ● | ● | ● | ● | ● | | ● | | ○ | Origo preconfigured layouts | P2 |
| CAP-30 | Accessibility: list/map duality, crosshair drawing, live announcements | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | Uutilsynet; Geoman; Erie guide | P1 |

**Coverage observation [I].** D09 (infrastructure and public service) and D07 (fragmented jurisdictions) depend most on external data and interoperability. For these, CoRe should *consume and pass on* rather than author. D01 and D06 are the strongest everyday-use on-ramps.

---

## F. Open-source and technology-transfer register

### F.1 Scorecard: identity, licence, health and verdict

"Health" comes from GitHub API metadata read on 1 December 2026: stars and last push date. Stars indicate popularity, not quality **[J]**. Verdicts: adopt / adapt / extract / transfer concept / prototype / defer / reject.

| Asset | Domain | Capability | Implementation evidence | Licence | Maintenance health | Verdict | Confidence |
|---|---|---|---|---|---|---|---|
| MapLibre GL JS | Rendering | Vector map rendering, styles, MLT support | Repo; MLT announced 23 Jan 2026 ([MapLibre](https://maplibre.org/news/2026-01-23-mlt-release/)) | BSD-3 (API reports NOASSERTION; licence file BSD-3) | 12.2k★, push 2026-11-30 | Prototype candidate (renderer choice is open; not assumed) | High |
| OpenLayers / Leaflet | Rendering | Mature 2D maps; OL strong on projections (UTM, WMTS) | Repos | BSD-2 | 12.7k★ / 46k★, active | Prototype alternatives | High |
| Terra Draw | Drawing | Cross-library drawing modes, select/edit, snapping, undo-redo behaviour, validations | README, modes guide ([GitHub](https://github.com/JamesLMilner/terra-draw)); `select.mode.ts` flags | MIT | 1.1k★, push 2026-11-18 | **Adapt** (strong fit: renderer-agnostic) | Medium–High |
| Leaflet-Geoman (free) | Drawing | Draw/edit for Leaflet; a11y announcements | Repo; [a11y docs](https://geoman.io/docs/maplibre/accessibility) | MIT core; Pro features paid ([pricing](https://geoman.io/pricing)) | 2.4k★, active | Extract a11y patterns; adopt only if Leaflet is chosen | Medium |
| mapbox-gl-draw | Drawing | Draw modes for Mapbox/MapLibre | Repo | ISC | 1.1k★, active | Defer (Terra Draw broader) | Medium |
| tldraw | Canvas | Whiteboard SDK | [Licence](https://tldraw.dev/community/license) | Custom; production licence key | 51.7k★ | **Reject** for core (licence) | High |
| Excalidraw | Canvas | Sketch UX, hand-drawn style | Repo | MIT | 136k★ | Transfer concept (sketch-map annotations) | Medium |
| Turf | Geoprocessing | Area, buffer, intersect, within | Repo | MIT | 10.6k★ | **Adopt** | High |
| rbush / flatbush / supercluster | Indexing | Spatial index, clustering | Repos | MIT / ISC / ISC | Active | **Adopt** | High |
| PMTiles + protomaps basemaps | Offline tiles | Single-file tile archives; extract by bbox; serve from static storage ([CLI docs](https://docs.protomaps.com/pmtiles/cli)) | Repo, docs | BSD-3 (spec CC0) | 3.3k★, push 2026-09 | **Adopt** | High |
| maplibre-offline-pmtiles (Makina Corpus) | Offline tiles | Download PMTiles to OPFS, storage usage, abort | [GitHub](https://github.com/makinacorpus/maplibre-offline-pmtiles) | Licence to verify [U] | Small project [U] | Prototype / extract | Low–Medium |
| Planetiler / tippecanoe / martin | Tile build | Build Norway extracts; serve PostGIS/PMTiles | Repos | Apache-2 / BSD-2 / Apache-2 | Active | Adopt (build pipeline) | High |
| Yjs (+ y-indexeddb) | Sync/CRDT | Shared types; offline persistence; meshable providers ([Yjs docs](https://docs.yjs.dev/getting-started/allowing-offline-editing)) | Repo, docs | MIT | 23k★ | Prototype | Medium |
| Automerge 3 | Sync/CRDT | JSON CRDT; >10× memory reduction in v3 ([Automerge](https://automerge.org/blog/automerge-3/)) | Repo, blog | MIT | 6.8k★ | Prototype | Medium |
| PowerSync | Sync (Postgres↔SQLite) | Partial sync buckets, <1 s streaming ([FAQ](https://docs.powersync.com/resources/faq)) | Docs | Client SDK Apache-2; service previously FSL-1.1-ALv2, page states change to Apache-2.0 on 2026-11-03 ([PowerSync](https://www.powersync.com/legal/fsl)) | 741★ (JS SDK) | Prototype; re-verify licence of the version used | Medium |
| Electric | Sync | Postgres "shapes" sync ([docs](https://electric.ax/docs/sync/guides/shapes)); now positioned as an "agent platform built on sync" ([site](https://electric-sql.com/)) | Repo | Apache-2.0 | 10.4k★; repo moved to neondatabase | Defer (strategic direction changing) | Medium |
| RxDB | Local DB | Replication plugins | [Premium page](https://rxdb.info/premium/) | Apache-2 core; OPFS/SQLite storages premium | 23k★ | Defer (premium dependency for key storage) | Medium |
| PouchDB | Local DB | CouchDB replication | Repo | Apache-2 | 17.6k★ | Defer | Medium |
| cr-sqlite | Sync | CRDT SQLite | Repo | MIT | Last push 2026-08 | Watch | Low |
| Zero (rocicorp/mono) / TinyBase / Jazz / Evolu | Sync | Various local-first stacks | Repos | Apache-2 / MIT / MIT / MIT | Active | Watch / prototype comparisons | Low |
| SQLite WASM / wa-sqlite | Local DB | SQLite in browser, OPFS VFS ([SQLite](https://sqlite.org/wasm/doc/tip/persistence.md)) | Docs | Public domain / MIT | Active | Prototype | Medium |
| Workbox | PWA | Service worker caching | Repo | MIT | 13k★ | Adopt (if PWA) | High |
| Capacitor / Tauri | Native shell | Native APIs (background location, BLE, durable storage) | Repos | MIT / Apache-2/MIT | 17k★ / 113k★ | Watch → prototype if native needs are confirmed | Medium |
| ODK Central / Collect | Forms, entities | Entities, geo extracts, assignments (server modules) | Repos | Apache-2 | Active | Extract (data model ideas); interoperate | Medium |
| KoboToolbox (kpi/Enketo) | Forms | Offline queue UX ([docs](https://support.kobotoolbox.org/enketo.html)) | Docs | AGPL-3 | Active | Transfer concept | High |
| HOT Tasking Manager | Task grids | Task states, locks, validation | `statuses.py`; [LearnOSM](https://learnosm.org/en/coordination/tasking-manager/) | BSD-2 | 615★, active | **Extract** state machine | High |
| hotosm/field-tm | Field tasks | ODK Central plus QField integration | Repo | AGPL-3 + CC-BY | Active | Transfer concept | Medium |
| uMap | Collaborative maps | Journal, permissions, importer, table editor | Repo | AGPL-3 | 1.6k★ | Transfer concept | High |
| Ushahidi | Crowd reports | Survey-based posts, verification | Repo | AGPL-3 | Active | Transfer concept (lessons) | Medium |
| Sahana Eden / SAMBRO | Alerting | CAP pub-sub hub; predefined alert polygons ([ITU](https://www.itu.int/en/ITU-T/academia/kaleidoscope/2016/Documents/S5.2%20presentation_1570298346_ITU_Kaleiderscop_SAMBRO_ver2.pdf)) | Repo (37★) | MIT | Low activity | Transfer concept | Medium |
| CoMapeo core | Local-first mapping | P2P sync, roles with own/others permissions | `src/roles.js` | MIT (mobile GPL-3) | Active, small | **Extract** role/permission model | Medium |
| Traccar | Tracking server | 200+ device protocols, positions API, KML/CSV/GPX export ([API](https://www.traccar.org/api-reference/)) | Repo | Apache-2 | 8.2k★ | Prototype (optional tracker ingestion) | Medium |
| OwnTracks | Location sharing | Quiet/manual/significant/move modes; user-configured server ([OwnTracks](https://owntracks.org/booklet/features/location/)) | Docs | [U] verify | Active | Transfer concept (modes) | High |
| Meshtastic (firmware/web) + ATAK plugin | Off-grid | LoRa mesh; CoT over mesh ([Meshtastic](https://meshtastic.org/docs/software/integrations/integrations-atak-plugin/)) | Repos | GPL-3 | 8.7k★ | Watch (needs native BLE; GPL boundary) | Medium |
| ATAK-CIV / OpenTAKServer / FreeTAKServer | TAK ecosystem | CoT COP | Repos | GPL-3 / GPL-3 / EPL-2 (stale since 2024-10) | Mixed | Interoperate only; reject as core | Medium |
| milsymbol / mil-sym-ts | Symbology | MIL-STD-2525 rendering | Repos | MIT / Apache-2 | Active | **Reject** (affiliation semantics) | High |
| React Aria / React Spectrum; Radix; Vaul | UI | Accessible primitives; drawer/sheet | Repos | Apache-2 / MIT / MIT | Vaul last push 2025-10 (low activity) | Adopt primitives if React; Vaul extract pattern | Medium |
| Valhalla / OSRM / GraphHopper / openrouteservice | Routing | OSM routing | Repos | MIT / BSD-2 / Apache-2 / GPL-3 | Active | Prototype (permissive first) | Medium |
| Pelias / Photon | Geocoding | OSM geocoding | Repos | MIT / Apache-2 | Active | Fallback to the Kartverket APIs | Medium |
| NASA Open MCT | Ops UI | Composable views, timelines | Repo; [about](https://nasa.github.io/openmct/about-open-mct/) | Apache-2 | 13k★ | Transfer concept | Medium |
| QGIS / QField / Mergin Maps | Desktop/mobile GIS | Pro GIS editing, offline | Repos | GPL-2 | Active | Interoperate (GeoPackage/GeoJSON) | High |
| geopackage-js | Data exchange | GeoPackage read/write | Repo | MIT | Active | Prototype (export) | Medium |
| OCHA Humanitarian Icons | Symbology | 389 SVG (2026) | [Site](https://un-ocha.github.io/humanitarian-icons-2026-BDU/) | Earlier sets CC0; 2026 set [U] | Active | Adopt after licence check | Medium |
| Kartverket Beredskapssymboler | Symbology | Norwegian preparedness symbols | [Geonorge](https://register.geonorge.no/symbol/Symbolpackages/Details?sortOrder=symbolname_desc&text=&systemid=765ad2b6-5994-44ff-9ae0-2d759edc309f) | [U] — confirm with Kartverket | — | Adopt after licence check | Medium |

### F.2 Scorecard: suitability dimensions for leading candidates

| Asset | UX extractability | Architectural suitability | Performance | Offline | Security/privacy | Integration burden | Maintenance burden | Alternatives |
|---|---|---|---|---|---|---|---|---|
| Terra Draw | High: modes and select flags map directly to WF-04/05 | High: adapter-based, GeoJSON store, not tied to a renderer | [U] at thousands of features; has a spatial index in its store | N/A (client-side) | No network | Medium: custom sheet/undo UI on top | Single-maintainer risk [I] | mapbox-gl-draw, Geoman, OL Draw |
| PMTiles | — | High: static hosting, bbox extracts | Good for large areas (single file, range requests) | Core enabler | Static files, signed URLs possible | Low–Medium | Low | MBTiles, GeoPackage tiles |
| Yjs | Low (no UI) | Medium: CRDT document per activity; needs auth/permissions layer | Good for collaborative docs; history growth [U] | y-indexeddb | Needs an encryption/ACL design; server can't filter by role easily [I] | Medium | Medium | Automerge, server-authoritative LWW (Figma) |
| Server-authoritative per-property LWW (Figma model) | — | High for permissioned, auditable data | Good | Requires an offline op queue | Easier ACL and audit (police-investigation needs) [I] | Medium | Medium | CRDTs |
| PowerSync / Electric | — | Medium: Postgres-centric partial sync | Good | Local SQLite | Server-side rules for buckets/shapes | Medium | Vendor-direction risk | Custom op log |
| HOT TM state machine | High | High (concept) | — | — | — | Low (re-implement) | Low | SAR-OPS states, ODK assignments |
| CoMapeo roles | Medium | High (concept): own/others read-write per doc type | — | P2P | Designed for at-risk communities [V] | Low (re-implement) | Low | Custom RBAC |
| ODK Central entities | Medium | Medium: forms-centric | — | Collect offline | Mature | Medium–High | Medium | Kobo |

### F.3 Licence traps (verified)

- **Commercial-only features.** tldraw requires a production licence key ([tldraw](https://tldraw.dev/community/license)). Geoman Pro (cut, split, union, difference, snap guides) costs €999 per seat per year for internal use and €1,499 for commercial use, minimum three seats ([Geoman](https://geoman.io/pricing)). RxDB OPFS/SQLite storages are premium ([RxDB](https://rxdb.info/premium/)) **[V]**.
- **AGPL-3.** uMap, KoboToolbox kpi, drone-tm and field-tm are AGPL-3. If their code is modified and offered over a network, the source must be offered to users **[V/I]**.
- **GPL-3.** ATAK-CIV, OpenTAKServer, Meshtastic, CoMapeo mobile and openrouteservice are GPL-3. Linking or bundling has copyleft consequences **[I]**.
- **Not actually open-source for this purpose.** TAK distribution outside test and evaluation needs organisational paperwork ([tak.gov](https://tak.gov/solutions/emergency)) **[V]**.
- **Data licences.**
  - Kartverket topographic WMTS: CC BY 4.0 ([Geonorge](https://kartkatalog.geonorge.no/metadata/topografisk-norgeskart-wmts--cache/8f381180-1a47-4453-bee7-9a3d64843efa)).
  - DSB WFS (shelters, fire stations, Civil Defence districts): NLOD ([Geonorge](https://kartkatalog.geonorge.no/metadata/dsbs-wfs-tjenester/e4ca461a-a23c-48a0-8659-b72af0b231fc)).
  - Vegvesen traffic messages: NLOD, but a user account is required ([Vegvesen](https://dataut.vegvesen.no/en/dataservice/trafikkmeldinger-api)).
  - OSM data: ODbL. This is general knowledge, not fetched in this run **[A]**.
  - All other items are **[V]**.

---
## G. Lifecycle and information architecture

### G.1 Object lifecycle

The lifecycle runs: observation → personal annotation → shared → classified → verified/disputed → assigned → status → historical → archived → exported. Its stages are **not** one linear state field. External systems keep these concerns on separate axes:

- Ushahidi separates verification from publication.
- HOT Tasking Manager separates task status from validation (`statuses.py`, [LearnOSM](https://learnosm.org/en/coordination/tasking-manager/)).
- FAKS separates operation closure from archiving ([HRS guidelines](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf)).

**[I]** Collapsing all of these into one "status" is a known source of ambiguity. A "verified" item can still be "open", and a "closed" task can still be "disputed".

```mermaid
stateDiagram-v2
    [*] --> Draft: capture (ping/draw/photo)
    Draft --> Personal: commit (local, private)
    Personal --> Shared: share to activity/public scope
    Shared --> Personal: unshare (if no dependants)
    Shared --> Retracted: author or moderator retracts
    Shared --> Historical: activity closed / superseded
    Historical --> Archived: retention rule / closer action
    Archived --> Exported: export package
    Archived --> Deleted: retention expiry (logged)
    Retracted --> Historical
```

Orthogonal axes are attached to the shared object. They are shown as badges, not as states.

| Axis | Values (candidate) | Who sets | Basis |
|---|---|---|---|
| Scope | private · activity · public/linked | Author; the activity owner limits the maximum | FORF/HRS access rules; Strava/Life360 failures |
| Classification | Type from a template (hazard, need, resource, closure, search area, note…) | Author; may be reclassified with history | ISO/TR 22351 EVENT/RESOURCE/MISSION groupings ([ISO sample](https://cdn.standards.iteh.ai/samples/57384/4ef1a7b5e0114ceca783ccc08723b960/ISO-TR-22351-2015.pdf)) |
| Verification | unverified · corroborated · confirmed · disputed · retracted | Any member may corroborate; designated roles confirm or dispute | Ushahidi; LogIE; Admiralty code caution (G.2) |
| Source type | own observation · relayed · official feed · imported | Automatic or author | Berkeley Protocol provenance ([Berkeley](https://humanrights.berkeley.edu/publications/berkeley-protocol-on-digital-open-source-investigations/)) |
| Assignment | unassigned · claimed · assigned · released | Coordinator or self-claim | HOT TM locks; CalTopo assignments |
| Work status | open · in progress · done · needs review · reviewed · invalidated | Assignee / reviewer | HOT TM statuses |
| Freshness | Time since last confirmation; optional expiry | System | COP stale-data findings (DTIC); FAKS 14-day auto-close |

### G.2 Provenance and verification model

- **Two axes, not one code.** The Admiralty/NATO system rates source reliability (A–F) and information credibility (1–6) separately ([Admiralty code](https://en.wikipedia.org/wiki/Admiralty_code)) **[V]**. Experimental work found that analysts' ratings cluster on the diagonal. Source reliability drives credibility judgements, and about one-third of interpretations of the codes are inconsistent ([Judgment and Decision Making](https://www.cambridge.org/core/journals/judgment-and-decision-making/article/effect-of-source-reliability-and-information-credibility-on-judgments-of-information-quality-in-intelligence-analysis/E67548E8010A47345C3439D45D9EC6B3)) **[V]**.
- **Transfer [J].** Keep the *separation* of "who said it" from "how corroborated it is", but replace letter–number codes with plain-language states and visible evidence:
  - photo attached,
  - two independent members,
  - matches an official feed.
  
  The code itself is not transferred.
- **Disputes are first-class.** A disputed item stays visible, with both claims and their timestamps. This borrows the Analysis of Competing Hypotheses idea of keeping alternatives explicit ([ACH](https://en.wikipedia.org/wiki/Analysis_of_competing_hypotheses)) **[I]**. Silent overwriting is the failure mode seen in shared spreadsheets and chat-pinned maps during Harvey and Kahramanmaraş ([CBC](https://www.cbc.ca/news/world/harvey-houston-rescue-cajun-navy-1.4268007); [Natural Hazards Center](https://hazards.colorado.edu/quick-response-report/communication-and-coordination-networks-in-the-2023-kahramanmaras-earthquakes)) **[I]**.
- **Append-only history per object.** Each object records who changed what and when, including reclassification and scope change. This is needed for after-action review and for possible handover to police or HRS, which own the formal record in Norwegian SAR ([HRS guidelines](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf)) **[I]**.
- **Official-feed objects are read-only mirrors.** They keep their originating identifier and `msgType` (Alert/Update/Cancel in MET CAP, [MET](https://api.met.no/weatherapi/metalerts/2.0/documentation)). A cancel from the source must retire the mirror automatically **[V/I]**.

### G.3 Person-free geometry and person data

- **Default [J].** Geometry objects (areas, lines, points) carry no personal data. The person who is missing, injured or in need is a separate, access-controlled record. That record links to geometry; the geometry does not contain it.
- **Basis.**
  - Norwegian voluntary-SAR guidance prohibits personal information in shared SARTopo map objects. That information belongs in police or HRS systems (FORF guidance, see C.1) **[V]**.
  - FAKS states that each data owner is responsible for access control and that FAKS is not an archive ([Kartverket geodata council summary](https://kartverket.no/globalassets/geodataarbeid/nasjonalt-geodatarad/oppsummering-geodatarad-mote-2-170625.pdf)) **[V]**.
  - The Berkeley Protocol prescribes data minimisation and security by design ([Berkeley](https://humanrights.berkeley.edu/publications/berkeley-protocol-on-digital-open-source-investigations/)) **[V]**.
- **Mechanism [H].**
  - Input-time hinting flags names, phone numbers and national ID patterns in free-text notes. It suggests "move to restricted note" and does not block.
  - Photos get EXIF stripping by default, with a visible notice.
  - Location traces of members are kept separate from task coverage tracks. Coverage tracks can be anonymised to "team A" after the activity closes.
- **Unknown [U].** Whether CoRe will ever hold person records at all is unknown. A legitimate option is "never": link out to the official system instead.

### G.4 Retention, archiving and export

| Concern | External reference | Candidate principle |
|---|---|---|
| Closure | FAKS: closed by the starter or automatically after 14 days; archived by HRS ([HRS](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf)) | Every activity has an owner, an explicit close action and a configurable auto-close. The 14-day value is HRS's choice and is **not** adopted as a CoRe threshold. |
| Snapshot | FAKS is "not an archive" (Kartverket summary) | On close, produce an immutable snapshot (map, objects, history, brief) that can be exported. |
| Retention | GDPR storage limitation **[A]** (general legal principle; not fetched in this run) | Retention is set per scope. Person data is the shortest. Deletion is logged without content. |
| Export formats | GeoJSON, GPX, KML; EDXL-SitRep ([OASIS](https://docs.oasis-open.org/emergency/edxl-sitrep/v1.0/edxl-sitrep-v1.0.html)); EMSI ([ISO/TR 22351](https://cdn.standards.iteh.ai/samples/57384/4ef1a7b5e0114ceca783ccc08723b960/ISO-TR-22351-2015.pdf)); CAP consumption only | Ship GeoJSON/GPX/KML and PDF first. Treat EDXL/EMSI as "shaped like" until a receiving partner exists **[J]**. |
| Handover | NOU 2023:17 calls for reporting both upward and downward ([NOU 2023:17](https://www.legeforeningen.no/contentassets/84ccbb6e0c2f470cbb45cce12507f45d/totalberedskapskommisjonen-nou-2023-17.pdf)) | Export must preserve IDs, timestamps, provenance and verification state, not only geometry. |

### G.5 Information-architecture spine

- **Spine [J].** Activity → Layers → Objects → History. Users can enter through the map or through lists, which are equivalent views (see D.2).
- **Object-first [I].** Every capability in E attaches to an object or an activity, never to a separate "module" page. Examples are verification, assignment, a note and export. This is the main anti-bloat lever, because it avoids the accretion of menus seen in Sahana-class platforms and large CIMS suites ([ETSI CIMS interoperability study](https://docbox.etsi.org/stf/archive/STF472_SatEC_Scenarios/STFworkarea/Material/IT%20for%20crisis%20management%20and%20healthcare/Crisis%20Information%20Management%20Software%20Interoperability.pdf)).

---

## H. Technical architecture implications

None of the options below is presumed. Each is framed as a decision with criteria.

### H.1 Local-first options

| Option | Model | Strengths | Weaknesses | Evidence |
|---|---|---|---|---|
| H1-a: CRDT documents (Yjs/Automerge) per activity | Merge-anything, peer-capable | Offline editing, P2P-ready, no conflicts at the data level | Hard to enforce per-object permissions and audit; semantic conflicts remain (two people "close" the same task) **[I]**; history growth | [Yjs](https://docs.yjs.dev/getting-started/allowing-offline-editing); [Automerge 3](https://automerge.org/blog/automerge-3/) |
| H1-b: Server-authoritative op log + local replica (Figma/Linear-style) | Client queues ops; server orders and validates; per-property LWW | Easy ACL, moderation, audit, retention; well understood | Requires the server for convergence; offline peers can't sync directly | [Convex sync map](https://stack.convex.dev/a-map-of-sync); Linear page lacks detail ([Linear](https://linear.app/now/scaling-the-linear-sync-engine)) |
| H1-c: Managed partial-sync engine (PowerSync / Electric / Zero) | Postgres → client SQLite subsets | Fast to prototype; partial replication by rules | Vendor direction and licence shifts (Electric's pivot; PowerSync FSL → Apache timeline) | [PowerSync FAQ](https://docs.powersync.com/resources/faq); [Electric shapes](https://electric.ax/docs/sync/guides/shapes) |
| H1-d: P2P append-only logs (Hypercore / CoMapeo) | Device-to-device | Works with no internet; designed for at-risk communities | Discovery and revocation are hard; limited web support | [Awana Digital](https://awana.digital/blog/introducing-comapeo----a-next-gen-territorial-monitoring-mapping-collaboration-tool) |

**Decision criteria [J].** Rank the options against: permission granularity, auditability, offline duration, peer-to-peer need, iOS storage durability, the team's operating capacity and licence stability. **Hypothesis [H]:** CoRe's governed-sharing requirements (G.3) favour H1-b, with CRDTs used only inside rich-text notes. This is a hypothesis for the later applicability stage, not a recommendation to build.

### H.2 Browser and iOS storage realities

- **Eviction and persistence.** Browsers may evict storage unless persistence is granted (`navigator.storage.persist()`, [MDN](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)). WebKit's policy ties quotas to the disk and removes data from sites the user has not interacted with ([WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)). Quota behaviour is summarised by [web.dev](https://web.dev/articles/storage-for-the-web) **[V]**.
- **Local database.** SQLite WASM persists via OPFS ([SQLite](https://sqlite.org/wasm/doc/tip/persistence.md)) **[V]**.
- **Missing APIs on Safari and iOS.** Background Sync and Web Bluetooth are not supported ([caniuse Background Sync](https://caniuse.com/background-sync); [caniuse Web Bluetooth](https://caniuse.com/web-bluetooth)). iOS PWAs therefore cannot sync queued data in the background or talk to BLE radios such as Meshtastic **[V]**.
- **iOS PWA limits.** Push is available only for installed PWAs, and background execution is limited ([pwas.app](https://pwas.app/blog/pwa-on-iphone-push-notifications-and-limits)) **[V]**.
- **Implications [I].**
  - (1) The UI must say "not yet sent" honestly and must sync on foreground, because it cannot rely on background sync.
  - (2) The app should request persistence and show storage use.
  - (3) It should offer "export my unsent items" as a last-resort escape hatch.
  - (4) Background location and BLE are the decisive reasons for a native shell (OP-12).

### H.3 PWA vs native shell

| Need | PWA (iOS) | Native shell (Capacitor/Tauri-class) |
|---|---|---|
| Install by link, zero friction for guests | Strong | Weaker (store install) |
| Background location / coverage tracks | Not reliable [I] | Yes |
| BLE mesh radios | No (Web Bluetooth unsupported) | Yes |
| Durable large tile storage | Subject to eviction policy | Filesystem |
| Push | Installed PWA only | Yes |

**Judgement [J].** Keep a link-joinable web client for guests and for coordinators on desktops. Add a native shell only if field-track recording or mesh support are confirmed needs. This avoids a forced store install for one-off volunteers.

### H.4 Offline maps

- **Packaging.** PMTiles allows single-file regional extracts by bounding box, served from static storage ([Protomaps CLI](https://docs.protomaps.com/pmtiles/cli)) **[V]**. The MLT vector-tile format claims up to 6× compression ([MapLibre](https://maplibre.org/news/2026-01-23-mlt-release/)). That claim is vendor-reported and was not independently benchmarked **[V/U]**.
- **Norwegian base data.**
  - Kartverket topographic WMTS, CC BY 4.0, in EPSG 25832/25833/25835/3857 ([Geonorge](https://kartkatalog.geonorge.no/metadata/topografisk-norgeskart-wmts--cache/8f381180-1a47-4453-bee7-9a3d64843efa)) **[V]**.
  - Raster WMTS caching for offline use must respect the service terms **[U]**.
  - An OSM-derived vector extract is an alternative **[A]**.
- **UX implication.** "Prepare this area" should show the estimated size, progress and integrity, and it should record the date of the data. The map then displays "map data as of" (CAP-05, CAP-25).

### H.5 Interoperability formats

| Format | Use | Role for CoRe [J] |
|---|---|---|
| CAP 1.2 (MET, NVE profiles) | Official warnings with polygons and Alert/Update/Cancel | **Consume.** Never author public warnings. |
| EDXL-SitRep | Situation reports ([OASIS](https://docs.oasis-open.org/emergency/edxl-sitrep/v1.0/edxl-sitrep-v1.0.html)) | Export shape for handover briefs |
| EMSI (ISO/TR 22351) | Inter-agency exchange: CONTEXT/EVENT/RESOURCE/MISSION | Conceptual model for classification; export when a partner exists |
| CoT / TAK protocol | Position and marker exchange ([takproto](https://takproto.readthedocs.io/en/latest/tak_protocols/)) | Optional bridge only; civilian-filtered |
| GeoJSON / GPX / KML / GeoPackage | General GIS | Core import/export |
| DATEX II, SIRI/GTFS-RT | Roads, transit ([Vegvesen](https://dataut.vegvesen.no/en/dataservice/trafikkmeldinger-api); [Entur](https://developer.entur.no/open-data/realtime)) | Consume as context layers |
| OGC API / WFS / WMTS | DSB, Kartverket, NVE ([DSB WFS](https://ogc.dsb.no/wfs.ashx?SERVICE=WFS&REQUEST=GetCapabilities); [NVE API](https://api.nve.no/doc/)) | Consume |

OGC Disaster Pilot 2023 reported that analysis-ready data and "decision-ready indicators" mattered more than raw feeds ([OGC DP23](https://docs.ogc.org/per/23-030.html)) **[V]**. This supports translating feeds into "affects my place, group or task" rather than adding more raw layers **[I]**.

### H.6 Security and privacy

- **Location-sharing lessons.**
  - Self-hosted location-sharing tools still leak through peripheral features. For example, OwnTracks notes that reverse geocoding cannot be disabled in some clients ([OwnTracks](https://owntracks.org/booklet/features/security/)) **[V]**.
  - Transfer: audit every outbound call that carries location **[I]**.
- **Threat model.** The model should include stalking and abusive partners in household and community scopes, and harassment of volunteers. Hostile state actors appear in total-defence scenarios, per Kartverket's "share where we can, shield where we must" ([Kartverket](https://www.kartverket.no/en/about-kartverket/nyheter/alle/2026/april/kartberedskap-som-totalforsvar-kartverket-og-totalforsvarsaret/)) **[V/I]**.
- **Candidate controls [H].**
  - Presence expires by default, with a one-tap pause.
  - Public scope coarsens locations to neighbourhood level.
  - Activity links are revocable.
  - An audit of who viewed restricted person records.
  - End-to-end encryption is a design option for private scope. Briar shows the trade-offs of fully P2P encrypted messaging ([Briar](https://www.briarproject.org/how-it-works/)).

### H.7 Data sources (Norway first)

| Source | Content | Access | Licence |
|---|---|---|---|
| Kartverket WMTS | Topographic base map | Open | CC BY 4.0 |
| Kartverket address API | Address search | No registration ([API](https://ws.geonorge.no/adresser/v1/sok)) | Open [V] |
| DSB WFS | Public shelters, fire stations, Civil Defence districts | Open | NLOD |
| MET MetAlerts 2.0 | Weather warnings (CAP, RSS, experimental GeoJSON) | Open ([MET](https://api.met.no/weatherapi/metalerts/2.0/documentation)) | Open [V] |
| NVE API | Flood, landslide, avalanche warnings; Regobs | Open ([NVE](https://api.nve.no/doc/)) | Open [V] |
| Vegvesen DATEX II | Traffic messages, closures | Account required | NLOD |
| Entur | Transit real time | Open ([Entur](https://developer.entur.no/open-data/realtime)) | Open [V] |
| Krisinformation.se | Swedish crisis information (border regions) | JSON API v3 ([Krisinformation](https://www.krisinformation.se/om-krisinformation.se/oppen-data/)) | Open [V] |
| Hjertestarterregisteret | AEDs | Access terms [U] | [U] |

Note: the public shelters dataset changes from 1 January 2027, according to the DSB/Geonorge metadata **[V]**. Any integration must be re-validated after that date.

---
## I. Multidisciplinary, retrospective, adversarial and lateral findings

### I.1 Roundtable synthesis (five analytical perspectives)

Each perspective was applied as a lens to the evidence. No simulated dialogue is reported. "Divergence" marks where the lenses lead to different conclusions.

| Perspective | Strongest conclusions | Divergence with other perspectives | Confidence |
|---|---|---|---|
| 1. Geospatial UX / human factors | The benchmark task can be completed without modal interruption. Commit-first drawing, a default semi-transparent fill and a non-modal note sheet are each demonstrated in at least one product, but no product reviewed combines all three with global undo (C.2) **[V/I]**. Attention must be budgeted: ECDIS alert categories and the Apex "ping and confirm" pattern show that low-cost acknowledgement reduces radio and chat load ([Admiralty](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue); [Game Developer](https://www.gamedeveloper.com/design/respawn-played-with-muted-mics-to-get-i-apex-legends-i-smart-comms-system-just-right)) **[V/I]**. | Wants "everything is a map object". The SME lens notes that much coordination is lists, briefs and handovers. Resolved by list/map duality (D.2). | High |
| 2. Operational / field SME | Norwegian SAR is converging on governed, closed tools: FAKS nationwide since April 2025, run on BarentsWatch with access decided by HRS ([HRS](https://www.hovedredningssentralen.no/na-er-felles-aksjonsstotteverktoy-i-bruk-over-hele-landet/); [BarentsWatch](https://www.barentswatch.no/lukkede-tjenester/felles-aksjonsstotte/)) **[V]**. A civilian tool must not pose as an official operational picture. It should hand off to official systems cleanly (G.4) **[J]**. Coverage evidence (tracks versus assigned areas) is what planners lack. Their probability judgements are biased ([JDM](https://www.cambridge.org/core/journals/judgment-and-decision-making/article/cognition-in-the-woods-biases-in-probability-judgments-by-search-and-rescue-planners/EF44B5DEF980D0B8ADE23620AFA467B4); [USCG review](https://www.dco.uscg.mil/Portals/9/CG-5R/nsarc/LandSearchMethodsReview.pdf)) **[V]**. | Cautions that the UX lens's "ping anything" may create unverified noise during real incidents. Resolved by verification axes (G.1) and scope defaults. | High |
| 3. Geospatial / distributed-systems architect | iOS PWA constraints are binding: no Background Sync, no Web Bluetooth, and an eviction policy (H.2) **[V]**. Sync choice should follow governance needs, not fashion. H1-b (server-authoritative op log) is favoured as a hypothesis **[H]**. PMTiles is a low-regret offline format **[J]**. | Disagrees with the OSS lens's enthusiasm for CRDT stacks. Permission and audit requirements weaken the CRDT case. Left open for the applicability stage. | Medium |
| 4. OSS / tech-transfer | High-leverage reuse is concentrated in a few permissive assets: Terra Draw, Turf, PMTiles, rbush/supercluster and Workbox. Most coordination platforms are AGPL or GPL, so they are better mined for concepts than code (F.3) **[V/I]**. Extract the state machines (HOT TM) and permission models (CoMapeo) rather than adopting the platforms. | Single-maintainer risk in Terra Draw is accepted by this lens and flagged by the critic. | Medium–High |
| 5. Adversarial critic | Main risks are: false authority, where a community map is mistaken for an official one; stale data presented as current; location exposure through presence; feature accretion; and dependence on smartphones and networks in exactly the events where they fail (Kahramanmaraş, Storm Hans) ([Natural Hazards Center](https://hazards.colorado.edu/quick-response-report/communication-and-coordination-networks-in-the-2023-kahramanmaras-earthquakes); [DSB Hans evaluation](https://www.dsb.no/siteassets/rapporter-og-publikasjoner/rapporter/evalueringsrapport_hans.pdf)) **[V/I]**. | Questions whether CoRe should have operational SAR features at all, given FAKS (see I.3, ADV-01). | Medium |

**Points of convergence [J].**

- Governed sharing beats open sharing.
- Honest offline state beats silent sync.
- Translation of official feeds beats raw layers.
- Paper and physical fallbacks are part of the product, not an afterthought.

### I.2 Retrospective failure analysis

| Case | What failed | Mechanism | Transferable lesson | Source |
|---|---|---|---|---|
| UK Emergency Services Network | Programme overran budget by about £3.1bn and was reset in phases | Big-bang dependence on unproven commercial network capability | Do not make core function depend on a future network (relevant to the move to 5G-based Nødnett by 2031) **[I]** | [NAO](https://www.nao.org.uk/reports/progress-delivering-the-emergency-services-network/); [Nkom](https://nkom.no/nytt-nodnett/informasjon-til-brukere) |
| GCCS common operational picture | Only 2 of 7 interviewees said the COP provided the right information | One picture for all; stale and irrelevant tracks | Scope pictures by role and task; show age of data | [DTIC](https://apps.dtic.mil/sti/tr/pdf/ADA399132.pdf) |
| Ushahidi Haiti | Valuable crowd map, but weak verification and unclear handover to responders | Volume without triage; volunteer burnout | Verification and ownership must be designed in; mapping alone does not coordinate | [ReliefWeb evaluation](https://reliefweb.int/report/haiti/independent-evaluation-ushahidi-haiti-project) |
| Participatory mapping failures | Projects collapsed after funding or champions left; data misused | Lack of governance and maintenance; extractive design | Plan the archive and the hand-back; keep community control of data | [KCL](https://kclpure.kcl.ac.uk/ws/portalfiles/portal/135558607/failures_participatory_mapping.pdf) |
| Harvey "Cajun Navy" | Effective but ad hoc: Zello plus shared Google maps; duplicates and stale pins | No status lifecycle; no closure of rescued requests | Request objects need explicit closure and freshness | [CBC](https://www.cbc.ca/news/world/harvey-houston-rescue-cajun-navy-1.4268007) |
| Kahramanmaraş 2023 | Networks failed; WhatsApp dominated; about 250 portable base stations deployed | Infrastructure collapse; informal channels | Export, import and share via any channel; tolerate degraded connectivity | [Natural Hazards Center](https://hazards.colorado.edu/quick-response-report/communication-and-coordination-networks-in-the-2023-kahramanmaras-earthquakes) |
| Maui 2023 | Warning and communications breakdown | Power and telecom loss; unclear authority | Physical fallback points and printable plans | [Maui AAR](https://www.mauicounty.gov/2023-Wildfire-After-Action-Report) |
| Strava heatmap, Life360 | Location aggregates exposed sensitive sites; data sold | Defaults to public; secondary use | Presence expires; aggregates are not published; no secondary use | [Wired](https://www.wired.com/story/strava-heat-map-military-bases-fitness-trackers-privacy/); [The Markup](https://themarkup.org/privacy/2022/04/01/following-markup-investigation-u-s-regulators-questioned-life360s-data-practices) |
| SARTopo in Norwegian volunteer SAR | Personal data in shared map objects led to restrictions in use | Tool designed without a person-data boundary | Person-free geometry (G.3) | [FORF guidance](https://www.forf.no/file/veiledning-endring-i-bruk-av-sartopo-under-og-etter-redningsaksjoner-310125.pdf) |
| Admiralty-code ratings | Inconsistent use; credibility and reliability conflated | Abstract codes with no grounding | Plain-language states with evidence (G.2) | [JDM](https://www.cambridge.org/core/journals/judgment-and-decision-making/article/effect-of-source-reliability-and-information-credibility-on-judgments-of-information-quality-in-intelligence-analysis/E67548E8010A47345C3439D45D9EC6B3) |


### I.3 Adversarial findings

| ID | Challenge | Evidence | Implication | Status |
|---|---|---|---|---|
| ADV-01 | CoRe may duplicate FAKS, SARTopo and municipal tools in SAR, and lose. | FAKS is national and closed, and HRS controls access ([HRS guidelines](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf)) **[V]**. | Position D04 as "before, around and after" official operations: spontaneous volunteers, households, events. Export to official tools; do not compete inside them **[J]**. | Open, decisive for scope |
| ADV-02 | Community maps can be mistaken for authority. | Valencia and Ahr showed confusion between warning sources ([CIMA](https://www.cimafoundation.org/valencia-flood-early-warning-systems-ews-offer-more-than-just-response-time/)) **[V/I]**. | Visual separation of official mirrors from community objects; never author public warnings. | Design constraint |
| ADV-03 | Stale data is worse than no data. | GCCS COP (DTIC); Harvey | Freshness axis; auto-expiry candidates; "as of" on every export **[I]** | Design constraint |
| ADV-04 | Smartphones fail when needed most. | Nødvarsel test reached 92%, so not everyone ([DSB](https://www.dsb.no/nyhetsarkiv/2024/9-av-10-fikk-nodvarsel-pa-mobil/)); Storm Hans | Print, physical information points, SMS-shareable links **[I]** | Design constraint |
| ADV-05 | Presence and location sharing create stalking risk in households and communities. | Life360, Strava | Opt-in, expiring presence; coarse public scope **[J]** | Design constraint |
| ADV-06 | Feature accretion will recreate CIMS complexity. | ETSI CIMS study; Sahana | Object-first IA; anti-bloat guardrails (D.10) **[J]** | Ongoing risk |
| ADV-07 | Volunteer adoption collapses without an everyday use. | Participatory mapping failures (KCL) | D01/D06 everyday on-ramps (household plan, trips) **[H]** | Hypothesis to test |
| ADV-08 | Dual-use drift toward tactical features. | TAK/CoT ecosystems | Reject affiliation symbology (milsymbol), targeting and covert tracking; keep the CoT bridge optional and filtered **[J]** | Constraint honoured |
| ADV-09 | Dependency on a small library or a vendor pivot. | Electric pivot; Terra Draw single maintainer; PowerSync licence change | Wrap dependencies behind thin interfaces; keep data in open formats **[J]** | Ongoing risk |
| ADV-10 | Gamification patterns (pings, confirmations) may trivialise serious events. | No direct evidence found **[U]** | Test tone with SAR volunteers before adoption | Unknown |

### I.4 Lateral transfers (§28 format)

| Original domain | Problem | Mechanism | Evidence | Transferable principle | Civilian application | Adaptation | Limitations | Reuse |
|---|---|---|---|---|---|---|---|---|
| Team games (Apex Legends) | Communicate location and intent without voice | Contextual ping: one input → typed marker, auto-voice line, teammate confirm | [Game Developer](https://www.gamedeveloper.com/design/respawn-played-with-muted-mics-to-get-i-apex-legends-i-smart-comms-system-just-right); [LoopBreak](https://www.loopbreak.gg/features/apex-legends-ping-system-deep-dive/) | Lowest-cost typed signal with acknowledgement | Observation ping (CAP-02) | Civilian categories; verification state; accessible alternative to long-press | Game context differs; tone risk (ADV-10) | Concept |
| MOBA research (Dota 2) | Team awareness under load | Map pings and awareness widgets | [CHI 2017](https://pub-581aa5465e9d48588599e591c640cba1.r2.dev/papers/2017-chi2017-dota2.pdf); [awareness widgets](https://scispace.com/pdf/the-impact-use-and-design-of-game-awareness-widgets-5291atdfqx.pdf) | Peripheral awareness cues | Change digest, presence edges | Rate limits | Lab and game populations | Concept |
| Maritime (ECDIS BAM) | Alarm fatigue | Four alert categories with defined acknowledgement | [Admiralty](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue) | Severity grammar with acknowledgement rules | CAP-17 attention model | Fewer categories may suffice **[U]** | Regulated bridge context | Concept |
| Aviation EFB (ForeFlight, FAA HF) | Information overload in the cockpit | Layer presets, declutter, HF guidance | [ForeFlight](https://foreflight.com/blog/10-essential-foreflight-map-features); [FAA HF](https://hfcc.dot.gov/publications/docs/GeneralGuidance/zz_FAA_GeneralGuidanceDoc_Appendix_C.html) | Task-based presets | Templates and focus mode | Civilian layers | Trained users | Concept |
| Precision agriculture (John Deere Operations Center) | Know what was covered | Coverage maps from machine tracks vs plan | [Koenig](https://support.koenigequipment.com/how-to-monitor-field-work-and-application-data-in-john-deere-operations-center) | Show actual coverage against plan | Search and cleanup coverage (CAP-12) | Foot tracks are noisy; GPS accuracy | Machine precision far higher | Concept |
| Software incident management (incident.io) | Coordination and handover | Roles, timeline, living summary, post-incident review | [incident.io](https://incident.io/blog/incident-management-best-practices-2026.md) | Living brief plus timeline | CAP-14, CAP-15 | Field and offline context | Office context | Concept |
| Space operations (Open MCT) | Composable telemetry views | Plugin views, timelines | [Open MCT](https://nasa.github.io/openmct/about-open-mct/) | Composable views over shared objects | Coordinator desktop layout | Simplify | Engineering users | Concept / code (Apache-2) |
| Intelligence analysis (Admiralty code, ACH) | Grading information | Two-axis grading; competing hypotheses | [Admiralty code](https://en.wikipedia.org/wiki/Admiralty_code); [ACH](https://en.wikipedia.org/wiki/Analysis_of_competing_hypotheses) | Separate source from corroboration; keep alternatives | G.2 verification | Plain language, not codes | Inconsistent use documented | Concept (non-tactical) |
| Human-rights OSINT (Berkeley Protocol) | Evidence integrity | Provenance, minimisation, security by design | [Berkeley](https://humanrights.berkeley.edu/publications/berkeley-protocol-on-digital-open-source-investigations/) | Provenance with minimisation | G.3 person-free geometry | Lighter-weight | Legal-grade overhead not needed | Concept |
| Power-grid operations (NERC SA guideline) | Operator situation awareness | Defined SA tools and alarm management | [NERC](https://www.nerc.com/comm/RSTC_Reliability_Guidelines/SA_for_System_Operators.pdf) | Explicit "what normal looks like" | Baseline / since-last-looked | — | Control-room scale | Concept |
| Humanitarian mapping (MapAction, HOT TM) | Fast, consistent map products | Automated data pipeline; task grids with validation | [MapAction](https://mapaction.org/accelerating-humanitarian-response-inside-mapactions-automated-data-pipeline/); [LearnOSM](https://learnosm.org/en/coordination/tasking-manager/) | Pre-built data packs; state machine | CAP-16 data kit; CAP-11 tasks | Norwegian sources | Professional volunteers | Concept / extract |
| USAR marking (INSARAG) | Shared status of structures | Standard physical markings | [INSARAG](https://insarag-guidelines.netlify.app/operations/operational-procedures/marking-and-signalling) | Physical and digital marks that match | Status symbols aligned with real markings | Civilian subset | Professional training needed | Concept |
| Indigenous territorial monitoring (CoMapeo) | Mapping without internet, community control | P2P sync, own/others permissions | [Awana Digital](https://awana.digital/blog/introducing-comapeo----a-next-gen-territorial-monitoring-mapping-collaboration-tool); `comapeo-core` roles | Data sovereignty by default | Private and activity scopes | Web constraints | Small ecosystem | Extract (MIT core) |
| Public cardiac response (PulsePoint, Norwegian AED register) | Nearby help in minutes | Alert verified responders near an event | [PubMed](https://pubmed.ncbi.nlm.nih.gov/41517254/); [Sykepleien](https://sykepleien.no/meninger/2025/02/frivillighet-kan-redde-liv-ved-hjertestans) | Proximity-based volunteer activation by an authority | Out of scope as dispatch; informs CAP-21 matching | Must remain authority-led | Medical dispatch governance | Concept only |

### I.5 Finding records (§39 schema)

The fields are: Discovery · Origin · Problem · Mechanism · Evidence · Applicability · Transfer · Benefits · Limitations · Technical implications · Priority · Confidence.

**F-01 Commit-first annotation**
- Discovery: The fastest products commit geometry before asking for metadata and keep the map interactive.
- Origin: Consumer and pro mapping (CalTopo, Felt, Komoot).
- Problem: Modal forms interrupt map use (benchmark task).
- Mechanism: Draw → auto-save with default style → non-modal sheet → undo.
- Evidence: C.2; [CalTopo training](https://training.caltopo.com/all_users/objects/lines-and-polys).
- Applicability: D02–D08.
- Transfer: Adaptation.
- Benefits: Fewer abandoned drafts; continuity of map use **[I]**.
- Limitations: Risk of junk objects; needs drafts and cleanup.
- Technical implications: Terra Draw-class modes; local undo stack.
- Priority: P1.
- Confidence: High.

**F-02 Typed ping with confirmation**
- Discovery: A single gesture that produces typed, locatable, confirmable signals.
- Origin: Games, QuickCapture.
- Problem: Voice and chat overload; untyped pins.
- Mechanism: Contextual radial menu; auto-category; teammate confirm.
- Evidence: I.4.
- Applicability: D02–D06, D08.
- Transfer: Concept.
- Benefits: Speed; structure.
- Limitations: Tone (ADV-10); discoverability of long-press; accessibility alternative required.
- Technical implications: Category templates.
- Priority: P1.
- Confidence: Medium.

**F-03 Person-free geometry**
- Discovery: Separating person data from map objects is the Norwegian practice response to privacy failures.
- Origin: Norwegian SAR (FORF, HRS).
- Problem: Personal data in shared maps.
- Mechanism: Geometry with no PII; restricted linked record; input hinting.
- Evidence: [FORF](https://www.forf.no/file/veiledning-endring-i-bruk-av-sartopo-under-og-etter-redningsaksjoner-310125.pdf); [Kartverket summary](https://kartverket.no/globalassets/geodataarbeid/nasjonalt-geodatarad/oppsummering-geodatarad-mote-2-170625.pdf).
- Applicability: All.
- Transfer: Direct principle.
- Benefits: Compliance; trust.
- Limitations: Users will still type names in notes; hinting is imperfect.
- Technical implications: Separate store and ACL.
- Priority: P1.
- Confidence: High.

**F-04 Honest offline state**
- Discovery: Visible queues and export of unsent items are the norm in mature field-data tools.
- Origin: Humanitarian data collection (Enketo), Field Maps.
- Problem: Silent data loss.
- Mechanism: Per-item sync state; queue counter; export.
- Evidence: [KoboToolbox](https://support.kobotoolbox.org/enketo.html); H.2.
- Applicability: All.
- Transfer: Adaptation.
- Benefits: Trust under degraded networks.
- Limitations: Adds UI chrome.
- Technical implications: OPFS/IndexedDB; persist(); no Background Sync on iOS.
- Priority: P1.
- Confidence: High.

**F-05 Official-feed translation**
- Discovery: CAP feeds with polygons enable "affects my place, group or task" relevance instead of raw layers.
- Origin: Meteorology and hydrology (MET, NVE), SAMBRO.
- Problem: Warnings ignored or misread.
- Mechanism: Polygon intersection with saved places and activities; respect Update/Cancel.
- Evidence: [MET](https://api.met.no/weatherapi/metalerts/2.0/documentation); [NVE](https://api.nve.no/doc/); [OGC DP23](https://docs.ogc.org/per/23-030.html).
- Applicability: D01, D02, D08, D09.
- Transfer: Direct.
- Benefits: Relevance.
- Limitations: Must never look like an authority-issued warning (ADV-02).
- Technical implications: Turf intersect; feed polling.
- Priority: P1.
- Confidence: High.

**F-06 Expiring, scoped presence**
- Discovery: Location sharing succeeds when it is scoped and temporary and fails when it is persistent and broad.
- Origin: Consumer location apps; OwnTracks.
- Problem: Surveillance risk.
- Mechanism: Activity-scoped presence with expiry and pause; modes.
- Evidence: [OwnTracks](https://owntracks.org/booklet/features/security/); Life360; Strava.
- Applicability: D03, D05, D06.
- Transfer: Concept.
- Benefits: Safety, trust.
- Limitations: Background location needs a native shell (H.3).
- Technical implications: TTL on presence records.
- Priority: P1.
- Confidence: High.

**F-07 Area-task state machine**
- Discovery: Task grids use separate status and validation states with locks.
- Origin: Humanitarian OSM (HOT TM), SAR (CalTopo assignments).
- Problem: Duplicated or forgotten work.
- Mechanism: Claim lock → work → mapped → validation.
- Evidence: HOT TM `statuses.py`; [CalTopo course](https://training.caltopo.com/firstresponse/course/segment).
- Applicability: D03–D05.
- Transfer: Extract.
- Benefits: Clarity.
- Limitations: Overhead for small groups; must be optional.
- Technical implications: Server validation of claims.
- Priority: P2.
- Confidence: High.

**F-08 Coverage evidence**
- Discovery: Showing actual tracks against assigned areas counters planners' biased probability judgements.
- Origin: SAR research, agriculture.
- Problem: Unknown coverage.
- Mechanism: Track-to-task linking; gap display.
- Evidence: [USCG](https://www.dco.uscg.mil/Portals/9/CG-5R/nsarc/LandSearchMethodsReview.pdf); [JDM](https://www.cambridge.org/core/journals/judgment-and-decision-making/article/cognition-in-the-woods-biases-in-probability-judgments-by-search-and-rescue-planners/EF44B5DEF980D0B8ADE23620AFA467B4).
- Applicability: D03, D04.
- Transfer: Concept.
- Benefits: Better replanning.
- Limitations: GPS noise; does not equal probability of detection.
- Technical implications: Track recording (native).
- Priority: P2.
- Confidence: Medium.

**F-09 Change digest and timeline**
- Discovery: Handover quality depends on "what changed" more than "what is".
- Origin: Incident management, COP research.
- Problem: Lost context at shift change.
- Mechanism: Since-last-seen digest; replay; living brief.
- Evidence: [Safety Science 2021](https://www.sciencedirect.com/science/article/pii/S0925753521002253); [incident.io](https://incident.io/blog/incident-management-best-practices-2026.md).
- Applicability: D07, D08, D10.
- Transfer: Concept.
- Benefits: Faster handover.
- Limitations: Digest summarisation quality.
- Technical implications: Append-only history.
- Priority: P2.
- Confidence: Medium.

**F-10 Norwegian open-data kit**
- Discovery: Most context layers needed for D01/D08 are openly licensed and API-accessible.
- Origin: Norwegian public sector.
- Problem: Empty-map problem.
- Mechanism: Curated layers (topo, shelters, roads, transit, address search).
- Evidence: H.7.
- Applicability: D01, D08, D09.
- Transfer: Direct.
- Benefits: Immediate value.
- Limitations: Shelter dataset changes 2027; Vegvesen needs an account.
- Technical implications: WMTS/WFS clients; caching rules.
- Priority: P2.
- Confidence: High.

**F-11 Attention grammar**
- Discovery: Regulated domains define a small, fixed set of alert levels with acknowledgement.
- Origin: Maritime.
- Problem: Alarm fatigue.
- Mechanism: Category → presentation → acknowledgement.
- Evidence: [Admiralty](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue).
- Applicability: All.
- Transfer: Concept.
- Benefits: Predictability.
- Limitations: The number of levels is not validated for civilians **[U]**.
- Technical implications: Notification policy.
- Priority: P2.
- Confidence: Medium.

**F-12 Structured handover export**
- Discovery: Standards exist (EDXL-SitRep, EMSI), but adoption by Norwegian receivers is unverified.
- Origin: Emergency-management standards.
- Problem: Re-keying at handover.
- Mechanism: Export with IDs, provenance and timestamps.
- Evidence: [OASIS](https://docs.oasis-open.org/emergency/edxl-sitrep/v1.0/edxl-sitrep-v1.0.html); [ISO/TR 22351](https://cdn.standards.iteh.ai/samples/57384/4ef1a7b5e0114ceca783ccc08723b960/ISO-TR-22351-2015.pdf).
- Applicability: D07, D10.
- Transfer: Adaptation.
- Benefits: Interoperability.
- Limitations: No confirmed receiving system **[U]**.
- Technical implications: Mapper.
- Priority: P3.
- Confidence: Low–Medium.

**F-13 Native shell for field capabilities**
- Discovery: Background location and BLE mesh are unavailable to iOS PWAs.
- Origin: Platform documentation.
- Problem: Track recording and off-grid links.
- Mechanism: Capacitor/Tauri-class wrapper.
- Evidence: [caniuse Web Bluetooth](https://caniuse.com/web-bluetooth); [caniuse Background Sync](https://caniuse.com/background-sync).
- Applicability: D04, D06.
- Transfer: Direct.
- Benefits: Unlocks F-08 and mesh.
- Limitations: Store distribution friction for guests.
- Technical implications: Dual client.
- Priority: Watch.
- Confidence: High (facts), Medium (need).

**F-14 Physical fallback**
- Discovery: Municipalities plan physical information points for digital outages.
- Origin: Norwegian municipalities.
- Problem: Network loss.
- Mechanism: Map layer of information points; printable plans.
- Evidence: [Lillestrøm kommune](https://www.lillestrom.kommune.no/politikk-og-administrasjon/beredskap/informasjonspunkt/); [DSB Hans evaluation](https://www.dsb.no/siteassets/rapporter-og-publikasjoner/rapporter/evalueringsrapport_hans.pdf).
- Applicability: D01, D02, D08.
- Transfer: Direct.
- Benefits: Resilience.
- Limitations: Data availability varies by municipality **[U]**.
- Technical implications: Data import; print.
- Priority: P1 (data).
- Confidence: Medium.

---

## J. Prioritized opportunity portfolio

The priority rule was applied consistently. P1 means "high user value across many domains, strong evidence, low dependency on unresolved architecture". P2 means "high value but dependent on P1 or with narrower reach". P3 means "dependent on external partners". Watch means "dependent on a confirmed need or platform change". No effort estimates are given, because none could be justified without inspecting the product.

### J.1 Recommendation integrity for P1 items (§51)

| OP | Recommended course | Principal reasons | Strongest alternative | Why not preferred | Trade-offs | Assumptions | Confidence | Unresolved | Reconsider if |
|---|---|---|---|---|---|---|---|---|---|
| OP-01 Commit-first drawing | Draw commits immediately with a default semi-transparent style; non-modal sheet; global undo | Benchmark evidence (C.2); continuity of map use | Form-first (Google My Maps / ArcGIS style) for data quality | Interrupts the task; quality is better handled by later prompts | Possible junk objects | Users prefer fast capture in the field **[A]** | High | Optimal default style per base map | Testing shows draft clutter outweighs speed |
| OP-02 Typed ping | Radial typed ping with optional photo and confirm | Games and QuickCapture evidence | Free-text pins | Unstructured, hard to triage | Category design burden; tone | Categories can be templated per activity **[A]** | Medium | Accessibility of long-press | Volunteers reject the gamified feel |
| OP-03 Person-free geometry | Separate person data; hint at input time | Norwegian SAR practice; GDPR minimisation | Allow PII with access control on objects | Fine-grained ACL on every object is fragile; exports leak | Some friction for coordinators | CoRe may not need person records at all **[U]** | High | Whether to hold person data at all | Formal partner requires integrated person records |
| OP-04 Honest offline state | Per-item sync state, queue, export, prepare-area | iOS constraints; field-tool norms | Silent optimistic sync | Data loss is invisible | UI chrome | Users will check indicators if they are simple **[A]** | High | Storage limits on low-end devices | — |
| OP-05 Official-feed translation | Consume MET/NVE CAP and relate them to user places | Open, structured, polygon-based | Show raw warning layers | Raw layers are under-used (OGC DP23) | Risk of perceived authority | Feeds remain stable **[A]** | High | Wording guidelines with MET/NVE | Authorities object to re-presentation |
| OP-06 Scoped, expiring presence | Opt-in presence per activity with expiry | Privacy failures; OwnTracks modes | Always-on group location | Stalking and exposure risk | Less ambient awareness | Activities have natural end points **[A]** | High | Background tracking on iOS | Users demand persistent family location (D01) |

### J.2 Portfolio overview

| OP | Opportunity | Priority | Dependencies | Key evidence | Confidence |
|---|---|---|---|---|---|
| OP-01 | Commit-first drawing | P1 | Drawing library choice | F-01 | High |
| OP-02 | Typed observation ping | P1 | Category templates | F-02 | Medium |
| OP-03 | Person-free geometry | P1 | Data model | F-03 | High |
| OP-04 | Visible local-first persistence | P1 | Sync decision (H.1) | F-04 | High |
| OP-05 | Official-warning translation | P1 | Saved places | F-05 | High |
| OP-06 | Scoped, expiring presence | P1 | Activities | F-06 | High |
| OP-07 | Area-task model | P2 | OP-01, OP-06 | F-07 | High |
| OP-08 | Change digest and timeline | P2 | Append-only history | F-09 | Medium |
| OP-09 | Norwegian open-data kit | P2 | Licence checks | F-10 | High |
| OP-10 | Attention grammar | P2 | Notification channel | F-11 | Medium |
| OP-11 | Structured export | P3 | Receiving partner | F-12 | Low–Medium |
| OP-12 | Native-shell path | Watch | Confirmed track/mesh need | F-13 | Medium |
| OP-13 (new) | Physical fallback layer and print | P1 (data) / P2 (UI) | Municipal data | F-14 | Medium |
| OP-14 (new) | Coverage evidence for searches | P2 | OP-07, OP-12 | F-08 | Medium |

**Option of no change [J].** For each item, "do nothing" was considered. It is reasonable for OP-11 and OP-12 until a partner or a need is confirmed. It is not reasonable for OP-03 and OP-04, where the documented failure costs are high.

---

## K. Evidence, limitations and source register

### K.1 Coverage and transferability matrix (§40)

| Finding | D01 | D02 | D03 | D04 | D05 | D06 | D07 | D08 | D09 | D10 | Source domain | Original problem | Transfer | Civilian value | Material limitation |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-01 | | ● | ● | ● | ● | ● | | ● | | | Consumer/pro maps | Modal drafting | Adapt | Speed | Junk objects |
| F-02 | | ● | ● | ● | ● | ● | | ● | | | Games | Voice overload | Concept | Structured signals | Tone |
| F-03 | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | Norwegian SAR | PII leakage | Direct | Trust | Hinting imperfect |
| F-04 | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | Humanitarian data | Data loss | Adapt | Reliability | UI chrome |
| F-05 | ● | ● | | | ○ | ○ | | ● | ● | | Meteorology | Ignored warnings | Direct | Relevance | Authority confusion |
| F-06 | ○ | ● | ● | ● | ● | ● | | | | | Consumer location | Surveillance | Concept | Safety | iOS background |
| F-07 | | ○ | ● | ● | ● | | | | | ○ | Humanitarian OSM | Duplicate work | Extract | Clarity | Overhead |
| F-08 | | | ● | ● | | ○ | | | | ○ | SAR, agriculture | Unknown coverage | Concept | Replanning | GPS noise |
| F-09 | | ○ | ● | ● | ● | | ● | ● | ○ | ● | Software incidents | Handover loss | Concept | Continuity | Summary quality |
| F-10 | ● | ○ | | ○ | ● | ● | | ● | ● | | Public data | Empty map | Direct | Context | Dataset changes |
| F-11 | ○ | ● | ● | ● | ● | ● | ● | ● | ● | | Maritime | Alarm fatigue | Concept | Predictability | Not validated |
| F-12 | | | ○ | ● | ○ | | ● | ○ | | ● | Standards | Re-keying | Adapt | Interop | No receiver |
| F-13 | | | ○ | ● | | ● | | | | | Platforms | API gaps | Direct | Field capability | Distribution |
| F-14 | ● | ● | | | ○ | | | ● | ○ | | Municipalities | Network loss | Direct | Resilience | Data availability |

### K.2 Blind spots

**Insufficiently investigated in this run:**
- Hands-on testing of competing products. All product evidence is documentary.
- Direct interviews with Norwegian volunteers, municipal emergency coordinators or HRS.
- Sámi and minority-language needs.
- Accessibility research specific to map drawing on mobile beyond guidance documents.
- Performance benchmarks for drawing libraries on low-end devices.
- Swedish and Finnish municipal tools beyond WIS and Krisinformation.
- Insurance and liability frameworks for volunteer coordination tools.
- Data-protection impact assessment practice for similar apps.

**Investigated with no meaningful opportunity found:**
- Military symbology (rejected on civilian grounds).
- AR/3D digital twins for community use. These remain research prototypes, for example the Tyne Bridge digital twin ([PMC](http://www.ncbi.nlm.nih.gov/pmc/articles/PMC9519921)).
- Generative-AI situation summaries as a core feature. Evidence is early and uneven ([PMC review](https://pmc.ncbi.nlm.nih.gov/articles/PMC13096858/)), so this is Watch only.

### K.3 Limitations

- The CoRe Awareness product was deliberately not inspected, so nothing here claims a gap or a match with it.
- The research relied on secondary sources and documentation. Some page contents were extracted through automated summarisation and may lose nuance.
- Several academic sources were read at abstract level only.
- GitHub metadata reflects 1 December 2026 and changes quickly.
- Vendor claims (MLT compression, PowerSync latency) are reported as claims.
- Pricing pages (Geoman, RxDB) can change.

### K.4 Conditions for revising conclusions

- A receiving official system commits to a format (affects OP-11).
- Apple ships Background Sync or Web Bluetooth (affects OP-12, H.3).
- FAKS or FSAR opens to civilian volunteer groups (affects ADV-01).
- User testing contradicts commit-first or ping assumptions (affects OP-01, OP-02).
- A licence changes in a core dependency.

### K.5 Source register (grouped)

**Norwegian and Nordic operational and governmental sources**

- FAKS:
  - [BarentsWatch FAKS](https://www.barentswatch.no/lukkede-tjenester/felles-aksjonsstotte/)
  - [HRS FAKS guidelines 2025](https://www.hovedredningssentralen.no/wp-content/uploads/2025/11/Retningslinjer-for-bruk-av-Felles-Aksjonsstotteverktoy-FAKS-19.11.-2025.pdf)
  - [HRS nationwide rollout](https://www.hovedredningssentralen.no/na-er-felles-aksjonsstotteverktoy-i-bruk-over-hele-landet/)
  - [Kartverket geodata council summary](https://kartverket.no/globalassets/geodataarbeid/nasjonalt-geodatarad/oppsummering-geodatarad-mote-2-170625.pdf)
  - [Digdir](https://www.digdir.no/medfinansieringsordningen/nye-digitale-hjelpemidler-slik-styrket-vi-samvirket-i-redningstjenesten/8472)
  - [Red Cross rollout](https://www.rodekors.no/hjelpekorps/nyheter/2025/utrullingen-av-faks/)
- SARTopo in volunteer SAR:
  - [FORF SARTopo guidance](https://www.forf.no/file/veiledning-endring-i-bruk-av-sartopo-under-og-etter-redningsaksjoner-310125.pdf)
  - [Norsk Folkehjelp](https://folkehjelp.no/nyheter/oppdatert-informasjon-om-sartopo)
- National preparedness and evaluations:
  - [Kartverket map preparedness](https://www.kartverket.no/en/about-kartverket/nyheter/alle/2026/april/kartberedskap-som-totalforsvar-kartverket-og-totalforsvarsaret/)
  - [NOU 2023:17](https://www.legeforeningen.no/contentassets/84ccbb6e0c2f470cbb45cce12507f45d/totalberedskapskommisjonen-nou-2023-17.pdf)
  - [DSB Hans evaluation](https://www.dsb.no/siteassets/rapporter-og-publikasjoner/rapporter/evalueringsrapport_hans.pdf)
  - [HRS Gjerdrum report](https://www.hovedredningssentralen.no/wp-content/uploads/2025/03/NY-Rapport-Gjerdrum-Hovedredningssentralen-03-06-2021.pdf)
  - [DSB Nødvarsel](https://www.dsb.no/nyhetsarkiv/2024/9-av-10-fikk-nodvarsel-pa-mobil/)
  - [Nkom new Nødnett](https://nkom.no/nytt-nodnett/informasjon-til-brukere)
- Municipal and Swedish:
  - [Lillestrøm information points](https://www.lillestrom.kommune.no/politikk-og-administrasjon/beredskap/informasjonspunkt/)
  - [Origo Beredskap](https://www.geodata.no/kommuneplattformen-origo-beredskap)
  - [MSB WIS/Rakel](https://www.msb.se/sv/amnesomraden/krisberedskap--civilt-forsvar/samverkan-och-ledning/teknik-och-digitala-verktyg/)
  - [Krisinformation open data](https://www.krisinformation.se/om-krisinformation.se/oppen-data/)
- Volunteer health response: [Sykepleien](https://sykepleien.no/meninger/2025/02/frivillighet-kan-redde-liv-ved-hjertestans)

**Open data and APIs**

- Kartverket and Geonorge:
  - [Kartverket topo WMTS](https://kartkatalog.geonorge.no/metadata/topografisk-norgeskart-wmts--cache/8f381180-1a47-4453-bee7-9a3d64843efa)
  - [Address API](https://ws.geonorge.no/adresser/v1/sok)
  - [Beredskapssymboler](https://register.geonorge.no/symbol/Symbolpackages/Details?sortOrder=symbolname_desc&text=&systemid=765ad2b6-5994-44ff-9ae0-2d759edc309f)
- DSB:
  - [DSB WFS](https://ogc.dsb.no/wfs.ashx?SERVICE=WFS&REQUEST=GetCapabilities)
  - [DSB WFS metadata](https://kartkatalog.geonorge.no/metadata/dsbs-wfs-tjenester/e4ca461a-a23c-48a0-8659-b72af0b231fc)
- Warnings:
  - [MetAlerts 2.0](https://api.met.no/weatherapi/metalerts/2.0/documentation)
  - [MET CAP profile](https://docs.api.met.no/doc/metalerts/CAP-v1-profile.html)
  - [NVE API](https://api.nve.no/doc/)
  - [NVE flood warnings](https://api.nve.no/doc/flomvarsling/)
- Transport:
  - [Vegvesen DATEX II](https://dataut.vegvesen.no/en/dataservice/trafikkmeldinger-api)
  - [Entur real time](https://developer.entur.no/open-data/realtime)

**EU and standards**

- EU policy:
  - [EU Preparedness Union](https://commission.europa.eu/topics/preparedness_en)
  - [EECC Art. 110](https://interoperable-europe.ec.europa.eu/collection/rolling-plan-ict-standardisation/emergency-communications)
- Data-exchange standards and pilots:
  - [EDXL-SitRep](https://docs.oasis-open.org/emergency/edxl-sitrep/v1.0/edxl-sitrep-v1.0.html)
  - [ISO/TR 22351](https://cdn.standards.iteh.ai/samples/57384/4ef1a7b5e0114ceca783ccc08723b960/ISO-TR-22351-2015.pdf)
  - [OGC DP23](https://docs.ogc.org/per/23-030.html)
  - [TAK protocol](https://takproto.readthedocs.io/en/latest/tak_protocols/)
  - [SAMBRO](https://www.itu.int/en/ITU-T/academia/kaleidoscope/2016/Documents/S5.2%20presentation_1570298346_ITU_Kaleiderscop_SAMBRO_ver2.pdf)
  - [ETSI CIMS interoperability](https://docbox.etsi.org/stf/archive/STF472_SatEC_Scenarios/STFworkarea/Material/IT%20for%20crisis%20management%20and%20healthcare/Crisis%20Information%20Management%20Software%20Interoperability.pdf)
- USAR practice: [INSARAG marking](https://insarag-guidelines.netlify.app/operations/operational-procedures/marking-and-signalling)

**Research and evaluations**

- Situation awareness and COP:
  - [Endsley 1995](https://frankritter.com/ist521/papers/endsley95.pdf)
  - [DTIC GCCS COP](https://apps.dtic.mil/sti/tr/pdf/ADA399132.pdf)
  - [DTIC](https://apps.dtic.mil/sti/tr/pdf/ADA408836.pdf)
  - [Multi-agency DSA review](https://www.sciencedirect.com/science/article/abs/pii/S2212420920300443)
  - [Safety Science 2021](https://www.sciencedirect.com/science/article/pii/S0925753521002253)
  - [ISCRAM 2021](https://idl.iscram.org/files/sofiepilemalm/2021/2343_SofiePilemalm_etal2021.pdf)
  - [NERC SA guideline](https://www.nerc.com/comm/RSTC_Reliability_Guidelines/SA_for_System_Operators.pdf)
- Information grading and analysis:
  - [Admiralty code](https://en.wikipedia.org/wiki/Admiralty_code)
  - [JDM source reliability](https://www.cambridge.org/core/journals/judgment-and-decision-making/article/effect-of-source-reliability-and-information-credibility-on-judgments-of-information-quality-in-intelligence-analysis/E67548E8010A47345C3439D45D9EC6B3)
  - [ACH](https://en.wikipedia.org/wiki/Analysis_of_competing_hypotheses)
  - [Berkeley Protocol](https://humanrights.berkeley.edu/publications/berkeley-protocol-on-digital-open-source-investigations/)
- Search and rescue:
  - [JDM SAR biases](https://www.cambridge.org/core/journals/judgment-and-decision-making/article/cognition-in-the-woods-biases-in-probability-judgments-by-search-and-rescue-planners/EF44B5DEF980D0B8ADE23620AFA467B4)
  - [USCG land search review](https://www.dco.uscg.mil/Portals/9/CG-5R/nsarc/LandSearchMethodsReview.pdf)
- Disasters and programme evaluations:
  - [NAO ESN](https://www.nao.org.uk/reports/progress-delivering-the-emergency-services-network/)
  - [Kahramanmaraş report](https://hazards.colorado.edu/quick-response-report/communication-and-coordination-networks-in-the-2023-kahramanmaras-earthquakes)
  - [Maui AAR](https://www.mauicounty.gov/2023-Wildfire-After-Action-Report)
  - [CIMA Valencia](https://www.cimafoundation.org/valencia-flood-early-warning-systems-ews-offer-more-than-just-response-time/)
- Participatory and community mapping:
  - [Ushahidi Haiti evaluation](https://reliefweb.int/report/haiti/independent-evaluation-ushahidi-haiti-project)
  - [KCL participatory mapping](https://kclpure.kcl.ac.uk/ws/portalfiles/portal/135558607/failures_participatory_mapping.pdf)
- Location research: [PLOS ONE what3words](https://journals.plos.org/plosone/article/file?id=10.1371/journal.pone.0292491&type=printable)
- Games research:
  - [CHI 2017 Dota 2](https://pub-581aa5465e9d48588599e591c640cba1.r2.dev/papers/2017-chi2017-dota2.pdf)
  - [Awareness widgets](https://scispace.com/pdf/the-impact-use-and-design-of-game-awareness-widgets-5291atdfqx.pdf)
- Health and emerging technology:
  - [PulsePoint study](https://pubmed.ncbi.nlm.nih.gov/41517254/)
  - [Digital twin](http://www.ncbi.nlm.nih.gov/pmc/articles/PMC9519921)
  - [AI in EM review](https://pmc.ncbi.nlm.nih.gov/articles/PMC13096858/)

**Products and cross-industry**

- Mapping and field products:
  - [CalTopo objects](https://training.caltopo.com/all_users/objects)
  - [CalTopo segments](https://training.caltopo.com/firstresponse/course/segment)
  - [ForeFlight](https://foreflight.com/blog/10-essential-foreflight-map-features)
  - [SAR-OPS](https://saroperations.com/en/)
  - [KoboToolbox Enketo](https://support.kobotoolbox.org/enketo.html)
  - [LogIE](https://logcluster.org/en/logie/about)
  - [OsmAnd plugins](https://osmand.net/docs/user/plugins/)
- Humanitarian and volunteer operations:
  - [MapAction](https://mapaction.org/accelerating-humanitarian-response-inside-mapactions-automated-data-pipeline/)
  - [Team Rubicon GIS](https://teamrubiconusa.org/news-and-stories/gis-disaster-response/)
  - [CBC Cajun Navy](https://www.cbc.ca/news/world/harvey-houston-rescue-cajun-navy-1.4268007)
- Alerting and operations interfaces:
  - [Admiralty ECDIS alerts](https://www.admiralty.co.uk/understanding-ecdis-alerts-how-reduce-alarm-fatigue)
  - [FAA HF](https://hfcc.dot.gov/publications/docs/GeneralGuidance/zz_FAA_GeneralGuidanceDoc_Appendix_C.html)
  - [Koenig / John Deere](https://support.koenigequipment.com/how-to-monitor-field-work-and-application-data-in-john-deere-operations-center)
  - [incident.io](https://incident.io/blog/incident-management-best-practices-2026.md)
  - [Open MCT](https://nasa.github.io/openmct/about-open-mct/)
  - [Versaterm](https://www.versaterm.com/resource/time-to-move-beyond-the-ics-board-for-fire-incident-command/)
  - [FEMA ICS forms](https://training.fema.gov/emiweb/is/icsresource/assets/ics%20forms%20descriptions.pdf)
- Game communication design:
  - [Game Developer Apex](https://www.gamedeveloper.com/design/respawn-played-with-muted-mics-to-get-i-apex-legends-i-smart-comms-system-just-right)
  - [LoopBreak](https://www.loopbreak.gg/features/apex-legends-ping-system-deep-dive/)
- Location privacy:
  - [Wired Strava](https://www.wired.com/story/strava-heat-map-military-bases-fitness-trackers-privacy/)
  - [The Markup Life360](https://themarkup.org/privacy/2022/04/01/following-markup-investigation-u-s-regulators-questioned-life360s-data-practices)
  - [OwnTracks security](https://owntracks.org/booklet/features/security/)
- Accessibility regulation: [Uutilsynet](https://www.uutilsynet.no/regelverk/universell-utforming-av-apper/230)

**Technology**

- Drawing and canvas:
  - [Terra Draw](https://github.com/JamesLMilner/terra-draw)
  - [Geoman pricing](https://geoman.io/pricing)
  - [Geoman accessibility](https://geoman.io/docs/maplibre/accessibility)
  - [tldraw licence](https://tldraw.dev/community/license)
- Offline maps and tiles:
  - [MapLibre MLT](https://maplibre.org/news/2026-01-23-mlt-release/)
  - [PMTiles CLI](https://docs.protomaps.com/pmtiles/cli)
  - [maplibre-offline-pmtiles](https://github.com/makinacorpus/maplibre-offline-pmtiles)
- Sync engines and CRDTs:
  - [PowerSync FSL](https://www.powersync.com/legal/fsl)
  - [PowerSync FAQ](https://docs.powersync.com/resources/faq)
  - [Electric](https://electric-sql.com/)
  - [Electric shapes](https://electric.ax/docs/sync/guides/shapes)
  - [RxDB premium](https://rxdb.info/premium/)
  - [Automerge 3](https://automerge.org/blog/automerge-3/)
  - [Yjs offline](https://docs.yjs.dev/getting-started/allowing-offline-editing)
  - [Convex sync map](https://stack.convex.dev/a-map-of-sync)
  - [Figma multiplayer](https://www.figma.com/blog/how-figmas-multiplayer-technology-works/)
  - [Linear sync](https://linear.app/now/scaling-the-linear-sync-engine)
- Browser storage and platform support:
  - [MDN persist](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)
  - [WebKit storage](https://webkit.org/blog/14403/updates-to-storage-policy/)
  - [SQLite OPFS](https://sqlite.org/wasm/doc/tip/persistence.md)
  - [web.dev storage](https://web.dev/articles/storage-for-the-web)
  - [caniuse Background Sync](https://caniuse.com/background-sync)
  - [caniuse Web Bluetooth](https://caniuse.com/web-bluetooth)
  - [PWA on iPhone](https://pwas.app/blog/pwa-on-iphone-push-notifications-and-limits)
- Mesh, tracking and P2P:
  - [Meshtastic ATAK plugin](https://meshtastic.org/docs/software/integrations/integrations-atak-plugin/)
  - [Briar](https://www.briarproject.org/how-it-works/)
  - [CoMapeo](https://awana.digital/blog/introducing-comapeo----a-next-gen-territorial-monitoring-mapping-collaboration-tool)
  - [Traccar API](https://www.traccar.org/api-reference/)
  - [OwnTracks location modes](https://owntracks.org/booklet/features/location/)
- Field coordination tools:
  - [LearnOSM Tasking Manager](https://learnosm.org/en/coordination/tasking-manager/)
  - [tak.gov](https://tak.gov/solutions/emergency)
- Symbology: [OCHA icons 2026](https://un-ocha.github.io/humanitarian-icons-2026-BDU/)
- Repository metadata: GitHub API for the repositories listed in F.1, read 1 December 2026.

---

## Final independent quality challenge (§52)

| Question | Assessment |
|---|---|
| Has the actual assignment been answered? | Yes for Stages 1–4. Deliverables A–K are present, and no applicability assessment was performed, as instructed. |
| Has substantive new knowledge been discovered? | Partly. The strongest items are new to most civilian tools: the specific Norwegian institutional landscape (FAKS governance, person-free geometry practice), iOS platform limits, the licence traps, and the lateral mechanisms (ECDIS BAM, coverage maps, ping-and-confirm). Several UX patterns are known in the industry but have rarely been combined. |
| Professional and operational depth? | Good for SAR, humanitarian work and alerting. Weaker for police and municipal crisis-staff workflows, which were documentary only. |
| Consumer and adjacent industries? | Games, aviation, maritime, agriculture, software incidents, space ops and consumer location apps were investigated. |
| All ten domains? | Yes (E, K.1). D07 and D09 are thinnest and depend on external data. |
| Opportunities beyond the initial examples? | Yes: OP-13, OP-14, WF-15..WF-19 and the verification axes. |
| Conclusions supported? | Evidence tags are applied. Hypotheses (H1-b sync, ADV-07 everyday use) are labelled as such. |
| Criteria applied consistently? | The priority rule in J was applied to all items, including the "no change" option. |
| Counterarguments considered? | Yes: I.1 divergences and I.3. ADV-01 remains a genuine open scope question. |
| Agreeing or opposing without justification? | No commissioning-party preference was available beyond the brief. Findings that constrain scope (ADV-01, ADV-08) are reported as they are. |
| Conclusions changed merely because challenged? | No conclusions were revised under challenge in this run. |
| Unsupported precision? | No invented thresholds or effort estimates. Cited numbers (14 days, 92%, £3.1bn, 2 of 7) are source values and are not adopted as CoRe parameters. |
| Facts vs assumptions? | Tagged throughout with [V]/[I]/[A]/[H]/[J]/[U]. |
| Trade-offs overlooked? | The main residual trade-off is web reach versus native capability (H.3). It remains open. |
| Unnecessary complexity? | The verification axes and the lifecycle could become heavy. The guardrail is that they stay optional per activity template. This is untested. |
| Serve the principal objective? | Recommendations target the benchmark task, governed sharing and degraded-network trust. |
| Same conclusion with the opposite preference? | Yes for OP-03, OP-04 and OP-05, which rest on documented failures and platform facts. It is less certain for OP-02 (tone) and OP-12 (need). |

Unfinished research identified for the next stage:
- Hands-on product trials.
- Volunteer and municipal interviews.
- Licence confirmation for the OCHA 2026 icons and the Kartverket preparedness symbols.
- Drawing performance on low-end devices.
- Sámi language needs.
