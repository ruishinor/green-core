// Communication (GC-ADR-005) against the real server, real sessions and PostgreSQL row-level security.
// Synthetic accounts only. Audit regressions are named GC-COM-AUD-xx where they reproduce a probe.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID, createPublicKey, verify } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import pg from "pg";
import { serve } from "@hono/node-server";
import { zonedLabel, type CommResult, type InboxResponse, type RecordView, type DirectoryResponse } from "@gc/domain";
import { generateVapidKeys } from "../apps/server/src/webpush.ts";

const keys = generateVapidKeys();
process.env.GC_VAPID_PUBLIC_KEY = keys.publicKey;
process.env.GC_VAPID_PRIVATE_KEY = keys.privateKey;
process.env.GC_VAPID_SUBJECT = "mailto:test@example.invalid";
process.env.GC_ALLOW_LOCAL_PUSH = "1";
process.env.GC_COMM = "synthetic";

const BASE = "http://localhost:8799";
const MIN = 60_000;
let server: any, owner: pg.Client;
let worker: typeof import("../apps/server/src/comm-worker.ts"), dbmod: typeof import("../apps/server/src/db.ts");

class Person {
  cookie = ""; id = "";
  constructor(public email: string, public name: string) {}
  async req(path: string, init: RequestInit & { json?: unknown } = {}) {
    const headers: Record<string, string> = { origin: BASE, ...(init.headers as any) };
    if (this.cookie) headers.cookie = this.cookie;
    if (init.json !== undefined) { headers["content-type"] = "application/json"; init.body = JSON.stringify(init.json); }
    const res = await fetch(BASE + path, { ...init, headers });
    const sc = res.headers.getSetCookie();
    if (sc.length) this.cookie = sc.map(c => c.split(";")[0]).join("; ");
    return res;
  }
  async enter() {
    let r = await this.req("/api/auth/sign-in/email", { method: "POST", json: { email: this.email, password: "correct horse battery" } });
    if (!r.ok) r = await this.req("/api/auth/sign-up/email", { method: "POST", json: { email: this.email, password: "correct horse battery", name: this.name } });
    expect(r.ok).toBe(true);
    this.id = (await (await this.req("/api/account/access")).json()).account.id;
  }
  /** An existing account joins a group only by accepting the invitation. */
  async acceptInvitations() {
    const list = await (await this.req("/api/invitations")).json() as { id: string }[];
    for (const i of list) expect((await this.req(`/api/invitations/${i.id}/accept`, { method: "POST" })).status).toBe(200);
    return list.length;
  }
  async people(ws: string): Promise<DirectoryResponse> { return (await this.req(`/api/workspaces/${ws}/comm/people`)).json(); }
  async inbox(ws: string, before?: string): Promise<InboxResponse> {
    const r = await this.req(`/api/workspaces/${ws}/comm${before ? "?before=" + encodeURIComponent(before) : ""}`);
    expect(r.status).toBe(200);
    return r.json();
  }
  async view(ws: string, id: string): Promise<RecordView | null> {
    const r = await this.req(`/api/workspaces/${ws}/comm/records/${id}`);
    return r.status === 200 ? r.json() : null;
  }
  async send(ws: string, cmd: Record<string, unknown>): Promise<CommResult & { httpStatus: number }> {
    const body = { op: randomUUID(), validUntil: Date.now() + 5 * MIN, ...cmd };
    const r = await this.req(`/api/workspaces/${ws}/comm/commands`, { method: "POST", json: body });
    const j = r.headers.get("content-type")?.includes("json") ? await r.json() : {};
    return { ...j, httpStatus: r.status };
  }
}

const anna = new Person("anna@example.test", "Anna");
const ada = new Person("comm-ada@example.test", "Ada");
const bo = new Person("comm-bo@example.test", "Bo");
const liv = new Person("comm-liv@example.test", "Liv");
const kim = new Person("comm-kim@example.test", "Kim");
const eli = new Person("comm-eli@example.test", "Eli");
let W = "", W2 = "";
const gen: Record<string, number> = {};
const ref = (p: Person) => ({ id: p.id, gen: gen[p.id] });
const newId = () => randomUUID();

async function refreshGens() {
  const d = await anna.people(W);
  for (const p of d.people) gen[p.id] = p.gen;
  gen[d.self.id] = d.self.gen;
}
/** Moves a record and its jobs back in time, as if `minutes` had passed. */
async function elapse(record: string, minutes: number) {
  const iv = `${minutes} minutes`;
  await owner.query(`update comm_records set created_at = created_at - $2::interval, due_at = due_at - $2::interval, close_at = close_at - $2::interval where id = $1`, [record, iv]);
  await owner.query(`update comm_jobs set run_at = run_at - $2::interval, expires_at = expires_at - $2::interval where record_id = $1`, [record, iv]);
}
function dueIn(minutes: number, zone = "Europe/Oslo") { return { at: zonedLabel(Date.now() + minutes * MIN, zone), zone }; }

