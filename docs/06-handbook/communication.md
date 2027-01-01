# Messages, help and check-ins — ELI18 implementation handbook

The one handbook for Green Core's communication feature. It replaces, for implementation purposes, the research handbooks in [research/messaging-alarms-2026-12-04](../../research/messaging-alarms-2026-12-04/README.md), which stay as history. Decisions: [GC-ADR-005](../04-decisions/GC-ADR-005.md). Audit dispositions: [communication audit record](../08-assurance/communication-audit-2026-12-04.md).

Read this as a developer who knows some JavaScript and SQL but has not built a messaging system. Each section names the real file and function, says why it is built that way, and shows how to see it work.

## 0. What exists

| Capability | State | Where it is proven |
| --- | --- | --- |
| Messages to chosen people, with Important | Built, tested | `tests/comm.test.ts` "selective messaging", browser journey |
| Help request with offer, choice of helper, withdraw, resolve, cancel | Built, tested | `tests/comm.test.ts` "assistance", browser journey |
| Immediate welfare questions with question-specific answers | Built, tested | "immediate welfare checks", browser journey |
| Agreed one-time check-in: invite, accept, deadline, grace, move, missing answer, follow-up, completion, expiry | Built, tested | "agreed check-ins", browser journey |
| Durable timed work (reminders, missed-answer notice, closing) | Built, tested on PostgreSQL | jobs tests in `tests/comm.test.ts` |
| Web Push without content | Server and service worker built; delivery tested against a local fake push service | "Web Push" tests. **Not tested on a real phone.** |
| Sound and screen-reader announcement while the app is open | Built | Manual check only |
| Place: a map record's point or the device position, on request | Built | Browser journey (record context), manual for geolocation |
| Call / SMS / e-mail links on private contacts | Built, unit-tested | `tests/contact-actions.test.ts` |
| Groups people join by choice: create with a name and icon, invite, accept or decline, see members' names, leave, owner removes and deletes | Built, tested | `tests/groups.test.ts`, browser journey "groups people join by choice…" |
| Attention across groups (badge, other groups with something waiting), with unread ordinary messages counted apart from what needs an answer | Built, tested | "attention across groups", "counts an ordinary unread message…", browser journey |
| Drafts kept while the panel is closed; × in a changed form asks before discarding | Built, tested | browser journey |
| Settings → Grupper as a compact list; each group opens its own page | Built, tested | browser journey "groups people join by choice…" |
| Synthetic qualification host (Docker Compose: PostGIS, API with worker, Caddy) | Built; rehearsed locally over HTTP | [synthetic qualification host](../09-operations/synthetic-qualification-host.md) |
| Server switch `GC_COMM` (off / synthetic) | Built, tested | `tests/groups.test.ts` "keeps every communication route closed…" and config checks |
| Retention purge with the owner's accepted periods | Built, tested | "retention" in `tests/comm.test.ts` |
| Sharing map content as a copy with a full preview, per-copy outcome and safe retry; the group's map with planning fields, conflicts chosen per field, freshness, membership generation | Built, tested | `tests/share-to-group.test.ts`, `tests/server.test.ts` (A20, A21), browser journeys in `e2e-comm/shared-map.spec.ts` |
| Real participants, production server, recurring check-ins, account deletion, copying a group's item back to Mitt kart | **Not done** | GC-ADR-005 release conditions; A27 |

## 1. Run it on your machine

You need Node 24.11 or newer, PostgreSQL 16+ with PostGIS on `localhost:5432`, and the repository checked out. Use a throwaway database; the test setup deletes `greencore_test`.

```sh
cd reference-slice
npm ci --ignore-scripts
# once, as a PostgreSQL superuser: roles gc_owner and gc_app, database and extensions
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore_test -f scripts/dev-db-setup.sql
export GC_TEST_ADMIN_URL=postgres://postgres:<your-local-password>@127.0.0.1:5432/postgres GC_ALLOW_TEST_DB_RESET=1
npx vitest run tests/comm.test.ts tests/groups.test.ts tests/comm-domain.test.ts tests/comm-client.test.ts
npx playwright test -c playwright.comm.config.ts                                         # up to 3 browsers, synthetic accounts
```

**Expected:** all vitest tests pass; the browser run prints `12 passed` (three journeys × desktop and phone, each in Chromium and WebKit). Where WebKit is not installed, `--project=desktop-chromium --project=mobile-chromium` runs the 6 Chromium ones; CI installs both. WebKit in Playwright is Safari's engine on Linux, not an iPhone: it does not show iOS keyboards, date pickers or push. Add `GC_COMM_SHOTS=/some/folder` to write light and dark screenshots of every step. The browser config starts the API on port 8787 (it recreates `greencore_test` first), builds the web app with `VITE_COMM=1`, and serves it on 4173 with `/api` forwarded to the API, so the app and API share one origin and one session cookie.

To click through it yourself:

```sh
GC_COMM=synthetic node scripts/comm-e2e-server.ts &     # API on 8787, fresh database; bootstrap owner anna@example.test
VITE_COMM=1 GC_API_PROXY=http://127.0.0.1:8787 npm run dev -w @gc/web   # app on 5173
```

Without `GC_COMM=synthetic` the server answers 404 on every messages route and the envelope never appears. Sign up `anna@example.test` with the API (see the requests at the top of `e2e-comm/journeys.spec.ts`), then open the app, sign in from the envelope or Settings → Konto, and create a group in Settings → Grupper. Use only addresses at `example.test` (or another domain in `GC_COMM_SYNTHETIC_DOMAINS`); others are refused. To try push, also set `GC_VAPID_PUBLIC_KEY`, `GC_VAPID_PRIVATE_KEY` and `GC_VAPID_SUBJECT` (generate a pair with `node -e "import('./apps/server/src/webpush.ts').then(m=>console.log(m.generateVapidKeys()))"` and keep it out of git); browsers only allow push on HTTPS or `localhost`.

## 2. Map of the code

