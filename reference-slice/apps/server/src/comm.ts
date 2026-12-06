// Addressed communication: messages, help requests, welfare checks and agreed check-ins (GC-ADR-005).
// Every command runs in one transaction as the signed-in account (asUser), under the workspace writer lock
// that membership changes also take, so a removal and a send cannot interleave. Row-level security in
// migration 007 limits every read to the sender and the people a record names.
import type pg from "pg";
import { createHash } from "node:crypto";
import {
  CommCommand, type CommResult, type RejectCode, type RecordView, type InboxResponse, type AttentionResponse, type Prompt, type Answer,
  LIMITS, allowedAnswers, isDoneAnswer, parseZoned, isCreate,
} from "@gc/domain";

type Db = pg.PoolClient;
type Row = Record<string, any>;
const MIN = 60_000;

export function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + canonical((v as Row)[k])).join(",") + "}";
  return JSON.stringify(v);
}
const digestOf = (cmd: CommCommand) => createHash("sha256").update(canonical(cmd)).digest("hex");

const reject = (op: string, code: RejectCode): CommResult => ({ status: "rejected", op, code });

async function lockWorkspace(db: Db, ws: string) {
  await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
}
async function myGeneration(db: Db, ws: string, user: string): Promise<number | null> {
  const r = await db.query("select gc_member_generation($1, $2) as g", [ws, user]);
  return r.rows[0]?.g == null ? null : Number(r.rows[0].g);
}

/** Applies one command. Returns null when the workspace is not visible to this account (404). */
export async function applyCommand(db: Db, ws: string, user: string, raw: unknown, now = Date.now()): Promise<CommResult | null> {
  if ((await db.query("select gc_role($1) as role", [ws])).rows[0]?.role == null) return null;
  await lockWorkspace(db, ws);
  const gen = await myGeneration(db, ws, user);
  if (gen == null) return null;
  const parsed = CommCommand.safeParse(raw);
  const op = typeof (raw as Row)?.op === "string" ? (raw as Row).op : "00000000-0000-0000-0000-000000000000";
  if (!parsed.success) return { status: "rejected", op: /^[0-9a-f-]{36}$/i.test(op) ? op : "00000000-0000-0000-0000-000000000000", code: "invalid" };
  const cmd = parsed.data;
  const digest = digestOf(cmd);

  const prior = await db.query("select digest, result, workspace_id from comm_receipts where actor=$1 and op_id=$2", [user, cmd.op]);
  if (prior.rowCount) {
    const p = prior.rows[0];
    if (p.digest !== digest || p.workspace_id !== ws) return reject(cmd.op, "op_reused");
    return p.result.status === "accepted" ? { ...p.result, replay: true } : p.result;
  }
  const kind = (await db.query("select kind from workspaces where id=$1", [ws])).rows[0]?.kind;
  let result: CommResult;
  const horizon = LIMITS.commandValidityMs[isCreate(cmd) ? cmd.action : "action"] + 5 * MIN;
  if (kind === "personal") result = reject(cmd.op, "not_allowed");
  else if (now > cmd.validUntil) result = reject(cmd.op, "expired");
  else if (cmd.validUntil > now + horizon) result = reject(cmd.op, "invalid");
  else result = await dispatch(db, ws, user, gen, cmd, now);
  await db.query("insert into comm_receipts (actor, op_id, workspace_id, digest, result) values ($1,$2,$3,$4,$5)",
    [user, cmd.op, ws, digest, result]);
  return result;
}

export async function receipt(db: Db, ws: string, user: string, op: string): Promise<CommResult | null> {
  const r = await db.query("select result from comm_receipts where actor=$1 and op_id=$2 and workspace_id=$3", [user, op, ws]);
  return r.rows[0]?.result ?? null;
}

async function dispatch(db: Db, ws: string, user: string, gen: number, cmd: CommCommand, now: number): Promise<CommResult> {
  const ok = (revision: number): CommResult => ({ status: "accepted", op: cmd.op, record: cmd.record, revision, replay: false });
  if (isCreate(cmd)) {
    const exists = await db.query("select 1 from comm_records where workspace_id=$1 and id=$2", [ws, cmd.record]);
    if (exists.rowCount) return reject(cmd.op, "invalid");
    const code = await createRecord(db, ws, user, gen, cmd, now);
    return code ? reject(cmd.op, code) : ok(1);
  }
  const rec = (await db.query("select *, gc_comm_role(workspace_id, id) as my_role from comm_records where workspace_id=$1 and id=$2 for update", [ws, cmd.record])).rows[0];
  if (!rec || !rec.my_role) return reject(cmd.op, "unavailable");
  const code = await change(db, ws, user, rec, cmd, now);
  if (code) return reject(cmd.op, code);
  // Bumped by a narrow function: someone who just declined or left can no longer update the record row.
  const r = await db.query("select gc_comm_touch($1, $2) as revision", [ws, cmd.record]);
  return ok(r.rows[0].revision);
}