beforeAll(async () => {
  const { app } = await import("../apps/server/src/app.ts");
  worker = await import("../apps/server/src/comm-worker.ts");
  dbmod = await import("../apps/server/src/db.ts");
  server = serve({ fetch: app.fetch, port: 8799 });
  await new Promise(r => setTimeout(r, 200));
  owner = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
  await owner.connect();
  await anna.enter();
  W = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Turlag", kind: "shared" } })).json()).id;
  W2 = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Annet lag", kind: "shared" } })).json()).id;
  for (const p of [ada, bo, liv, kim]) expect((await anna.req(`/api/workspaces/${W}/invitations`, { method: "POST", json: { email: p.email, role: "member" } })).status).toBe(201);
  expect((await anna.req(`/api/workspaces/${W2}/invitations`, { method: "POST", json: { email: eli.email, role: "member" } })).status).toBe(201);
  for (const p of [ada, bo, liv, kim, eli]) await p.enter();
  await refreshGens();
});
afterAll(async () => { server?.close(); await owner?.end(); });

describe("recipient directory", () => {
  it("lists names and membership generations of the workspace, never e-mail addresses", async () => {
    const d = await ada.people(W);
    expect(d.self.id).toBe(ada.id);
    expect(d.people.map(p => p.id).sort()).toEqual([anna.id, bo.id, kim.id, liv.id].sort());
    expect(d.people.filter(p => p.id !== anna.id).map(p => p.name)).toEqual(["Bo", "Kim", "Liv"]);
    expect(JSON.stringify(d)).not.toContain("@example.test");
    expect((await eli.req(`/api/workspaces/${W}/comm/people`)).status).toBe(404);
  });
});

describe("selective messaging", () => {
  const rec = newId();
  it("reaches exactly the selected people", async () => {
    const r = await ada.send(W, { record: rec, action: "message", to: [ref(bo), ref(liv)], text: "Møtes ved brua 18:00", important: true });
    expect(r).toMatchObject({ status: "accepted", revision: 1, replay: false });
    for (const p of [bo, liv]) {
      const box = await p.inbox(W);
      const v = box.active.find(x => x.id === rec)!;
      expect(v).toMatchObject({ text: "Møtes ved brua 18:00", important: true, needsAction: true, unseen: true, myRole: "recipient" });
      expect(v.from.name).toBe("Ada");
      // A recipient sees their own row only, not whether others have read it.
      expect(v.parties.map(x => x.id)).toEqual([p.id]);
    }
    const sender = (await ada.inbox(W)).history.find(x => x.id === rec)!;
    expect(sender.parties.map(x => x.name).sort()).toEqual(["Bo", "Liv"]);
  });
  it("is invisible to a member who was not selected, through every route", async () => {
    const box = await kim.inbox(W);
    expect([...box.active, ...box.history].some(x => x.id === rec)).toBe(false);
    expect(await kim.view(W, rec)).toBeNull();
    const seen = await kim.send(W, { record: rec, action: "seen" });
    expect(seen).toMatchObject({ status: "rejected", code: "unavailable" });
    expect((await kim.req("/api/push/summary").then(r => r.json()))).toEqual({ help: 0, other: 0 });
    expect((await eli.req(`/api/workspaces/${W}/comm`)).status).toBe(404);
    expect((await eli.req(`/api/workspaces/${W}/comm/records/${rec}`)).status).toBe(404);
  });
  it("is filtered by the database itself for the application role (RLS)", async () => {
    const c = new pg.Client({ connectionString: process.env.GC_APP_DATABASE_URL });
    await c.connect();
    try {
      const as = async (who: string, sql: string, args: unknown[] = []) => {
        await c.query("begin"); await c.query("select set_config('app.user_id', $1, true)", [who]);
        try { return (await c.query(sql, args)).rows; } finally { await c.query("rollback"); }
      };
      expect(await as(kim.id, "select id from comm_records where id=$1", [rec])).toEqual([]);
      expect(await as(kim.id, "select user_id from comm_parties where record_id=$1", [rec])).toEqual([]);
      expect(await as(bo.id, "select id from comm_records where id=$1", [rec])).toHaveLength(1);
      expect((await as(bo.id, "select user_id from comm_parties where record_id=$1", [rec])).map(r => r.user_id)).toEqual([bo.id]);
      expect(await as("", "select id from comm_records")).toEqual([]);
      // The application role cannot read jobs or forge a record under another sender.
      await expect(as(kim.id, "select * from comm_jobs")).rejects.toThrow(/permission denied/);
      await expect(as(kim.id, "insert into comm_records (workspace_id,id,kind,created_by,creator_generation,audience,state) values ($1,$2,'message',$3,$4,'{}','open')",
        [W, newId(), ada.id, gen[ada.id]])).rejects.toThrow(/row-level security/);
      await expect(as(kim.id, "update comm_parties set answer='ok' where record_id=$1", [rec])).resolves.toEqual([]);
    } finally { await c.end(); }
  });
  it("marks as seen without changing anyone else's view", async () => {
    expect(await bo.send(W, { record: rec, action: "seen" })).toMatchObject({ status: "accepted", revision: 2 });
    const v = (await bo.inbox(W)).history.find(x => x.id === rec)!;
    expect(v).toMatchObject({ unseen: false, needsAction: false });
    expect((await liv.inbox(W)).active.find(x => x.id === rec)?.unseen).toBe(true);
  });
  it("answers a retried command from its receipt and refuses a reused id with different content", async () => {
    const op = randomUUID(), id = newId();
    const body = { op, record: id, action: "message", to: [ref(liv)], text: "Én gang", important: false, validUntil: Date.now() + 5 * MIN };
    const first = await ada.req(`/api/workspaces/${W}/comm/commands`, { method: "POST", json: body }).then(r => r.json());
    const again = await ada.req(`/api/workspaces/${W}/comm/commands`, { method: "POST", json: body }).then(r => r.json());
    expect(first).toMatchObject({ status: "accepted", replay: false });
    expect(again).toMatchObject({ status: "accepted", replay: true, revision: 1 });
    const changed = await ada.req(`/api/workspaces/${W}/comm/commands`, { method: "POST", json: { ...body, text: "Annen tekst" } }).then(r => r.json());
    expect(changed).toMatchObject({ status: "rejected", code: "op_reused" });
    expect((await ada.req(`/api/workspaces/${W}/comm/receipts/${op}`)).status).toBe(200);
    expect((await kim.req(`/api/workspaces/${W}/comm/receipts/${op}`)).status).toBe(404);
    const lb = await liv.inbox(W); // unseen, so still in the active list
    expect([...lb.active, ...lb.history].filter(x => x.text === "Én gang")).toHaveLength(1);
  });
  it("refuses a command that reached the server after it expired (GC-COM-AUD-02 server side)", async () => {
    const r = await ada.send(W, { record: newId(), action: "help", to: [ref(bo)], text: "", location: null, context: null, validUntil: Date.now() - 1 });
    expect(r).toMatchObject({ status: "rejected", code: "expired" });
  });
  it("is refused in a personal workspace", async () => {
    const p = (await (await ada.req("/api/workspaces", { method: "POST", json: { name: "Mitt", kind: "personal" } })).json()).id;
    const d = await ada.people(p);
    expect(d.people).toEqual([]);
    expect(await ada.send(p, { record: newId(), action: "check", to: [{ id: bo.id, gen: 1 }], prompt: "ok" })).toMatchObject({ code: "not_allowed" });
  });
});