| File | What it owns |
| --- | --- |
| `packages/domain/src/comm.ts` | The contract both sides share: command shapes (`CommCommand`, zod), questions and answers (`ANSWERS`), limits (`LIMITS`), result and view shapes, and time-zone helpers (`zonedInstants`, `zonedLabel`, `parseZoned`). |
| `apps/server/migrations/007_communication.sql` | Tables, generations, row-level security, the narrow `security definer` functions for jobs, push and revision bumps, and the retention purge `gc_comm_purge`. |
| `apps/server/migrations/008_group_membership.sql` | Group icon, declined invitations, and `gc_my_invitations`, `gc_answer_invitation`, `gc_leave_workspace`, `gc_delete_workspace`. |
| `apps/server/src/config.ts` | `commConfig` (`GC_COMM`, reserved test domains, retention), `vapidConfig` (key checks). |
| `apps/server/src/comm.ts` | `applyCommand` (one transaction per command), the state rules in `createRecord` and `change`, and the read side `inbox`/`one`/`project`/`directory`/`attention`. |
| `apps/server/src/comm-worker.ts` | The worker loop: `runDueJobs`, `deliverPushes` and `purge`. Started from `main.ts`, only when `GC_COMM` is not `off`. |
| `apps/server/src/webpush.ts` | VAPID signing, the push POST, and the endpoint allowlist. |
| `apps/server/src/app.ts` | HTTP routes under `/api/workspaces/:ws/comm`, `/api/comm`, `/api/push`, groups (`/api/workspaces/:ws/people`, `…/membership`, `/api/invitations`) and `commGate`. |
| `apps/web/src/comm-client.ts` | Sign-in, fetches, the pending-command store (`submit`, `retry`), groups and invitations, push subscription and key renewal. |
| `apps/web/src/comm-account.ts` | One shared store for the account: session, server status, groups, invitations, attention, and the epoch that makes late answers harmless (§7a). Polls every 15 s. |
| `apps/web/src/CommPanel.tsx` | The envelope button and badge, panel, overview rows, forms and cards. |
| `apps/web/src/AccountSettings.tsx` | Settings → Konto, Grupper, Varsler. |
| `apps/web/src/comm-icons.tsx` | The panel's icons, drawn as inline SVG. |
| `apps/web/src/comm-i18n.ts` | Norwegian and English words. |
| `apps/web/src/sw.ts` (end) | `push` and `notificationclick` handlers. |
| `apps/web/src/contact-actions.ts` | `tel:`/`sms:`/`mailto:` links for private contacts. |

## 3. Who can see what: the data model

Think of a record as an envelope with a list of names on it. Membership of the workspace lets you *address* people; only being on the envelope lets you *read* it.

```mermaid
erDiagram
  comm_records ||--o{ comm_parties : "names"
  comm_records ||--o{ comm_events : "history"
  comm_records ||--o{ comm_jobs : "timed work"
  memberships ||--o{ comm_parties : "generation must match"
```

- `comm_records` — one row per message, help request, check or agreement. `audience` is the reviewed list of ids, frozen at sending.
- `comm_parties` — one row per named person: their role (`recipient`, `subject` = the person checking in, `watcher` = a contact), consent (`invited`, `accepted`, …), when they saw it, their latest answer, and their help offer.
- `comm_events` — who did what and when (never the message text). Used for "missed" and for future history views.
- `comm_receipts` — the result of every command, so a retry gets the same answer.
- `comm_jobs` — timed work, see §6.

**Row-level security (RLS)** is PostgreSQL filtering rows for you, using the account the server put in `app.user_id` for this transaction (`asUser` in `db.ts`). Even a query that forgets a `WHERE` cannot return someone else's record. The rule lives in one function:

```sql
gc_comm_role(ws, record)  -- 'sender' | 'recipient' | 'subject' | 'watcher' | 'invited' | null
```

It returns `sender` if you created it *in your current membership*, your party role if your party row has your *current generation*, `invited` for a contact who has not answered while the agreement is open, and `null` otherwise. Policies then say: you can read a record if your role is not null; you can read other people's party rows (their answers) only as sender, subject or accepted watcher. So an invited contact sees the invitation but not the answer — that rule is in the database, not just in the JSON.

**Why generations?** Removing a member deletes their membership row; adding them again creates a new one with a new `generation` from a sequence. A party row stores the generation it was written for. Old records therefore stay hidden from the new membership, and a send composed before someone left and rejoined is refused with `audience_changed` (§4).

Try it as the application role (the test "is filtered by the database itself" does this):

```sql
begin; select set_config('app.user_id', '<kim id>', true);
select id from comm_records;            -- only Kim's records
select * from comm_jobs;                -- ERROR: permission denied (jobs are worker-only)
rollback;
```

Things that bypass RLS are deliberately few and are `security definer` functions with a fixed `search_path`: `gc_member_generation`, `gc_comm_role`, `gc_comm_touch` (revision bump after declining), the worker functions, `gc_push_claim_endpoint` and `gc_comm_push_summary`. Each re-checks what it needs.

## 3a. Groups: who is in them and who sees what

A group is a server workspace of kind `shared` with a name and an icon. Nothing new was invented for it: the same membership table, the same generations, the same lock. What changed on 5 December (GC-ADR-005 A1–A2) is *how people get in*.

```mermaid
stateDiagram-v2
  [*] --> Invited: owner or coordinator invites an e-mail address
  Invited --> Member: Godta (existing account) / signing up with that address
  Invited --> Declined: Avslå
  Declined --> Invited: invited again
  Member --> [*]: Forlat gruppen / owner removes / owner deletes the group
```

