# Welfare checks and check-ins

Supplementary research. Engineering instructions are consolidated in the [handbook](handbook.md).

## 1. Smallest coherent capability

An **immediate check** asks named people a predefined question. A **scheduled check-in** is an arrangement with a deadline that a person knowingly accepts. A **help request** is deliberate coordination requiring attention and an explicit response. All use the same private audience and inbox, with separate lifecycle and response rules.

Immediate checks have the best initial value. They test recipient selection, consent to the channel, response privacy and one-tap interaction with little configuration. A one-time expected return or arrival is the most useful **second experiment** because it exercises real deadlines and supports a concrete activity. General recurring schedules, interval monitoring and missed-contact escalation introduce materially more consent and attention costs. Start with two presets on one model and let user evidence determine the next addition.

| Need | Interaction and result | Intervention |
| --- | --- | --- |
| Ask now | Pick people, choose **Går det bra?**, **Kan du sjekke inn?**, **Har du kommet fram?** or **Trenger du hjelp?**, and send. | One short two-step composition when no audience has been chosen. Confirm the named recipients once. |
| Reply immediately | Show one primary answer for context and alternatives **Jeg er forsinket**, **Kontakt meg**, **Jeg trenger hjelp**. An arrival prompt primary is **Jeg er framme**. | One tap once the card is open. Opening never submits a response. Show the last submitted answer and time. |
| Need help during a check | Record an explicit reply to the existing audience. Offer a prefilled **Be om hjelp** composer with the original requester suggested where authorised. | Permit changing recipients and optional context. Confirm separately before notifying. |
| Send more context | A structured short reply and explicit follow-up are sufficient to test. A member can send a scoped message separately. | Consider optional text after user tests and privacy review. An ETA is best captured by **Flytt frist** on accepted appointments. Keep one-shot location separately confirmed and off by default. |
| Group accountability | The sender sees each selected responder and outstanding names. Each respondent sees their own answer. | Follow up with one person. No group-wide roster exposure through answers, delivery state or lock-screen notification. |

Custom templates default to a named preset plus a display label. Do not add a custom prompt builder or reactive state machine authoring UI until the set of repeated real workflows merits it. Templates may configure duration, default grace, the suggested response and activity linkage. Recipient selections are chosen when using the template. A template's own storage confers no continuing access rights.

## 2. Proactive arrangements and activity links

| Context | Fit | Suggested start and end |
| --- | --- | --- |
| Outdoor route, independent trip, activity departure/return | High plausibility for a return-by time and defined fallback. Phone or satellite plan may be preferable off grid. | Participant accepts before departure. Use a selected label or an explicit point. Complete with response, cancel when plans change, extend deliberately. |
| Journey or planned arrival | High fit for a one-time arrival confirmation. | Confirm on arrival or adjust deadline. No geofence requirement. A position widget is optional and deliberately invoked. |
| Volunteer assignment, event or temporary group | Useful for directed welfare requests and time-bounded participation. Group response visibility limited to requester/coordinator only if explicitly selected. | Invite by current roster, start only on declared participation and expire after exercise. Keep attendance and assistance separate. |
| Household arrangement | Immediate checks and consensual single deadlines fit. | A participant can opt out. No persistent inferred presence, third-party sharing or indefinite default reminders. |
| Independent working | Bounded self-arranged contact can help a consenting person. | Professional employment, lone-worker obligations and staffed monitoring require their own qualified system. The evidence here does not establish suitability for that role. |

Use an existing task/route/activity context only when both scopes permit the projection, or create one explicitly shared **snapshot** of the title/date/optional point. Avoid creating an app-specific copy of route geometry for welfare by default. Give the participant a clear end when the activity ends. Use event end to suggest a deadline, with individual consent to its activation. On activity deletion remove or hide the context and offer cancel if needed. Never auto-cancel a still-relevant accepted plan silently. An extension, task edit or device clock change cannot expand the audience.