describe("audience changes (GC-COM-AUD-03)", () => {
  it("rejects a reviewed selection when a recipient left and rejoined, and keeps old records from the new membership", async () => {
    const before = newId();
    await ada.send(W, { record: before, action: "message", to: [ref(kim)], text: "Før", important: false });
    const stale = ref(kim);
    expect((await anna.req(`/api/workspaces/${W}/members/${kim.id}`, { method: "DELETE" })).status).toBe(204);
    expect((await kim.req(`/api/workspaces/${W}/comm`)).status).toBe(404);
    expect((await anna.req(`/api/workspaces/${W}/invitations`, { method: "POST", json: { email: kim.email, role: "member" } })).status).toBe(201);
    expect((await kim.req(`/api/workspaces/${W}/comm`)).status).toBe(404); // invited is not a member yet
    expect(await kim.acceptInvitations()).toBe(1);
    await refreshGens();
    expect(gen[kim.id]).not.toBe(stale.gen);
    const r = await ada.send(W, { record: newId(), action: "message", to: [stale], text: "Etter", important: false });
    expect(r).toMatchObject({ status: "rejected", code: "audience_changed" });
    const box = await kim.inbox(W);
    expect([...box.active, ...box.history].some(x => x.id === before)).toBe(false);
    expect(await ada.send(W, { record: newId(), action: "message", to: [ref(kim)], text: "Etter", important: false })).toMatchObject({ status: "accepted" });
  });
});

describe("assistance", () => {
  const help = newId();
  it("asks named people, shows offers to the sender only and confirms one helper", async () => {
    const r = await ada.send(W, { record: help, action: "help", to: [ref(bo), ref(liv)], text: "Har vridd ankelen", location: { type: "Point", coordinates: [11.05, 59.95] }, context: { label: "Tur til Lysløypa" } });
    expect(r.status).toBe("accepted");
    const bov = (await bo.inbox(W)).active[0];
    expect(bov).toMatchObject({ id: help, kind: "help", needsAction: true, location: { type: "Point" }, context: { label: "Tur til Lysløypa" } });
    expect(await bo.send(W, { record: help, action: "offer" })).toMatchObject({ status: "accepted" });
    expect(await liv.send(W, { record: help, action: "seen" })).toMatchObject({ status: "accepted" });
    const sender = (await ada.view(W, help))!;
    expect(sender.needsAction).toBe(true);
    expect(sender.parties.find(p => p.id === bo.id)?.offer).toBe("offered");
    expect((await liv.view(W, help))!.parties.map(p => p.id)).toEqual([liv.id]);
    expect(await ada.send(W, { record: help, action: "confirm", helper: liv.id })).toMatchObject({ code: "stale" });
    expect(await ada.send(W, { record: help, action: "confirm", helper: bo.id })).toMatchObject({ status: "accepted" });
    expect((await liv.view(W, help))!.helper?.name).toBe("Bo");
    expect((await ada.view(W, help))!.needsAction).toBe(false);
  });
  it("clears the confirmation when the helper withdraws", async () => {
    expect(await bo.send(W, { record: help, action: "withdraw_offer" })).toMatchObject({ status: "accepted" });
    expect((await ada.view(W, help))!.helper).toBeNull();
    expect(await bo.send(W, { record: help, action: "offer" })).toMatchObject({ status: "accepted" });
  });
  it("is never closed by time: after a day it stays open, marked aged and below current items, until the sender resolves it (GC-COM-AUD-04)", async () => {
    await elapse(help, 30);
    expect((await ada.view(W, help))!.phase).toBe("open");
    expect(await bo.send(W, { record: help, action: "resolve" })).toMatchObject({ code: "not_allowed" });
    await elapse(help, 24 * 60);
    await worker.runDueJobs(dbmod.pool);
    const aged = (await ada.view(W, help))!;
    expect(aged).toMatchObject({ phase: "open", outcome: null, aged: true });
    expect(aged.parties.find(p => p.id === bo.id)?.offer).toBe("offered"); // the offer is still there
    expect((await bo.inbox(W)).active.some(v => v.id === help)).toBe(true);
    expect(await ada.send(W, { record: help, action: "resolve" })).toMatchObject({ status: "accepted" });
    expect((await bo.view(W, help))!).toMatchObject({ phase: "closed", outcome: "resolved" });
    expect(await bo.send(W, { record: help, action: "offer" })).toMatchObject({ code: "closed" });
  });
});