type Create = Extract<CommCommand, { action: "message" | "help" | "check" | "plan" }>;

async function createRecord(db: Db, ws: string, user: string, gen: number, cmd: Create, now: number): Promise<RejectCode | null> {
  // 1. The reviewed audience must still be exactly the current members it names.
  const refs = cmd.action === "plan" ? [cmd.subject, ...cmd.watchers] : cmd.to;
  const ids = refs.map(r => r.id);
  if (new Set(ids).size !== ids.length) return "invalid";
  if (cmd.action !== "plan" && ids.includes(user)) return "invalid";
  if (cmd.action === "plan" && cmd.watchers.some(w => w.id === user || w.id === cmd.subject.id)) return "invalid";
  if (cmd.action === "plan" && cmd.subject.id !== user && cmd.watchers.length > LIMITS.watchersMax - 1) return "invalid";
  const current = await db.query("select user_id, generation from memberships where workspace_id=$1 and user_id = any($2)", [ws, ids]);
  const gens = new Map(current.rows.map(r => [r.user_id as string, Number(r.generation)]));
  if (refs.some(r => gens.get(r.id) !== r.gen)) return "audience_changed";

  // 2. Sending limits. Help has its own allowance so routine messages cannot use it up.
  const since = new Date(now - LIMITS.windowMs);
  const counts = (await db.query(`select count(*) filter (where kind='help')::int as help, count(*) filter (where kind<>'help')::int as routine,
      (select count(*)::int from comm_records where workspace_id=$1 and created_by=$2 and kind='help' and state<>'closed') as open_help
    from comm_records where workspace_id=$1 and created_by=$2 and created_at > $3`, [ws, user, since])).rows[0];
  if (cmd.action === "help") {
    if (counts.help >= LIMITS.helpPerWindow) return "slow_down";
    if (counts.open_help >= LIMITS.openHelpPerSender) return "too_many_open";
  } else {
    if (counts.routine >= LIMITS.routinePerWindow) return "slow_down";
    const perRecipient = await db.query(`select p.user_id, count(*)::int as n from comm_parties p join comm_records r
        on r.workspace_id=p.workspace_id and r.id=p.record_id
      where r.workspace_id=$1 and r.created_by=$2 and r.created_at > $3 and r.kind <> 'help' and p.user_id = any($4) group by p.user_id`,
      [ws, user, since, ids]);
    if (perRecipient.rows.some(r => r.n >= LIMITS.perRecipientPerWindow)) return "slow_down";
  }
  // 3. The same thing to the same people twice within two minutes is a double send, not a new record.
  const audienceKey = [...ids].sort();
  const text = cmd.action === "message" || cmd.action === "help" ? cmd.text.trim() : "";
  const prompt = cmd.action === "check" || cmd.action === "plan" ? cmd.prompt : null;
  const dup = await db.query(`select 1 from comm_records where workspace_id=$1 and created_by=$2 and kind=$3 and created_at > $4
      and text=$5 and prompt is not distinct from $6 and (select array_agg(x order by x) from unnest(audience) x) = $7::text[] and state <> 'closed' limit 1`,
    [ws, user, cmd.action, new Date(now - LIMITS.duplicateWindowMs), text, prompt, audienceKey]);
  if (dup.rowCount && cmd.action !== "help") return "duplicate";

  const insert = (fields: Row) => {
    const cols = ["workspace_id", "id", "kind", "created_by", "creator_generation", "audience", ...Object.keys(fields)];
    const vals = [ws, cmd.record, cmd.action, user, gen, ids, ...Object.values(fields)];
    return db.query(`insert into comm_records (${cols.join(",")}) values (${cols.map((_, i) => "$" + (i + 1)).join(",")})`, vals);
  };
  const party = (id: string, role: string, consent = "none") =>
    db.query("insert into comm_parties (workspace_id, record_id, user_id, generation, role, consent) values ($1,$2,$3,$4,$5,$6)",
      [ws, cmd.record, id, gens.get(id) ?? gen, role, consent]);
  const ageJob = () => job(db, ws, cmd.record, 0, "age", "", "", new Date(now + LIMITS.ageMs), new Date(now + LIMITS.ageMs + 3600_000));

  if (cmd.action === "message") {
    await insert({ text, important: cmd.important, state: "open" });
    for (const id of ids) { await party(id, "recipient"); await push(db, ws, cmd.record, 0, id, cmd.important ? "important" : "message", now, 60); }
  } else if (cmd.action === "help") {
    await insert({ text, state: "open", location: cmd.location, context: cmd.context });
    // A help request stays open until the sender resolves or cancels it; time alone never closes it.
    for (const id of ids) { await party(id, "recipient"); await push(db, ws, cmd.record, 0, id, "help", now, 20); }
  } else if (cmd.action === "check") {
    await insert({ prompt: cmd.prompt, state: "open" });
    for (const id of ids) { await party(id, "recipient"); await push(db, ws, cmd.record, 0, id, "check", now, 60); }
    await ageJob();
  } else {
    const due = parseZoned(cmd.due);
    if (due == null) return "bad_time";
    if (due < now + MIN || due > now + LIMITS.planHorizonMs) return "bad_time";
    const self = cmd.subject.id === user;
    await insert({
      prompt: cmd.prompt, state: self ? "open" : "proposed", schedule_rev: 1, due_at: new Date(due), due_local: cmd.due.at,
      zone: cmd.due.zone, grace_minutes: cmd.graceMinutes, close_at: new Date(due + cmd.graceMinutes * MIN + LIMITS.lateWindowMs),
      notify_watchers: cmd.notifyWatchers, context: cmd.context, location: cmd.location,
    });
    await party(cmd.subject.id, "subject", self ? "accepted" : "invited");
    // Someone who asks another person to check in follows it themselves.
    if (!self) await db.query("insert into comm_parties (workspace_id, record_id, user_id, generation, role, consent) values ($1,$2,$3,$4,'watcher','accepted')", [ws, cmd.record, user, gen]);
    for (const w of cmd.watchers) { await party(w.id, "watcher", "invited"); await push(db, ws, cmd.record, 1, w.id, "invite", now, 60); }
    if (self) await scheduleOccurrence(db, ws, cmd.record, 1, due, cmd.graceMinutes);
    else {
      await push(db, ws, cmd.record, 1, cmd.subject.id, "invite", now, 60);
      await job(db, ws, cmd.record, 1, "close", "", "", new Date(due), new Date(due + 3600_000));
    }
  }
  await event(db, ws, cmd.record, user, "created");
  return null;
}