For self-arranged reminders the user is the participant. The product can show an upcoming card on that device once it is open. Reliable closed-browser scheduling would need a platform facility or server notification. A cross-user arrangement uses a server authority with a subject opt-in and a separate contact opt-in for overdue notification. An invited watcher may learn only consent-relevant meaning and deadline. Any view of the answer requires agreement and current authority.

## 3. Lifecycle and timing

```mermaid
stateDiagram-v2
    [*] --> Proposed
    Proposed --> Scheduled: Participant agrees
    Proposed --> Expired: Invite lapses
    Scheduled --> Due: Deadline arrives
    Due --> Overdue: Grace ends
    Scheduled --> Responded: Early response
    Due --> Responded: Response received
    Overdue --> Responded: Response before close
    Overdue --> Expired: Late window ends
    Overdue --> Scheduled: New deadline agreed
    Scheduled --> Cancelled: Cancel or withdraw
    Due --> Cancelled: Cancel or withdraw
```

Cancellation also applies to proposals and overdue checks. A failing delivery attempt is metadata, so `Reminder sent` does not become the arrangement state. Expiry and consent withdrawal cut off future reminders. A response at the same instant as a due job follows the order the server commits. A queued event is rechecked at the point of sending. If a generic cue was already presented, opening it fetches the latest status.

**Suggested defaults for research:** one deadline, `Europe/Oslo` for the Oslo fixture, a 15-minute grace preset, a limited late response window, an optional prospectively consented contact nudge and a separate manual follow-up action. These are fixture/design parameters. M2 policy should decide retention and test actual usage before choosing defaults for real groups.

| Technical condition | User-facing consequence |
| --- | --- |
| Proposal pending | **Venter på svar** for the organiser. Participant can accept or decline. No active reminders. |
| Scheduled / due | **Avtalt** with time, then **Tid for innsjekk** and one primary response. Show the time zone when travel makes the display ambiguous. |
| Overdue with no accepted response | **Ikke svart ennå**, timestamp and **Følg opp** for authorised people. Potential reasons include delay, unavailability, missing confirmation or network loss. |
| Response waiting on network | The responder sees **Fikk ikke svar. Prøv igjen.** after an uncertain attempt. Others still see their server view. |
| Response accepted after grace | Show the answer and response time. Suppress queued missing-response notices where possible. No danger or outcome inference. |
| Expired | Stop automated work. Retain only a permitted recent history window. A further check starts with a fresh decision. |

Store a UTC instant, local date/time, IANA zone, and chosen offset/version for one-time agreements. For a DST gap ask the participant to pick a real local time. On a fall-back overlap offer both offset-labelled options. On travel preserve the agreed instant and original zone, optionally display current zone as secondary. Require explicit reschedule for a different instant. Define grace as elapsed minutes after the instant. Extend by replacing the active schedule revision. Expire the old jobs before handing off any notification. The supplied tests cover Oslo spring and autumn cases using round-trip validation.

If recurrence is justified later, distinguish a **calendar rule** (weekdays at 18:00 in Europe/Oslo) from **elapsed interval** (4 h after start). Define skipped or duplicated local times, count/end date, exception and pause, no catch-up barrage, single occurrence ID, restart horizon and exit. RFC 5545 is a reference for recurrence semantics, with no initial need to support arbitrary imported rules. Apply rules server-side with timezone-version review. A scheduled shared check is unsuitable as a sole fallback if both phone and service can become unreachable.

## 4. Follow-up policy

1. Write the agreed first-stage due job in the same transaction as acceptance. Display the deadline in the inbox even if no worker is running. Local reminders may help while open.
2. Let the participant postpone or reply via the normal screen. If no response has been accepted by grace, display overdue to the allowed organiser or accepted contacts. Prefer a person initiating the call or message.
3. In the synthetic automated branch require agreement from the subject and the watcher. A single late nudge contains no response, identity or location on a lock screen. Show the arrangement and allowed actions after reauthentication. Omit the alert if the reason is obsolete, if the worker wakes after the useful window, or if membership, consent or schedule revision changed.
4. Compare usefulness with manual follow-up in a mixed-context exercise. Measure how often normal delay or connectivity sounds like risk, how many contact pings are stale, how promptly someone reacts, and whether the participant extended or handled it alone. Retain automatic notification only if it adds real value and is bounded by understandable rules.