describe("sending limits (GC-COM-AUD-05)", () => {
  it("keeps help available after ordinary messages hit their limit, and suppresses double sends", async () => {
    const extra = new Person("comm-limit@example.test", "Lars");
    expect((await anna.req(`/api/workspaces/${W}/invitations`, { method: "POST", json: { email: extra.email, role: "member" } })).status).toBe(201);
    await extra.enter(); await refreshGens();
    expect(await extra.send(W, { record: newId(), action: "message", to: [ref(bo)], text: "Hei", important: false })).toMatchObject({ status: "accepted" });
    expect(await extra.send(W, { record: newId(), action: "message", to: [ref(bo)], text: "Hei", important: false })).toMatchObject({ code: "duplicate" });
    for (let i = 1; i < 8; i++) expect(await extra.send(W, { record: newId(), action: "message", to: [ref(bo)], text: "Bo " + i, important: false })).toMatchObject({ status: "accepted" });
    expect(await extra.send(W, { record: newId(), action: "message", to: [ref(bo)], text: "Bo 9", important: false })).toMatchObject({ code: "slow_down" });
    for (let i = 0; i < 8; i++) await extra.send(W, { record: newId(), action: "message", to: [ref(liv)], text: "Liv " + i, important: false });
    for (let i = 0; i < 4; i++) await extra.send(W, { record: newId(), action: "message", to: [ref(kim)], text: "Kim " + i, important: false });
    expect(await extra.send(W, { record: newId(), action: "message", to: [ref(anna)], text: "Anna", important: false })).toMatchObject({ code: "slow_down" });
    expect(await extra.send(W, { record: newId(), action: "help", to: [ref(bo)], text: "", location: null, context: null })).toMatchObject({ status: "accepted" });
    expect(await extra.send(W, { record: newId(), action: "help", to: [ref(liv)], text: "", location: null, context: null })).toMatchObject({ status: "accepted" });
    expect(await extra.send(W, { record: newId(), action: "help", to: [ref(kim)], text: "", location: null, context: null })).toMatchObject({ code: "too_many_open" });
  });
});

describe("immediate welfare checks", () => {
  it("accepts only the answers that belong to the question (GC-COM-AUD-07)", async () => {
    const q = newId();
    await ada.send(W, { record: q, action: "check", to: [ref(bo)], prompt: "need_help" });
    expect(await bo.send(W, { record: q, action: "answer", answer: "ok" })).toMatchObject({ status: "rejected", code: "invalid" });
    expect(await bo.send(W, { record: q, action: "answer", answer: "arrived" })).toMatchObject({ code: "invalid" });
    expect(await bo.send(W, { record: q, action: "answer", answer: "no_help" })).toMatchObject({ status: "accepted" });
    expect((await ada.view(W, q))!).toMatchObject({ phase: "closed", outcome: "done" });
  });
  it("keeps the check open on a delay or a request for contact, and closes when everyone has arrived (GC-COM-AUD-01)", async () => {
    const q = newId();
    await ada.send(W, { record: q, action: "check", to: [ref(bo), ref(liv)], prompt: "arrived" });
    expect(await bo.send(W, { record: q, action: "answer", answer: "delayed" })).toMatchObject({ status: "accepted" });
    expect(await liv.send(W, { record: q, action: "answer", answer: "contact_me" })).toMatchObject({ status: "accepted" });
    let v = (await ada.view(W, q))!;
    expect(v.phase).toBe("open");
    expect(v.parties.map(p => p.answer).sort()).toEqual(["contact_me", "delayed"]);
    expect((await bo.view(W, q))!.needsAction).toBe(true);
    await bo.send(W, { record: q, action: "answer", answer: "arrived" });
    await liv.send(W, { record: q, action: "answer", answer: "arrived" });
    v = (await ada.view(W, q))!;
    expect(v).toMatchObject({ phase: "closed", outcome: "done" });
  });
  it("records a need for help as an answer to the asker only; no help request is created", async () => {
    const q = newId();
    await ada.send(W, { record: q, action: "check", to: [ref(bo)], prompt: "ok" });
    await bo.send(W, { record: q, action: "answer", answer: "need_help" });
    const v = (await ada.view(W, q))!;
    expect(v.parties[0].answer).toBe("need_help");
    expect(v.phase).toBe("open");
    expect((await liv.inbox(W)).active.some(x => x.kind === "help" && x.from.id === bo.id)).toBe(false);
  });
});