async function scheduleOccurrence(db: Db, ws: string, rec: string, rev: number, due: number, grace: number) {
  const missed = due + grace * MIN, close = missed + LIMITS.lateWindowMs;
  await job(db, ws, rec, rev, "due", "", "", new Date(due), new Date(close));
  await job(db, ws, rec, rev, "missed", "", "", new Date(missed), new Date(close));
  await job(db, ws, rec, rev, "close", "", "", new Date(close), new Date(close + 3600_000));
}
function job(db: Db, ws: string, rec: string, rev: number, purpose: string, target: string, topic: string, runAt: Date, expiresAt: Date) {
  return db.query(`insert into comm_jobs (workspace_id, record_id, schedule_rev, purpose, target, topic, run_at, expires_at)
    values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing`, [ws, rec, rev, purpose, target, topic, runAt, expiresAt]);
}
/** Queue a content-free push for one person. The push itself never carries names, text or places. */
function push(db: Db, ws: string, rec: string, rev: number, target: string, topic: string, now: number, ttlMinutes: number) {
  return job(db, ws, rec, rev, "push", target, topic, new Date(now), new Date(now + ttlMinutes * MIN));
}
function event(db: Db, ws: string, rec: string, actor: string, action: string, value: string | null = null) {
  return db.query("insert into comm_events (workspace_id, record_id, actor, action, value) values ($1,$2,$3,$4,$5)", [ws, rec, actor, action, value]);
}

