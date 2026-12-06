// Deleting one's own account and changing a member's role (shared-content milestone completion,
// GC-ADR-005 A30–A31). Real API and database, synthetic accounts only.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { serve } from "@hono/node-server";
import { newItemFields, type Op } from "@gc/domain";

const BASE = "http://localhost:8799";
let server: any, owner: pg.Client;
const PASSWORD = "correct horse battery";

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
    let r = await this.req("/api/auth/sign-in/email", { method: "POST", json: { email: this.email, password: PASSWORD } });
    if (!r.ok) r = await this.req("/api/auth/sign-up/email", { method: "POST", json: { email: this.email, password: PASSWORD, name: this.name } });
    expect(r.ok).toBe(true);
    this.id = (await (await this.req("/api/account/access")).json()).account.id;
  }
  async generation(ws: string) { return ((await (await this.req("/api/workspaces")).json()) as any[]).find(w => w.id === ws)?.generation ?? ""; }
  async push(ws: string, ops: Op[]) { return this.req(`/api/workspaces/${ws}/push`, { method: "POST", json: { ops }, headers: { "x-gc-member-generation": await this.generation(ws) } }); }
  async pull(ws: string) { return this.req(`/api/workspaces/${ws}/pull?since=0`, { headers: { "x-gc-member-generation": await this.generation(ws) } }); }
}
const anna = new Person("anna@example.test", "Anna");
const op = (title: string): Op => ({ type: "create", opId: randomUUID(), itemId: randomUUID(), fields: { ...newItemFields("point", { type: "Point", coordinates: [11.05, 59.95] }), title }, clientTime: new Date().toISOString() });
async function group(name: string, ...members: { p: Person; role: "member" | "viewer" | "coordinator" }[]) {
  const ws = (await (await anna.req("/api/workspaces", { method: "POST", json: { name, kind: "shared" } })).json()).id as string;
  for (const { p, role } of members) {
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: p.email, role } })).status).toBe(201);
    if (!p.id) await p.enter();
    else { const inv = ((await (await p.req("/api/invitations")).json()) as any[]).find(i => i.workspace.id === ws); expect((await p.req(`/api/invitations/${inv.id}/accept`, { method: "POST" })).ok).toBe(true); }
  }
  return ws;
}

beforeAll(async () => {
  const { app } = await import("../apps/server/src/app.ts");
  server = serve({ fetch: app.fetch, port: 8799 });
  await new Promise(r => setTimeout(r, 200));
  owner = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
  await owner.connect();
  await anna.enter();
});
afterAll(async () => { await owner?.end(); server?.close(); });