describe("agreed check-ins (GC-COM-AUD-01, -08)", () => {
  const plan = newId();
  it("lets the person checking in invite a contact who sees only the invitation", async () => {
    const r = await ada.send(W, { record: plan, action: "plan", prompt: "arrive_by", subject: ref(ada), watchers: [ref(liv)], due: dueIn(30), graceMinutes: 10, notifyWatchers: true, context: { label: "Tur til hytta" }, location: null });
    expect(r.status).toBe("accepted");
    const own = (await ada.view(W, plan))!;
    expect(own).toMatchObject({ phase: "scheduled", myRole: "subject", needsAction: false });
    expect(await ada.send(W, { record: plan, action: "answer", answer: "delayed" })).toMatchObject({ status: "accepted" });
    expect((await ada.view(W, plan))!).toMatchObject({ phase: "scheduled", myRole: "subject" });
    const invite = (await liv.view(W, plan))!;
    expect(invite).toMatchObject({ myRole: "invited", needsAction: true, context: null, outcome: null });
    expect(invite.parties.map(p => p.id)).toEqual([liv.id]);
    expect(JSON.stringify(invite)).not.toContain("delayed");
  });
  it("keeps the agreement open after a delay and moves the time with the current schedule revision", async () => {
    const v = (await ada.view(W, plan))!;
    expect(v.phase).toBe("scheduled");
    const due = dueIn(60);
    const [a, b] = await Promise.all([
      ada.send(W, { record: plan, action: "extend", due, scheduleRev: v.scheduleRev }),
      ada.send(W, { record: plan, action: "extend", due: dueIn(90), scheduleRev: v.scheduleRev }),
    ]);
    expect([a.status, b.status].sort()).toEqual(["accepted", "rejected"]);
    expect([a, b].find(x => x.status === "rejected")).toMatchObject({ code: "stale" });
    const after = (await ada.view(W, plan))!;
    expect(after.scheduleRev).toBe(v.scheduleRev + 1);
    expect(after.phase).toBe("scheduled");
  });
  it("shows the answer to the contact only after they accept", async () => {
    const acc = await liv.send(W, { record: plan, action: "accept" });
    expect(acc).toMatchObject({ status: "accepted" });
    const v = (await liv.view(W, plan))!;
    expect(v.myRole).toBe("watcher");
    expect(v.parties.find(p => p.role === "subject")?.answer).toBe("delayed");
    expect(await kim.view(W, plan)).toBeNull();
  });
  it("runs the old deadline's jobs as no-ops, tells the contact once when the answer is missing, and completes on arrival", async () => {
    await elapse(plan, 200); // past the moved deadline and its grace
    await Promise.all([worker.runDueJobs(dbmod.pool), worker.runDueJobs(dbmod.pool)]);
    const events = (await owner.query("select action from comm_events where record_id=$1 and action='missed'", [plan])).rows;
    expect(events).toHaveLength(1);
    const pushes = (await owner.query("select target, topic, schedule_rev from comm_jobs where record_id=$1 and purpose='push' and topic='missed'", [plan])).rows;
    expect(pushes.map(p => p.target)).toEqual([liv.id]);
    const stale = (await owner.query("select state from comm_jobs where record_id=$1 and schedule_rev=1 and purpose<>'push' and run_at <= now()", [plan])).rows;
    expect(stale.every(j => j.state === "suppressed")).toBe(true);
    const watcher = (await liv.view(W, plan))!;
    expect(watcher).toMatchObject({ phase: "overdue", needsAction: true });
    expect(await liv.send(W, { record: plan, action: "follow_up" })).toMatchObject({ status: "accepted" });
    expect((await ada.view(W, plan))!.followUp?.name).toBe("Liv");
    expect(await ada.send(W, { record: plan, action: "answer", answer: "arrived" })).toMatchObject({ status: "accepted" });
    expect((await liv.view(W, plan))!).toMatchObject({ phase: "closed", outcome: "completed" });
  });
  it("asks another person to check in, who must agree before anything is scheduled", async () => {
    const p = newId();
    await ada.send(W, { record: p, action: "plan", prompt: "back_by", subject: ref(bo), watchers: [], due: dueIn(45), graceMinutes: 15, notifyWatchers: true, context: null, location: null });
    expect((await bo.view(W, p))!).toMatchObject({ phase: "proposed", myRole: "subject", needsAction: true });
    expect((await owner.query("select purpose from comm_jobs where record_id=$1 and purpose<>'push'", [p])).rows.map(r => r.purpose)).toEqual(["close"]);
    expect(await bo.send(W, { record: p, action: "answer", answer: "back" })).toMatchObject({ code: "closed" });
    expect(await bo.send(W, { record: p, action: "accept" })).toMatchObject({ status: "accepted" });
    expect((await ada.view(W, p))!).toMatchObject({ phase: "scheduled", myRole: "sender" });
    await elapse(p, 50);
    expect((await bo.view(W, p))!).toMatchObject({ phase: "due", needsAction: true });
    expect(await bo.send(W, { record: p, action: "answer", answer: "contact_me" })).toMatchObject({ status: "accepted" });
    expect((await ada.view(W, p))!.phase).toBe("due");
    await elapse(p, 15 + 12 * 60 + 1);
    await worker.runDueJobs(dbmod.pool);
    expect((await ada.view(W, p))!).toMatchObject({ phase: "closed", outcome: "expired" });
    expect(await bo.send(W, { record: p, action: "answer", answer: "back" })).toMatchObject({ code: "closed" });
  });
  it("lapses a proposal nobody accepted, and lets a declined subject leave the record", async () => {
    const p = newId(), q = newId();
    await ada.send(W, { record: p, action: "plan", prompt: "back_by", subject: ref(bo), watchers: [], due: dueIn(20), graceMinutes: 5, notifyWatchers: false, context: null, location: null });
    await elapse(p, 21);
    await worker.runDueJobs(dbmod.pool);
    expect((await ada.view(W, p))!).toMatchObject({ phase: "closed", outcome: "expired" });
    await ada.send(W, { record: q, action: "plan", prompt: "back_by", subject: ref(bo), watchers: [], due: dueIn(20), graceMinutes: 5, notifyWatchers: false, context: null, location: null });
    expect(await bo.send(W, { record: q, action: "decline" })).toMatchObject({ status: "accepted" });
    expect((await ada.view(W, q))!.outcome).toBe("declined");
    expect(await bo.view(W, q)).toBeNull();
  });
  it("rejects a time that does not exist or is outside the window", async () => {
    const bad = { at: zonedLabel(Date.now() + 30 * MIN, "Europe/Oslo").replace(/[+-]\d\d:\d\d$/, "+05:00"), zone: "Europe/Oslo" };
    expect(await ada.send(W, { record: newId(), action: "plan", prompt: "arrive_by", subject: ref(ada), watchers: [], due: bad, graceMinutes: 10, notifyWatchers: false, context: null, location: null })).toMatchObject({ code: "bad_time" });
    expect(await ada.send(W, { record: newId(), action: "plan", prompt: "arrive_by", subject: ref(ada), watchers: [], due: dueIn(15 * 24 * 60), graceMinutes: 10, notifyWatchers: false, context: null, location: null })).toMatchObject({ code: "bad_time" });
  });
});