async function change(db: Db, ws: string, user: string, rec: Row, cmd: Exclude<CommCommand, Create>, now: number): Promise<RejectCode | null> {
  const role: string = rec.my_role;
  const me = (await db.query("select * from comm_parties where workspace_id=$1 and record_id=$2 and user_id=$3", [ws, rec.id, user])).rows[0];
  const setMine = (sql: string, vals: unknown[] = []) =>
    db.query(`update comm_parties set ${sql} where workspace_id=$1 and record_id=$2 and user_id=$3`, [ws, rec.id, user, ...vals]);
  const setRecord = (sql: string, vals: unknown[] = []) =>
    db.query(`update comm_records set ${sql} where workspace_id=$1 and id=$2`, [ws, rec.id, ...vals]);
  const close = async (outcome: string) => {
    await setRecord("state='closed', outcome=$3, closed_at=now(), closed_by=$4", [outcome, user]);
    await event(db, ws, rec.id, user, outcome);
  };
  const others = async (roles: string[]) => (await db.query(
    `select user_id from comm_parties where workspace_id=$1 and record_id=$2 and user_id <> $3 and
      ((role = 'watcher' and consent = 'accepted') or role = any($4)) and generation = gc_member_generation(workspace_id, user_id)`,
    [ws, rec.id, user, roles])).rows.map(r => r.user_id as string);
  const notifySender = (topic: string, ttl = 60) => rec.created_by !== user ? push(db, ws, rec.id, rec.schedule_rev, rec.created_by, topic, now, ttl) : null;
  const open = rec.state !== "closed";

  switch (cmd.action) {
    case "seen":
      if (!me) return "not_allowed";
      if (!me.seen_at) await setMine("seen_at = now()");
      return null;

    case "answer": {
      if (!open || (rec.kind === "plan" && rec.state !== "open")) return "closed";
      if (rec.kind === "check" ? role !== "recipient" : rec.kind === "plan" ? me?.role !== "subject" || me.consent !== "accepted" : true) return "not_allowed";
      const answer: Answer = cmd.answer;
      if (!allowedAnswers(rec.prompt as Prompt).includes(answer)) return "invalid";
      await setMine("answer=$4, answered_at=now(), seen_at=coalesce(seen_at, now())", [answer]);
      await event(db, ws, rec.id, user, "answer", answer);
      const topic = answer === "need_help" ? "answer_help" : "answer";
      if (rec.kind === "check") {
        await notifySender(topic, answer === "need_help" ? 20 : 60);
        const left = await db.query(`select answer from comm_parties where workspace_id=$1 and record_id=$2 and role='recipient'`, [ws, rec.id]);
        if (left.rows.every(r => r.answer && isDoneAnswer(rec.prompt, r.answer))) await close("done");
      } else {
        for (const w of await others([])) await push(db, ws, rec.id, rec.schedule_rev, w, topic, now, answer === "need_help" ? 20 : 60);
        if (isDoneAnswer(rec.prompt, answer)) await close("completed");
      }
      return null;
    }

    case "offer":
    case "withdraw_offer":
      if (rec.kind !== "help" || role !== "recipient") return "not_allowed";
      if (!open) return "closed";
      if (cmd.action === "offer") {
        if (me.offer === "offered") return null;
        await setMine("offer='offered', offered_at=now(), seen_at=coalesce(seen_at, now())");
        await event(db, ws, rec.id, user, "offer");
        await notifySender("offer", 20);
      } else {
        if (me.offer !== "offered") return "stale";
        await setMine("offer='withdrawn'");
        if (rec.helper === user) await setRecord("helper=null");
        await event(db, ws, rec.id, user, "withdraw_offer");
        await notifySender("withdrawn", 20);
      }
      return null;

    case "confirm": {
      if (rec.kind !== "help" || role !== "sender") return "not_allowed";
      if (!open) return "closed";
      const h = await db.query(`select 1 from comm_parties where workspace_id=$1 and record_id=$2 and user_id=$3 and role='recipient'
        and offer='offered' and generation = gc_member_generation(workspace_id, user_id)`, [ws, rec.id, cmd.helper]);
      if (!h.rowCount) return "stale";
      await setRecord("helper=$3", [cmd.helper]);
      await event(db, ws, rec.id, user, "confirm", cmd.helper);
      await push(db, ws, rec.id, 0, cmd.helper, "confirmed", now, 20);
      return null;
    }

    case "accept":
    case "decline":
      if (rec.kind !== "plan" || !me || me.consent !== "invited") return "not_allowed";
      if (!open) return "closed";
      if (me.role === "subject") {
        if (cmd.action === "accept") {
          const rev = rec.schedule_rev + 1;
          const due = new Date(rec.due_at).getTime();
          if (due <= now) return "bad_time";
          await setMine("consent='accepted', seen_at=coalesce(seen_at, now())");
          await setRecord("state='open', schedule_rev=$3", [rev]);
          await scheduleOccurrence(db, ws, rec.id, rev, due, rec.grace_minutes);
          await event(db, ws, rec.id, user, "accept");
          await notifySender("accepted");
        } else {
          await event(db, ws, rec.id, user, "decline");
          await setRecord("state='closed', outcome='declined', closed_at=now(), closed_by=$3", [user]);
          await notifySender("declined");
          await setMine("consent='declined'");
        }
      } else {
        await event(db, ws, rec.id, user, cmd.action);
        await setMine(cmd.action === "accept" ? "consent='accepted', seen_at=coalesce(seen_at, now())" : "consent='declined'");
      }
      return null;

    case "leave":
      if (rec.kind !== "plan" || role !== "watcher" || rec.created_by === user) return "not_allowed";
      await event(db, ws, rec.id, user, "leave");
      await setMine("consent='left'");
      return null;

    case "extend": {
      if (rec.kind !== "plan" || !(me?.role === "subject" || role === "sender")) return "not_allowed";
      if (rec.state !== "open") return "closed";
      if (cmd.scheduleRev !== rec.schedule_rev) return "stale";
      const due = parseZoned(cmd.due);
      if (due == null || due < now + MIN || due > now + LIMITS.planHorizonMs) return "bad_time";
      const rev = rec.schedule_rev + 1;
      await setRecord(`due_at=$3, due_local=$4, zone=$5, schedule_rev=$6, close_at=$7, follow_up_by=null`,
        [new Date(due), cmd.due.at, cmd.due.zone, rev, new Date(due + rec.grace_minutes * MIN + LIMITS.lateWindowMs)]);
      await scheduleOccurrence(db, ws, rec.id, rev, due, rec.grace_minutes);
      await event(db, ws, rec.id, user, "extend", cmd.due.at);
      for (const w of await others(["subject"])) await push(db, ws, rec.id, rev, w, "extended", now, 60);
      return null;
    }

    case "follow_up":
      if (rec.kind !== "plan" || role !== "watcher" && role !== "sender") return "not_allowed";
      if (rec.state !== "open") return "closed";
      await setRecord("follow_up_by=$3", [user]);
      await event(db, ws, rec.id, user, "follow_up");
      for (const w of await others(["subject"])) await push(db, ws, rec.id, rec.schedule_rev, w, "follow_up", now, 60);
      return null;

    case "resolve":
      if (role !== "sender" || !(rec.kind === "help" || rec.kind === "check")) return "not_allowed";
      // A help request that was closed only because it aged can still be marked as resolved.
      if (rec.state === "closed" && !(rec.kind === "help" && rec.outcome === "aged")) return "closed";
      if (rec.state === "closed") await setRecord("state='open', outcome=null, closed_at=null");
      await close(rec.kind === "help" ? "resolved" : "done");
      if (rec.kind === "help") for (const w of await others(["recipient"])) await push(db, ws, rec.id, 0, w, "closed", now, 20);
      return null;

    case "cancel": {
      const may = role === "sender" || (rec.kind === "plan" && me?.role === "subject" && me.consent === "accepted");
      if (!may || rec.kind === "message") return "not_allowed";
      if (!open) return "closed";
      await close("cancelled");
      const roles = rec.kind === "plan" ? ["subject"] : ["recipient"];
      for (const w of await others(roles)) await push(db, ws, rec.id, rec.schedule_rev, w, "closed", now, 20);
      return null;
    }
  }
  return "invalid";
}