- An invitation is a row in `invitations`. `gc_my_invitations()` shows the signed-in account the invitations addressed to its own e-mail: group name, icon, who invited, expiry. Nothing else about the group until the person joins.
- `gc_answer_invitation(id, accept)` takes the workspace lock, re-reads the invitation, and either adds the membership (with a fresh generation) or marks it declined. Someone else's invitation id answers 404.
- Signing up with an invited address still joins straight away: the invitation is the reason the account exists.
- The owner cannot leave (they would leave a group with nobody to manage it); they hand the group to a coordinator first, or delete the group, which deletes its messages for everyone, behind a confirmation dialog.
- **Handing the group over** (GC-ADR-005 A34). In the group's page the owner picks "Gjør til eier" in a coordinator's role menu and confirms "Gi Hytta til Ida?" ("Ida må godta først. Da blir du koordinator."). Ida sees "Anna vil gi deg gruppen" in Settings → Grupper with Godta / Avslå. On Godta, one locked transaction makes Ida the owner and Anna a coordinator (`gc_answer_ownership`, migration `010_ownership_and_deletion.sql`); if Anna is no longer the owner or Ida no longer a coordinator by then, nothing changes and the offer is gone. The answer names the offer Ida saw (A42, migration `011`): if Anna withdrew it or made it again meanwhile, Ida's Godta or Avslå changes nothing and she is told "Tilbudet gjelder ikke lenger."; a newer offer stays waiting. The owner can "Trekk tilbake" while it waits; this only withdraws the offer that was shown. If a different device replaced or renewed it, the new offer stays and the old screen reports "Tilbudet gjelder ikke lenger." (A42). There is always exactly one owner. Anna can then leave the group or delete her account.
- **Roles** (GC-ADR-005 A31). In Settings → Grupper → the group, the owner has a "Rolle for …" choice beside each other member: Koordinator, Medlem or Bare lesing (`PATCH /api/workspaces/:ws/members/:id`, owner only, audited). It takes effect at once on the server; the member's open map follows at the next poll (A21). The generation does not change, so nothing the member could read before is hidden.
- **Deleting one's own account** (A30, A33). Settings → Konto → Slett konto opens an inline confirmation, centred, that says what happens line by line ("Du logges ut på alle enheter og går ut av gruppene dine." / "Det du har delt, blir i gruppene. Mitt kart beholdes."), with "Hva blir ikke slettet?" for what stays (Mitt kart on the person's devices, downloaded files, devices that are offline), and asks for the password. First it lists what stands in the way: each group the person owns ("Du eier Hytta ›", opening that group's page to hand it over or delete it) and their active help and check-ins by group ("1 aktiv forespørsel om hjelp · Polaris ›", "2 avtalte innsjekker · Familie ›"), with "Avslutt avtalene før du sletter kontoen." and Avbryt / Se aktive avtaler. A row opens that group in Meldinger. Active means: a help request, welfare check or check-in the person started; help they agreed to give; and a check-in someone else set up for them that they accepted (GC-PROD-06). Being told about something, or watching a check-in, does not count. When ending them one by one is impractical, "Avslutt dem sammen med kontoen" ends them with the account: each closes as "Avsluttet: kontoen er slettet" (outcome `account_deleted`, never "løst" or "avlyst"), help the person offered is withdrawn and the other person's request stays open, and the others get a notice — "men kanskje ikke med en gang", so the copy suggests telling them directly if it is urgent. That choice covers the list the person saw (A39): if something was added or changed before they pressed "Avslutt og slett konto", nothing ends, the new list shows with "Avtalene er endret siden du så dem. Se over før du sletter.", and they choose again. A deletion that is refused changes nothing at all (A40). With any deletion, an offer of help not yet taken up is withdrawn and a check-in proposed to the person and never answered is closed, with a notice to the person waiting (A41). Owning a group still blocks deletion. The server (`gc_delete_account()`, migrations `009`, `010`) then removes push subscriptions, ownership offers, memberships, sessions, the account and its personal server workspaces, and expires invitations to its address; what the person added to a group's map and the group's records stay with the group. The browser then forgets the account's group copies, drafts and remembered groups.
- **Other browsers of the deleted account** (A38, GC-PROD-07). A phone or laptop that was signed in elsewhere gets "signed out" from the server at its next contact: its group map closes ("Dette kartet er ikke tilgjengelig."), changes it made offline are not sent or applied, and it forgets the remembered groups at once, so the group's map does not open again from memory without a connection. Mitt kart on that device is untouched. The group copy and its unsent changes stay unreadable in that browser's storage until the site data is cleared; nothing is erased remotely.

What each person can see:

| Situation | Who can see it |
| --- | --- |
| You use Green Core privately | Nobody else. No account or server is involved. |
| You join a group | Its members see your display name and role. Never your e-mail. |
| You are in several groups | Each group sees only its own members. Nobody learns which other groups you are in. |
| You send a message to two people | You and those two. |
| You ask for help | You and the people you chose. |
| You keep private contacts or places | Private unless you deliberately attach a place to something you send. |
| You leave or are removed | Your access ends at the next refresh; joining again starts a new generation that cannot read the old records. |
| You delete your account | You are signed out everywhere and leave every group. What you shared stays with the groups, and your name is gone from the member list; Mitt kart on your device is untouched. Open help and check-ins you ended with it show "Avsluttet: kontoen er slettet" to the others. |
| You share map items with a group | The group gets a copy of exactly the items you ticked, without your personal fields. Your own items stay private and unchanged. |

## 3b. Sharing map content: copies, the map selector and the group's map

**In one sentence:** your own map ("Mitt kart") never leaves the device; *Del med gruppe* sends a copy of the items you tick to one group's map, which every member of that group can see and, unless they only view, change. Decisions: [GC-ADR-005 Amendments 2 and 3](../04-decisions/GC-ADR-005.md); plan and limits: [shared content milestone](../10-roadmap/shared-content-milestone.md).

```mermaid
flowchart LR
  P["Mitt kart<br/>(this device only)"] -- "Del med gruppe: tick items, pick one group, Del kopi" --> C1["Copy on Familie's map"]
  P -- "the same item again, another group" --> C2["Separate copy on Hytta's map"]
  C1 -. "no link back" .- P
```

- **Copy, not move or link.** Each shared item gets a new id. Changing the copy does not change your original, and the copies in two groups do not know about each other. `apps/web/src/share.ts` builds the copy with `sharedCopyFields()` from `@gc/domain`; `createSharedCopies()` in `repo.ts` refuses the personal-only fields (reference name, list order), and the server refuses them again.
- **What a copy carries:** kind, position or shape, title, note, colour, status, source type, confirmation, observed time, valid-until, and for planning: deadline, priority, place name, stop names on a route, dependencies and a task's link to a map item. A link or dependency points to the copy made in the same share; one to an item you did not tick is dropped. **What stays home:** reference name and list order.
- **See everything before you share.** Each ticked row has a chevron, "Vis alt som deles: …", that opens every value that will be copied: the shape drawn small with its coordinates or length, place, the whole note, status, deadline, priority, stop names, link and dependencies. Note, deadline, priority, place name and stop names each have a tick box; untick to leave that value out (it is struck through). "Deles ikke: …" appears once inside the details for what stays home.
- **Nothing before "Del kopi".** Opening the dialog, ticking, changing group and Avbryt write nothing and send nothing. The copies and their `create` operations are written in one IndexedDB transaction to the account's own browser database (`account-db.ts`), then sent with the ordinary sync. The result says what happened to each copy: "Delt med Hytta." when the server confirmed all; otherwise one line per outcome that occurred, each with the item names and a count on the right — "3 elementer delt", "Venter" (sends when you are online), "Ikke bekreftet" (sent, but no answer came back), "Ikke delt" (the group refused it; it is removed again) — then "Åpne Hytta" and "Prøv igjen (2)" (A37). "Del kopi" confirms exactly what the preview showed: if an earlier share of the same item changed in the meantime (confirmed, or now possibly sent), nothing is written or sent and the preview says "Forrige deling har endret seg i mellomtiden. Se over og trykk Del kopi igjen." (A36). Each copy's id is fixed when it is made and remembered until the answer is known (`share-pending:<group>:<item>`), so a retry, a reload or pressing again sends the same copy and never makes a second one.
- **Which map you are on.** The bar under the header shows Mitt kart (lock) or the group (its icon and name, tinted background) and is the only way to switch. Switching loads the page again with `?gc-group=<id>`, so an open form, a drawing or a queued change can never follow you into the other map. `main.tsx` opens a group's map only after the server confirms the signed-in account is a member. Offline, it opens only for the account and groups this browser last confirmed, and never instead of an account the server has just confirmed. Signing out or in as someone else in another tab ends the group's map in this tab too. Without an account or a group the bar is not there at all.
- **On the group's map** everything you add, edit or delete goes to that group, written as your account. Tasks have deadline, priority, status, dependencies and a link like on Mitt kart; routes have stop names. Personal tools are not offered there: import, personal archive, deleted-items list, templates, household places, manual order, private links, the exercise area and the map picture in the brief. Export (GeoJSON, XML, brief text) exports the group's items under the group's name. A viewer sees "Bare lesing" and no add, edit or delete.
- **Keeping it up to date** (`group-sync.ts`, `sync-client.ts`): a change is sent about 1.5 seconds after you stop; every 15 seconds, when the window comes back into focus and when the connection returns, the map fetches what others changed. A deletion waits 11 seconds inside the sync itself, whatever starts it, so Angre still works. The bar shows one state: Oppdatert (the time of the last update in its tooltip), "2 endringer ikke sendt", Uten nett or Får ikke oppdatert. Offline or failing, one line under it says "Sist oppdatert 13:18 · 2 endringer ikke sendt".
- **When two people change the same thing** while one of them is offline, the server keeps the first change and records the second as a conflict. The bar shows "1 endring trenger valg"; "Velg endring" shows the item and, for each field, "Din versjon" and "Gruppens versjon" with nothing chosen. Pick one per field and press "Behold valgt". A changed shape is drawn twice in a small map with the distance between them. A change the group did not take (for example after you became a viewer) is closed with OK; a refused new item disappears from your copy of the map, because it never reached the group.
- **Sharing again before the first share is confirmed** (A24, corrected by A29b). If the earlier copy was never handed to the network, sharing again replaces it with what you chose now: still one copy, with the new values. If it may already have reached the server (sent, no answer), it is sent again exactly as it was; the details say "Forrige deling er ikke bekreftet ennå. Den sendes på nytt slik den var.", the tick boxes are fixed and the result says "1 element sendt slik det var første gang". Two tabs sharing the same item at once still make one copy (the id is chosen inside the same IndexedDB transaction).
- **Copying back: Kopier til Mitt kart** (A32). On a group's map, use the two overlapping squares in Liste or beside a selected item. The button is named "Kopier til Mitt kart". Check the selected items and destination, then use the same icon to confirm. The copies are new, private items on this device's Mitt kart, with links between copied items kept and links to items not copied dropped. Nothing goes to the server and the group's items do not change. Each copy notes where it came from, privately: "Kopiert fra Hytta · 5. des. 2026" on its card, with ⓘ (A35). It is the group's name and the date as words, not a link, not the group's id and not who made the original; the person can change or remove it in the editor, and it is not shared on, not exported to GeoJSON, and kept in this device's backup.
- **Membership and role.** Every sync carries your membership generation; without one the server answers 428 and the browser sends nothing (A29). If you were removed and invited again, the server answers 412 and this browser deletes everything from the old membership, including changes not sent, and tells you how many ("1 endring fra før du ble lagt til på nytt ble ikke sendt."). A role change (for example to viewer) reloads the group's map; with a form open you see "Rollen din er endret" and the reload waits until nothing is lost.
- **Leaving, removal, another account.** When the server no longer knows you in that group (the account list refreshes, or the next update gets 404), everything of that group in this browser is deleted, including changes not yet sent and unsaved drawings, and the page goes back to Mitt kart with "Du er ikke lenger med i Hytta." Forlat gruppen asks first when there are changes not yet sent. What you contributed stays with the group. A phone that stays offline keeps its copy until it next reaches the server. Signing out or signing in as someone else also leaves the group's map; its stored copy stays in that account's own database for when that account signs in again, and no other account can open it.
- **Recovery.** The group's content is recovered from the server's backups; each member can export the group's map. Nothing is restored from a browser into a group. Deleting an account is described in §3a.

## 4. One command, start to finish

```mermaid
sequenceDiagram
  participant UI as CommPanel
  participant Q as comm-client (localStorage)
  participant API as app.ts route
  participant C as applyCommand
  participant DB as PostgreSQL
  UI->>Q: submit(cmd) — stored first
  Q->>API: POST /comm/commands {op, record, validUntil, …}
  API->>C: asUser(session user)
  C->>DB: workspace lock, receipt lookup, checks, writes, receipt
  DB-->>C: commit
  C-->>Q: {status:"accepted", op, revision} or {status:"rejected", code}
  Q->>Q: clear only if the reply parses and names this op
```

`applyCommand` in `apps/server/src/comm.ts` does, in one transaction:

1. Checks you are a member (else the route answers 404 — same as a record that does not exist).
2. Takes the workspace advisory lock (the same one member changes take), then reads your generation.
3. Validates the command with the shared zod schema. Unknown fields are refused.
4. Looks up a receipt for `(you, op)`. Same digest → return it with `replay: true`. Different digest → `op_reused`.
5. Refuses personal workspaces, expired commands (`now > validUntil`) and validity windows that are too long.
6. Runs the rule (`createRecord` or `change`), bumps the revision, stores the receipt, commits.

The **digest** is a SHA-256 of the command with keys sorted (`canonical`), so the same command always gives the same digest.

**Checks when sending** (`createRecord`): every `{id, gen}` must match a current membership exactly (`audience_changed` otherwise); you cannot address yourself; the limits in `LIMITS` (decision 6 of the ADR) apply, with help counted separately so twenty ordinary messages never block a help request.

**On the client** (`comm-client.ts`) the store follows four rules, each tested in `tests/comm-client.test.ts`:

| Situation | What happens |
| --- | --- |
| Reply parses as a result for this op | Remove from the store. Show the result. |
| Network error, 5xx, valid JSON of an unknown shape, a result for another op | Keep it. "Ikke bekreftet ennå" with Prøv igjen. Retry uses the same op. |
| Validity has passed | Never POST again. Ask `/comm/receipts/:op`. Found → done. Not found → "Ble ikke sendt i tide", the person chooses Prøv igjen (asks again) or Fjern. |
| Another account or group | Different storage key; never read or sent. |

## 5. State rules

### Answers versus completion

`ANSWERS` is the single table both server and buttons use:

| Question | Main answer | Other answers | Completes |
| --- | --- | --- | --- |
| Går det bra? | Det går bra | Kontakt meg, Jeg trenger hjelp | Det går bra |
| Har du kommet fram? | Jeg er framme | Jeg er forsinket, Kontakt meg, Jeg trenger hjelp | Jeg er framme |
| Kan du sjekke inn? | Det går bra | Jeg er forsinket, Kontakt meg, Jeg trenger hjelp | Det går bra |
| Trenger du hjelp? | Nei, det går bra | Ja, jeg trenger hjelp, Kontakt meg | Nei, det går bra |
| Framme innen (agreement) | Jeg er framme | Jeg er forsinket, Kontakt meg, Jeg trenger hjelp | Jeg er framme |
| Tilbake innen (agreement) | Jeg er tilbake | same | Jeg er tilbake |

A non-completing answer is stored with its time and keeps the item open; the person can change it. After "Jeg er forsinket" on an agreement the card opens "Flytt frist" straight away.

### Help request

```mermaid
stateDiagram-v2
  [*] --> Open: Be om hjelp
  Open --> Open: Sett / Jeg kan hjelpe / Trekk tilbudet / Velg (helper)
  Open --> Resolved: Ferdig (sender)
  Open --> Cancelled: Avlys (sender, under ⋯)
```

A help request is **never closed by time**. After 24 hours open it is marked `aged` in the view: it sorts below newer items and shows "Åpen siden …", and everything else stays as it was. (Before 5 December an aged request was closed as "Avsluttet uten svar" even when someone had offered help; such old records can still be resolved.)

Acknowledging ("Sett"), offering ("Jeg kan hjelpe") and being chosen ("Avtalt med deg") are three different things in the data and on screen. "Sett" is an answer: after it the request no longer waits for that person (it leaves the badge and moves into the list as "Du har sett den"), and the sender sees "Sett" beside their name.

**Faster help.** "Be om hjelp" remembers, per account and group, who you asked last time and ticks them again; from a welfare check or a check-in it ticks the asker or the agreement's contacts instead. You always see and can change the list before sending. Withdrawing an offer clears the choice if you were the helper. Offers are visible to the sender only; the chosen helper's name is visible to all recipients, so others know someone is on it.

### Agreed check-in

```mermaid
stateDiagram-v2
  [*] --> Proposed: someone else must check in
  [*] --> Open: I arrange my own
  Proposed --> Open: Godta (person checking in)
  Proposed --> Declined: Avslå
  Proposed --> Expired: deadline passes
  Open --> Open: Flytt frist (schedule revision + 1) / non-completing answer
  Open --> Completed: Jeg er framme / Jeg er tilbake
  Open --> Cancelled: Avlys
  Open --> Expired: 12 h after grace, no answer
```

While open, the phase shown is computed from the server clock: *scheduled* before the deadline, *due* until grace ends ("Tid for innsjekk"), then *overdue* ("Ikke svart ennå" for contacts, with "Følg opp"). Contacts start as *invited* and must press Godta; they can leave with "Trekk meg".

## 6. Timed work that survives restarts

Timers in memory die with the process. So every future action is a row in `comm_jobs`, written in the same transaction as the change that caused it:

| Purpose | When | Does |
| --- | --- | --- |
| `due` | at the deadline | queues a push to the person checking in |
| `missed` | deadline + grace | records `missed`; if "Gi beskjed hvis det ikke kommer svar" is on, queues pushes to accepted contacts |
| `close` | 12 h after grace (or at the deadline for an unaccepted proposal) | closes as expired if still unanswered |
| `age` | 24 h after a welfare check | closes the check as aged ("Avsluttet" if anyone answered, else "Ikke svart"). Help requests get no `age` job. |
| `push` | now | one content-free push to one person |

The worker (`startWorker`) calls `gc_comm_run_jobs` every `GC_COMM_TICK_MS` (15 s). That function picks due rows with `FOR UPDATE SKIP LOCKED` — two workers never take the same row — locks the record, and checks the **schedule revision**: moving a deadline increments `schedule_rev` and writes new jobs, so the old jobs are skipped (`suppressed`) when they come due. Nothing has to find and delete them. After a restart, the next tick finds whatever came due meanwhile; jobs past their `expires_at` are marked `expired` instead of sending something stale.

Push delivery has a network call in the middle, and you must never hold a transaction open across a network call. So `gc_comm_claim_push` *leases* a job (sets `lease_until`, adds 1 to `fence`) and commits; `deliverPushes` sends; `gc_comm_settle_push` finishes only if the fence still matches. If a worker stalls past its lease, another takes the job with a higher fence and the stalled one's late settle is refused (tested in "refuses a late settle"). The push service may still show a duplicate in that rare case — fencing protects the database, not the phone.

**Time zones.** The person picks a local time in a native `datetime-local` field. `zonedInstants(local, zone)` finds every instant that shows that wall time in the device's zone: none in the spring gap (02:30 on 28 March 2027 in Oslo), two in the autumn repeat. The client sends `{at: "2026-12-04T18:00+01:00", zone: "Europe/Oslo"}`; the server's `parseZoned` accepts it only if that offset is the one the zone really had at that instant. The stored `due_at` is UTC; the wall time is kept for display.

### Retention

Every `GC_COMM_PURGE_EVERY_MS` (default ten minutes) the worker calls `gc_comm_purge`, which deletes at most 500 rows per kind per call (`for update skip locked`) and repeats while batches come back full:

| What | Deleted after | Setting |
| --- | --- | --- |
| Messages | 30 days from sending | `GC_RETAIN_MESSAGE_DAYS` |
| Closed welfare checks | 30 days after closing | `GC_RETAIN_CHECK_DAYS` |
| Closed check-ins | 30 days after closing | `GC_RETAIN_PLAN_DAYS` |
| Resolved or cancelled help | 90 days after closing | `GC_RETAIN_HELP_DAYS` |
| Finished timed work (done, suppressed, expired, failed) | 7 days | `GC_RETAIN_JOB_DAYS` |
| Command receipts | 30 days (minimum 2, longer than any command's validity) | `GC_RETAIN_RECEIPT_DAYS` |
| Push subscriptions the push service reports gone | at once | — |

Open help and open check-ins are never deleted, however old. Parties and events go with their record. Server logs hold no message content; an unexpected error is logged as method, route, error name, code and stack only. The host should keep logs 14 days.

## 7. Drawing attention

- **Across groups:** `GET /api/comm/attention` returns, for every group the account is in, counts of help, welfare checks and check-ins that need the person (`help`, `checks`), important messages not yet marked Sett (`messages`), ordinary messages not yet seen (`unread`), their sum (`total`) and the first item's id. Same query and rules as the inbox (`ACTIVE` in `comm.ts`, always for the reading user), so it can only ever count what the person could open. Each item is counted once.
- **Three levels, highest wins** (`levelOf` in `comm-account.ts`): help waiting in any group makes the badge red; anything else that needs an answer (a check, a due check-in, an important message) gives the normal blue badge; only ordinary unread messages give a quiet badge in the text colour. The number is always the total. In the panel, every other group with something new is one row ("Hytta · 1 venter", "Hytta · 1 ny melding", red "1 ber om hjelp") that switches to that group. Opening the panel goes to the group with the highest level, so a notification about help lands on the help.
- **In the list:** ordinary unread messages sit in Venter på deg after what needs an answer, and leave it once seen.
- **App open:** `comm-account.ts` asks for attention every 15 s while visible, on focus and after every command. A rise in help, in any group, gives an urgent screen-reader announcement and the help tone; a rise in anything else that needs an answer gives an announcement and the ordinary tone; a new ordinary message gives a polite announcement ("Ny melding i Hytta") and no sound. Sound can be turned off in Settings → Varsler. The first look after opening the app is not news and stays silent.
- **Seen:** opening the panel marks nothing. An ordinary message counts as seen when you open it, or when its row has been fully on screen for one second with nothing cut off (`IntersectionObserver` in `Row`). Important messages and help need "Sett".
- **App closed:** Web Push (`webpush.ts`). VAPID is a signed token (ES256 JWT) that tells the push service which server is allowed to push to this subscription. We send an **empty body**, so the push service never sees names, text or places, and no RFC 8291 encryption is needed. The service worker then calls `/api/push/summary` with the browser's sign-in and shows "Noen ber om hjelp" or "Ny melding"; if that call fails it still shows the generic notice, because browsers require a visible notice for every push. Clicking opens the app with the panel (`?comm=1`).
- A push accepted by Google, Mozilla or Apple only means the service took it. It does not mean the phone showed it or that anyone saw it. The app never claims that.

## 7a. Late answers never cross a boundary

The browser can have several requests in flight when the person switches group or account. Each request remembers the scope it was asked for, `epoch:account:group` (the epoch rises on every sign-in and sign-out). When the answer arrives, `still(key)` compares it with the current scope; an answer for an older scope is dropped. This covers the directory, the inbox, "Vis eldre", commands, retry, the account store and the member list in Settings. The pending-command store is keyed by account and group, so a command never resurfaces in another group.

## 7b. Turning it on: the server switch, hosting and keys

`VITE_COMM=1` only decides whether the browser build contains the envelope. Whether messages work is decided by the server:

| `GC_COMM` | Effect |
| --- | --- |
| `off` (default) | Every `/comm`, `/api/comm/*` and `/api/push/*` route answers 404; the worker does nothing; `/api/comm-status` says `enabled: false`, so no envelope appears. |
| `synthetic` | On for accounts whose e-mail domain is in `GC_COMM_SYNTHETIC_DOMAINS` (default `example.test`; only RFC 2606/6761 reserved names such as `.test`, `.example`, `.invalid`, `.localhost`, `example.com` are accepted). Everyone else gets 404. |
| `on` | Refused at start until a release decision (GC-ADR-005 release conditions). |

**Minimum hosting for a synthetic qualification** (provider-independent; nothing is bound to a provider and no paid service is needed). A ready configuration, the checked free options and the recovery steps are in [synthetic qualification host](../09-operations/synthetic-qualification-host.md):

1. One HTTPS origin serving the web app and forwarding `/api` to the API, so they share one cookie. Push needs HTTPS.
2. Node 24 for the API, kept running (the worker runs inside it), with `GC_COMM=synthetic`, `GC_BASE_URL` set to the HTTPS origin, and `NODE_ENV` not `production` (the reference server refuses production).
3. PostgreSQL 16 or newer with PostGIS, the `gc_owner` and `gc_app` roles from `scripts/dev-db-setup.sql`, migrations applied.
4. Optional push: one VAPID key pair for that environment only. Put the private key in the host's secret store. Never in git, a document, a log, a PR comment or a chat.
5. Synthetic accounts only, at reserved domains.

**VAPID keys.** The server checks at start: both keys or neither, a 65-byte public key and a 32-byte private key (base64url), and a `mailto:` or `https:` subject. Rotating keys: generate a new pair, replace both in the secret store, restart. Existing subscriptions stop working; each device renews its subscription with the new key the next time the app is opened there (permission already given), and subscriptions the push service reports gone are deleted.

## 8. Device and human qualification

Not done yet; needs real phones and a person. This is the one procedure for the owner; it replaces earlier lists. Automated browser runs (Chromium and WebKit on Linux) do not count for any step here.

**How to record.** Copy the table at the end of this section into a private note or spreadsheet. One row per step: step id (for example D3), device and OS version, browser or Home Screen app, result (**pass**, **differs**, **fails**, or **skipped: reason**), push delay where relevant, and what was unclear in the tester's own words. A step you cannot do (no iPhone, no second person, push service unreachable) is recorded as *skipped* with the reason, never as pass. Record no real names, messages or places.

**Exact commands (Windows 11 with WSL2 and Docker Desktop, or Linux).** On Windows, install Docker Desktop with the WSL2 backend and Ubuntu from the Microsoft Store, turn on Docker Desktop → Settings → Resources → WSL integration for Ubuntu, then open the Ubuntu terminal and run everything there (clone inside Ubuntu, not under `/mnt/c`):

```sh
git clone https://github.com/ruishinor/green-core.git ~/green-core
cd ~/green-core/reference-slice/deploy/qualification
./qual.sh setup          # expected: "qualification.env written", images built (first time several minutes)
./qual.sh start          # expected: "Running on this computer only: http://localhost:8080"
./qual.sh seed 3         # expected: accounts.local.txt with owner and person1–3
./qual.sh status         # expected: three containers Up, "Mode: local"
# First rehearse on the computer alone (http://localhost:8080 in a desktop browser): steps B1–B9, D1–D8, E1–E4.
./qual.sh start --tunnel # only when you decide to: asks first, prints https://<random>.trycloudflare.com
./qual.sh backup         # before and after the session
./qual.sh stop           # ends the tunnel; data stays
./qual.sh destroy --all  # when finished: removes containers, database, secrets and backups (type yes)
```

Troubleshooting: "Cannot connect to the Docker daemon" → start Docker Desktop and check WSL integration; `setup` fails in `npm ci` → the network needs a proxy certificate (not needed on a normal home network); `status` says the tunnel is not running or has another address → `./qual.sh start --tunnel` again and sign in again on each phone (§ tunnel lifecycle in the [host page](../09-operations/synthetic-qualification-host.md)); sign-in works on the computer but not on the phone → the phone must use the printed https address, not localhost; no push → Settings → Varsler on the phone, and on iPhone the app must be opened from the Home Screen. `./qual.sh logs` shows the server's log without message content.

**Before:** a host on HTTPS with push keys: on your own computer `./qual.sh setup`, `./qual.sh start --tunnel` and `./qual.sh seed 3` in `reference-slice/deploy/qualification` (Linux, or the Ubuntu terminal in WSL2 on Windows; details in [synthetic qualification host](../09-operations/synthetic-qualification-host.md)). Three synthetic accounts in `accounts.local.txt`, one Android phone with Chrome, one iPhone with iOS 16.4 or newer, and optionally a laptop. Write results in a copy of the table at the end; record no real names, messages or places.

**A. Push on the phones**

1. Android, Chrome: sign in, open Settings → Varsler, tick "Varsler på denne enheten", allow. Close the app. From another account, send a help request. Expected: a notice "Noen ber om hjelp" within a minute; tapping it opens the panel with the request on top. Repeat with the screen locked and with battery saver on; record the delay.
2. iPhone (iOS 16.4+): add the app to the Home Screen first (Safari does not allow web push otherwise), open it from there, then step 1.
3. Turn notifications off in Settings and in the OS; send again. Expected: no notice; the request is still first in the panel.
4. Sign out on the device; send again. Expected: no notice for the old account.
5. Send an ordinary message only. Expected: one notice "Ny melding", no help wording; the app badge shows the quiet colour.

**B. Walkthrough with a person (about 20 minutes, two phones):**

1. Private first: open the app without signing in. Expected: maps and notes work; no envelope.
2. Sign in as A in Settings → Konto. Create "Hytta" with the house icon. Invite B's address.
3. As B (already signed up): Settings → Grupper shows the invitation from A. Press Avslå, ask A to invite again, then Godta.
4. As A: Ny melding, Velg alle, then Fjern alle, tick B, read "Synlig for B", tick Viktig, send. As B: the envelope shows 1; opening the panel does not clear it; open the message, press Sett.
5. As B: Be om hjelp to A. As A: the help card is the first thing; press Sett, then Jeg kan hjelpe. As B: Velg A, then Ferdig.
6. As A: Avtal innsjekk for yourself with B told. As B: Godta. As A: open the check-in; ⋯ → Flytt frist; then Jeg er framme.
7. With A in two groups and something waiting in the other one: the row "… venter" appears; pressing it switches group.
8. As B: Settings → Grupper → Hytta → Forlat gruppen. Expected: the group and its messages are gone for B.
9. In a new message, type a few words, close the panel, open it again: the text is still there. Press × : "Forkaste endringene?" appears; Fortsett å redigere keeps it.
10. Avtal innsjekk or Flytt frist: pick a date next week and a time in the evening. The phone's own picker may show AM/PM or month-first on a phone set to English; the line under the field always says the chosen day and time in the app's words (for example "Fredag 11. desember, 18:30"). Check that the line matches what you meant, on each phone, once with the phone in Norwegian and once in English. Record what the picker and the line showed.
11. With the keyboard open on each phone, the send button and × stay reachable.

**D. Sharing map content with the group (two phones, about 15 minutes):**

1. As A on Mitt kart: draw a point with a note and add a task with a deadline and a priority. Liste → Del med gruppe. Choose Hytta, tick both. Open the task with its chevron. Expected: every value is listed (status, deadline, priority); untick Frist, the date is struck through; "2 elementer deles med Hytta" at the bottom. Press Avbryt. As B: nothing new on Hytta's map.
2. As A: Del med gruppe again, untick Frist, Del kopi. Expected: "Delt med Hytta." Then Åpne Hytta: the bar shows Hytta and Oppdatert; hold or focus Oppdatert to see the time.
3. As B: the map selector (Mitt kart ▾) → Hytta. Expected: both items, the task with A's priority but no deadline. Give the task a deadline and change the point's title.
4. As A: both changes arrive within about 15 seconds. Switch to Mitt kart: A's own point still has the old title and the task its own deadline. Check that it is clear which map you are on.
5. As A, flight mode on. Expected: only "Uten nett" (no second offline mark) and "Sist oppdatert …"; change the note of the point: "· 1 endring ikke sendt". As B, change the same note. As A, flight mode off. Expected: "1 endring trenger valg"; open it: Velg endring with Din versjon and Gruppens versjon, nothing chosen; choose one, Behold valgt.
6. As A, delete the point and press Angre within 10 seconds. Expected: as B, the point never disappeared.
7. As the owner, Settings → Grupper → Hytta → "Rolle for B" → Bare lesing. As B, on Hytta's map: within about 15 seconds the map reloads with "Bare lesing" and no add, edit or delete. Owner: set B back to Medlem. Then remove B from Hytta. As B: within about 15 seconds the map switches to Mitt kart with "Du er ikke lenger med i Hytta."
8. Record whether the share details, the outcome lines and Velg endring were understood without help, in the person's own words.

**E. Lifecycle (one phone and the computer, about 10 minutes):**

1. Interrupted share: as A on Mitt kart, flight mode on, Del med gruppe → Hytta, one task, Del kopi. Expected: "1 element venter". Still offline, open Del med gruppe again for the same task, untick Prioritet, Del kopi. Flight mode off. Expected: Hytta's map has **one** copy of the task, without priority.
2. As B on Hytta's map: select an item → the overlapping squares named "Kopier til Mitt kart" (or Liste → Kopier til Mitt kart), Kopier, Åpne Mitt kart. Expected: the copy on B's own map; changing it does not change the group's item.
3. As person3 (an account that owns no group): Settings → Konto → Slett konto. Type a wrong password: "Feil passord." Then the right one. Expected: "Kontoen er slettet.", signed out; signing in again fails; as A, person3 is gone from Hytta's members but what person3 added is still there. As B on Mitt kart, the copy from step 2 shows "Kopiert fra Hytta · <today>" on its card; ⓘ explains it; the note is unchanged.
4. As the owner: Slett konto. Expected: the row "Du eier Hytta ›" and "Gi gruppen til en koordinator, eller slett den, før du sletter kontoen."; Avbryt. Do **not** delete the group.
5. Handing over (A34): as the owner, Settings → Grupper → Hytta: make B Koordinator, then "Rolle for B" → Gjør til eier → "Gi Hytta til B?" → Gi videre. Expected: "Venter på at B godtar å bli eier." As B: Settings → Grupper shows "A vil gi deg gruppen"; Godta. Expected: B's Hytta row says eier; as A the group's page shows A as Koordinator with Forlat gruppen. Then hand it back the same way so A owns Hytta again for the rest of the session. Check each member row reads name, role and Fjern together, and that the confirmation's question, lines and buttons are centred. Stale answer (A42): offer Hytta to B, withdraw it and offer it again; on B's phone, answer from the screen that was open before the new offer (do not refresh). Expected: "Tilbudet gjelder ikke lenger." and A still owns Hytta. Stale withdrawal: open the waiting offer on two devices of A, withdraw and offer again on one, then press Trekk tilbake on the earlier screen before it refreshes. Expected: the earlier offer no longer applies and the newer one remains waiting.
6. Ending active help with the account (A33): as person2, Be om hjelp to B in Hytta. As person2, Slett konto. Expected: "1 aktiv forespørsel om hjelp · Hytta ›", "Avslutt avtalene før du sletter kontoen." and Avbryt / Se aktive avtaler centred; the row opens the request in Meldinger. Then Slett konto → "Avslutt dem sammen med kontoen" → password → "Avslutt og slett konto". As B: the request shows "Avsluttet: kontoen er slettet" (never "Løst"); record whether and when B's phone showed a notice. Changed list (A39): before the final press, as person2 on the second device (step 7), ask B for help again; then press "Avslutt og slett konto" on the first. Expected: "Avtalene er endret siden du så dem." with "2 aktive forespørsler om hjelp", nothing ended for B; choose again to finish.
7. Another device after deletion (A38): before step 6, sign in as person2 on a second device too (the laptop), open Hytta's map, flight mode or Wi-Fi off there, change an item's title. After step 6, reconnect it. Expected: Hytta's map closes with "Dette kartet er ikke tilgjengelig.", the changed title never appears for A or B, and with the connection off again `?gc-group=` for Hytta does not open; Mitt kart on that device is unchanged.

**F. Private use stays first (M1 baseline, one phone, about 15 minutes; no account):** the [integrated M1 benchmark](../10-roadmap/product-milestones.md) in short. Signed out, on the phone's browser or Home Screen app:

1. Search a Norwegian place outside Lillestrøm; then choose a map that works without network (map type "Uten nett": "Norgeskart, enkelt (uten nett)" or a regional map such as "Kart Bergen sentrum (uten nett)"). Flight mode on, close the app fully, open it again. Expected: the map and your items appear; search says it needs network.
2. Draw a point, a line and a semi-transparent area with your finger; give them notes, a source and an observed time; correct a shape.
3. Add a task linked to the area, change its status, find it with Liste → Søk, and make the brief (Oversikt).
4. Delete an item and use Angre. Then the folder icon (Arbeidsområde og filer) → Sikkerhetskopi av arbeidsområdet: download a backup, delete another item, open Sikkerhetskopi again, "Velg sikkerhetskopi (JSON)", pick the file, "Gjenopprett fra valgt fil". Expected: the dialog's heading is "Sikkerhetskopi", the picker shows "Ingen fil valgt" and then the file's name in Norwegian (the phone's own file chooser may still be in the phone's language), and the item is back.
5. Use the app normally for a week (the archive's proposal) and note any lost data or slow screens. Record sustained use separately; it is not part of one session.

**C. Screen readers:** repeat B4 to B6 with TalkBack on Android and VoiceOver on iPhone, once in dark mode. Expected: every button has a name; the help card is read first; a new help request is announced; an ordinary message is announced without interrupting.

**Record per step** (copy this table):

| Step | Device and OS | Browser or Home Screen app | Result (pass / differs / fails / skipped: reason) | Push delay | Unclear, in the tester's words |
| --- | --- | --- | --- | --- | --- |
| A1 | | | | | |

## 9. The interface rules this follows

- One envelope next to Settings, which stays rightmost. On phones the icon buttons sit without gaps so the product name still fits at 390 px.
- One panel, the Settings popover pattern: heading band, one × top right. In a form or an opened item the × returns to the list; Escape or a press outside closes the panel. A draft survives closing; an opened item does not.
- Wide screens: a 420 px side panel at full height under the header, with the map visible beside it. Phones: a sheet from edge to edge (6 px margins) between the header and the tab bar.
- Group: its icon and name always; a switcher only with several groups.
- Settings → Grupper: one compact row per group (icon, name, number of people, chevron). The row opens the group's page with Tilbake, members, Inviter (the e-mail field appears only then), and leave or delete with a confirmation. Tilbake returns focus to the row. After Godta, focus moves to the group just joined; after leaving or deleting, to the first remaining row, so the keyboard and screen readers keep their place and Escape still closes Settings.
- Drafts: a started message, help request or check-in is kept, per account, group and form, while the panel is closed and the page stays open; it is dropped on sign-out. × in a changed form asks "Forkaste endringene?" with Fortsett å redigere as the default.
- Dates and times use the device's own picker, which follows the phone's language and settings. A short line under the field always repeats the chosen day and time in the app's words ("I morgen, 18:15", "Fredag 11. desember, 18:30"), so the deadline never depends on how the picker formats it.
- Order: help that needs you and your own due check-in as expanded cards; the four actions with icons; then compact rows in Venter på deg, Pågår, Avtalte innsjekker, Tidligere, and "Vis eldre". A row opens into a card.
- Answers: one primary answer with a check icon; Forsinket and Kontakt meg small with icons; "Jeg trenger hjelp" outlined in red; Flytt frist, Avlys, Trekk meg and Avslutt under ⋯ ("Flere valg").
- Blue is the main action, red marks help, green is never a button colour.
- Account (Konto), groups (Grupper), device notifications and sound (Varsler) are in Settings, not in the panel.
- No explanations on screen except the consequence line when arranging a check-in ("Bo får beskjed hvis det ikke er svart innen 18:15"), which states who will be told.
- Words follow the terminology register: Meldinger, Viktig, Be om hjelp, Be om innsjekk, Avtal innsjekk, Flytt frist, Ikke svart ennå.

## 10. What the tests prove — and what they do not

| Test | Boundary |
| --- | --- |
| `tests/comm.test.ts` (31) | Real server, real Better Auth sessions for six synthetic accounts, real PostgreSQL with RLS: visibility, generations, limits, lifecycles, jobs, push signing, lease fencing, attention across groups including ordinary unread, retention. |
| `tests/groups.test.ts` (8) | Creating groups, invitations accepted and declined, names without e-mail, leaving, deleting, untrusted origin, and every messages route closed when `GC_COMM` is off; config checks for `GC_COMM` and VAPID keys. |
| `tests/comm-domain.test.ts` (5) | Time-zone gap/overlap, answer table, command schema. |
| `tests/comm-client.test.ts` (7) | Pending store with fake transports. |
| `tests/contact-actions.test.ts` (3) | Link building. |
| `tests/shareable-fields.test.ts` | Every item field is either shareable or personal; a shared copy carries no personal-only field; left-out values and links remapped to the share's own copies. |
| `tests/share-to-group.test.ts` | Copies in the account database: partial outcomes, a lost answer reported as not confirmed, retry and restart without a second copy, linked copies in order, membership generation, the deletion hold at the sync boundary. |
| `tests/server.test.ts` (A20, A21) | Planning fields accepted only where they fit, links only inside the group, personal-only fields refused; 412 on push and pull with an old membership generation. |
| `e2e-comm/shared-map.spec.ts` (2 × 4) | Share preview with details and a left-out value; the group's task with priority and deadline; offline with one connection mark and the freshness line; Velg endring; a lost answer and retry without duplicates; Angre across tabs; re-invitation while offline; viewer change; sign-out in another tab; a remembered other account refused; map loading line. |
| `e2e-comm/journeys.spec.ts` (3 × 4) | Three signed-in browsers (sender, recipient, excluded member) in Chromium and WebKit, at 1280 px and phone size (390 px; iPhone 15 profile in WebKit), Norwegian locale and Oslo time: audience line, seen rules, help first, offer and choice, check answers, check-in with ⋯, removal; groups created, invited, accepted and left in Settings; attention from another group including the quiet badge for an ordinary message; group pages; kept drafts and the discard question; axe, overflow and naming checks on the open panel and Settings. |

Not proven: real phones and push services, iOS and Android keyboards and date pickers, screen readers, people understanding it without help (usability sessions), load, and anything about production.

## 11. When something goes wrong

| Symptom | Look at |
| --- | --- |
| Envelope missing | Build without `VITE_COMM=1`, exercise area, `GC_COMM=off` on the server, or an account outside the synthetic domains (`/api/comm-status` says which). |
| Invited person sees nothing | They have an account already: the invitation waits in their Settings → Grupper until they press Godta. |
| Panel says "Får ikke kontakt" | API not reachable on the same origin; check `GC_API_PROXY` or hosting rewrite. |
| Send gives "Mottakerne er endret" | Someone left/rejoined; the panel reloads people — tick again and send. |
| A recipient sees nothing | Their generation changed after sending (by design), or they are in another workspace in the group menu. Query `comm_parties` as owner. |
| Check-in never shows "Ikke svart ennå" | Phase is computed on read; if the page is open, wait for the next refresh. For pushes, check the worker log and `comm_jobs` (state, schedule_rev). |
| Push never arrives | `GET /api/push/key` 404 → no VAPID keys. Subscription row missing → permission or endpoint refused (allowlist). Job `suppressed` → recipient left, record closed, or no subscription. |
| Old jobs keep firing | They should be `suppressed`; if not, a write path changed the deadline without incrementing `schedule_rev`. |

## 12. Maintaining it

- **New question:** add it to `CheckPrompt`/`PlanPrompt` and `ANSWERS`, the `prompt` check constraint (new migration), and the words in `comm-i18n.ts`. Tests in `comm-domain.test.ts` check the table is consistent.
- **Changing limits:** `LIMITS` only; the integration test "sending limits" will tell you which assumptions moved.
- **Retention:** the defaults in §6 are settings; change them with the `GC_RETAIN_*` variables, never by editing migration 007. The "retention" test shows what each one removes. The owner approves the values before real use.
- **Recurring check-ins** are a later option: the job table and schedule revision already support it; it needs a recurrence rule on the record and a way to show the next occurrence.
- **Before real users:** GC-ADR-005 release conditions.