describe("deleting one's own account (A30)", () => {
  it("needs the current password, keeps shared contributions with the group and ends every session", async () => {
    const lise = new Person(`lifecycle-lise-${randomUUID()}@example.test`, "Lise");
    const ws = await group("Hytta", { p: lise, role: "member" });
    const second = new Person(lise.email, "Lise");
    await second.enter();
    expect((await lise.push(ws, [op("Vannpost")])).status).toBe(200);
    await owner.query("insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, 'k', 'a')", [lise.id, `https://push.example.test/${randomUUID()}`]);
    expect(await (await lise.req("/api/account/deletion")).json()).toEqual({ reviewed: expect.any(String), ownedGroups: [], active: 0, arrangements: [] });
    // Wrong password or another origin: nothing happens.
    expect((await lise.req("/api/account/deletion", { method: "POST", json: { password: "wrong password here" } })).status).toBe(403);
    expect((await lise.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD }, headers: { origin: "https://elsewhere.example.test" } })).status).toBe(403);
    expect((await lise.pull(ws)).status).toBe(200);
    const done = await lise.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } });
    expect(done.status).toBe(200);
    expect(await done.json()).toEqual({ result: "deleted" });
    // Both browsers are signed out; the sign-in no longer exists.
    for (const p of [lise, second]) expect((await p.req("/api/workspaces")).status).toBe(401);
    expect((await new Person(lise.email, "Lise").req("/api/auth/sign-in/email", { method: "POST", json: { email: lise.email, password: PASSWORD } })).ok).toBe(false);
    const left = (q: string) => owner.query(q, [lise.id]).then(r => r.rows[0].n as number);
    expect(await left(`select count(*)::int as n from "user" where id=$1`)).toBe(0);
    expect(await left(`select count(*)::int as n from "session" where "userId"=$1`)).toBe(0);
    expect(await left(`select count(*)::int as n from memberships where user_id=$1`)).toBe(0);
    expect(await left(`select count(*)::int as n from push_subscriptions where user_id=$1`)).toBe(0);
    // What Lise shared stays with the group; the group's people list no longer names her.
    const items = (await (await anna.pull(ws)).json()).items as any[];
    expect(items.map(i => i.title)).toContain("Vannpost");
    const people = (await (await anna.req(`/api/workspaces/${ws}/people`)).json()).people as any[];
    expect(people.some(p => p.id === lise.id)).toBe(false);
    // A later invitation to the same address is a new account, not the old one back.
    const again = await group("Hytta 2", { p: new Person(lise.email, "Lise"), role: "member" });
    const newId = ((await owner.query(`select id from "user" where lower(email)=lower($1)`, [lise.email])).rows[0]).id;
    expect(newId).not.toBe(lise.id);
    expect(again).toBeTruthy();
  });

  it("is refused while the account owns a group or has open help or check-ins, and changes nothing", async () => {
    const per = new Person(`lifecycle-per-${randomUUID()}@example.test`, "Per");
    const ws = await group("Nabolaget", { p: per, role: "member" });
    const own = (await (await per.req("/api/workspaces", { method: "POST", json: { name: "Pers gruppe", kind: "shared" } })).json()).id as string;
    expect(await (await per.req("/api/account/deletion")).json()).toEqual({ ownedGroups: [{ id: own, name: "Pers gruppe" }], active: 0, arrangements: [], reviewed: expect.any(String) });
    const blocked = await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } });
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({ result: "blocked", ownedGroups: [{ id: own, name: "Pers gruppe" }] });
    expect((await per.req(`/api/workspaces/${own}`, { method: "DELETE" })).status).toBe(204);
    // An open help request Per started: active assistance is never removed with the account.
    const gen = await per.generation(ws), rec = randomUUID();
    await owner.query(`insert into comm_records (workspace_id, id, kind, created_by, creator_generation, audience, state)
      values ($1, $2, 'help', $3, $4, '{}', 'open')`, [ws, rec, per.id, gen]);
    expect(await (await per.req("/api/account/deletion")).json()).toEqual({ reviewed: expect.any(String), ownedGroups: [], active: 1,
      arrangements: [{ workspaceId: ws, group: "Nabolaget", recordId: rec, kind: "help", role: "requester" }] });
    expect((await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } })).status).toBe(409);
    expect((await per.pull(ws)).status).toBe(200);
    await owner.query("update comm_records set state='closed', outcome='resolved', closed_at=now() where workspace_id=$1 and id=$2", [ws, rec]);
    expect((await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } })).status).toBe(200);
    // The closed record stays for the group's retention period.
    expect((await owner.query("select count(*)::int as n from comm_records where workspace_id=$1 and id=$2", [ws, rec])).rows[0].n).toBe(1);
  });
});