// ---------- Reading ----------

// Active: open help, checks and agreements, and every message addressed to this person that they have not
// seen yet (important or not). Once seen, a message moves to history. $2 is always the reading account.
const ACTIVE = `((r.kind <> 'message' and r.state <> 'closed') or (r.kind = 'message' and p.user_id is not null and p.seen_at is null and r.created_by <> $2))`;

function activeRows(db: Db, ws: string, user: string) {
  return db.query(`select r.*, gc_comm_role(r.workspace_id, r.id) as my_role, p.seen_at as my_seen from comm_records r
      left join comm_parties p on p.workspace_id=r.workspace_id and p.record_id=r.id and p.user_id=$2
      where r.workspace_id=$1 and ${ACTIVE} order by r.created_at desc, r.id desc limit 200`, [ws, user]);
}

/**
 * What needs this account across all its shared groups: counts per group and the first record to open.
 * Uses the same bounded active query as the inbox, never history, and only groups the account is in.
 */
export async function attention(db: Db, user: string, now = Date.now()): Promise<AttentionResponse> {
  const groups = (await db.query(`select w.id, w.name, w.icon, m.role, m.generation::text as generation from memberships m join workspaces w on w.id = m.workspace_id
    where m.user_id = $1 and w.kind = 'shared' order by w.created_at`, [user])).rows;
  const out: AttentionResponse["groups"] = [];
  for (const g of groups) {
    const all = (await project(db, g.id, user, (await activeRows(db, g.id, user)).rows, now)).sort((a, b) => rank(a) - rank(b));
    const views = all.filter(v => v.needsAction);
    const unread = all.filter(v => v.kind === "message" && !v.needsAction && v.unseen);
    out.push({
      id: g.id, name: g.name, icon: g.icon, role: g.role, generation: g.generation,
      help: views.filter(v => v.kind === "help").length,
      checks: views.filter(v => v.kind === "check" || v.kind === "plan").length,
      messages: views.filter(v => v.kind === "message").length,
      unread: unread.length,
      total: views.length + unread.length, first: views[0]?.id ?? unread[0]?.id ?? null,
    });
  }
  return { now: new Date(now).toISOString(), groups: out };
}

