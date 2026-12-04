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
| Real participants, production server, retention rule, recurring check-ins | **Not done** | See GC-ADR-005 release conditions |

## 1. Run it on your machine

You need Node 24.11 or newer, PostgreSQL 16+ with PostGIS on `localhost:5432`, and the repository checked out. Use a throwaway database; the test setup deletes `greencore_test`.

```sh
cd reference-slice
npm ci --ignore-scripts
# once, as a PostgreSQL superuser: roles gc_owner and gc_app, database and extensions
psql -U postgres -v ON_ERROR_STOP=1 -v dbname=greencore_test -f scripts/dev-db-setup.sql
export GC_TEST_ADMIN_URL=postgres://postgres:<your-local-password>@127.0.0.1:5432/postgres GC_ALLOW_TEST_DB_RESET=1
npx vitest run tests/comm.test.ts tests/comm-domain.test.ts tests/comm-client.test.ts   # 40 tests
npx playwright test -c playwright.comm.config.ts                                         # 3 browsers, 3 accounts
```

**Expected:** all vitest tests pass; the browser run prints `4 passed` (two journeys × desktop and phone). The browser config starts the API on port 8787 (it recreates `greencore_test` first), builds the web app with `VITE_COMM=1`, and serves it on 4173 with `/api` forwarded to the API, so the app and API share one origin and one session cookie.

To click through it yourself:

```sh
node scripts/comm-e2e-server.ts &                       # API on 8787, fresh database; bootstrap owner anna@example.test
VITE_COMM=1 GC_API_PROXY=http://127.0.0.1:8787 npm run dev -w @gc/web   # app on 5173
```

Sign up `anna@example.test` with the API (see the requests at the top of `e2e-comm/journeys.spec.ts`), create a shared workspace, invite two more addresses, sign them up, then open the app in two browser profiles and press the envelope next to the gear. To try push, also set `GC_VAPID_PUBLIC_KEY`/`GC_VAPID_PRIVATE_KEY` (generate with `node -e "import('./apps/server/src/webpush.ts').then(m=>console.log(m.generateVapidKeys()))"`); browsers only allow push on HTTPS or `localhost`.

## 2. Map of the code

| File | What it owns |
| --- | --- |
| `packages/domain/src/comm.ts` | The contract both sides share: command shapes (`CommCommand`, zod), questions and answers (`ANSWERS`), limits (`LIMITS`), result and view shapes, and time-zone helpers (`zonedInstants`, `zonedLabel`, `parseZoned`). |
| `apps/server/migrations/007_communication.sql` | Tables, generations, row-level security, and the narrow `security definer` functions for jobs, push and revision bumps. |
| `apps/server/src/comm.ts` | `applyCommand` (one transaction per command), the state rules in `createRecord` and `change`, and the read side `inbox`/`one`/`project`/`directory`. |
| `apps/server/src/comm-worker.ts` | The worker loop: `runDueJobs` and `deliverPushes`. Started from `main.ts`. |
| `apps/server/src/webpush.ts` | VAPID signing, the push POST, and the endpoint allowlist. |
| `apps/server/src/app.ts` | HTTP routes under `/api/workspaces/:ws/comm` and `/api/push`. |
| `apps/web/src/comm-client.ts` | Sign-in, fetches, the pending-command store (`submit`, `retry`), push subscription. |
| `apps/web/src/CommPanel.tsx` | The envelope button, panel, forms and cards. |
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
  Open --> Cancelled: Avlys (sender)
  Open --> Aged: 24 h, no closing
  Aged --> Resolved: Ferdig (sender)
