# Closed-community pilot: privacy and participant agreement draft

Status: **draft for owner review; not a published notice, legal assessment or permission to enrol participants.** WP-2.7–2.9 and M2. The reference server rejects production startup. The personal workspace does not establish a shared service.

## Account access reference contract

GET /api/account/access returns version 1 of a limited account-and-current-memberships snapshot for the authenticated session: account identifier, display name, email, email verification flag, current workspace identifiers and roles. No caller-selected account, credential hashes, tokens, invitation lists, other members, shared content or operation history. Optional expected account header rejects a mismatch. Private responses use HTTP no-store. Removal of membership changes subsequent membership reads; it does not erase authored history or previously copied data. This endpoint is not a complete access request, data portability export, proof of identity, erasure or pilot authorization. No automatic export or external transfer is added.

## Proposed participant-facing notice

Green Core is intended to help a small invited civilian group organise geographic information and activities. It is not an official emergency service, dispatch system or reliable substitute for contacting the relevant authorities.

If a shared pilot is authorised, your account and role, contributions, times and relevant change history may be stored to operate the workspace and resolve conflicting changes. Other authorised members can see shared content according to their permissions. Keep personal notes private unless you intentionally share them. Do not enter medical details, identity documents, sensitive information about other people or continuous location histories. Shared notes and map objects can reveal locations even without a name.

Offline copies may remain on your device after losing access. Exports may remain outside Green Core. Removing membership prevents further authorised server access but does not retract copies already made or necessarily remove records that other participants need. The pilot must explain exactly how these limits are managed before enrolment.

You should have a clear way to ask for a copy or correction of your account information, request deletion, report a privacy issue and leave the pilot. The approved contact, responsible organisation, handling procedure, data uses, storage locations, retention periods and any necessary disclosures must be supplied before this notice is used.

## Proposed participation terms

- Invitations only; named accountable pilot operator and clearly explained roles.
- Use synthetic exercises until identity, hosting, restoration, access boundaries and privacy gates are satisfied. No sensitive person registries or real emergency dispatch.
- Treat external warnings and maps as contextual information, not a confirmed impact or safety guarantee.
- Share only necessary information; ask before sharing another person's details; avoid external redistribution of workspace records.
- Report access mistakes, lost devices, wrong assignments and inaccurate information promptly through an approved channel.
- Participation and departure must be explained without assuming consent is the lawful basis for every processing purpose.
- Separate access removal, local erasure, account deletion, shared record disposition, backup expiry and downloaded copies. Do not promise remote recall.
- Define exercise end, feedback, support, incident escalation and shutdown procedures before enrolment.

## Operator approval and acceptance checklist

| Decision or evidence | Disposition |
| --- | --- |
| Responsible controller/operator, contact, purposes and lawful basis for each data use | Owner/legal review outstanding |
| Actual hosting region, processors, sub-processors, transfers, logs and backup access | No qualified host |
| Identity verification and recovery, invitation expiry, revocation and device logout | Reference only |
| Data inventory including items, operations, conflicts, accounts, invitations, memberships, browser stores, logs, exports and backups | Inventory must be verified against deployed revision |
| Retention by category and justified exceptions, deletion schedule and restore handling | Communication: owner decision 5 December 2026 (messages, closed welfare checks and closed check-ins 30 days; resolved or cancelled help 90; finished timed work 7; receipts 30; logs 14 days without message content; open help and check-ins never deleted), implemented by `gc_comm_purge` ([GC-ADR-005](../04-decisions/GC-ADR-005.md#owner-decisions)). Map items, operations, accounts, exports and backups: no duration selected; do not implement destructive expiry by assumption |
| Account access, correction, export and erasure workflow, requester verification and documented exception handling | Limited account snapshot candidate; full workflow outstanding |
| Shared export authority and participant disclosure; separate backup format and restoration rehearsal | Outstanding |
| Incident response, contact, notification and escalation | Owner approval and rehearsal outstanding |
| Participant-facing Norwegian and English notice, agreement version and communication of material changes | Draft only |
| M1 exit, real-device shared exercise, source qualification, pilot operator acceptance | Outstanding |

No actual member data may enter the development repository, CI, agent context or test fixtures. Record approved policy and evidence in canonical project documentation; do not mistake this draft for an accepted governance decision. See [release policy](release-policy.md), [product roadmap](../10-roadmap/product-milestones.md) and [qualification register](../08-assurance/qualification-register.md).