export async function inbox(db: Db, ws: string, user: string, before: string | null, now = Date.now()): Promise<InboxResponse> {
  const active = await activeRows(db, ws, user);
  let cursor: [Date, string] | null = null;
  if (before) {
    const [t, id] = before.split("|");
    if (t && id && /^[0-9a-f-]{36}$/.test(id) && Number.isFinite(Date.parse(t))) cursor = [new Date(t), id];
  }
  const page = LIMITS.historyPage;
  const history = await db.query(`select r.*, gc_comm_role(r.workspace_id, r.id) as my_role, p.seen_at as my_seen from comm_records r
      left join comm_parties p on p.workspace_id=r.workspace_id and p.record_id=r.id and p.user_id=$2
      where r.workspace_id=$1 and not ${ACTIVE} ${cursor ? "and (r.created_at, r.id) < ($3, $4::uuid)" : ""}
      order by r.created_at desc, r.id desc limit ${page + 1}`, cursor ? [ws, user, ...cursor] : [ws, user]);
  const histRows = history.rows.slice(0, page);
  const views = await project(db, ws, user, [...active.rows, ...histRows], now);
  const byId = new Map(views.map(v => [v.id, v]));
  const act = active.rows.map(r => byId.get(r.id)!).sort((a, b) => rank(a) - rank(b) || 0);
  const last = histRows[histRows.length - 1];
  return {
    now: new Date(now).toISOString(), active: act, history: histRows.map(r => byId.get(r.id)!),
    more: history.rows.length > page && last ? `${last.created_at.toISOString()}|${last.id}` : null,
  };
}

/** Help first, then agreements that are due, then anything waiting for this person, then the rest.
 *  A help request open for more than a day moves below current items but stays in the list. */
function rank(v: RecordView): number {
  if (v.kind === "help") return v.needsAction ? 0 : v.aged ? 4 : 1;
  if (v.kind === "plan" && (v.phase === "overdue" || v.phase === "due") && v.needsAction) return 2;
  if (v.needsAction) return 3;
  if (v.kind === "message" && v.unseen) return 4; // new ordinary messages, after everything that needs an answer
  return 5;
}

export async function one(db: Db, ws: string, user: string, id: string, now = Date.now()): Promise<RecordView | null> {
  const r = await db.query(`select r.*, gc_comm_role(r.workspace_id, r.id) as my_role, p.seen_at as my_seen from comm_records r
      left join comm_parties p on p.workspace_id=r.workspace_id and p.record_id=r.id and p.user_id=$2
      where r.workspace_id=$1 and r.id=$3`, [ws, user, id]);
  if (!r.rowCount) return null;
  return (await project(db, ws, user, r.rows, now))[0];
}