```

Acknowledging ("Sett"), offering ("Jeg kan hjelpe") and being chosen ("Avtalt med deg") are three different things in the data and on screen. Withdrawing an offer clears the choice if you were the helper. Offers are visible to the sender only; the chosen helper's name is visible to all recipients, so others know someone is on it.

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
| `age` | 24 h after a help request or check | closes as aged |
| `push` | now | one content-free push to one person |

The worker (`startWorker`) calls `gc_comm_run_jobs` every `GC_COMM_TICK_MS` (15 s). That function picks due rows with `FOR UPDATE SKIP LOCKED` — two workers never take the same row — locks the record, and checks the **schedule revision**: moving a deadline increments `schedule_rev` and writes new jobs, so the old jobs are skipped (`suppressed`) when they come due. Nothing has to find and delete them. After a restart, the next tick finds whatever came due meanwhile; jobs past their `expires_at` are marked `expired` instead of sending something stale.

Push delivery has a network call in the middle, and you must never hold a transaction open across a network call. So `gc_comm_claim_push` *leases* a job (sets `lease_until`, adds 1 to `fence`) and commits; `deliverPushes` sends; `gc_comm_settle_push` finishes only if the fence still matches. If a worker stalls past its lease, another takes the job with a higher fence and the stalled one's late settle is refused (tested in "refuses a late settle"). The push service may still show a duplicate in that rare case — fencing protects the database, not the phone.

**Time zones.** The person picks a local time in a native `datetime-local` field. `zonedInstants(local, zone)` finds every instant that shows that wall time in the device's zone: none in the spring gap (02:30 on 28 March 2027 in Oslo), two in the autumn repeat. The client sends `{at: "2026-12-04T18:00+01:00", zone: "Europe/Oslo"}`; the server's `parseZoned` accepts it only if that offset is the one the zone really had at that instant. The stored `due_at` is UTC; the wall time is kept for display.

## 7. Drawing attention

- **App open:** each refresh (every 15 s while visible, on focus, on opening the panel) compares items needing action with the previous refresh. A new help request, important message or due check-in triggers a screen-reader announcement and, unless turned off in the panel, a short tone. Help sounds different.
- **App closed:** Web Push (`webpush.ts`). VAPID is a signed token (ES256 JWT) that tells the push service which server is allowed to push to this subscription. We send an **empty body**, so the push service never sees names, text or places, and no RFC 8291 encryption is needed. The service worker then calls `/api/push/summary` with the browser's sign-in and shows "Noen ber om hjelp" or "Ny melding"; if that call fails it still shows the generic notice, because browsers require a visible notice for every push. Clicking opens the app with the panel (`?comm=1`).
- A push accepted by Google, Mozilla or Apple only means the service took it. It does not mean the phone showed it or that anyone saw it. The app never claims that.

## 8. Device qualification

Not done yet; needs real phones and a person. Use an HTTPS test origin with the API on the same origin and VAPID keys set.

1. Android, Chrome: sign in, tick "Varsler på denne enheten", allow. Close the app. From another account, send a help request. Expected: a notice "Noen ber om hjelp" within a minute; tapping it opens the panel with the request on top. Repeat with the screen locked and with battery saver on; record the delay.
2. iPhone (iOS 16.4+): add the app to the Home Screen first (Safari does not allow web push otherwise), open it from there, then step 1.
3. Turn notifications off in the panel and in the OS; send again. Expected: no notice; the request is still first in the panel.
4. Sign out on the device; send again. Expected: no notice for the old account.
5. Record device, OS version, browser, delays and anything that differed. Do not record real names or messages.

## 9. The interface rules this follows

- One envelope next to Settings, which stays rightmost. On phones the icon buttons sit without gaps so the product name still fits at 390 px.
- One panel, the Settings popover pattern: heading band, one × top right. In a form the × returns to the list; Escape or a press outside closes the panel. A draft survives closing.
- Four actions, then the list: open help and items waiting for you first, then "Tidligere" with "Vis eldre". Blue is the main action, red marks help, green is never a button colour.
- No explanations on screen except the consequence line when arranging a check-in ("Bo får beskjed hvis det ikke er svart innen 18:15"), which states who will be told.
- Words follow the terminology register: Meldinger, Viktig, Be om hjelp, Be om innsjekk, Avtal innsjekk, Flytt frist, Ikke svart ennå.

## 10. What the tests prove — and what they do not

| Test | Boundary |
| --- | --- |
| `tests/comm.test.ts` (28) | Real server, real Better Auth sessions for six synthetic accounts, real PostgreSQL with RLS: visibility, generations, limits, lifecycles, jobs, push signing, lease fencing. |
| `tests/comm-domain.test.ts` (5) | Time-zone gap/overlap, answer table, command schema. |
| `tests/comm-client.test.ts` (7) | Pending store with fake transports. |
| `tests/contact-actions.test.ts` (3) | Link building. |
| `e2e-comm/journeys.spec.ts` (2 × 2) | Three signed-in browsers (sender, recipient, excluded member) at 1280 px and phone size: message, help, check, agreement, removal; axe, overflow and naming checks on the open panel. |

Not proven: real phones and push services, screen readers, people understanding it without help (usability sessions), load, and anything about production.

## 11. When something goes wrong

| Symptom | Look at |
| --- | --- |
| Envelope missing | Build without `VITE_COMM=1`, or exercise area. |
| Panel says "Får ikke kontakt" | API not reachable on the same origin; check `GC_API_PROXY` or hosting rewrite. |
| Send gives "Mottakerne er endret" | Someone left/rejoined; the panel reloads people — tick again and send. |
| A recipient sees nothing | Their generation changed after sending (by design), or they are in another workspace in the group menu. Query `comm_parties` as owner. |
| Check-in never shows "Ikke svart ennå" | Phase is computed on read; if the page is open, wait for the next refresh. For pushes, check the worker log and `comm_jobs` (state, schedule_rev). |
| Push never arrives | `GET /api/push/key` 404 → no VAPID keys. Subscription row missing → permission or endpoint refused (allowlist). Job `suppressed` → recipient left, record closed, or no subscription. |
| Old jobs keep firing | They should be `suppressed`; if not, a write path changed the deadline without incrementing `schedule_rev`. |

## 12. Maintaining it

- **New question:** add it to `CheckPrompt`/`PlanPrompt` and `ANSWERS`, the `prompt` check constraint (new migration), and the words in `comm-i18n.ts`. Tests in `comm-domain.test.ts` check the table is consistent.
- **Changing limits:** `LIMITS` only; the integration test "sending limits" will tell you which assumptions moved.
- **Retention:** nothing is deleted yet. Before real use, decide how long closed records, events, receipts and finished jobs are kept, add a purge job, and include communication in `/retention-review`.
- **Before real users:** GC-ADR-005 release conditions.
