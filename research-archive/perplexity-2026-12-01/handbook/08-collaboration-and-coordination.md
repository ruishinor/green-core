# Volume 08 — Collaboration, Coordination and Group Operations Manual

Research edition 2026-12-01 · evidence labels as in Volume 00 §1 · code: `reference-slice/apps/server/src/{app,auth,sync}.ts`, `packages/domain` (roles, conflict rule)

> **ELI18.** Sharing a map with neighbours sounds simple until two people change the same thing, someone leaves the group, or a newcomer needs to know what is current. Green Core builds collaboration in layers. First a shared notebook that never loses anyone's work (M2). Then a notebook that can be trusted under stress, offline and with conflicts (M3). Only then tasks, assignments and check-ins (M4). Each layer is useful on its own, so the project never depends on finishing the most complicated part.

## 1. Civilian coordination, not command

Green Core helps a community **organise itself**. It does not dispatch, command or replace emergency services [R, from the brief's "distinguish civilian capability from official authority"]. This has concrete design consequences:

| Temptation | Why not | What instead |
|---|---|---|
| "Send help to this point" button | Implies a response capability nobody guarantees | "Jeg kan hjelpe" offers on a task; the persistent note "Ring 112/110/113 ved fare" |
| Live tracking of members | Privacy risk; implies supervision; batteries | Voluntary check-ins with a chosen named area (M4) |
| Priority or severity scores invented by the app | Looks official; nobody is accountable for the number | Show official levels from MET/NVE as-is; community items have plain text |
| Automatic "affected households" counts from overlaps | A warning area is not an impact (Volume 03 S-5) | "N objekter i varselområdet", worded as geometry |

## 2. Roles

Adapted in spirit from CoMapeo's role model (MIT; read, no code copied) and HOT Tasking Manager's task lifecycle (BSD-2; read, no code copied) [O]([CoMapeo roles](https://raw.githubusercontent.com/digidem/comapeo-core/main/src/roles.js), [HOT TM statuses](https://raw.githubusercontent.com/hotosm/tasking-manager/develop/backend/models/postgis/statuses.py)).

| Capability | owner | coordinator | member | viewer | Implemented |
|---|---|---|---|---|---|
| Read items | ✓ | ✓ | ✓ | ✓ | [O] RLS + API |
| Create / edit / delete items | ✓ | ✓ | ✓ | ✗ | [O] ("viewer cannot write") |
| Invite (member, viewer) | ✓ | ✓ | ✗ | ✗ | [O] RLS `inv_all` |
| Invite coordinator | ✓ | ✓ (M2 rule: owner only, to tighten) | ✗ | ✗ | Partly: RLS currently lets coordinators invite coordinators [O]. Tighten in WP-2.3 [R] |
| Change roles, remove members | ✓ | ✗ | ✗ | ✗ | **Not built** (WP-2.3) |
| Set verification (confirmed/disputed/retracted) | ✓ | ✓ | ✗ | ✗ | **Not enforced**: any writer can set it today [O]. Enforce per field on the server (WP-2.3) |
| Resolve conflicts | ✓ | ✓ | own only | ✗ | Not built (WP-2.5) |
| Delete workspace, export everything | ✓ | ✗ | ✗ | ✗ | Not built (WP-2.8) |

**Rule [R]:** every permission is checked in the API **and** in PostgreSQL RLS. Field-level rules such as "only coordinators set `verification`" live in `sync.ts`, with a test per rule, because RLS works per row, not per JSON key.

## 3. Invitations and onboarding

Current flow [O]: an owner or coordinator calls `POST /api/workspaces/:ws/invitations` with an email and role. The invitee signs up with that email; the `user.create.before` hook calls `gc_has_invitation(email)` and refuses the account if there is no pending, unexpired invitation. The `after` hook converts invitations into memberships. A bootstrap owner email (env `GC_BOOTSTRAP_OWNER_EMAIL`) may sign up without an invitation. Tested: uninvited sign-up refused, invited user gets the invited role, unauthenticated requests rejected [O].

**Security finding F-S1 (code review, not exploited in a test) [I]:** sign-up does not verify that the person controls the email address, and invitations are matched by email alone. Anyone who learns that `kari@example.org` was invited can sign up as that address first and receive Kari's role. **Fix before any real invitation is sent (WP-2.2)** [R]:

1. Generate a random 128-bit invitation token, store only its hash, and send it in the invitation link. Sign-up must present the token; email matching becomes a secondary check.
2. Turn on email verification in better-auth (requires an SMTP provider, which is an open question [U]).
3. After bootstrapping, remove `GC_BOOTSTRAP_OWNER_EMAIL` from the environment. Until the owner has signed up, anyone who knows that address can claim it.
4. Add tests: sign-up with the right email but no token → refused; expired token → refused; token reuse → refused.

**Finding F-S2 (code reading) [O]:** if the invited email already has an account, `POST …/invitations` inserts the membership **immediately**, with no acceptance step. Being added to a group without consent is a privacy and trust problem: the person's name becomes visible to strangers. Fix in WP-2.2 [R]: an existing user sees "Du er invitert til «Nitelva flom» av Anna – Godta / Avslå", and a membership exists only after "Godta".

Invitation delivery (M2): the owner copies a link and sends it through a channel the community already uses (SMS, Signal, email). This avoids running email for the pilot. It is acceptable only once tokens exist, because the token is what makes the link the credential [J].

## 4. Shared editing semantics (what people experience)

| Situation | Behaviour | Status |
|---|---|---|
| Anna changes the title, Bjørn changes the colour, at the same time | Both changes are kept; no message | [O] tested |
| Both change the title | First to reach the server wins. The other sees "Anna endret tittelen mens du var frakoblet" with both values and chooses | Recorded [O]; UI WP-2.5 |
| Bjørn deletes while Anna edits | Delete based on an old version becomes a conflict; the item is not silently removed | [O] tested |
| Anna edits the same field five times offline | Applied in order; no conflict with herself | [O] tested |
| Geometry edited by two people | Treated like any field: conflict, choose one. No geometric merge of vertices [J]: merging polygons automatically produces shapes nobody drew |

**Why not CRDTs (ADR-008 summary).** Libraries such as Yjs (13.6.33) and Automerge (3.5.0) merge everything automatically [O versions]. For a coordination tool, a *visible* conflict on a safety-relevant field ("Vei stengt" vs "Vei åpen") is better than an automatic merge nobody noticed [J]. CRDTs remain a good fit for the **free-text note body** if real-time co-writing is ever wanted (M5, conditional).

## 5. Coordination features (M4 design, not built)

### 5.1 Tasks

A task is an item with `kind: "task"` and `workStatus` [O schema]. Lifecycle (simplified from HOT TM in spirit):

```
open ──"Jeg tar den"──▶ in_progress (assignee = me) ──"Ferdig"──▶ done
  ▲                          │ "Gi fra meg"                          │ coordinator "Gjenåpne"
  └──────────────────────────┴───────────────────────────────────────┘
any state ──coordinator "Avlys"──▶ cancelled
```

- Assignment needs an `assignee` field (not in the schema yet; add it in WP-4.1 as an optional field, a non-breaking change, Volume 06 §5).
- Two people pressing "Jeg tar den" offline is an ordinary conflict on `assignee`. The second sees "Allerede tatt av Anna".
- Tasks can link to the observation or area they concern (`links: [{ itemId, relation: "about" }]`; WP-4.1).

### 5.2 Check-ins

"Jeg er OK" / "Jeg trenger hjelp" / "Ikke hjemme", optionally with a chosen named area, never a GPS fix by default (Volume 06 §2, G.3). Check-ins expire after 24 hours (`validUntil`) [R]. Who can see them: workspace members only. Coordinators see a summary ("12 av 30 har sjekket inn"). Consider letting each member hide their check-in from viewers [J].

### 5.3 Coordinator board

A list grouped by task status and by area, with filters by freshness ("endret siste 2 timer"). Built from the same local data, so it works offline. Read-only on phones by default to avoid accidental mass edits [J].

### 5.4 Exercises

Workspace `kind: "exercise"` exists [O]. Exercises get a banner "ØVELSE" on every screen and in every export, and are excluded from any future official-facing export [R]. They are retained for 30 days after the exercise (Volume 06 §6).

## 6. Group-operations guidance for pilots (non-software)

The software is only part of coordination. For the M2 pilot, agree on these in writing with the community [R]:

1. Who is the owner, who are the coordinators, and who replaces them when they are away.
2. What the workspace is **for** ("flomberedskap langs Nitelva"), and what does not belong there (personal data about vulnerable neighbours, rumours).
3. How information is confirmed before it is marked "bekreftet".
4. That Green Core is not an emergency channel, and how members reach 112/110/113 and the municipality.
5. When to archive old items.

Volume 10 §2 explains why point 2 matters legally as well as practically.
