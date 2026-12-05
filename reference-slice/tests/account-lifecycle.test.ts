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
    expect(await (await lise.req("/api/account/deletion")).json()).toEqual({ ownedGroups: [], active: 0 });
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
    expect(await (await per.req("/api/account/deletion")).json()).toEqual({ ownedGroups: [{ id: own, name: "Pers gruppe" }], active: 0 });
    const blocked = await per.req("/api/account/deletion", { method: "POST", json: { password: PASSWORD } });
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({ result: "blocked", ownedGroups: [{ id: own, name: "Pers gruppe" }] });
    expect((await per.req(`/api/workspaces/${own}`, { method: "DELETE" })).status).toBe(204);
    // An open help request Per started: active assistance is never removed with the account.
    const gen = await per.generation(ws), rec = randomUUID();
    await owner.query(`insert into comm_records (workspace_id, id, kind, created_by, creator_generation, audience, state)
      values ($1, $2, 'help', $3, $4, '{}', 'open')`, [ws, rec, per.id, gen]);
    expect(await (await per.req("/api/account/deletion")).json()).toEqual({ ownedGroups: [], active: 1 });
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