describe("inbox order and paging (GC-COM-AUD-09)", () => {
  it("keeps open help on top regardless of how many ordinary messages arrive later", async () => {
    const help = newId();
    await liv.send(W, { record: help, action: "help", to: [ref(bo)], text: "", location: null, context: null });
    // 60 newer ordinary messages to Bo, inserted directly so sending limits do not apply. Bo has seen all
    // but the five newest, which therefore wait in the active list after the help request.
    for (let i = 0; i < 60; i++) {
      const id = newId();
      await owner.query(`insert into comm_records (workspace_id,id,kind,created_by,creator_generation,audience,state,text,created_at)
        values ($1,$2,'message',$3,$4,array[$5],'open',$6, now() + make_interval(secs => $7))`, [W, id, kim.id, gen[kim.id], bo.id, "Melding " + i, i + 1]);
      await owner.query("insert into comm_parties (workspace_id,record_id,user_id,generation,role,seen_at) values ($1,$2,$3,$4,'recipient',$5)", [W, id, bo.id, gen[bo.id], i < 55 ? new Date() : null]);
    }
    const box = await bo.inbox(W);
    expect(box.active[0].id).toBe(help);
    expect(box.active.filter(v => v.kind === "message" && v.unseen).map(v => v.text).slice(0, 5)).toEqual(["Melding 59", "Melding 58", "Melding 57", "Melding 56", "Melding 55"]);
    expect(box.history).toHaveLength(30);
    expect(box.more).not.toBeNull();
    const next = await bo.inbox(W, box.more!);
    expect(next.history[0].createdAt < box.history[29].createdAt).toBe(true);
    expect(next.active[0].id).toBe(help);
    expect(new Set([...box.history, ...next.history].map(x => x.id)).size).toBe(box.history.length + next.history.length);
  });
});