async function project(db: Db, ws: string, user: string, rows: Row[], now: number): Promise<RecordView[]> {
  if (!rows.length) return [];
  const ids = rows.map(r => r.id);
  const parties = (await db.query("select * from comm_parties where workspace_id=$1 and record_id = any($2::uuid[]) order by user_id", [ws, ids])).rows;
  const people = new Set<string>();
  for (const r of rows) { people.add(r.created_by); r.audience.forEach((a: string) => people.add(a)); if (r.helper) people.add(r.helper); if (r.follow_up_by) people.add(r.follow_up_by); }
  for (const p of parties) people.add(p.user_id);
  const names = new Map((await db.query(`select id, name from "user" where id = any($1)`, [[...people]])).rows.map(u => [u.id, u.name || "—"]));
  const person = (id: string) => ({ id, name: names.get(id) ?? "—" });
  return rows.map(r => {
    const own = parties.filter(p => p.record_id === r.id);
    const mine = own.find(p => p.user_id === user);
    // Someone who arranged their own check-in is shown as the person checking in.
    const role: RecordView["myRole"] = mine?.role === "subject" && r.my_role === "sender" ? "subject" : r.my_role;
    const subject = own.find(p => p.role === "subject");
    const invited = role === "invited";
    const dueAt = r.due_at ? new Date(r.due_at).getTime() : null;
    let phase: RecordView["phase"] = r.state === "closed" ? "closed" : r.state === "proposed" ? "proposed" : "open";
    if (r.kind === "plan" && r.state === "open" && dueAt != null)
      phase = now < dueAt ? "scheduled" : now < dueAt + r.grace_minutes * MIN ? "due" : "overdue";
    const subjectDone = !!(subject?.answer && isDoneAnswer(r.prompt, subject.answer));
    let needsAction = false;
    if (r.state !== "closed") {
      // A recipient has answered a help request once they have seen it ("Sett") or offered help.
      if (r.kind === "help") needsAction = role === "recipient" ? !mine?.seen_at && mine?.offer !== "offered" && !r.helper
        : role === "sender" && !r.helper && own.some(p => p.offer === "offered");
      else if (r.kind === "check") needsAction = role === "recipient" && !(mine?.answer && isDoneAnswer(r.prompt, mine.answer));
      else if (r.kind === "plan") needsAction = invited || (role === "subject" && (mine?.consent === "invited" || ((phase === "due" || phase === "overdue") && !subjectDone)))
        || (role === "watcher" || role === "sender") && phase === "overdue" && !subjectDone && !r.follow_up_by;
      else needsAction = r.important && !!mine && !mine.seen_at;
    }
    const visibleParties = own
      .filter(p => p.user_id === user || ["sender", "subject", "watcher"].includes(r.my_role) || role === "subject")
      .filter(p => !(invited && p.user_id !== user));
    return {
      id: r.id, kind: r.kind, revision: r.revision, scheduleRev: r.schedule_rev, createdAt: r.created_at.toISOString(),
      from: person(r.created_by), mine: r.created_by === user, myRole: role,
      text: r.text, important: r.important, prompt: r.prompt,
      phase: invited && phase !== "proposed" ? "scheduled" : phase,
      outcome: invited ? null : r.outcome, closedAt: invited ? null : r.closed_at?.toISOString() ?? null,
      audience: r.audience.map(person),
      parties: visibleParties.map(p => ({
        id: p.user_id, name: names.get(p.user_id) ?? "—", role: p.role, consent: p.consent,
        seenAt: p.seen_at?.toISOString() ?? null, answer: p.answer, answeredAt: p.answered_at?.toISOString() ?? null, offer: p.offer,
      })),
      due: r.due_local ? { at: r.due_local, zone: r.zone } : null, dueAt: r.due_at?.toISOString() ?? null,
      graceMinutes: r.grace_minutes, notifyWatchers: r.notify_watchers,
      helper: r.helper ? person(r.helper) : null,
      location: invited ? null : r.location, context: invited ? null : r.context,
      followUp: !invited && r.follow_up_by ? person(r.follow_up_by) : null,
      needsAction, unseen: !!mine && !mine.seen_at && r.created_by !== user,
      aged: r.kind === "help" && r.state !== "closed" && now - new Date(r.created_at).getTime() > LIMITS.ageMs,
    };
  });
}

export async function directory(db: Db, ws: string, user: string) {
  const rows = (await db.query(`select m.user_id, m.generation, u.name from memberships m left join "user" u on u.id = m.user_id
    where m.workspace_id=$1`, [ws])).rows;
  const self = rows.find(r => r.user_id === user);
  return {
    self: { id: user, gen: Number(self?.generation ?? 0) },
    people: rows.filter(r => r.user_id !== user).map(r => ({ id: r.user_id, name: r.name || "—", gen: Number(r.generation) }))
      .sort((a, b) => a.name.localeCompare(b.name, "nb") || a.id.localeCompare(b.id)),
  };
}

// ---------- Deleting an account with active arrangements (GC-ADR-005 A33) ----------

export interface Arrangement { workspaceId: string; group: string; recordId: string; kind: "help" | "check" | "plan"; role: "requester" | "asker" | "organiser" | "subject" | "helper" }

/**
 * The person chose to end their active arrangements and delete the account. Nothing here says that help was
 * received or that anyone arrived: a request, check or check-in they started or agreed to is closed with
 * the outcome `account_deleted`, and the others in it get a notice; help they agreed to give is withdrawn,
 * so the request stays open for the person who asked. The caller holds the account's workspace locks, in
 * id order, in the deletion transaction (see releaseOnDeletion for what ends with every deletion).
 */
export async function endArrangementsForDeletion(db: Db, user: string, now = Date.now()): Promise<number> {
  const b = (await db.query("select gc_account_deletion_blockers() as b")).rows[0].b as { arrangements: Arrangement[] };
  for (const a of b.arrangements.filter(a => a.role === "helper")) {
    const rec = (await db.query("select created_by, schedule_rev from comm_records where workspace_id=$1 and id=$2", [a.workspaceId, a.recordId])).rows[0];
    await db.query("update comm_parties set offer='withdrawn' where workspace_id=$1 and record_id=$2 and user_id=$3", [a.workspaceId, a.recordId, user]);
    await db.query("update comm_records set helper=null where workspace_id=$1 and id=$2 and helper=$3", [a.workspaceId, a.recordId, user]);
    await event(db, a.workspaceId, a.recordId, user, "withdraw_offer");
    if (rec && rec.created_by !== user) await push(db, a.workspaceId, a.recordId, rec.schedule_rev, rec.created_by, "withdrawn", now, 20);
  }
  for (const a of b.arrangements.filter(a => a.role !== "helper")) await closeForDeletion(db, a.workspaceId, a.recordId, user, now);
  return b.arrangements.length;
}