Provider failure is a known transport observation. Unknown receipt and device silence do not establish availability or wellbeing. If conditions warrant, a person can start a help request, use a phone/SMS, or follow their previously agreed emergency channels. No automated emergency-service notifications, looping changes of responder, dispatch assumption or automatic position transmission.

## 5. Professional and consumer transfer

| Reference and evidence quality | Transfer to this design | Limit |
| --- | --- | --- |
| Apple Check In in Messages. Apple user guide and privacy support describe arrival and timer arrangements, time adjustment and specified data bundles. | Person chooses destination/timer and contact. Reveal a narrowly scoped plan and make a current response easy. | Apple ecosystem and permission dependencies. Lab does not use Apple identity, route/background monitoring or its disclosure model. |
| Google Pixel Personal Safety. Google support describes 15 min–8 h initial Safety Check, contact choice, add time/stop, a response window, and conditional Emergency Sharing. | Show deadline, make extension and stop accessible, choose contacts explicitly. | Own OS services and location behavior. Green Core does not start tracking on a timeout. |
| Garmin inReach and Messenger. Support describes predefined Check-In messages and configured recipients, subject to model/channel/subscription. | Keep repeat actions short, use compatible external plans for off-grid context. | Satellite hardware is distinct. Subscription and reception apply. No scheduled integration is inferred from presets. |
| StaySafe. Vendor help describes sessions, timers/check-in frequency, missed-session events and session monitoring. Peoplesafe support documents check-in timers and operator handling. Blackline docs explain signed-in device check-ins and missed events. | A plan has a bounded session, explicit stop, response grace and known owner. Exercise the end of the assignment as carefully as the start. | Vendor descriptions show behavior, not independent outcome evidence. Their staffed response and employment duties cannot be inherited by interface design. |
| Norwegian Red Cross CIM and D4H. Operator training material, feature docs for roster and availability. | Preconfigured audience and compact individual response roundup. Run rehearsal, operator ownership and agreed follow-up. | Qualification and authorised audiences differ. Access to roster is not access to someone’s answer. |
| PagerDuty. Incident documentation separates acknowledged and resolved with on-call escalation policy. | Keep seeing, offering and closing distinct and check timing in a scenario. | A consenting contact is not an on-call rotation or monitored responder. |

The [sources](sources.md#operational-benchmarks) record linked product evidence and retrieval limits. These comparisons support tested patterns, not adoption of professional or closed-source components.

## 6. Privacy and foreseeable misuse

| Risk | Control and verification |
| --- | --- |
| Coercion or repetitive checking | Opt-in to an arrangement and to any overdue channel, block new requests, define the behavior of existing arrangements on block, offer simple withdrawal, rate and volume limits, no indefinite recurrence. Review real-participant terms and facilitation. |
| Silent audience expansion | Store immutable audience plus membership generation. Group additions, rejoin or role promotion do not grant existing history. Changes to watcher or intended audience require fresh agreement. |
| Locked screen and metadata | Generic neutral notification. Avoid names, query parameters carrying records, health/position and activity details. Authorise fetch after open and clear account-specific browser state on switch. |
| Over-collection | No continuous location. Avoid free-text health fields. A one-shot position, if approved, has an explicit preview, accuracy/time and short retention. Trips, at-home inferences and response histories can still be sensitive. |
| Removal and account data | Recheck storage, retrieval, sync, replay and notification. Offer a rights process and evaluate the impact of retained copies. Revocation cannot undo screenshots, native SMS or already seen notifications. |
| Employment and household power imbalance | Use voluntary activity coordination with clear purpose and training. Do not assume consent is a GDPR legal basis in an employment relationship or that household context exempts the operator. Establish operator, purposes, processing basis, security and DPIA applicability on the actual design. |

See [verification](verification.md) for recipient, organiser and contact cases and the [handbook](handbook.md) for schemas, job rules, user flows and the isolated browser lab.