describe("Web Push (generic, no content)", () => {
  const received: { path: string; headers: IncomingMessage["headers"]; body: string }[] = [];
  let push: ReturnType<typeof createServer>, port = 0, status = 201;
  beforeAll(async () => {
    push = createServer((req, res) => {
      let body = ""; req.on("data", d => body += d);
      req.on("end", () => { received.push({ path: req.url!, headers: req.headers, body }); res.statusCode = status; res.end(); });
    });
    await new Promise<void>(r => push.listen(0, "127.0.0.1", () => r()));
    port = (push.address() as any).port;
  });
  afterAll(() => push.close());

  it("registers one device per account and refuses endpoints that are not push services", async () => {
    expect((await bo.req("/api/push/key").then(r => r.json())).publicKey).toBe(keys.publicKey);
    const bad = await bo.req("/api/push/subscriptions", { method: "POST", json: { endpoint: "https://example.com/x", keys: { p256dh: "a", auth: "b" } } });
    expect(bad.status).toBe(400);
    const sub = { endpoint: `http://127.0.0.1:${port}/push/bo`, keys: { p256dh: "BPk", auth: "x" } };
    expect((await kim.req("/api/push/subscriptions", { method: "POST", json: sub })).status).toBe(201);
    expect((await bo.req("/api/push/subscriptions", { method: "POST", json: sub })).status).toBe(201);
    const rows = (await owner.query("select user_id from push_subscriptions where endpoint=$1", [sub.endpoint])).rows;
    expect(rows.map(r => r.user_id)).toEqual([bo.id]);
    expect((await bo.req("/api/push/subscriptions", { method: "POST", json: sub, headers: { origin: "https://evil.example" } })).status).toBe(403);
  });
  it("delivers a signed, empty push to the recipient and nobody else, then shows counts only after sign-in", async () => {
    await owner.query("update comm_jobs set state='suppressed' where purpose='push' and state='pending'");
    const id = newId();
    await ada.send(W, { record: id, action: "help", to: [ref(bo)], text: "Hemmelig tekst", location: null, context: null });
    const { sendPush } = await import("../apps/server/src/webpush.ts");
    const vapid = { publicKey: keys.publicKey, privateKey: keys.privateKey, subject: "mailto:test@example.invalid" };
    const out = await worker.deliverPushes(dbmod.pool, (e, ttl, u) => sendPush(e, vapid, ttl, u));
    expect(out).toEqual({ jobs: 1, sent: 1 });
    const got = received.at(-1)!;
    expect(got.path).toBe("/push/bo");
    expect(got.body).toBe("");
    expect(got.headers.urgency).toBe("high");
    expect(Number(got.headers.ttl)).toBeGreaterThan(1000);
    expect(Number(got.headers.ttl)).toBeLessThanOrEqual(20 * 60);
    const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(String(got.headers.authorization))!;
    expect(k).toBe(keys.publicKey);
    const [h, c, s] = t.split(".");
    const claims = JSON.parse(Buffer.from(c, "base64url").toString());
    expect(claims.aud).toBe(`http://127.0.0.1:${port}`);
    const raw = Buffer.from(keys.publicKey, "base64url");
    const pub = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") } });
    expect(verify("sha256", Buffer.from(`${h}.${c}`), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"))).toBe(true);
    expect(JSON.stringify(got)).not.toContain("Hemmelig");
    expect(await bo.req("/api/push/summary").then(r => r.json())).toMatchObject({ help: expect.any(Number) });
    expect((await new Person("x@example.test", "X").req("/api/push/summary")).status).toBe(401);
  });
  it("drops a subscription the push service reports gone, and refuses a late settle from an expired lease", async () => {
    status = 410;
    await ada.send(W, { record: newId(), action: "message", to: [ref(bo)], text: "Ping", important: false });
    const { sendPush } = await import("../apps/server/src/webpush.ts");
    const vapid = { publicKey: keys.publicKey, privateKey: keys.privateKey, subject: "mailto:t@example.invalid" };
    await worker.deliverPushes(dbmod.pool, (e, ttl, u) => sendPush(e, vapid, ttl, u));
    expect((await owner.query("select 1 from push_subscriptions where user_id=$1", [bo.id])).rowCount).toBe(0);
    // Lease fencing on a fresh subscription.
    status = 201;
    await bo.req("/api/push/subscriptions", { method: "POST", json: { endpoint: `http://127.0.0.1:${port}/push/bo2`, keys: { p256dh: "BPk", auth: "x" } } });
    await ada.send(W, { record: newId(), action: "message", to: [ref(bo)], text: "Ping 2", important: false });
    const first = (await dbmod.pool.query("select * from gc_comm_claim_push(10, 30)")).rows[0];
    await owner.query("update comm_jobs set lease_until = now() - interval '1 second' where id=$1", [first.job_id]);
    const second = (await dbmod.pool.query("select * from gc_comm_claim_push(10, 30)")).rows[0];
    expect(second.job_id).toBe(first.job_id);
    expect(second.fence).toBe(first.fence + 1);
    expect((await dbmod.pool.query("select gc_comm_settle_push($1,$2,'sent','{}','{}') as ok", [first.job_id, first.fence])).rows[0].ok).toBe(false);
    expect((await dbmod.pool.query("select gc_comm_settle_push($1,$2,'sent','{}','{}') as ok", [second.job_id, second.fence])).rows[0].ok).toBe(true);
  });
  it("does not push to someone who was removed before the job ran", async () => {
    await owner.query("update comm_jobs set state='suppressed' where purpose='push' and state in ('pending','leased')");
    await kim.req("/api/push/subscriptions", { method: "POST", json: { endpoint: `http://127.0.0.1:${port}/push/kim`, keys: { p256dh: "BPk", auth: "x" } } });
    await ada.send(W, { record: newId(), action: "message", to: [ref(kim)], text: "Snart borte", important: false });
    await anna.req(`/api/workspaces/${W}/members/${kim.id}`, { method: "DELETE" });
    const n = received.length;
    const out = await worker.deliverPushes(dbmod.pool, async () => "sent");
    expect(out.jobs).toBe(0);
    expect(received.length).toBe(n);
  });
});

describe("attention across groups", () => {
  it("counts what needs the account in every group it is in, and nothing from groups it is not in", async () => {
    // Anna owns both groups; Eli is only in the second.
    const help = newId();
    const d2 = await anna.people(W2);
    const eliRef = { id: eli.id, gen: d2.people.find(p => p.id === eli.id)!.gen };
    expect(await eli.send(W2, { record: help, action: "help", to: [{ id: anna.id, gen: d2.self.gen }], text: "", location: null, context: null })).toMatchObject({ status: "accepted" });
    const a = await (await anna.req("/api/comm/attention")).json() as import("@gc/domain").AttentionResponse;
    const second = a.groups.find(g => g.id === W2)!;
    expect(second).toMatchObject({ name: "Annet lag", help: 1, first: help });
    expect(a.groups.map(g => g.id)).toEqual(expect.arrayContaining([W, W2])); // Anna may own groups from other test files
    const b = await (await bo.req("/api/comm/attention")).json() as import("@gc/domain").AttentionResponse;
    expect(b.groups.map(g => g.id)).toEqual([W]);
    expect(JSON.stringify(b)).not.toContain("Annet lag");
    // Seeing it ("Sett") is an answer: it no longer counts, but stays open for the sender.
    expect(await anna.send(W2, { record: help, action: "seen" })).toMatchObject({ status: "accepted" });
    expect((await (await anna.req("/api/comm/attention")).json()).groups.find((g: { id: string }) => g.id === W2).help).toBe(0);
    expect((await eli.view(W2, help))!.phase).toBe("open");
    expect(eliRef.id).toBe(eli.id);
  });

  it("counts an ordinary unread message as new, apart from what needs an answer, until it is seen", async () => {
    const att = async (p: Person) => ((await (await p.req("/api/comm/attention")).json()) as import("@gc/domain").AttentionResponse).groups.find(g => g.id === W2);
    const before = (await att(anna))!;
    const d = await eli.people(W2);
    const annaRef = { id: anna.id, gen: d.people.find(p => p.id === anna.id)!.gen };
    const plain = newId(), loud = newId();
    expect(await eli.send(W2, { record: plain, action: "message", to: [annaRef], text: "Kaffe i morgen?", important: false })).toMatchObject({ status: "accepted" });
    let a = (await att(anna))!;
    expect(a).toMatchObject({ unread: before.unread + 1, messages: before.messages, help: before.help, total: before.total + 1 });
    // It waits in the active list, not in history, and the sender's own copy never counts for the sender.
    const box = await anna.inbox(W2);
    expect(box.active.find(v => v.id === plain)).toMatchObject({ needsAction: false, unseen: true });
    expect(box.history.some(v => v.id === plain)).toBe(false);
    expect((await att(eli))!.unread).toBe(0);
    // An important message counts as needing attention, not as merely new.
    expect(await eli.send(W2, { record: loud, action: "message", to: [annaRef], text: "Stengt vei", important: true })).toMatchObject({ status: "accepted" });
    a = (await att(anna))!;
    expect(a).toMatchObject({ unread: before.unread + 1, messages: before.messages + 1, total: before.total + 2 });
    // Seeing clears each; the ordinary message moves to history.
    expect(await anna.send(W2, { record: plain, action: "seen" })).toMatchObject({ status: "accepted" });
    expect(await anna.send(W2, { record: loud, action: "seen" })).toMatchObject({ status: "accepted" });
    expect(await att(anna)).toMatchObject({ unread: before.unread, messages: before.messages, total: before.total });
    const after = await anna.inbox(W2);
    expect(after.active.some(v => v.id === plain)).toBe(false);
    expect(after.history.some(v => v.id === plain)).toBe(true);
    // Bo is not in this group: nothing of it reaches Bo.
    expect(await att(bo)).toBeUndefined();
  });
});

describe("retention", () => {
  it("removes old messages, closed items and finished jobs, keeps open help and agreements, and keeps receipts long enough to answer retries", async () => {
    const r = { messageDays: 30, checkDays: 30, planDays: 30, helpDays: 90, jobDays: 7, receiptDays: 30 };
    const oldMsg = newId(), newMsg = newId(), openHelp = newId(), closedHelp = newId(), closedCheck = newId();
    const op = randomUUID();
    const d2 = await anna.people(W2);
    const toEli = [{ id: eli.id, gen: d2.people.find(p => p.id === eli.id)!.gen }];
    expect((await anna.req(`/api/workspaces/${W2}/comm/commands`, { method: "POST", json: { op, validUntil: Date.now() + 5 * MIN, record: oldMsg, action: "message", to: toEli, text: "Gammel", important: false } })).status).toBe(200);
    expect(await anna.send(W2, { record: newMsg, action: "message", to: toEli, text: "Ny", important: false })).toMatchObject({ status: "accepted" });
    await liv.send(W, { record: openHelp, action: "help", to: [ref(bo)], text: "", location: null, context: null });
    await bo.send(W, { record: closedHelp, action: "help", to: [ref(liv)], text: "", location: null, context: null });
    await bo.send(W, { record: closedHelp, action: "resolve" });
    await ada.send(W, { record: closedCheck, action: "check", to: [ref(bo)], prompt: "ok" });
    await ada.send(W, { record: closedCheck, action: "resolve" });
    await owner.query("update comm_records set created_at = now() - interval '31 days' where id = $1", [oldMsg]);
    await owner.query("update comm_records set created_at = now() - interval '200 days' where id = $1", [openHelp]);
    await owner.query("update comm_records set closed_at = now() - interval '31 days' where id = any($1)", [[closedHelp, closedCheck]]);
    await owner.query("update comm_jobs set settled_at = now() - interval '8 days' where record_id = $1 and settled_at is not null", [newMsg]);
    const left = async (id: string) => (await owner.query("select 1 from comm_records where id=$1", [id])).rowCount;
    const n = await worker.purge(dbmod.pool, r);
    expect(n).toBeGreaterThan(0);
    expect(await left(oldMsg)).toBe(0);
    expect(await left(closedCheck)).toBe(0);
    expect(await left(newMsg)).toBe(1);
    expect(await left(openHelp)).toBe(1);   // open help is never removed, however old
    expect(await left(closedHelp)).toBe(1); // resolved help is kept for 90 days
    expect((await owner.query("select 1 from comm_jobs where record_id=$1 and settled_at < now() - interval '7 days'", [newMsg])).rowCount).toBe(0);
    expect((await anna.req(`/api/workspaces/${W2}/comm/receipts/${op}`)).status).toBe(200); // receipt outlives the message
    await owner.query("update comm_receipts set created_at = now() - interval '31 days' where op_id = $1", [op]);
    await worker.purge(dbmod.pool, r);
    expect((await anna.req(`/api/workspaces/${W2}/comm/receipts/${op}`)).status).toBe(404);
    // Bounded: a limit of 1 removes at most one row per table.
    expect(await worker.purge(dbmod.pool, r, 1)).toBeLessThanOrEqual(3);
  });
});
