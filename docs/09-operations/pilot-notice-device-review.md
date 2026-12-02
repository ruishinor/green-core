# Pilot notice on the device

WP-2.9 / M2. Owner direction on 2 December 2026: make the privacy notice and participation draft available for in-device review in common conversational language.

Settings offers a read-only draft in Norwegian Bokmål and English, with the main points in expandable sections. This is a review surface, not a published privacy notice, consent request, participant registration or pilot launch. The language selector only changes this draft. The component does not write local acceptance state, call an account API, or change the personal workspace.

The participant-facing copy is in `reference-slice/apps/web/src/PilotNotice.tsx`. Its wording distinguishes the current personal workspace from the planned shared pilot, describes limits on downloaded copies, and explains what must be settled before the pilot opens. The operator must approve the actual responsible party, contact, purposes, lawful basis, processors, data locations, retention, rights handling and agreement version before enrolment. Reconcile with the governance candidate PR #106; the in-device draft does not settle those decisions.

Device review: open Settings, expand the draft, review each section in both languages, change appearance if useful, close and reopen Settings, and check that normal map and list work remain usable. Verify narrow screens, native keyboard and assistive technology on actual phones. No recording of acceptance or participant data. See [release policy](release-policy.md) and [roadmap](../10-roadmap/product-milestones.md).