describe("changing a member's role (A31)", () => {
  it("lets the owner change roles, refuses everyone else and other groups, and takes effect at once", async () => {
    const kari = new Person(`roles-kari-${randomUUID()}@example.test`, "Kari");
    const nils = new Person(`roles-nils-${randomUUID()}@example.test`, "Nils");
    const ws = await group("Vaktlaget", { p: kari, role: "member" }, { p: nils, role: "coordinator" });
    const other = await group("Annet lag");
    const role = (p: Person, body: unknown, by = anna, group = ws) => by.req(`/api/workspaces/${group}/members/${encodeURIComponent(p.id)}`, { method: "PATCH", json: body });
    expect((await kari.push(ws, [op("Før")])).status).toBe(200);
    // Owner: member → viewer. Kari's next write is refused by the server, reads still work.
    const down = await role(kari, { role: "viewer" });
    expect(down.status).toBe(200);
    expect(await down.json()).toMatchObject({ role: "viewer" });
    const refused = await (await kari.push(ws, [op("Etter")])).json();
    expect(refused.results[0]).toMatchObject({ status: "rejected" });
    expect((await kari.pull(ws)).status).toBe(200);
    expect(((await (await kari.req("/api/workspaces")).json()) as any[]).find(w => w.id === ws)).toMatchObject({ role: "viewer" });
    // Restoring the role restores writing; the membership (and its generation) is the same one.
    const gen = await kari.generation(ws);
    expect((await role(kari, { role: "member" })).status).toBe(200);
    expect(await kari.generation(ws)).toBe(gen);
    expect((await (await kari.push(ws, [op("Igjen")])).json()).results[0]).toMatchObject({ status: "applied" });
    // Not the owner: a coordinator, a member or someone outside the group cannot change roles.
    expect((await role(kari, { role: "viewer" }, nils)).status).toBe(403);
    expect((await role(nils, { role: "viewer" }, kari)).status).toBe(403);
    expect((await role(kari, { role: "viewer" }, anna, other)).status).toBe(404);
    // Ownership is not handed over or removed by a role change, including the owner's own.
    expect((await role(anna, { role: "member" })).status).toBe(404);
    expect((await role(kari, { role: "owner" })).status).toBe(400);
    const audit = (await (await anna.req(`/api/workspaces/${ws}/membership-audit`)).json()).events as any[];
    expect(audit.filter(e => e.subject_id === kari.id && e.action === "role_changed").map(e => [e.old_role, e.new_role]))
      .toEqual([["viewer", "member"], ["member", "viewer"]]);
  });
});

// Comm records set up directly, as the people in them would have created them.
async function record(ws: string, by: Person, kind: "help" | "check" | "plan" | "message", state: "proposed" | "open", extra: { helper?: string } = {}) {
  const id = randomUUID();
  await owner.query(`insert into comm_records (workspace_id, id, kind, created_by, creator_generation, audience, state, helper)
    values ($1, $2, $3, $4, $5, '{}', $6, $7)`, [ws, id, kind, by.id, await by.generation(ws), state, extra.helper ?? null]);
  return id;
}
async function party(ws: string, rec: string, p: Person, role: "recipient" | "subject" | "watcher", consent = "none", offer = "none") {
  await owner.query(`insert into comm_parties (workspace_id, record_id, user_id, generation, role, consent, offer) values ($1,$2,$3,$4,$5,$6,$7)`,
    [ws, rec, p.id, await p.generation(ws), role, consent, offer]);
}
const recordState = (ws: string, rec: string) => owner.query("select state, outcome, helper from comm_records where workspace_id=$1 and id=$2", [ws, rec]).then(r => r.rows[0]);
const notices = (ws: string, rec: string) => owner.query("select target, topic from comm_jobs where workspace_id=$1 and record_id=$2 and purpose='push'", [ws, rec])
  .then(r => r.rows.map(j => `${j.target}:${j.topic}`).sort());

describe("check-ins someone else set up for me (GC-PROD-06)", () => {
  it("an accepted check-in set up by another member stands in the way; being told or watching does not", async () => {
    const ola = new Person(`lifecycle-ola-${randomUUID()}@example.test`, "Ola");
    const ws = await group("Turlaget", { p: ola, role: "member" });
    // Ola is a recipient of a message and a help request, and an accepted watcher on a check-in: none of that blocks.
    const msg = await record(ws, anna, "message", "open"); await party(ws, msg, ola, "recipient");
    const help = await record(ws, anna, "help", "open"); await party(ws, help, ola, "recipient");
    const watched = await record(ws, anna, "plan", "open"); await party(ws, watched, ola, "watcher", "accepted");
    expect(await (await ola.req("/api/account/deletion")).json()).toMatchObject({ active: 0, arrangements: [] });
    // A check-in Anna set up for Ola and Ola agreed to: others expect Ola to answer it.
    const plan = await record(ws, anna, "plan", "open"); await party(ws, plan, ola, "subject", "accepted");
    expect(await (await ola.req("/api/account/deletion")).json()).toEqual({ ownedGroups: [], active: 1, reviewed: expect.any(String),
      arrangements: [{ workspaceId: ws, group: "Turlaget", recordId: plan, kind: "plan", role: "subject" }] });
    const blocked = await ola.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } });
    expect(blocked.status).toBe(409);
    expect(await recordState(ws, plan)).toMatchObject({ state: "open", outcome: null });
    // Only an invitation Ola has not answered, or one Ola declined, does not stand in the way.
    await owner.query("update comm_parties set consent='declined' where workspace_id=$1 and record_id=$2", [ws, plan]);
    expect(await (await ola.req("/api/account/deletion")).json()).toMatchObject({ active: 0 });
  });
});