async function closeForDeletion(db: Db, ws: string, record: string, user: string, now: number) {
  const rec = (await db.query(`update comm_records set state='closed', outcome='account_deleted', closed_at=now(), closed_by=$3
      where workspace_id=$1 and id=$2 and state <> 'closed' returning created_by, schedule_rev`, [ws, record, user])).rows[0];
  if (!rec) return;
  await event(db, ws, record, user, "account_deleted");
  const others = (await db.query(`select user_id from comm_parties where workspace_id=$1 and record_id=$2 and user_id <> $3
      and (role <> 'watcher' or consent = 'accepted') and consent <> 'declined' and generation = gc_member_generation(workspace_id, user_id)`, [ws, record, user])).rows.map(r => r.user_id as string);
  for (const w of new Set([...others, ...(rec.created_by !== user ? [rec.created_by as string] : [])]))
    await push(db, ws, record, rec.schedule_rev, w, "closed", now, 60);
}

/**
 * What ends with any account deletion, with or without active arrangements, because nobody agreed to
 * anything yet: an offer of help the person asking has not taken up is withdrawn (they are told), and a
 * check-in someone proposed to the account and it never answered is closed with `account_deleted` (the
 * person who proposed it is told), so no one keeps waiting for an answer that cannot come.
 * The caller holds the account's workspace locks, in id order, in the deletion transaction.
 */
export async function releaseOnDeletion(db: Db, user: string, now = Date.now()) {
  const offers = (await db.query(`select r.workspace_id, r.id, r.created_by, r.schedule_rev from comm_records r
      join comm_parties p on p.workspace_id = r.workspace_id and p.record_id = r.id
     where p.user_id = $1 and p.offer = 'offered' and r.kind = 'help' and r.state <> 'closed' and r.helper is distinct from $1
       and p.generation = gc_member_generation(r.workspace_id, $1)
     order by r.workspace_id, r.id`, [user])).rows;
  for (const o of offers) {
    await db.query("update comm_parties set offer='withdrawn' where workspace_id=$1 and record_id=$2 and user_id=$3", [o.workspace_id, o.id, user]);
    await event(db, o.workspace_id, o.id, user, "withdraw_offer");
    if (o.created_by !== user) await push(db, o.workspace_id, o.id, o.schedule_rev, o.created_by, "withdrawn", now, 20);
  }
  const proposed = (await db.query(`select r.workspace_id, r.id from comm_records r
      join comm_parties p on p.workspace_id = r.workspace_id and p.record_id = r.id
     where p.user_id = $1 and p.role = 'subject' and p.consent = 'invited' and r.state = 'proposed'
       and p.generation = gc_member_generation(r.workspace_id, $1)
     order by r.workspace_id, r.id`, [user])).rows;
  for (const r of proposed) await closeForDeletion(db, r.workspace_id, r.id, user, now);
  return { offers: offers.length, proposed: proposed.length };
}

/**
 * The deletion blockers with a fingerprint of the arrangements as they are now (GC-PROD-09): role, state,
 * confirmed helper and schedule revision of each. Ending arrangements with the account needs the
 * fingerprint the person was shown, so one added or changed since is never ended without a new look.
 */
export async function deletionReview(db: Db) {
  const b = (await db.query("select gc_account_deletion_blockers() as b")).rows[0].b as { ownedGroups: { id: string; name: string }[]; active: number; arrangements: Arrangement[] };
  const facts = b.arrangements.length ? (await db.query(`select workspace_id, id, state, coalesce(helper, '') as helper, schedule_rev from comm_records
      where (workspace_id, id) in (select * from unnest($1::uuid[], $2::uuid[]))`, [b.arrangements.map(a => a.workspaceId), b.arrangements.map(a => a.recordId)])).rows : [];
  const lines = b.arrangements.map(a => {
    const f = facts.find(f => f.workspace_id === a.workspaceId && f.id === a.recordId);
    return [a.workspaceId, a.recordId, a.role, f?.state, f?.helper, f?.schedule_rev].join(":");
  }).sort();
  return { ...b, reviewed: createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 32) };
}
