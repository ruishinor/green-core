> Historical research, superseded by [GC-ADR-005](../../../docs/04-decisions/GC-ADR-005.md) and the [communication handbook](../../../docs/06-handbook/communication.md). Not instructions.

# Green Core ELI18 implementation manual

4 December 2026 · Implementation authority within this research package · Repository baseline `da1371b87308b7e791faa9967e770725341bfeb7`.

Start with an isolated inbox for short messages, important messages, assistance requests and immediate check-ins. Use it to learn why privacy depends on the selected audience and why accepting a command, drawing attention and getting a person's answer are three different jobs. Develop the one-time check-in and attention experiments alongside that work. Private contact and phone hand-off remain useful on their own.

The [decision manifest](decision-manifest.md), [roadmap](roadmap.md) and [verification programme](verification.md) still govern the proposed sequence. The [research report](research-report.md) explains why the scope was chosen. This edition expands the implementation teaching. Project approval, live integrations, real-participant access and release still follow the current Green Core repository.

## 1. What you will build

| Chapter | Learn by doing |
| --- | --- |
| [1. Run and inspect](#1-what-you-will-build) | Run the small application, replay a command and read the trace through the source. |
| [2. Build data and permissions](#2-implement-the-shared-envelope-and-boundaries) | Design the envelope, commands and state transitions. Run a disposable PostgreSQL row-policy lesson when a local engine is available. |
| [3. Build API and UI](#3-build-the-interaction-flows) | Wire server sessions, recipient selection, response actions and private snapshots into the existing app. |
| [4. Handle time, delivery and recovery](#4-handle-devices-timing-and-recovery) | Work through jobs, retries, timezone changes, background attention and recovery. |
| [5. Add optional context and hand-off](#5-keep-the-private-hand-off-available) | Share a deliberately selected label or point and retain the phone fallback. |
| [6. Verify and maintain](#6-verification-troubleshooting-and-completion) | Prove the actual access paths, record evidence and operate the smallest qualified slice. |

### 1.1 Tools and evidence

Extract the package and open a terminal at its root. Run `node --version`. The teaching application uses the built-in Node SQLite module. Node 24.19.0 was used for the supplied reference tests and this edition's additional JavaScript tests. The Green Core baseline declares Node 24.11+ for its workspace and includes Playwright. PostgreSQL in the real workspace uses the repository's own disposable integration fixture. Use a fresh branch or worktree for later authorised integration.

| Mark used here | Meaning |
| --- | --- |
| **Executed** | A test ran in this environment. The reported result only covers its stated boundary. |
| **Run locally** | A supplied exercise needs a compatible local runtime, browser or database. Follow the expected result and keep failures as evidence. |
| **Integration example** | A proposed shape to adapt after a decision and target-stack verification. It has not been executed inside Green Core. |

Run the tests and then start the lab. The tests need no network or packages by default.

```sh
node --test reference/workflows.test.mjs reference/teaching/conditional.test.mjs
node reference/server.mjs 4176 gc-synthetic.sqlite
```

**Executed:** 14 supplied tests and four additional teaching tests pass. The first suite exercises SQLite and the actual HTTP handlers through a mocked stream boundary. Live TCP was blocked in the task environment. Browser profile flows, hardware notifications, the PostgreSQL exercise and target integration require separate execution.

**Run locally:** the second command should print `Synthetic inbox: http://127.0.0.1:4176`. Open that link in two separate browser profiles for Ada and Bo. Select Liv as an optional contact, Kim as a nonrecipient in the same workspace, and Eli as a member elsewhere. Tabs in one profile share the same fixture cookie. Use a new database filename for a fresh run. Restarting with the same filename preserves the synthetic database but requires choosing a fixture again because sessions are held in memory. Stop using Ctrl+C. If 4176 is in use, pass another port and open exactly the printed origin.

Do not bind the lab to a network interface or put actual conversations, coordinates or people in it. The profile selector exists only to teach roles and isolation; it does not authenticate people.

### 1.2 Trace a request before changing anything

1. As Ada, compose a check with **Har du kommet fram?** addressed to Bo and Liv. Press Send once.
2. Inspect the response to `POST /actions` in the browser developer tools. Expect an accepted code and revision. This shows that the lab committed the request.
3. Open Bo's inbox and answer **Jeg er framme**. Refresh Ada. Expect Bo's response and Liv pending. Refresh Liv. Expect the question and only her own response controls.
4. Open Kim. Expect no entry, attention cue or direct record. Repeat with Eli to exercise a different workspace.
5. Repeat important message and help. See how the help answer and confirmed helper appear separately. Then run the provided test named “same operation replays after response loss” and read what was deliberately interrupted.

```mermaid
sequenceDiagram
    participant Browser
    participant Handler
    participant Store
    participant DB
    Browser->>Handler: Submit confirmed command
    Handler->>Store: Apply under session actor
    Store->>DB: Commit record, receipt and jobs
    DB-->>Browser: Accepted result through handler
    Browser->>Handler: Fetch scoped snapshot
    Handler->>Store: Check audience and project fields
    Store-->>Browser: Current view through handler
```

| Supplied file or functions | What happens in the lab | Proposed Green Core counterpart |
| --- | --- | --- |
| [`web/index.html` and `web/app.mjs`](reference/web/app.mjs) `showCompose`, `composeCommand`, `send`, `retry` | Choose a fixture and audience, create a validated-ish form command, persist attempt and render outcome. | Existing React sheets, translations, form validation and a communication-specific client module within `reference-slice/apps/web/src/`. |
| [`server.mjs`](reference/server.mjs) `lab`, `dispatch`, `body` | Binds loopback, uses fixture cookies, gates origin and body, and maps request to authorised store method. | Session middleware, origin checks and bounded endpoints in `apps/server/src/app.ts` plus route code in its existing server structure. |
| [`store.mjs`](reference/store.mjs) `normalize`, `tx`, `apply`, `create`, `change` | Normalises commands, uses `BEGIN IMMEDIATE`, checks current actor, validates legal changes and commits a receipt. | A separate communication service using the actual PostgreSQL transaction and session-scoped role. Follow `db.ts` and the ordering pattern in `sync.ts`. |
| `current`, `party`, `visible`, `project`, `receipt` | Fetches current generation, gates each view and returns a limited JSON response for that viewer. The SQLite implementation uses application code. | RLS to enforce row visibility plus explicit route-level field projection and role-checked commands. |
| `changeHelp`, `changePlan`, `respond` | Applies domain transitions, including consent, time changes, help offers and terminal outcomes. | Shared TypeScript discriminated command validators and task-specific handlers, with server-side authority. |
| `schedule`, `tick`, `nudge`, `notices` and [`time.mjs`](reference/time.mjs) | Store due jobs, later create attention rows if still current, and round-trip an offset-bearing timestamp. | Durable job and delivery tables, accountable worker and one-time timezone-aware form. |
| [`pending.mjs`](reference/pending.mjs) `pendingQueue` and `app.mjs` `refresh` | One local attempt per actor/workspace, retry/status recovery and a bounded inbox snapshot. | Communication-specific Dexie stores patterned after `local-db.ts` and `sync-client.ts`, separate from shared map ops. |
| `app.mjs` `notify`, [`web/worker.js`](reference/web/worker.js) and [`notification-policy.mjs`](reference/notification-policy.mjs) | Foreground cue, optional tone, local Notification request and return-to-inbox click. Pure provider policy. | Existing Workbox worker, app announcer, and a separate permission- and device-bound transport adapter if accepted. |
| [`workflows.test.mjs`](reference/workflows.test.mjs) | Small synthetic tests for the path above. Injects a clock, creates disposable files and mocks the HTTP stream when sockets are unavailable. | Retain analogous integration tests with actual auth and PostgreSQL roles, then browser/device and restore qualification. |

**Completion:** the student can explain which file owns each decision, show the three different views of one record, and explain why the state survives a process restart while fixture authentication does not.

## 2. Implement the shared envelope and boundaries

### 2.1 Follow existing entry points

Before repository work, resolve the live branch, read `AGENTS.md`, `agents/README.md`, `docs/index.md`, `docs/10-roadmap/checkpoint.md`, `docs/07-design/ui-contract.md` and the shared-community operating draft. Check the [roadmap](roadmap.md) for what can run in a fixture. In `reference-slice/` use `npm ci`, `npm run typecheck`, `npm run test`, and the targeted `npm run e2e -- <spec>` per the actual checkout. Open `apps/server/src/db.ts`, `auth.ts`, `app.ts`, `sync.ts` and the existing migrations. Locate the server session user and follow it into `asUser()` and a scoped route. The actual app uses Better Auth and an architecture with PostgreSQL/PostGIS. The reference uses synthetic fixture sessions and SQLite.

Build in this order:

1. Define typed commands, approved actor/role transitions and result codes. Put pure validators with the domain logic used by server and UI, while enforcing them on the server on every request.
2. Introduce communication-specific tables and membership generation checks. Keep sender/recipient snapshots separate from the shared geometry outbox and project exports.
3. Add restricted database privileges and fail-closed read policies. Test via the real application role before mounting an HTTP route.
4. Implement transactionally scoped write handling, receipts and response projection. Then add the HTTP/React flows.
5. Add one due occurrence and jobs only where the schedule experiment is approved. Add the provider adapter only after its separate device experiment.

### 2.2 Define the data contract

An **envelope** is the information needed to store and address a record. The envelope can be similar across message types without giving all records the same state machine. A message may be read from the inbox. A check-in needs an explicit answer, and assistance can establish who is helping.

| Record | Keys and critical fields | Invariant |
| --- | --- | --- |
| Communication | `(workspace, mode, recordId)`, kind, authenticated creator, creation/acceptance time, expiry, purge time, revision and allowed content | No duplicate ID in its scope. Important is a message attention flag. A task association never changes audience automatically. |
| Audience | Record key + account, membership generation, audience role and consent where required | Immutable initial selection. Revalidate active generation on every view and side effect. Withdrawal or replacement follows an explicit transition. |
| Response | Record key + responder and generation, value, accepted time and optional response version | One current response per eligible actor and record. A response cannot broaden its audience. |
| Arrangement / occurrence | Text-free preset, actor, due instant, source IANA zone, chosen offset, grace, close time, accepted participant and watcher, revision | One occurrence initially. A proposed agreement cannot emit work. Reschedule leaves past job keys obsolete. |
| Command receipt | Workspace, mode, actor, generation, op ID, payload digest, safe result and expiry | Same operation ID and canonical payload replay once if scope is still permitted. A different payload yields a conflict. |
| Job | Record key and schedule revision, target and generation, purpose, `run_at`, `expires_at`, attempts, lease and fence | Queue work committed alongside a state transition. No private payload in the queue's externally visible identifiers. |
| Subscription | Account, workspace/mode if relevant, device identity/epoch, permission and endpoint/keys | One active owner per relevant registration. Current consent and scope required on delivery. Keys and addresses stay behind the service. |

An example command in the actual lab shape follows. The valid time is fixed for a clock fixture. When invoking the HTTP lab with the real clock, calculate it afresh as shown in §3.1. Green Core derives actor and active scope from the authenticated context. The lab's actor field cross-checks the fixture, rather than establishing identity.

```json
{
  "actor": "ada",
  "workspace": "tur",
  "op": "teach-check-1",
  "record": "arrival-1",
  "action": "create",
  "kind": "check",
  "to": ["bo", "liv"],
  "prompt": "arrived",
  "validUntil": 1796403900000
}
```

The lab normalises known fields in `normalize()` and hashes the resulting fixed-shape data in `apply()`, including an ordered recipient list. For production, choose one canonical encoding and version it, reject unknown fields at ingress where appropriate, and define which order is semantic. Parameterise SQL, bound text/body length and render user text as plain text. A digest detects a changed operation in this system. It is neither encryption nor a substitute for authorisation.

### 2.3 Separate read projections

Think about three questions for each access. Is the account presently a member of this exact workspace and mode? Was this member generation individually included, or included in the accepted reviewed group selection? Which fields may their audience role receive?

The lab answers the first two through `current()`, `active()`, `party()` and `visible()`. `project()` answers the third. Before proposing changes, step through a single record with Ada, Bo and Kim. Membership gives Kim a roster row in the workspace, while lack of an audience grant removes the record from his view. The sender sees the chosen audience and responses. Each recipient sees their own response. For a plan, the participant and accepted contact have their permitted roles, an invited contact receives minimum invitation fields, and withdrawal removes that grant. Receipt lookup repeats visibility checks. Counts, exports and logs must respect the same boundary as direct reads.

**RLS** means PostgreSQL filters eligible table rows under a database role. It protects across the app's query paths, including a query whose author forgot a particular filter. Shape and role in the returned JSON still require a projection. Membership in a workspace is necessary and insufficient. A post-join filter must never be the sole protection for a private child table.

Use the actual non-owner app connection, a transaction-local verified actor and scope tied to the requested route, and explicit policies on every sensitive table reached by the app. Layers to inspect:

- `GRANT` establishes which operations the role can attempt. An app reader can receive only the reads it needs. Role membership, ownership, inherited grants and `BYPASSRLS` matter. `FORCE ROW LEVEL SECURITY` covers the table owner under normal policy enforcement. Superusers and bypass roles still bypass.
- `USING` controls visible existing rows, including rows a permitted update can target. `WITH CHECK` validates proposed rows for writes. An insert cannot set a foreign owner or audience simply because the app accepted the JSON. No write policy or grant means that path cannot write.
- PostgreSQL permissive policies combine using OR for policies that apply to the same operation. An extra broad reader policy can reopen the boundary. Keep internal job/receipt tables disconnected from a generic workspace reader and check role grants and policy inventory.
- A session variable set by the app inside a transaction is trustworthy only because the untrusted UI cannot access the database directly or invoke unvalidated SQL. Both session and route permissions are required. Default to deny when context is unset or stale. Do not reuse a connection in a failed transaction without rollback.
- A privileged function can bypass ordinary row policies. Prefer invoker functions and explicit predicates. If a small definer capability becomes necessary, fix the trusted search path, fully qualify its objects, restrict execute privileges and validate all inputs reviewed as user-controlled. Treat worker privileges as separate.

**Run locally:** use [`rls-lab.sql`](reference/teaching/rls-lab.sql) with a disposable PostgreSQL cluster and a lab administrator. Choose a cluster using its own approved fixture configuration. The script refuses any database name other than `gc_teaching`, creates a restricted role solely for reads in a transaction and rolls the teaching objects back. Owner credentials never enter the API.

```sh
psql --version
createdb gc_teaching
psql -X -v ON_ERROR_STOP=1 -d gc_teaching -f reference/teaching/rls-lab.sql
```

Expected output after the assertions is `RLS teaching cases passed, fixtures rolled back.` This PostgreSQL script is **unexecuted here**. The fixtures assert allowed and excluded users, reused IDs across workspace/mode, read-only privilege denial, inactive context and a new member generation. It demonstrates a SELECT policy, not production write policies, consent lifecycle, worker role or a response API grant. The chapter below describes how to qualify those separately.

Follow the current `asUser()` pattern when wiring actual routes. It already begins a transaction and sets `app.user_id` with transaction scope. An illustrative additional scope using parameterised values looks like this:

```ts
const rows = await asUser(session.user.id, async db => {
  await assertRequestedScope(db, workspace, mode)
  await db.query("select set_config('app.comm_workspace', $1, true)", [workspace])
  await db.query("select set_config('app.comm_mode', $1, true)", [mode])
  return readInboxProjection(db, scope)
})
```

Here `assertRequestedScope` and `readInboxProjection` are new application functions to implement and test. Read projected fields from rows visible to the app role. Bind `workspace` and `mode` from the authorised route and render only permitted fields. If edit permissions differ by actor, validate each requested transition and database write path. Have the DB and API tests check the real migration under the assigned app role. Do not give that role teaching administrator privileges.

| Failure | Inspect next |
| --- | --- |
| All rows visible | Compare `current_user`, table owner, role memberships, `rolbypassrls`, policy inventory and direct table grants. Repeat under the same role as the API. |
| No rows for Bo | Check `current_setting(..., true)` in the same transaction, mode, workspace, exact record key, audience generation, active status and child table permissions. |
| Sender can see too much | Check the view projection and any count/receipt/feed alongside base RLS. Verify any sender-recipient join on the complete composite key. |
| New actor sees old data after reuse | Check rollback/commit on exception, avoid session-level context and check refresh/account generation on the client. |

**Completion:** the restricted role returns the exact intended synthetic row set, hidden direct reads match missing IDs at the API, and each policy test fails if the audience/mode filter is removed in the disposable teaching environment. Repo integration additionally proves full migrations, worker/read/write roles and the real session in the target stack.

### 2.4 Make transitions executable

The lab changes one accepted record under `change()`, increments its revision, saves it and schedules jobs if required. Separate record revision (something changed) from schedule revision (old timers are obsolete). Use a transaction, a current authoritative timestamp and one lock order across commands that affect the same occurrence or membership. The lab's single-file write transaction simplifies ordering. PostgreSQL must establish equivalent ordering explicitly.

| Kind | Allowed progress | Reject or route elsewhere |
| --- | --- | --- |
| Message | Create once and display in eligible inboxes. Optional Important changes the cue at create time. | No response, service-delivery claim, thread, media or shared map entry in this slice. |
| Help | Sender creates, recipient acknowledges or offers, sender confirms one active offer, recipient may withdraw, sender cancels/resolves, server time can expire it. | Late offer on a closed request, outsider confirmation, or a confirmation with no matching current offer. |
| Immediate check | Sender chooses a preset and audience, recipient explicitly answers and may correct while open, creator may cancel. | Recipient bulk reads of replies, a default inferred answer, or triggering a new help request solely from the response. |
| Scheduled check | Proposal → consent → scheduled → due → overdue → one response or expiry. Subject can extend while allowed. Cancel and withdrawal invalidate future work. | Auto response from motion/location, a watcher joining late to see earlier responses, recurrence or automatic emergency-service notification. |

Start with a typed command test for each row in the table, then add negative cases. For example a versioned extension checks `expectedRev` before replacing the deadline and incrementing the schedule revision. Use `recordId` for stable identity across a retry. Use `opId` for the unique attempted action. Put the committed change and its receipt inside one transaction. Use a separate safe audit/event identifier without logging the raw message. Keep a reproducible test where the server commits and the network never returns a response.

**Completion:** every accepted command in an integration test changes one intended state, every terminal command follows the approved rule, and a replay from the same eligible actor cannot create another record, response, job or visible alert.

For review, express that workflow as a thin endpoint service. This example uses proposed function names and assumes the current app session was verified upstream. The lock must use the same ordering discipline as revocations and worker transitions.

```ts
return asUser(session.user.id, async db => {
  const scope = await assertRequestedScope(db, workspace, mode)
  await lockCommunicationScope(db, scope)
  const actor = await requireCurrentMembership(db, scope, session.user.id)
  const prior = await replayEligibleReceipt(db, scope, actor, command)
  if (prior) return prior
  const change = await validateAndApplyCommand(db, scope, actor, command)
  if (change.kind === "rejected") return change.result
  await enqueueApprovedJobs(db, scope, change)
  return saveReceipt(db, scope, actor, command, change.result)
})
```

If an error occurs after the business write but before saving the receipt, the enclosing transaction must roll back both. If the commit succeeds but the connection breaks before the client receives the response, the next eligible retry returns the receipt. The helpers must enforce this order and distinguish replay mismatch from a new action. Use a uniqueness constraint on the complete receipt key as a second line of defence. Persist denied attempts only if separately justified and privacy-scoped.

## 3. Build the interaction flows

### 3.1 Sender, recipient and excluded user

#### Exercise the actual HTTP handler

Read `server.mjs` from `dispatch()` down. The method and path select a handler. Mutation requires the expected origin. A bounded JSON parser reads the body. The lab cookie maps to the fixture account, the fixture maps to a workspace, and `Store` still decides each record. Keep the server-provided eligible roster as the starting options; it does not grant read access to requests.

| Lab endpoint | Expected result | Proposed production shape |
| --- | --- | --- |
| `POST /session` | Sets a fixture cookie; restarts invalidate it. | Existing authenticated session. Never port the fixture selector. |
| `GET /inbox` | Viewer-scoped snapshot with server time, eligible names, records and attention references. | `GET /api/workspaces/:ws/communications` with an authorised workspace and mode, bounded page, no-store. |
| `GET /record?id=…` | Viewer projection or generic 404 `unavailable`. | Direct path keyed by complete scope and ID. Same eligibility as snapshot. |
| `POST /actions` | `200 accepted` on commit or identical eligible replay; `409` on domain rejection in the lab. | Authenticated, typed command route in that scope. Give malformed payload, lost session and a legitimate domain conflict distinguishable handling. |
| `GET /receipt?op=…` | Original accepted revision when eligible, otherwise 404. | Scope-bound replay lookup. `404` means no visible receipt, not proof that the first attempt never applied. |
| `POST /block` | Stops new fixture requests from that account. | Separate approved account preference. Define what the block should do to existing agreements before integration. |

With the server running, this PowerShell lab exercise uses two separate cookie objects. `gcBody.validUntil` is an absolute deadline for attempting the command, not the resulting record's lifetime. A fixed expired timestamp would correctly be rejected.

```powershell
$gcBase = 'http://127.0.0.1:4176'
$gcOrigin = @{ Origin = $gcBase }
Invoke-RestMethod "$gcBase/session" -Method Post -Headers $gcOrigin `
  -ContentType 'application/json' -Body '{"actor":"ada"}' -SessionVariable gcAda
Invoke-RestMethod "$gcBase/session" -Method Post -Headers $gcOrigin `
  -ContentType 'application/json' -Body '{"actor":"bo"}' -SessionVariable gcBo
$gcBody = @{
  actor = 'ada'
  workspace = 'tur'
  record = [guid]::NewGuid().ToString()
  op = [guid]::NewGuid().ToString()
  kind = 'check'
  action = 'create'
  prompt = 'arrived'
  to = @('bo')
  validUntil = [DateTimeOffset]::UtcNow.AddMinutes(5).ToUnixTimeMilliseconds()
} | ConvertTo-Json -Compress
Invoke-RestMethod "$gcBase/actions" -Method Post -WebSession $gcAda `
  -Headers $gcOrigin -ContentType 'application/json' -Body $gcBody
Invoke-RestMethod "$gcBase/actions" -Method Post -WebSession $gcAda `
  -Headers $gcOrigin -ContentType 'application/json' -Body $gcBody
(Invoke-RestMethod "$gcBase/inbox" -WebSession $gcBo).records
```

Expect `code=accepted` and then `replay=True` in the second write, and one new check in Bo's inbox. Try the read under a fresh Kim session. No record should appear. This shell/browser path is **run locally**. The corresponding handler cases were executed using a stream adapter. On hosts that permit loopback, exercise the real fetch path too:

```powershell
$env:GC_REAL_HTTP = '1'
try {
  node --test reference/workflows.test.mjs
} finally {
  Remove-Item Env:GC_REAL_HTTP
}
```

#### Wire the repository API and frontend

1. Place communication routes under the existing authentication and origin boundary in `apps/server/src/app.ts`. Use a feature-specific module where that pattern fits the current repo. Parse a typed request once, reject oversized bodies, bind the active mode and workspace, derive actor from the validated session, and enter `asUser()`. Reconcile revocation of the session with the repository's write critical section. A route URL segment is not an authorisation grant.
2. Call the write service under its transactional protocol. Return a small result carrying explicit disposition, revision and safe correlation. Only log redacted event tags. Excluded and unknown records produce the same status and body. Do not return an error that reveals who blocked the sender or which account exists outside the permitted roster.
3. React integration starts with `App.tsx`, existing sheet and focus patterns, local language keys and `ui/announce.tsx`. Use recent private snapshots and plain text. Match the [wireframes](wireframes.html) and current UI contract. A message can have an **Important** flag. A dedicated **Ask for help** action has its own response flow. Do not reuse the official warning area for addressed messages.
4. Sender chooses named recipients or confirms a resolved group list. Preview actual names plus message type. Server revalidates at submit time. If the group changed, return to selection, retain draft text and require a renewed confirmation. For context actions, check §5 before exposing a selected object.
5. Recipient sees an inbox card with sender, type, time and relevant actions. Help has discernible text and shape in addition to colour. Keep the on-screen action available without audio and preserve focus during polling.
6. Excluded users see an empty/scoped inbox and no direct record, response list, count or alert. If a session changes while the request is pending, discard all results belonging to the old account and scope.

Example versioned response contract to implement around the actual service. The reaction to an empty or stale session is deliberate local state clearing, followed by reauthentication.

```ts
type CommandResult =
  | { code: "accepted"; revision: number; replay: boolean }
  | { code: "stale_revision"; revision: number }
  | { code: "selection_changed" }
  | { code: "expired" }
  | { code: "unavailable" }

function commandPath(workspace: string) {
  return "/api/workspaces/" + encodeURIComponent(workspace) + "/communications/actions"
}
```

The lab reports `rev` and optional `replay`. This is an **integration example** using explicit field names. Choose one actual transport schema, share its validator and keep API tests consistent. An HTTP handler should distinguish an authoritative business rejection from a broken/truncated response and an unavailable result. See §4.2 before deciding whether to remove a pending operation.

**Troubleshoot:** `403` in the lab often means missing Origin or mismatched actor/workspace. `401` typically means the fixture session was lost on restart. `404` can be intentional privacy behavior. A blank inbox after a confirmed write calls for checking selected account, scope and committed row via the correct profile. A status badge alone cannot diagnose an access decision.

**Completion:** V01 and V04–V06 pass on real routes using the app database role; the eligible user gets a record and sees the correct fields; close/reopen and late old-account responses preserve the new user's state.

### 3.2 Immediate welfare checks

1. Add finite preset and response enums. The supplied `store.mjs` uses `prompts` and `answers` sets. Connect those to locale keys and choose the primary answer from the prompt. Arrival uses **Jeg er framme**. A general check uses **Det går bra**. Secondary choices can be **Jeg er forsinket**, **Kontakt meg** and **Jeg trenger hjelp**. Avoid text that implies status when no one answered.
2. Store accepted responses through `respond()` semantics: identify the actor's current party row, replace only that actor's response and use server time. The creator sees their selected eligible recipients and response summaries, while each recipient sees their own submitted reply. If B requests help, acknowledge this reply in the check and offer a separate, prefilled help action. The recipient confirms named people before sending it.
3. Build the help card with distinct **Sett**, **Jeg kan hjelpe**, **Bekreft**, **Trekk tilbudet**, **Avlys** and **Ferdig** actions where appropriate. In `changeHelp()`, withdrawing converts the current offer to acknowledgement and clears any matching confirmation. The creator can confirm only a current eligible offer. Other recipients cannot see each other's detail by default.
4. Preserve a compact keyboard/touch flow. Initial recipient selection may take several steps. From an open card a participant can send a normal answer in one deliberate action. Use the existing announce/focus handling and make alternate states legible with labels instead of changing colour alone.

| Scenario | Recipient sees | Sender sees |
| --- | --- | --- |
| Immediate check arrives | Question and one primary response. | Named audience with pending responses. |
| Response accepted | Own response and timestamp if part of the approved projection. | Current response summary with time for eligible participants. |
| Help offered | Their own offer or confirmation. | Eligible offers, with one explicit confirmation. |
| No response | An open actionable card within validity. | Waiting / no reply. No inferred wellbeing, availability or delivery. |
| Help cancelled or resolved | Current terminal state, if still entitled to view. | Same committed outcome. Earlier notification click re-fetches it. |

Run the supplied “immediate check” and “assistance acknowledges” tests and re-run V02–V03 on the mounted paths. Common mistakes include advancing assistance on notification click, sending help automatically from a choice in a welfare check and treating a changed response as an additional recipient. Diagnose by comparing the stored response rows and visible fields under separate actors.

### 3.3 Scheduled and activity-based prototype

1. Provide **Tilbake innen** and **Framme innen** on one agreement model. The first screen chooses the participant, deadline and optional context. Make grace and contact notification settings secondary. Default to manual follow-up. Treat a self-arrangement's confirmation as consent by the subject.
2. For a proposal to someone else, show the person, deadline, proposed watcher and follow-up terms. The subject must agree before active work. A watcher only sees the permitted invitation and separately chooses to participate. In the lab `visible()` and `project()` suppress response fields for an invited watcher. A completed or withdrawn arrangement cannot be reopened by a late watcher acceptance.
3. On due, show **Tid for innsjekk** and one prominent action. A delay response records an answer. **Flytt frist** keeps the plan active by changing the deadline. Distinguish the buttons and ask for the current revision for an extension. During grace show the deadline. After grace show **Ikke svart ennå** and **Følg opp** only to permitted roles.
4. Create the job only after agreement, and revalidate consent, deadline revision and membership before emitting an attention cue. A contact branch is opt-in for the trial, independently of the participant's ordinary reminder. Cancel, withdrawal, role loss or expiry suppresses future work. See §4.1 for the actual timing/worker implementation.
5. Use a safe optional activity label and keep source linkage and visibility separate. Finish the appointment explicitly even if an activity moves or is deleted. An unavailable activity can disappear from the projection without changing the accepted deadline. See §5 for implementation rules.

```mermaid
stateDiagram-v2
    [*] --> Proposed
    Proposed --> Scheduled: Subject agrees
    Proposed --> Expired: Deadline without consent
    Scheduled --> Due: Server deadline
    Due --> Overdue: Grace ends
    Scheduled --> Responded: Early check-in
    Due --> Responded: Check-in
    Overdue --> Responded: Late check-in within window
    Overdue --> Scheduled: Subject extends
    Overdue --> Expired: Window ends
    Scheduled --> Cancelled: Cancel or withdraw
    Due --> Cancelled: Cancel or withdraw
```

Map presentation to existing UI rather than copying the fixture profile selector. Use compact sheets, no countdown or hold gesture for normal interactions, visible named recipients and plain language. Evaluate keyboard focus, zoom, touch, landscape and screen reader. Keep controls useful at 390 px and 1280 px.

| Bokmål | English |
| --- | --- |
| Meldinger · Ny melding · Viktig | Messages · New message · Important |
| Be om hjelp · Sett · Jeg kan hjelpe | Ask for help · Seen · I can help |
| Be om innsjekk · Avtal innsjekk | Ask to check in · Arrange a check-in |
| Tilbake innen · Framme innen · Flytt frist | Back by · Arrive by · Change time |
| Det går bra · Jeg er forsinket · Kontakt meg | I’m OK · I’m delayed · Contact me |
| Venter på svar · Tid for innsjekk · Ikke svart ennå | Waiting for a reply · Time to check in · No reply yet |
| Avlys · Trekk meg · Ferdig | Cancel · Leave · Done |
| Kunne ikke bekrefte. Sjekk eller prøv igjen. | Couldn’t confirm. Check or try again. |

**Completion:** a fixture walkthrough demonstrates subject acceptance, watcher visibility, late response, ordinary follow-up and exclusion. V11–V16 are the separate target qualification. Recurrence, background location and unattended escalation remain outside this phase.

## 4. Handle devices, timing and recovery

### 4.1 Scheduling and commit order

#### Learn what the lab timer actually does

1. Read [`time.mjs`](reference/time.mjs). A clock reading like Oslo 02:30 can be skipped in spring or repeated in autumn. `scheduleInstant()` converts the supplied offset to UTC, formats it in the named timezone, and rejects it if the displayed local time disagrees. `localAt()` constructs the local representation from an instant.
2. Read `when()` in `store.mjs`. It bounds proposed deadlines, interprets grace as elapsed minutes and sets a final close window. `changePlan()` enforces eligible actor, fresh revision, increased deadline and fixed agreement constraints for extension.
3. Follow `schedule()` from create/change. It uses `INSERT OR IGNORE` against a unique key representing the workspace, record, schedule revision, purpose and target. It queues due only for an accepted subject. A missing-response job additionally requires opt-in and an accepted current watcher.
4. In `server.mjs`, `lab()` sets a repeating timer to `tick(now())`. The timeout is merely how the lab checks. The jobs and deadlines are stored in SQLite, which is what lets restart recover pending jobs. `tick()` reads due jobs, rechecks current state, writes an attention row or marks suppressed, and updates job status in one transaction. `notices()` filters stale cues again on reads.
5. `project()` derives due/overdue from the server clock and agreed deadline. The acknowledgement screen can show the correct overdue status even if a reminder worker is unavailable. Worker status remains a separate operational concern.

Run the time, restart and tick cases using the test filter:

```sh
node --test --test-name-pattern="schedule|background|restart|extension|overdue" reference/workflows.test.mjs
```

Expected examples include a time-gap rejection, a one-hour difference between two legitimate autumn offsets and one due cue after a restart. At grace the old due nudge can be suppressed. After the close window nothing new is emitted. With the browser open, choose a deadline a few minutes ahead and one minute of grace to observe the same state changes.

#### Implement the target schedule model

1. Collect a local date/time and IANA zone using readable controls. Try a vetted local calculation using the actual supported platform or a qualified timezone helper. If the local time maps to no instant, ask the person to choose a valid time. If two offsets are valid, show both choices. Validate again on the server and retain both UTC instant and the local agreement. Changing travel timezone affects display, not the agreed instant.
2. Define `dueAt`, `graceEndsAt = dueAt + graceMinutes` and `expiresAt` in the target contract. Use UTC `timestamptz` with stored zone/offset metadata. Do not use phone time to authorise sending. For early reminders decide whether they are a distinct consented purpose before adding them.
3. In one DB transaction write the approved occurrence and one job per allowed purpose/target. Add a unique key with workspace, mode, occurrence, schedule revision, purpose, target generation and channel, and an index for due pending jobs. Revalidate consent and serialize close/answer/reschedule with intents created from the same occurrence. Make manual follow-up an ordinary user command.
4. For a DB-only worker, lock a bounded due batch and record results in one short transaction. For a worker that must call a service, claim and commit a lease first. Re-read the current record/actor generation/opt-in under the appropriate role before the side effect. Fence completion with the same lease. Record provider outcome separately. Keep locking order explicit for worker and writer, and never hold an open DB transaction around a network call.

**Integration example** for the claim step. The proposed `communication_jobs` table is separate from Green Core's map sync. In addition to the keys above it needs an opaque PK, state, lease deadline, fence bigint default 0 and bounded attempts. This SQL was not executed in this environment.

```sql
WITH eligible AS (
  SELECT id
  FROM communication_jobs
  WHERE run_at <= statement_timestamp()
    AND expires_at > statement_timestamp()
    AND (state = 'pending' OR
         (state = 'leased' AND lease_until <= statement_timestamp()))
  ORDER BY run_at, id
  FOR UPDATE SKIP LOCKED
  LIMIT 25
)
UPDATE communication_jobs AS j
SET state = 'leased',
    fence = j.fence + 1,
    lease_until = LEAST(j.expires_at, statement_timestamp() + interval '30 seconds')
FROM eligible
WHERE j.id = eligible.id
RETURNING j.id, j.fence, j.schedule_revision, j.expires_at;
```

The replacement worker obtains a newer fence if the first worker stalls. An illustrative settle query uses `WHERE id = $1 AND fence = $2 AND state = 'leased' AND lease_until > statement_timestamp()`. Require one affected row to accept the completion. Zero rows means the lease state changed. Requeue only retryable outcomes with bounded backoff, honour retry-after when appropriate, and expire work at the earlier of record validity and policy TTL. Keep the job record for a defined operational window and purge it consistently.

[The teaching tests](reference/teaching/conditional.test.mjs) execute a pure lease/fence exercise with injected time. Run `node --test --test-name-pattern="lease" reference/teaching/conditional.test.mjs`. Expect an expired lease to be taken by worker two and a completion from worker one to be refused. This demonstrates fencing semantics. The actual DB claim needs V13 with two database connections and overlapping transactions. Parallel reads selecting the same job without locking, or using an update without a fence, fail the intended test.

Network delivery cannot be made exactly once by fencing the database alone. A successful external request followed by a crash can still produce duplicate presentation. Use a scoped dedupe key and generic message, recheck state at click and bound retries, especially if provider outcome is ambiguous. If the queue is stopped before grace and wakes after expiry, record suppression and never send a stale action.

**Completion:** test server-controlled gap/overlap, competing subject response, expired job, restart, consent withdrawal, stale fence and extension across an old reminder. Compare application record state, due queue state and device presentation separately. Defer recurrence until calendar semantics, capacity and actual need are agreed.

### 4.2 Recover without sending stale work

#### Read and reproduce the current outbox

`pendingQueue(storage, scope)` is a small browser adapter. It saves one user-confirmed command under the actor/workspace key before sending. On retry it reuses the same op ID, record ID and payload. If the validity time has passed, it looks for an authorised receipt and does not perform another write. A successful lookup clears the entry; a missing receipt remains ambiguous. In the lab `app.mjs` calls this from `send()` and `retry()`, and repeats `refresh()` to see current state.

Use the “same operation replays after response loss” test. It commits a request and simulates losing the response, uses a second queue wrapper over the same storage, shows that another actor cannot access that scope, then reconciles the original outcome. For a manual exercise, attempt a normal action, keep its exact body and op ID, and replay it once. Confirm the response carries the replay marker and Bo has one record. Compare with modifying the text while retaining the op ID and with letting an offline attempt expire before retry.

| Term | Why it matters in offline code |
| --- | --- |
| Draft | Editable and not yet approved for publishing. A draft does not become a send when the network returns. |
| Confirmed pending command | Frozen payload, identity and valid-until time. May have reached the server even if no response came back. |
| Receipt | Server evidence of one committed command for an eligible actor. No receipt in this view is not a negative acknowledgement. |
| Snapshot | Current allowed rows and projections. A later snapshot can show a new revision after the original command is accepted. |
| Recovery | Separate the question “did this command apply?” from “what is the current state?” and handle each with the appropriate read. |

#### Adapt it to Green Core

1. Inspect `local-db.ts` (Dexie) and `sync-client.ts` (map outbox, batching and recovery); keep communication in its own records. Add dedicated storage names and keys for contract version, account/generation, workspace, mode, op ID and local expiry. A browser cache should have minimal private fields, a concrete TTL and a tested purge path.
2. Persist the confirmed payload and its scope inside a Dexie transaction **before** attempting HTTP. Keep unfinished composer data separate. Use one tab-safe transition on the pending row so two tabs do not treat the same action as independent attempts. Server idempotency still protects against repeats across tabs or devices.
3. When transport fails, retain the row and the exact input. Use a user-controlled check or retry for uncertain urgent actions. If a current receipt is obtainable, record its accepted revision. If an authoritative domain rejection arrives, show the relevant action and retain an editable draft where useful. If the session changed, lock/purge according to policy. A gateway response, missing receipt, partial JSON or auth loss must not be treated as a domain rejection.
4. When validity passes, stop application writes for that operation and query a scoped receipt. Indicate uncertainty when neither acceptance nor definite rejection can be established. Only the person can decide to start a fresh request. If cancelling while offline, show pending cancellation until a new committed state is visible.
5. On account/workspace change abort network requests, clear current sensitive views, reset the snapshot generation, retire scoped worker state where supported, and clear private cached rows/commands according to the rights policy. Do not rely on a unique screen title or the database name alone for isolation.

An **integration example** of a local pending row and fetch:

```ts
type PendingCommunication = {
  accountId: string
  memberGeneration: number
  workspaceId: string
  mode: "live" | "exercise"
  opId: string
  requestBytes: string
  expiresAt: number
  state: "pending" | "sending" | "unknown" | "expired"
}

async function loadInbox(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  })
  if (!response.ok) throw new Error("Could not fetch this inbox")
  return parseInbox(await response.json())
}
```

`parseInbox()` is the target contract validator. Each caller captures account/workspace/mode generation and a request counter before it fetches, then applies results only if the counter is latest for the same scope. Changing scope both aborts the request and changes the generation. Aborting alone can't prevent applying a response that already resolved. Stop foreground polling while hidden, refresh on return and after accepted writes, and back off on network errors. The lab orders recent records by row ID and caps the visible list. For the target service use bounded queries and stable pagination.

The first Dexie store in this **integration example** has a compound key. Adopt the equivalent inside whichever storage layout the project approves, after reviewing the current Dexie migrations.

```ts
import Dexie, { type Table } from "dexie"

type PendingKey = [string, number, string, "live" | "exercise", string]

class CommunicationDB extends Dexie {
  pending!: Table<PendingCommunication, PendingKey>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      pending: "[accountId+memberGeneration+workspaceId+mode+opId],expiresAt",
    })
  }
}

// pending was made once from the confirmed action, using the current scope.
await db.transaction("rw", db.pending, async () => {
  await db.pending.add(pending)
})
// HTTP begins only after that transaction resolves successfully.
```

The local uniqueness key prevents recording two copies of the same operation. The UI must preserve one op ID for that confirmed intent and synchronously prevent accidental duplicate clicks. Put any cross-tab claim state in the same store transaction. If Dexie cannot persist because the quota is exhausted or storage is disabled, retain the text in the open editor and show a clear retry path. Do not show a durable pending state and silently attempt publication from a path that cannot recover it. Agree and test the necessary cache/rights policy before storing personal payloads offline.

#### Recover replicas and backups deliberately

Start with recent authoritative snapshots. Add incremental reads only if measured load or latency justifies them. A cursor is a marker that says everything before it was safely observed. If transaction A obtains sequence 10 but commits after transaction B at 11, a client that advances beyond 11 before 10 commits can miss row 10. Reuse the existing `sync.ts` principle of consistent locking for writes whose order matters, or prove another commit-ordered publication design. Handle revocation with purge/resnapshot plus scoped tombstones only if those are safe to reveal. Keep workspace map cursor and communication receipt independent.

For restore, rehearse before enabling workers against the restored dataset. Hold sends during recovery, reconcile retained permissions, invalidate stale registrations and session epochs, suppress expired or resurrected jobs, then obtain fresh views under each role. Test a restore with a pending client operation and an activation record that did not survive the backup. The UI must distinguish the known current state from the original uncertain attempt. Do not auto-replay a restored batch of old urgent jobs.

**Completion:** V05 and V06 demonstrate commit/timeout, authority loss, browser restart, app role access, same ID replay, explicit expired handling, stale fetch discard and restore safety. Exercise a client with a clock set ahead or behind. Local estimates never relax the server's validity check. Test a disconnected signed-out browser, not just a healthy session.

### 4.3 Attention experiment

#### Understand the supplied code first

`notify()` in [`reference/web/app.mjs`](reference/web/app.mjs) compares the current notice sequence against what it last saw. It skips initial backlog, announces new attention and plays an optional short foreground tone only after the user opts in. It can call the service-worker registration's `showNotification()` while that client is running. [`reference/web/worker.js`](reference/web/worker.js) handles notification click and opens/focuses the lab. It contains no remote subscription or `push` event listener.

[`notification-policy.mjs`](reference/notification-policy.mjs) prepares a generic refresh payload, derives a short TTL from validity and classifies provider responses. New [teaching helpers](reference/teaching/conditional.mjs) call an injected authorisation lookup and a fake transport with an opaque device reference. Execute them with:

```sh
node --test --test-name-pattern="nudge|provider" reference/teaching/conditional.test.mjs
```

Expect no send on revocation, superseded revision, expired target or opt-out. A fake 201 becomes `provider_accepted`, a fake 410 removes the subscription in the adapter's proposed lifecycle, and simulated response loss produces `unknown_acceptance`. These assertions test policy, not actual browser display or provider reach.

#### Build the separate hardware spike after authorisation

1. Use an isolated secure test origin and an explicitly opted test device. Reuse the existing Green Core Workbox worker only later, after integration acceptance. For the spike there is one relevant worker per test scope. Request permission from a click and handle granted, denied and unsupported. Apple's documentation covers Web Push for iOS/iPadOS 16.4 and later Home Screen web apps. Compare the installed mode and an ordinary tab on actual supported versions. Background behavior depends on platform, permissions and device state. See S9 in the [source register](sources.md#delivery-and-time).
2. Generate a VAPID keypair for the spike locally using the pinned, reviewed `web-push` package described in [sources](sources.md#software-transfer). Keep the private key on the server with the experiment's secret mechanism. Only the public key goes to `PushManager`. An isolated package setup would be `npm init -y`, then `npm install --save-exact web-push@4.0.0`, review lock and Node engines, and use `npx --no-install web-push generate-vapid-keys --json` in its private environment. The generator outputs sensitive material. Do not copy its private output into a test log. These are **conditional run locally** steps and were not performed here.
3. Bind subscription registration to the authenticated account/device via a same-origin endpoint with schema limits. Treat an endpoint and its keys as sensitive. Require vetted provider destinations and strict egress configuration. Do not send to arbitrary URLs submitted by a client. A shared browser sign-out, revoked membership or new subscription must invalidate or rebind previous registrations correctly. Unsubscribe and remove the stored registration on opt-out where possible, and suppress new intents immediately server-side.
4. Enqueue a refresh-only signal using an opaque device reference and the currently authorised record generation. Check again when claiming it. Apply TTL and bounded backoff. After sending record provider acceptance, explicit removal on invalid endpoints, retryable failure or ambiguity. Do not include private text, coordinates, participant names, group names or identifying URLs in the visible notification.
5. On the actual worker push event validate the expected version/signal and show a generic **Åpne Green Core**. Click navigates to a same-origin inbox, closes the cue and fetches the currently authorised record list. It must accommodate a record already cancelled or a closed session.

Illustrative browser subscription handler. Add feature detection, shared worker installation/readiness, same-origin mutation protections and structured response/error handling to the actual spike.

```js
async function subscribeFromClick(registration, vapidPublicBytes) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return { state: permission }
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapidPublicBytes,
    })
  const response = await fetch('/test-subscriptions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(subscription.toJSON()),
  })
  if (!response.ok) return { state: 'registration-unverified' }
  return { state: 'registered-for-test' }
}
```

`vapidPublicBytes` represents the exposed public VAPID key decoded from base64url into a byte buffer. The `/test-subscriptions` endpoint is hypothetical. Implement it per the authenticated device binding above before attempting an actual send. Existing lab notification permission alone cannot register a remote subscription.

Illustrative transport glue around authorised database loading and policy:

```js
import { sendNotification } from 'web-push'
import { pushIntent } from './reference/notification-policy.mjs'

const intent = pushIntent({ now: Date.now(), expires, current: stillAllowed, optedIn })
if (intent) {
  const result = await sendNotification(trustedSubscription, intent.payload, {
    ...intent.options,
    vapidDetails: experimentKeys,
  })
  recordProviderStatus(result.statusCode)
}
```

In the actual spike `trustedSubscription` is the revalidated server object. Create the valid VAPID subject and keep `experimentKeys` on the server. Catch and classify status codes/errors from the adapter, handle lost responses separately, and enforce the lease/TTL bounds. Provider acceptance does not mean a cue was presented. For integration design keep four distinct observations: accepted by Green Core, accepted by a provider, presentation observed where measurable, and an explicit answer by a person. A click indicates neither understanding nor acceptance of assistance.

**Completion:** run T01–T03 from [verification](verification.md) with a real device matrix and approved synthetic content. Record open/closed and foreground transitions, Focus/mute, permission denied, replacement device, stale/revoked membership, late reconnect and deleted/expired records. No persistent content leak on lock screen. Retain the device-independent inbox and manual fallback. The lab and this edition do not execute the network provider path.

## 5. Keep the private hand-off available

### 5.1 Attach the smallest permitted activity context

Keep setup optional. Open `apps/web/src/task-links.ts`, `task-planning.ts`, `activity-templates.ts`, `route-waypoints.ts` and `RoutePlanner.tsx`. Locate where an item stores its stable ID, how route waypoints and tasks are separated and how personal/exercise scope affects access. An association can make “back by” meaningful, but the task owner and the viewer of an addressed request can be different people.

1. Choose between a protected source reference and an explicitly shared display label. A protected reference requires reauthorising the source for every viewer and hides when access is lost. A copied label becomes part of the communication record and follows its audience and retention.
2. Display exactly what will be shared in the final confirmation. Include the context type and label if allowed. Avoid implicit inclusion of attached notes, map extents, user-provided search text or full route geometry. Let the person remove context before sending.
3. Store the association under the communication envelope. Preserve task/source lifecycle separately. Activity changes never silently reschedule or cancel a confirmed agreement.
4. Recheck any live link after revocation or removal. A display label stays according to the chosen projection/retention policy. Decide if the operator needs an explicit remove/redact action for snapshots. Keep both forms out of generic workspace export and notification bodies unless a specific policy says otherwise.

Illustrative typed projection:

```ts
type ActivityContext =
  | { kind: "task-reference"; itemId: string }
  | { kind: "approved-label"; label: string }

async function activityLabel(viewer: Viewer, scope: Scope, context: ActivityContext) {
  if (context.kind === "approved-label") return context.label
  const source = await readAuthorisedTask(viewer, scope, context.itemId)
  return source?.title ?? null
}
```

Call the projection only after the viewer passes communication authorisation. `Viewer`, `Scope` and `readAuthorisedTask` represent locally implemented types/services. The lab's `activityLabel` is a limited pasted synthetic string. It has no source ACL, geometry read or automatic schedule. Exercise V15 before integrating actual links.

### 5.2 Preview a one-shot point if accepted

Inspect the existing one-shot behavior in `RoutePlanner.tsx` and the coordinate and location handling in the repo. Prefer a chosen map point when that meets the use case. For **Legg til posisjon / Add location**, request a single reading only after a deliberate choice and only where approved. Display point, capture time and accuracy. On deny, timeout or invalid age keep the send action usable without a location. Do not put the fix in a notification, a route query, logs, unrelated cache/archives or an automatic external geocoder.

The [teaching helper](reference/teaching/conditional.mjs) `locationPreview()` accepts a synthetic sample only after selection and verifies the age, bounds and accuracy. To run the example:

```sh
node --test --test-name-pattern="location preview" reference/teaching/conditional.test.mjs
```

An **integration example** for using it after a user action:

```js
navigator.geolocation.getCurrentPosition(
  ({ coords, timestamp }) => {
    const point = locationPreview({
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: coords.accuracy,
      timestamp,
    }, { selected: true, now: Date.now(), maxAgeMs: 60_000 })
    showPreview(point)
  },
  () => showPreview(null),
  { timeout: 8000, maximumAge: 0 },
)
```

The snippet assumes that a feature owner approved the location scope and that the caller checks support, secure context, component lifetime and current workspace before applying a callback. Revalidate policy at final submit. A disappearing or stale point shows draft without the point. If the system retains a submitted point for the authorised recipient, make that retention and visibility explicit. Do not interpret browser geolocation accuracy as the person's wellbeing or exact future position.

**Completion:** preview shows a confirmed sample or an easy send-without-point path. Fixtures cover invalid bounds, denied/stale location, revoked audience, disappearing source linkage, export/log exclusion and physical devices at the feature's actual acceptance level.

### 5.3 Implement phone and message hand-off independently

1. Open `preparedness.ts` and its private storage use. Add an optional `phoneE164` only when the local contact slice is accepted. Preserve title/method/text and distinguish untyped old rows from a saved empty phone. Validate editing, clearing and cold-reopen. Exclude phone data from unrelated backups, exports, map data and shared requests.
2. Resolve a good action for telephone, SMS/share or copy. Use a validated `tel:` for deliberate contact and the documented recipient-only iPhone `sms:` form with preview and copy. Call Web Share directly from a fresh user action if supported and cope with abort. On desktop keep selectable text even if no phone app handles the URI. No handset hand-off is recorded as delivery.
3. Keep one compact emergency number entry separate from ordinary contact properties and use the recognised Norway sources. Test the destination using interception or by calling a consenting test contact. Do not place a real emergency call for validation.

Run H01 in [verification](verification.md). For a no-provider example, see the tested hand-off helpers in the [historical archive](historical/README.md) under the earlier `reference-implementations/handoff.mjs` and its tests. Apply the URI and copy behavior in this chapter if historical instructions differ. The current inbox lab exercises shared communication. Device contact handling requires H01.

**Completion:** existing contact rows still round-trip; unsupported handlers, denied clipboard and cancelled share have practical fallbacks; archive and production data exposure are verified with a test canary.

## 6. Verification, troubleshooting and completion

### 6.1 Run a useful verification sequence

| Step | Command or verification | Evidence to record |
| --- | --- | --- |
| 1 · Local invariants | `node --test reference/workflows.test.mjs reference/teaching/conditional.test.mjs` | Test names, Node/OS, absolute result. Check record/recipient/state/consent/clock, transport policy, response loss and fences. |
| 2 · Fixture routes | Run §3.1 under a host that permits local TCP; compare Ada/Bo/Kim/Eli in independent profiles. | Exact HTTP status/body shapes, no-store, response differences, pending/retry and platform. |
| 3 · PostgreSQL lesson | Run the guarded SQL fixture under §2.3 then use a new, disposable genuine Green Core DB and migration chain for integration. | Engine version, migration checksum, actual API/worker/current roles, allowed/denied case matrix. Guarded SQL pass does not prove other roles. |
| 4 · Target integration | Run current `npm run typecheck`, `npm run test`, narrow Playwright flows. Extend existing tests for real authority and persistence. | Exact base/head, command, result, environment and fixture. Check previous data and schema migration. |
| 5 · Failure cases and real devices | Work through V01–V16 and T01–T03 with relevant capabilities, invoking applicable H01 cases. | Observation timing, selected roles, retained or invalidated data, unsupported modes and genuine user responses. |
| 6 · Operating approval | Restore exercise, worker/DB handoff, retention/erasure and real participant scope. | Applicable M2 requirements, operator agreement, approved device modes, recovery procedure, release review. |

For database security, test through both an exact SQL role and the real HTTP endpoints. Use a separate identity for each actor. Include deliberate negative fixture decisions:

- No context and wrong workspace/mode, unrelated member and elected coordinator.
- Changed recipient list, reused record ID in another workspace/mode, removed member and rejoin with a new generation.
- Stale session and multi-tab/account switch with an in-flight refresh.
- Direct record, recipient list, receipt, exports, aggregate/unread count, trigger/queue, click and restore.
- Grant inventory, SELECT cross joins and any view/helper reached by the restricted role. Test INSERT/UPDATE `WITH CHECK` cases for every permitted write path as well as denied non-writer access.
- Device unsubscribe and device epoch replacement, provider egress allowlist, generic lock-screen body and no raw endpoints/keys in logs.

Use a table with expected allow/deny **before** running the scenario. Compare response shape as well as counts. Test assistant-generated and manually generated migration SQL with the application's role, not only as the owner. Use tests that fail if the protected fence is absent. Do this in disposable synthetic data only.

### 6.2 Debug from the lowest failing boundary

| Symptom | First question | Next action |
| --- | --- | --- |
| Sender success with no recipient card | Did the authorised record commit, and is this the current audience generation and workspace? | Verify the receipt, read projection from correct role, then inspect UI request cancellation/generation. |
| The wrong person sees information | Does the record escape in DB, API shape, cache, projection or worker? | Reproduce in restricted role, narrow reachability, then sweep direct/aggregate/export/cue paths before retry. |
| Opening a cue reports a closed item | Was the cue already presented before a response, expiry or cancellation? | Refetch current state and preserve the terminal result. Inspect revision, TTL, worker and provider observations separately. |
| Browser allowed notifications but there is no sound | Is tab sound enabled with user input and the tab visible? Is the OS sound mode suppressing a cue? | Check permission and the observed presentation path. Keep visual acknowledgement usable. |
| After apply then timeout, Retry creates duplicates | Did the op ID, record ID or canonical payload change? Did receipt save atomically? | Inspect scoped repository rows and test post-commit response loss. Keep replay idempotent. |
| A timer fires for an old deadline | Does the old job retain a lease? Was revision checked before dispatch? | Compare due instant, worker claim and current consent. Suppress stale job before provider call and fence completion. |
| Timestamp is displaced by one hour | Was local time interpreted with the intended IANA zone and offset? | Re-run parser with both DST offsets, then inspect server-stored UTC and local display separately. |
| Fresh alert from a restored database | Did restore resume jobs before reconciling membership and expiry? | Pause job processing, reconcile scopes, repeat restore checklist and check pending clients. |
| PostgreSQL lesson fails at role creation | Is the session a lab admin on a clean disposable cluster? | Verify cluster/name, existing lab role, and privileges. Do not weaken production roles for the lesson. |

### 6.3 Maintain the accepted slice

Maintain one record of supported browser/device modes, job/receipt retention and the authoritative owner. Revisit privacy scope before adding new recipients, wider deadlines, location or automated channels. For a worker expose counts and time lag by state, queue health, attempts, revoked endpoints and skipped stale work as aggregate diagnostics. Avoid identifying recipient names, message content, points and subscription URLs in diagnostics. Alert an operator on sustained lag or failing jobs according to actual acceptance criteria, not a promise that a person was alerted.

For change control, adjust database schema, route contracts, migration tests and mobile interaction fixtures together. Treat versions as scoped replay inputs. Maintain compatibility with prior persisted data or migrate it explicitly, and rehearse rollback with jobs paused. The right place to record environment and test outcomes is the current repository checkpoint for the tested revision.

Use this evidence template when finishing a milestone:

```text
Revision and capability
Accepted scope and authority
Runtime and actual commands
Fixtures and expected actor/record outcomes
Executed results and first relevant failure
Untested environment or device
Retention, rollback and operational responsibility
```

**Finish when:** a student can run the reference, trace one operation to persisted state and scoped reads, explain the difference between an outbound command and a timed/delivery job, reproduce failures without exposing private information, and run acceptance checks under the appropriate role. A development agent can map each implemented change to a [work package](agent-work-packages.md), live path, test and acceptance owner. Repository and operational integration remain conditional where the roadmap and verification say so.