describe("deleting an account after ending its arrangements (A33)", () => {
  it("ends each arrangement with its own outcome, tells the others, and leaves other people's requests open", async () => {
    const per = new Person(`lifecycle-per2-${randomUUID()}@example.test`, "Per");
    const kari = new Person(`lifecycle-kari2-${randomUUID()}@example.test`, "Kari");
    const ws = await group("Polaris", { p: per, role: "member" }, { p: kari, role: "member" });
    // Per asked for help; Kari is told.
    const mine = await record(ws, per, "help", "open"); await party(ws, mine, kari, "recipient");
    // Anna asked for help and Per agreed to give it.
    const helping = await record(ws, anna, "help", "open", { helper: per.id }); await party(ws, helping, per, "recipient", "none", "offered");
    await party(ws, helping, kari, "recipient");
    // Anna set up a check-in for Per, with Kari watching; and one more Per has not answered yet.
    const plan = await record(ws, anna, "plan", "open"); await party(ws, plan, per, "subject", "accepted"); await party(ws, plan, kari, "watcher", "accepted");
    const invited = await record(ws, anna, "plan", "proposed"); await party(ws, invited, per, "subject", "invited");
    const listed = await (await per.req("/api/account/deletion")).json();
    expect(listed.arrangements.map((a: any) => [a.recordId, a.role]).sort()).toEqual([[helping, "helper"], [mine, "requester"], [plan, "subject"]].sort());
    // Without saying so, nothing is ended; with a wrong password, nothing is ended either.
    expect((await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } })).status).toBe(409);
    expect((await per.req("/api/account/deletion", { method: "POST", json: { password: "wrong password here", endArrangements: true, reviewed: listed.reviewed } })).status).toBe(403);
    for (const r of [mine, helping, plan]) expect((await recordState(ws, r)).state).toBe("open");
    expect(await notices(ws, mine)).toEqual([]);

    // Ending them is consent to what was shown: one added after the list was shown ends nothing (GC-PROD-09).
    expect((await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD, endArrangements: true } })).status).toBe(400);
    const later = await record(ws, per, "check", "open"); await party(ws, later, kari, "recipient");
    const changed = await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD, endArrangements: true, reviewed: listed.reviewed } });
    expect(changed.status).toBe(409);
    const relisted = await changed.json();
    expect(relisted).toMatchObject({ result: "changed", active: 4 });
    expect(relisted.reviewed).not.toBe(listed.reviewed);
    for (const r of [mine, helping, plan, later]) expect((await recordState(ws, r)).state).toBe("open");
    expect(await recordState(ws, invited)).toMatchObject({ state: "proposed" });
    expect(await notices(ws, mine)).toEqual([]);
    // A material change to a listed one (help now confirmed for Per's own request) also needs a new look.
    await owner.query("update comm_records set helper=$3 where workspace_id=$1 and id=$2", [ws, mine, kari.id]);
    expect((await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD, endArrangements: true, reviewed: relisted.reviewed } })).status).toBe(409);
    await owner.query("update comm_records set helper=null where workspace_id=$1 and id=$2", [ws, mine]);
    await owner.query("update comm_records set state='closed', outcome='cancelled' where workspace_id=$1 and id=$2", [ws, later]);
    expect((await (await per.req("/api/account/deletion")).json()).reviewed).toBe(listed.reviewed);

    const done = await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD, endArrangements: true, reviewed: listed.reviewed } });
    expect(done.status).toBe(200);
    expect(await done.json()).toEqual({ result: "deleted" });
    // Per's own request and the check-ins end as "the account was deleted": never resolved, cancelled or arrived.
    for (const r of [mine, plan, invited]) expect(await recordState(ws, r)).toMatchObject({ state: "closed", outcome: "account_deleted" });
    expect(await notices(ws, mine)).toEqual([`${kari.id}:closed`]);
    expect(await notices(ws, plan)).toEqual([`${anna.id}:closed`, `${kari.id}:closed`].sort());
    expect(await notices(ws, invited)).toEqual([`${anna.id}:closed`]);
    // Anna's request stays open for her; she is told Per can no longer help.
    expect(await recordState(ws, helping)).toEqual({ state: "open", outcome: null, helper: null });
    expect(await notices(ws, helping)).toEqual([`${anna.id}:withdrawn`]);
    const events = (await owner.query("select record_id, action from comm_events where actor=$1", [per.id])).rows.map(e => `${e.record_id}:${e.action}`).sort();
    expect(events).toEqual([`${helping}:withdraw_offer`, `${invited}:account_deleted`, `${mine}:account_deleted`, `${plan}:account_deleted`].sort());
    expect((await owner.query(`select count(*)::int as n from "user" where id=$1`, [per.id])).rows[0].n).toBe(0);
  });

  it("still refuses while the account owns a group, and then ends nothing", async () => {
    const siv = new Person(`lifecycle-siv-${randomUUID()}@example.test`, "Siv");
    const ws = await group("Familie", { p: siv, role: "member" });
    (await siv.req("/api/workspaces", { method: "POST", json: { name: "Sivs lag", kind: "shared" } })).ok;
    const mine = await record(ws, siv, "check", "open");
    const { reviewed } = await (await siv.req("/api/account/deletion")).json();
    const r = await siv.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD, endArrangements: true, reviewed } });
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ result: "blocked", ownedGroups: [{ name: "Sivs lag" }], active: 1 });
    expect(await recordState(ws, mine)).toMatchObject({ state: "open", outcome: null });
    expect(await notices(ws, mine)).toEqual([]);
  });
});

describe("what ends with every account deletion (GC-PROD-09)", () => {
  it("an untaken offer of help and an unanswered check-in end with an ordinary deletion; a refused one keeps them", async () => {
    const liv = new Person(`lifecycle-liv-${randomUUID()}@example.test`, "Liv");
    const ws = await group("Nabolaget", { p: liv, role: "member" });
    // Anna asked for help and Liv offered it, but Anna has not taken it up; Anna proposed a check-in Liv never answered.
    const asked = await record(ws, anna, "help", "open"); await party(ws, asked, liv, "recipient", "none", "offered");
    const proposed = await record(ws, anna, "plan", "proposed"); await party(ws, proposed, liv, "subject", "invited");
    // Liv also asked for help herself: that stands in the way, and a refused deletion changes nothing at all.
    const own = await record(ws, liv, "help", "open");
    expect(await (await liv.req("/api/account/deletion")).json()).toMatchObject({ active: 1 });
    const refused = await liv.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ result: "blocked", active: 1, reviewed: expect.any(String) });
    expect((await owner.query("select offer from comm_parties where workspace_id=$1 and record_id=$2 and user_id=$3", [ws, asked, liv.id])).rows[0].offer).toBe("offered");
    expect(await recordState(ws, proposed)).toMatchObject({ state: "proposed", outcome: null });
    expect([...await notices(ws, asked), ...await notices(ws, proposed)]).toEqual([]);
    // Liv cancels her own request in the usual way; the ordinary deletion then goes through.
    await owner.query("update comm_records set state='closed', outcome='cancelled' where workspace_id=$1 and id=$2", [ws, own]);
    const done = await liv.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } });
    expect(await done.json()).toEqual({ result: "deleted" });
    // Anna is told the offer is withdrawn and her request stays open; the proposal ends, and she is told.
    expect(await recordState(ws, asked)).toEqual({ state: "open", outcome: null, helper: null });
    expect(await notices(ws, asked)).toEqual([`${anna.id}:withdrawn`]);
    expect(await recordState(ws, proposed)).toMatchObject({ state: "closed", outcome: "account_deleted" });
    expect(await notices(ws, proposed)).toEqual([`${anna.id}:closed`]);
  });
});

describe("handing a group to another person (A34)", () => {
  it("needs the coordinator to accept, always leaves exactly one owner, and lets the former owner leave", async () => {
    const eva = new Person(`owner-eva-${randomUUID()}@example.test`, "Eva");
    const ida = new Person(`owner-ida-${randomUUID()}@example.test`, "Ida");
    const tor = new Person(`owner-tor-${randomUUID()}@example.test`, "Tor");
    await group("Inngang", { p: eva, role: "member" });
    const ws = (await (await eva.req("/api/workspaces", { method: "POST", json: { name: "Vaktlag", kind: "shared" } })).json()).id as string;
    for (const [p, role] of [[ida, "coordinator"], [tor, "member"]] as const) {
      expect((await eva.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: p.email, role } })).status).toBe(201);
      await p.enter();
    }
    const roles = async () => Object.fromEntries((await owner.query("select user_id, role from memberships where workspace_id=$1", [ws])).rows.map(r => [r.user_id, r.role]));
    const offer = (by: Person, to: Person, origin?: string) => by.req(`/api/workspaces/${ws}/ownership`, { method: "POST", json: { to: to.id }, headers: origin ? { origin } : {} });
    // Only the owner offers, only to a coordinator, only from this app.
    expect((await offer(eva, tor)).status).toBe(409);
    expect((await offer(ida, tor)).status).toBe(403);
    expect((await offer(eva, ida, "https://elsewhere.example.test")).status).toBe(403);
    expect((await offer(eva, ida)).status).toBe(200);
    const shown = await (await ida.req("/api/ownership")).json();
    expect(shown).toEqual([{ id: expect.any(String), workspace: { id: ws, name: "Vaktlag", icon: "people" }, mine: false, from: "Eva", to: { id: ida.id, name: "Ida" }, at: expect.any(String) }]);
    const answer = (p: Person, a: "accept" | "decline", offer: string) => p.req(`/api/ownership/${ws}/${a}`, { method: "POST", json: { offer } });
    const current = async (p: Person) => ((await (await p.req("/api/ownership")).json()) as any[]).find(o => o.workspace.id === ws)?.id as string;
    expect(await (await eva.req("/api/ownership")).json()).toMatchObject([{ mine: true, to: { name: "Ida" } }]);
    expect(await (await tor.req("/api/ownership")).json()).toEqual([]);
    // Nothing changes until Ida answers; someone else cannot answer for her.
    expect((await answer(tor, "accept", shown[0].id)).status).toBe(404);
    expect((await ida.req(`/api/ownership/${ws}/accept`, { method: "POST" })).status).toBe(400);
    expect((await answer(ida, "decline", shown[0].id)).status).toBe(200);
    expect(await roles()).toEqual({ [eva.id]: "owner", [ida.id]: "coordinator", [tor.id]: "member" });
    expect((await answer(ida, "accept", shown[0].id)).status).toBe(404);
    // An offer made again is a new offer: an answer to the earlier one (withdrawn, then renewed) is out of
    // date and leaves the new one waiting (GC-PROD-10).
    expect((await offer(eva, ida)).status).toBe(200);
    const first = await current(ida);
    const withdraw = (p: Person, id: string) => p.req(`/api/workspaces/${ws}/ownership`, { method: "DELETE", json: { offer: id } });
    expect((await eva.req(`/api/workspaces/${ws}/ownership`, { method: "DELETE" })).status).toBe(400);
    expect((await withdraw(ida, first)).status).toBe(404);
    expect(await current(ida)).toBe(first);
    expect(await (await withdraw(eva, first)).json()).toEqual({ result: "withdrawn" });
    expect((await withdraw(eva, first)).status).toBe(404);
    expect((await answer(ida, "accept", first)).status).toBe(404);
    expect((await offer(eva, ida)).status).toBe(200);
    const renewed = await current(ida);
    expect(renewed).not.toBe(first);
    expect((await withdraw(eva, first)).status).toBe(409);
    expect(await current(ida)).toBe(renewed);
    expect((await answer(ida, "accept", first)).status).toBe(409);
    expect((await answer(ida, "decline", first)).status).toBe(409);
    expect(await current(ida)).toBe(renewed);
    expect(await roles()).toEqual({ [eva.id]: "owner", [ida.id]: "coordinator", [tor.id]: "member" });
    // The offer Ida sees and accepts: Ida owns the group, Eva is a coordinator, at once.
    const accepted = await answer(ida, "accept", renewed);
    expect(await accepted.json()).toEqual({ result: "accepted" });
    expect(await roles()).toEqual({ [eva.id]: "coordinator", [ida.id]: "owner", [tor.id]: "member" });
    expect((await eva.req(`/api/workspaces/${ws}/members/${encodeURIComponent(tor.id)}`, { method: "PATCH", json: { role: "viewer" } })).status).toBe(403);
    expect((await offer(eva, ida)).status).toBe(403);
    expect((await ida.req(`/api/workspaces/${ws}/members/${encodeURIComponent(tor.id)}`, { method: "PATCH", json: { role: "viewer" } })).status).toBe(200);
    expect(await (await eva.req("/api/account/deletion")).json()).toMatchObject({ ownedGroups: [] });
    // An offer ends when its person is no longer a coordinator; accepting it afterwards changes nothing.
    expect((await offer(ida, eva)).status).toBe(200);
    expect((await ida.req(`/api/workspaces/${ws}/members/${encodeURIComponent(eva.id)}`, { method: "PATCH", json: { role: "member" } })).status).toBe(200);
    expect((await answer(eva, "accept", renewed)).status).toBe(404);
    expect(await roles()).toEqual({ [eva.id]: "member", [ida.id]: "owner", [tor.id]: "viewer" });
    // The former owner can leave the group.
    expect((await eva.req(`/api/workspaces/${ws}/membership`, { method: "DELETE" })).status).toBe(204);
    expect(await roles()).toEqual({ [ida.id]: "owner", [tor.id]: "viewer" });
  });

  it("an offer from someone who is no longer the owner is out of date", async () => {
    const eva = new Person(`owner-eva2-${randomUUID()}@example.test`, "Eva");
    const ida = new Person(`owner-ida2-${randomUUID()}@example.test`, "Ida");
    const ws = await group("Lag", { p: eva, role: "coordinator" }, { p: ida, role: "coordinator" });
    const answer = (p: Person, a: "accept" | "decline", offer: string) => p.req(`/api/ownership/${ws}/${a}`, { method: "POST", json: { offer } });
    expect((await anna.req(`/api/workspaces/${ws}/ownership`, { method: "POST", json: { to: eva.id } })).status).toBe(200);
    const toEva = ((await (await eva.req("/api/ownership")).json()) as any[])[0].id;
    expect((await anna.req(`/api/workspaces/${ws}/ownership`, { method: "POST", json: { to: ida.id } })).status).toBe(200);
    const toIda = ((await (await ida.req("/api/ownership")).json()) as any[])[0].id;
    // One offer per group: the newer one replaces the older, and Eva's late answer neither accepts nor removes it.
    expect((await answer(eva, "accept", toEva)).status).toBe(404);
    expect((await answer(eva, "decline", toEva)).status).toBe(404);
    expect(((await (await ida.req("/api/ownership")).json()) as any[]).map(o => o.id)).toEqual([toIda]);
    const withdraw = (id: string) => anna.req(`/api/workspaces/${ws}/ownership`, { method: "DELETE", json: { offer: id } });
    expect((await withdraw(toEva)).status).toBe(409);
    expect(((await (await ida.req("/api/ownership")).json()) as any[]).map(o => o.id)).toEqual([toIda]);
    expect(await (await withdraw(toIda)).json()).toEqual({ result: "withdrawn" });
    expect((await answer(ida, "accept", toIda)).status).toBe(404);
    // An offer left over from an owner who no longer is one (set up directly) is refused and removed.
    const left = (await owner.query("insert into ownership_offers (workspace_id, from_user, to_user) values ($1, $2, $3) returning id", [ws, eva.id, ida.id])).rows[0].id;
    expect((await answer(ida, "accept", left)).status).toBe(409);
    expect((await owner.query("select count(*)::int as n from memberships where workspace_id=$1 and role='owner'", [ws])).rows[0].n).toBe(1);
    expect((await owner.query("select count(*)::int as n from ownership_offers where workspace_id=$1", [ws])).rows[0].n).toBe(0);
  });
});
