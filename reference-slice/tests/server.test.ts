import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { serve } from "@hono/node-server";
import { newItemFields, type Op } from "@gc/domain";
import { parseMetAlerts, relation } from "@gc/sources";

const BASE = "http://localhost:8799";
let server: any, app: any;
const now = () => new Date().toISOString();

class Client {
  cookie = "";
  constructor(public email: string) {}
  async req(path: string, init: RequestInit & { json?: unknown } = {}) {
    const headers: Record<string, string> = { origin: BASE, ...(init.headers as any) };
    if (this.cookie) headers.cookie = this.cookie;
    if (init.json !== undefined) { headers["content-type"] = "application/json"; init.body = JSON.stringify(init.json); }
    const res = await fetch(BASE + path, { ...init, headers });
    const sc = res.headers.getSetCookie();
    if (sc.length) this.cookie = sc.map((c) => c.split(";")[0]).join("; ");
    return res;
  }
  async signInOrUp() {
    const r = await this.req("/api/auth/sign-in/email", { method: "POST", json: { email: this.email, password: "correct horse battery" } });
    return r.ok ? r : this.signUp();
  }
  signUp() { return this.req("/api/auth/sign-up/email", { method: "POST", json: { email: this.email, password: "correct horse battery", name: this.email.split("@")[0] } }); }
  // Every push and pull names the caller's current membership (GC-PROD-02), unless a test sets the header itself.
  async generation(ws: string): Promise<string> {
    const r = await this.req("/api/workspaces");
    return r.ok ? ((await r.json()) as { id: string; generation: string }[]).find(w => w.id === ws)?.generation ?? "" : "";
  }
  private async member(ws: string, headers: Record<string, string>) {
    return "x-gc-member-generation" in headers ? headers : { ...headers, "x-gc-member-generation": await this.generation(ws) };
  }
  async push(ws: string, ops: Op[], headers: Record<string, string> = {}) { return this.req(`/api/workspaces/${ws}/push`, { method: "POST", json: { ops }, headers: await this.member(ws, headers) }); }
  async pull(ws: string, since = 0) { return this.req(`/api/workspaces/${ws}/pull?since=${since}`, { headers: await this.member(ws, {}) }); }
}

const anna = new Client("anna@example.test");   // bootstrap owner
const bjorn = new Client("bjorn@example.test");  // member of W
const cato = new Client("cato@example.test");    // member of W2 only
const dina = new Client("dina@example.test");    // viewer of W
let W = "", W2 = "", itemId = randomUUID();

beforeAll(async () => {
  ({ app } = await import("../apps/server/src/app.ts"));
  server = serve({ fetch: app.fetch, port: 8799 });
  await new Promise((r) => setTimeout(r, 200));
});
afterAll(async () => { server?.close(); });

describe("invite-only access", () => {
  it("refuses sign-up for an uninvited email", async () => {
    const r = await new Client("mallory@example.test").signUp();
    expect(r.ok).toBe(false);
  });
  it("lets the bootstrap owner sign up and create workspaces", async () => {
    expect((await anna.signInOrUp()).ok).toBe(true); // bootstrap owner (may already exist from another test file)
    const a = await anna.req("/api/workspaces", { method: "POST", json: { name: "Nabolag Lillestrøm", kind: "shared" } });
    expect(a.status).toBe(201); W = (await a.json()).id;
    const b = await anna.req("/api/workspaces", { method: "POST", json: { name: "Andre gruppe", kind: "shared" } });
    W2 = (await b.json()).id;
  });
  it("invited users can sign up and get the invited role", async () => {
    expect((await anna.req(`/api/workspaces/${W}/invitations`, { method: "POST", json: { email: bjorn.email, role: "member" } })).status).toBe(201);
    expect((await anna.req(`/api/workspaces/${W}/invitations`, { method: "POST", json: { email: dina.email, role: "viewer" } })).status).toBe(201);
    expect((await anna.req(`/api/workspaces/${W2}/invitations`, { method: "POST", json: { email: cato.email, role: "member" } })).status).toBe(201);
    for (const c of [bjorn, cato, dina]) expect((await c.signUp()).ok).toBe(true);
    const list = await (await bjorn.req("/api/workspaces")).json();
    expect(list.length).toBe(1);
    expect(list.map((w: any) => [w.id, w.role])).toEqual([[W, "member"]]);
  });
  it("returns only the authenticated account and its current memberships, without session secrets", async () => {
    const path = "/api/account/access";
    const anonymous = await new Client("account-access-anonymous@example.test").req(path);
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get("cache-control")).toBe("no-store");
    const a = await bjorn.req(path);
    expect(a.status).toBe(200);
    expect(a.headers.get("cache-control")).toBe("no-store");
    const own = await a.json();
    expect(own).toEqual({
      version: 1, scope: "account-and-current-memberships",
      account: { id: expect.any(String), email: bjorn.email, name: expect.any(String), emailVerified: false },
      memberships: [{ workspace_id: W, role: "member" }],
    });
    const other = await (await cato.req(path)).json();
    expect(other.account.email).toBe(cato.email);
    expect(other.memberships).toEqual([{ workspace_id: W2, role: "member" }]);
    expect(other.account.id).not.toBe(own.account.id);
    // An arbitrary requested identity never selects another user's account.
    expect(await (await bjorn.req(path + "?userId=" + encodeURIComponent(other.account.id))).json()).toEqual(own);
    const mismatched = await bjorn.req(path, { headers: { "x-gc-account-id": other.account.id } });
    expect(mismatched.status).toBe(409);
    expect(mismatched.headers.get("cache-control")).toBe("no-store");
    expect(await mismatched.json()).toEqual({ error: "account changed" });
  });
  it("reflects membership removal and denies replay after sign-out", async () => {
    const path = "/api/account/access";
    const ws = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Account rights exercise", kind: "exercise" } })).json()).id;
    const member = new Client("account-access-member@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: member.email, role: "member" } })).status).toBe(201);
    expect((await member.signUp()).ok).toBe(true);
    const access = await (await member.req(path)).json();
    expect(access.memberships).toEqual([{ workspace_id: ws, role: "member" }]);
    expect((await anna.req(`/api/workspaces/${ws}/members/${encodeURIComponent(access.account.id)}`, { method: "DELETE" })).status).toBe(204);
    expect((await (await member.req(path)).json()).memberships).toEqual([]);
    const stale = new Client(member.email);
    stale.cookie = member.cookie;
    expect((await member.req("/api/auth/sign-out", { method: "POST", json: {} })).ok).toBe(true);
    expect((await stale.req(path)).status).toBe(401);
  });
  it("uses one invitation identity across email casing and applies the last explicit role", async () => {
    const created = await anna.req("/api/workspaces", { method: "POST", json: { name: "Invitation identity exercise", kind: "exercise" } });
    expect(created.status).toBe(201);
    const ws = (await created.json()).id as string;
    const member = new Client("invitation-case@example.test");
    const endpoint = `/api/workspaces/${ws}/invitations`;
    expect((await anna.req(endpoint, { method: "POST", json: { email: "Invitation-Case@EXAMPLE.TEST", role: "member" } })).status).toBe(201);
    expect((await anna.req(endpoint, { method: "POST", json: { email: member.email, role: "viewer" } })).status).toBe(201);
    const admin = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
    await admin.connect();
    try {
      const rows = await admin.query("select role, accepted_at from invitations where workspace_id=$1 and lower(email)=$2", [ws, member.email]);
      expect(rows.rows).toEqual([{ role: "viewer", accepted_at: null }]);
      expect((await member.signUp()).ok).toBe(true);
      expect((await (await member.req("/api/workspaces")).json()).map((w: any) => [w.id, w.role])).toEqual([[ws, "viewer"]]);
      // Reissuing to an existing account does not change its current membership.
      expect((await anna.req(endpoint, { method: "POST", json: { email: "INVITATION-CASE@example.test", role: "member" } })).status).toBe(201);
      expect((await (await member.req("/api/workspaces")).json()).map((w: any) => [w.id, w.role])).toEqual([[ws, "viewer"]]);
      expect((await admin.query("select count(*)::int as n from invitations where workspace_id=$1 and lower(email)=$2", [ws, member.email])).rows).toEqual([{ n: 1 }]);
    } finally { await admin.end(); }
  });
  it("renews an explicitly reissued expired unused invitation without granting access before renewal", async () => {
    const created = await anna.req("/api/workspaces", { method: "POST", json: { name: "Invitation renewal exercise", kind: "exercise" } });
    expect(created.status).toBe(201);
    const ws = (await created.json()).id as string;
    const member = new Client("renewed-invitation@example.test");
    const endpoint = `/api/workspaces/${ws}/invitations`;
    expect((await anna.req(endpoint, { method: "POST", json: { email: member.email, role: "member" } })).status).toBe(201);
    const admin = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
    await admin.connect();
    try {
      expect((await admin.query("update invitations set expires_at = now() - interval '1 day' where workspace_id=$1 and email=$2", [ws, member.email])).rowCount).toBe(1);
      expect((await member.signUp()).ok).toBe(false);
      expect((await cato.req(endpoint, { method: "POST", json: { email: member.email, role: "viewer" } })).status).toBe(404);
      expect((await member.signUp()).ok).toBe(false);
      expect((await anna.req(endpoint, { method: "POST", json: { email: member.email, role: "viewer" } })).status).toBe(201);
      const renewed = await admin.query("select role, expires_at > now() as valid, accepted_at from invitations where workspace_id=$1 and email=$2", [ws, member.email]);
      expect(renewed.rows).toEqual([{ role: "viewer", valid: true, accepted_at: null }]);
      expect((await member.signUp()).ok).toBe(true);
      const list = await (await member.req("/api/workspaces")).json();
      expect(list.map((w: any) => [w.id, w.role])).toEqual([[ws, "viewer"]]);
      const accepted = await admin.query("select accepted_at is not null as accepted from invitations where workspace_id=$1 and email=$2", [ws, member.email]);
      expect(accepted.rows).toEqual([{ accepted: true }]);
    } finally { await admin.end(); }
  });
  it("rejects unauthenticated requests", async () => {
    expect((await new Client("x@example.test").pull(W)).status).toBe(401);
  });
  it("rejects authenticated workspace writes from missing or untrusted origins", async () => {
    const before = await (await anna.req("/api/workspaces")).json();
    const workspace = await (await anna.pull(W)).json();
    const body = JSON.stringify({ name: "Origin boundary exercise", kind: "exercise" });
    for (const origin of [undefined, "null", "https://untrusted.example.test", BASE + ".untrusted.example.test"]) {
      const headers = new Headers({ cookie: anna.cookie, "content-type": "application/json" });
      if (origin !== undefined) headers.set("origin", origin);
      const res = await fetch(BASE + "/api/workspaces", { method: "POST", headers, body });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "untrusted origin" });
      expect(res.headers.get("cache-control")).toBe("no-store");
      const push = await fetch(BASE + `/api/workspaces/${W}/push`, {
        method: "POST", headers, body: JSON.stringify({ ops: [
          { type: "create", opId: randomUUID(), itemId: randomUUID(), fields: newItemFields("note", null), clientTime: now() },
        ] }),
      });
      expect(push.status).toBe(403);
      expect(push.headers.get("cache-control")).toBe("no-store");
    }
    expect(await (await anna.req("/api/workspaces")).json()).toEqual(before);
    expect(await (await anna.pull(W)).json()).toEqual(workspace);
    const read = await fetch(BASE + "/api/workspaces", { headers: { cookie: anna.cookie } });
    expect(read.status).toBe(200);
    const valid = await anna.req("/api/workspaces", { method: "POST", json: { name: "Trusted origin exercise", kind: "exercise" } });
    expect(valid.status).toBe(201);
  });
  it("rejects malformed JSON without writes and keeps the private response uncached", async () => {
    const before = await (await anna.req("/api/workspaces")).json();
    const workspace = await (await anna.pull(W)).json();
    for (const [path, method] of [
      ["/api/workspaces", "POST"], [`/api/workspaces/${W}/invitations`, "POST"],
      [`/api/workspaces/${W}/members/invalid-target`, "PATCH"], [`/api/workspaces/${W}/push`, "POST"],
    ] as const) {
      const res = await anna.req(path, { method, headers: { "content-type": "application/json" }, body: "{" });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid" });
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    expect(await (await anna.req("/api/workspaces")).json()).toEqual(before);
    expect(await (await anna.pull(W)).json()).toEqual(workspace);
  });
  it("revokes the signed-out session without revoking an independent session", async () => {
    const created = await anna.req("/api/workspaces", { method: "POST", json: { name: "Session lifecycle exercise", kind: "exercise" } });
    expect(created.status).toBe(201);
    const ws = (await created.json()).id as string;
    const first = new Client("session-lifecycle@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: first.email, role: "member" } })).status).toBe(201);
    expect((await first.signUp()).ok).toBe(true);
    const other = new Client(first.email);
    expect((await other.signInOrUp()).ok).toBe(true);
    expect((await first.pull(ws)).status).toBe(200);
    expect((await other.pull(ws)).status).toBe(200);
    const stale = new Client(first.email);
    stale.cookie = first.cookie;
    expect(stale.cookie).not.toBe(other.cookie);
    expect((await first.req("/api/auth/sign-out", { method: "POST", json: {} })).ok).toBe(true);
    expect((await stale.pull(ws)).status).toBe(401);
    const op: Op = { type: "create", opId: randomUUID(), itemId: randomUUID(), fields: newItemFields("note", null), clientTime: now() };
    expect((await stale.push(ws, [op])).status).toBe(401);
    expect((await other.pull(ws)).status).toBe(200);
    expect((await other.push(ws, [op])).status).toBe(200);
    expect((await (await other.pull(ws)).json()).items).toHaveLength(1);
  });
  it("marks authenticated workspace and authentication responses, including denials, no-store", async () => {
    const anonymous = new Client("anonymous-cache@example.test");
    for (const [res, status] of [
      [await anna.req("/api/workspaces"), 200],
      [await anna.pull(W), 200],
      [await anna.req(`/api/workspaces/${W}/members`), 200],
      [await cato.pull(W), 404],
      [await anonymous.pull(W), 401],
      [await anna.req("/api/workspaces/not-a-uuid/pull"), 400],
      [await anna.req("/api/auth/get-session"), 200],
    ] as const) {
      expect(res.status).toBe(status);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });
});

describe("two-user collaboration via op log", () => {
  it("anna creates an area; bjorn pulls it", async () => {
    const fields = { ...newItemFields("area", { type: "Polygon", coordinates: [[[11.04, 59.95], [11.06, 59.95], [11.06, 59.96], [11.04, 59.95]]] }), title: "Samlingspunkt" };
    const r = await anna.push(W, [{ type: "create", opId: randomUUID(), itemId, fields, clientTime: now() }]);
    expect((await r.json()).results[0]).toMatchObject({ status: "applied", version: 1 });
    const p = await (await bjorn.pull(W)).json();
    expect(p.items).toHaveLength(1);
    expect(p.items[0]).toMatchObject({ id: itemId, title: "Samlingspunkt", version: 1, createdBy: expect.any(String) });
  });
  it("non-overlapping concurrent edits both survive", async () => {
    const r1 = await (await anna.push(W, [{ type: "patch", opId: randomUUID(), itemId, baseVersion: 1, fields: { title: "Samlingspunkt nord" }, clientTime: now() }])).json();
    const r2 = await (await bjorn.push(W, [{ type: "patch", opId: randomUUID(), itemId, baseVersion: 1, fields: { style: { fill: "#1971c2", fillOpacity: 0.25, stroke: "#1971c2", strokeWidth: 2 } }, clientTime: now() }])).json();
    expect(r1.results[0].status).toBe("applied");
    expect(r2.results[0].status).toBe("applied");
    const item = (await (await anna.pull(W)).json()).items[0];
    expect(item.title).toBe("Samlingspunkt nord");
    expect(item.style.fill).toBe("#1971c2");
    expect(item.version).toBe(3);
  });
  it("overlapping edits are recorded as a conflict, never silently overwritten", async () => {
    const a = await (await anna.push(W, [{ type: "patch", opId: randomUUID(), itemId, baseVersion: 3, fields: { note: "Møt ved porten." }, clientTime: now() }])).json();
    expect(a.results[0].status).toBe("applied");
    const b = await (await bjorn.push(W, [{ type: "patch", opId: randomUUID(), itemId, baseVersion: 3, fields: { note: "Møt ved parkeringen.", title: "Samlingspunkt N" }, clientTime: now() }])).json();
    expect(b.results[0]).toMatchObject({ status: "conflict", conflictingFields: ["note"] });
    const item = (await (await anna.pull(W)).json()).items[0];
    expect(item.note).toBe("Møt ved porten.");          // first committed wins for the clashing field
    expect(item.title).toBe("Samlingspunkt N");          // non-clashing field from the same op is applied
    const conflicts = await (await anna.req(`/api/workspaces/${W}/conflicts`)).json();
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].proposed).toEqual({ note: "Møt ved parkeringen." });
    expect(conflicts[0].server_values).toEqual({ note: "Møt ved porten." });
  });
  it("one person's queued offline edits to the same field apply in order, not as a conflict", async () => {
    const base = (await (await anna.pull(W)).json()).items.find((i: any) => i.id === itemId).version;
    const r = await (await anna.push(W, [
      { type: "patch", opId: randomUUID(), itemId, baseVersion: base, fields: { workStatus: "open" }, clientTime: now() },
      { type: "patch", opId: randomUUID(), itemId, baseVersion: base, fields: { workStatus: "in_progress" }, clientTime: now() },
    ])).json();
    expect(r.results.map((x: any) => x.status)).toEqual(["applied", "applied"]);
    expect((await (await bjorn.pull(W)).json()).items.find((i: any) => i.id === itemId).workStatus).toBe("in_progress");
  });
  it("rejects a client base version ahead of the server", async () => {
    const before = (await (await anna.pull(W)).json()).items.find((i: any) => i.id === itemId);
    const r = await (await anna.push(W, [{ type: "patch", opId: randomUUID(), itemId, baseVersion: before.version + 999, fields: { title: "invalid version" }, clientTime: now() }])).json();
    expect(r.results[0]).toMatchObject({ status: "rejected", reason: "base version ahead of server" });
    expect((await (await anna.pull(W)).json()).items.find((i: any) => i.id === itemId)).toEqual(before);
  });
  it("binds duplicate operation IDs to the original payload and actor", async () => {
    const op: Op = { type: "create", opId: randomUUID(), itemId: randomUUID(), fields: newItemFields("note", null), clientTime: now() };
    expect((await (await anna.push(W, [op])).json()).results[0].status).toBe("applied");
    expect((await (await anna.push(W, [op])).json()).results[0].status).toBe("duplicate");
    expect((await (await anna.push(W, [{ ...op, fields: { ...op.fields, title: "changed" } }])).json()).results[0].status).toBe("rejected");
    expect((await (await bjorn.push(W, [op])).json()).results[0].status).toBe("rejected");
  });
  it("viewer cannot write", async () => {
    const r = await (await dina.push(W, [{ type: "patch", opId: randomUUID(), itemId, baseVersion: 5, fields: { title: "hacked" }, clientTime: now() }])).json();
    expect(r.results).toHaveLength(1);
    expect(r.results[0]).toMatchObject({ status: "rejected" });
  });
  it("stale delete after someone else's edit becomes a conflict", async () => {
    const r = await (await bjorn.push(W, [{ type: "delete", opId: randomUUID(), itemId, baseVersion: 1, clientTime: now() }])).json();
    expect(r.results[0].status).toBe("conflict");
    expect((await (await anna.pull(W)).json()).items[0].deleted).toBe(false);
  });
});

describe("interrupted sync", () => {
  it("a retried batch after a dropped response applies exactly once", async () => {
    const ops: Op[] = [0, 1, 2].map((i) => ({ type: "create", opId: randomUUID(), itemId: randomUUID(),
      fields: { ...newItemFields("point", { type: "Point", coordinates: [11.05 + i / 1000, 59.955] }), title: `Punkt ${i}` }, clientTime: now() }));
    await expect(anna.push(W, ops, { "x-gc-fault": "drop-response" })).rejects.toThrow(); // client sees a network error
    const retry = await (await anna.push(W, ops)).json();
    if (!retry.results) console.log("RETRY BODY", JSON.stringify(retry));
    expect(retry.results.map((r: any) => r.status)).toEqual(["duplicate", "duplicate", "duplicate"]);
    const items = (await (await anna.pull(W)).json()).items.filter((i: any) => i.kind === "point");
    expect(items).toHaveLength(3);
  });
  it("a puller polling concurrently with 40 parallel writers never misses a change", async () => {
    const before = (await (await anna.pull(W)).json()).cursor;
    const seen = new Set<string>(); let cursor = before, done = false;
    const poller = (async () => {
      while (!done) {
        const p = await (await bjorn.pull(W, cursor)).json();
        p.items.forEach((i: any) => seen.add(i.id)); cursor = p.cursor;
      }
    })();
    const ids = Array.from({ length: 40 }, () => randomUUID());
    await Promise.all(ids.map((id, i) => (i % 2 ? anna : bjorn).push(W, [{ type: "create", opId: randomUUID(), itemId: id,
      fields: newItemFields("point", { type: "Point", coordinates: [11 + i / 100, 60] }), clientTime: now() }])));
    done = true; await poller;
    const last = await (await bjorn.pull(W, cursor)).json(); // final catch-up pull
    last.items.forEach((i: any) => seen.add(i.id));
    expect(ids.filter((id) => !seen.has(id))).toEqual([]);
    // Stronger: every id must have been seen by the poller in cursor order without gaps; verify via op log ordering.
  });
  it("pull cursor returns only newer changes", async () => {
    const all = await (await anna.pull(W)).json();
    const after = await (await anna.pull(W, all.cursor)).json();
    expect(after.items).toHaveLength(0);
    expect(after.cursor).toBe(all.cursor);
  });
});

describe("workspace isolation", () => {
  it("API: a non-member gets 404 for read and write", async () => {
    expect((await cato.pull(W)).status).toBe(404);
    expect((await cato.push(W, [{ type: "patch", opId: randomUUID(), itemId, baseVersion: 1, fields: { title: "x" }, clientTime: now() }])).status).toBe(404);
  });
  it("database: coordinators cannot create owners and viewers cannot insert conflicts", async () => {
    const c = new pg.Client({ connectionString: process.env.GC_APP_DATABASE_URL });
    await c.connect();
    try {
      const coordinator = new Client("coordinator-rls@example.test");
      expect((await anna.req(`/api/workspaces/${W}/invitations`, { method: "POST", json: { email: coordinator.email, role: "coordinator" } })).status).toBe(201);
      expect((await coordinator.signUp()).ok).toBe(true);
      const users = await c.query('select id, email from "user"');
      const coordId = users.rows.find(u => u.email === coordinator.email).id;
      const viewerId = users.rows.find(u => u.email === dina.email).id;
      await c.query("begin");
      await c.query("select set_config('app.user_id', $1, true)", [coordId]);
      await expect(c.query("insert into memberships (workspace_id,user_id,role,added_by) values ($1,$2,'owner',$3)", [W, randomUUID(), coordId])).rejects.toThrow(/row-level security/);
      await c.query("rollback");
      await c.query("begin");
      await c.query("select set_config('app.user_id', $1, true)", [viewerId]);
      await expect(c.query("insert into conflicts (workspace_id,item_id,op_id,actor,fields,proposed,server_values,server_version) values ($1,$2,$3,$4,array['title'],'{}','{}',1)", [W,itemId,randomUUID(),viewerId])).rejects.toThrow(/row-level security/);
      await c.query("rollback");
      // Positive control: the coordinator's intended invitation operation still works.
      expect((await coordinator.req(`/api/workspaces/${W}/invitations`, { method: "POST", json: { email: "new-member-rls@example.test", role: "member" } })).status).toBe(201);
    } finally { await c.end(); }
  });
  it("database: RLS hides other workspaces even with a query that forgets WHERE", async () => {
    const c = new pg.Client({ connectionString: process.env.GC_APP_DATABASE_URL });
    await c.connect();
    const users = await c.query(`select id, email from "user"`);
    const catoId = users.rows.find((u) => u.email === cato.email).id;
    await c.query("begin");
    await c.query("select set_config('app.user_id', $1, true)", [catoId]);
    expect((await c.query("select * from items")).rowCount).toBe(0);
    expect((await c.query("select * from ops")).rowCount).toBe(0);
    expect((await c.query("select id from workspaces")).rows.map((r) => r.id)).toEqual([W2]);
    await expect(c.query("insert into items (workspace_id,id,version,fields,field_versions,last_seq,created_by,updated_by) values ($1,gen_random_uuid(),1,'{}','{}',1,$2,$2)", [W, catoId])).rejects.toThrow(/row-level security/);
    await c.query("rollback");
    await c.query("begin"); // no app.user_id at all
    expect((await c.query("select * from items")).rowCount).toBe(0);
    await c.query("rollback");
    await c.end();
  });
});

describe("workspace access changes", () => {
  it("owner member management changes the actual API authority and protects owners", async () => {
    const created = await anna.req("/api/workspaces", { method: "POST", json: { name: "Member management exercise", kind: "exercise" } });
    expect(created.status).toBe(201);
    const ws = (await created.json()).id as string;
    const member = new Client("managed-member@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: member.email, role: "coordinator" } })).status).toBe(201);
    expect((await member.signUp()).ok).toBe(true);
    const path = `/api/workspaces/${ws}/members`;
    const roster = await anna.req(path);
    expect(roster.status).toBe(200);
    const rows = await roster.json();
    const owner = rows.find((x: any) => x.role === "owner").user_id;
    const target = rows.find((x: any) => x.role === "coordinator").user_id;
    const endpoint = path + "/" + encodeURIComponent(target);
    expect((await member.req(path)).status).toBe(403);
    expect((await cato.req(path)).status).toBe(404);
    expect((await member.req(endpoint, { method: "PATCH", json: { role: "viewer" } })).status).toBe(403);
    expect((await member.req(endpoint, { method: "DELETE" })).status).toBe(403);
    expect((await anna.req(path + "/" + encodeURIComponent(owner), { method: "DELETE" })).status).toBe(404);
    expect((await anna.req(endpoint, { method: "PATCH", json: { role: "owner" } })).status).toBe(400);
    // The application database role may not bypass the API's owner check.
    const direct = new pg.Client({ connectionString: process.env.GC_APP_DATABASE_URL });
    await direct.connect();
    try {
      await direct.query("begin");
      await direct.query("select set_config('app.user_id',$1,true)", [target]);
      expect((await direct.query("update memberships set role='viewer' where workspace_id=$1 and user_id=$2", [ws,target])).rowCount).toBe(0);
      expect((await direct.query("delete from memberships where workspace_id=$1 and user_id=$2", [ws,target])).rowCount).toBe(0);
      await direct.query("rollback");
    } finally { await direct.end(); }
    const op: Op = { type: "create", opId: randomUUID(), itemId: randomUUID(), fields: newItemFields("note", null), clientTime: now() };
    expect((await (await member.push(ws,[op])).json()).results[0].status).toBe("applied");
    expect((await anna.req(endpoint, { method: "PATCH", json: { role: "viewer" } })).status).toBe(200);
    expect((await (await member.push(ws,[op])).json()).results[0].status).toBe("rejected");
    expect((await member.pull(ws)).status).toBe(200);
    expect((await anna.req(endpoint, { method: "DELETE" })).status).toBe(204);
    expect((await member.pull(ws)).status).toBe(404);
    expect((await member.push(ws,[op])).status).toBe(404);
    expect((await anna.req(endpoint, { method: "DELETE" })).status).toBe(404);
    expect((await (await anna.req(path)).json())).toEqual([{ user_id: owner, role: "owner" }]);
  });

  it("records committed membership transitions and restricts recent audit to current owners", async () => {
    const ws = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Audit exercise", kind: "exercise" } })).json()).id;
    const member = new Client("membership-audit@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: member.email, role: "member" } })).status).toBe(201);
    expect((await member.signUp()).ok).toBe(true);
    const roster = await (await anna.req(`/api/workspaces/${ws}/members`)).json();
    const owner = roster.find((x: any) => x.role === "owner").user_id;
    const target = roster.find((x: any) => x.role === "member").user_id;
    const audit = `/api/workspaces/${ws}/membership-audit`;
    const endpoint = `/api/workspaces/${ws}/members/${encodeURIComponent(target)}`;
    expect((await member.req(audit)).status).toBe(403);
    expect((await cato.req(audit)).status).toBe(404);
    expect((await new Client("audit-anonymous@example.test").req(audit)).status).toBe(401);
    expect((await member.req(endpoint, { method: "PATCH", json: { role: "viewer" } })).status).toBe(403);
    expect((await anna.req(endpoint, { method: "PATCH", json: { role: "viewer" } })).status).toBe(200);
    expect((await anna.req(endpoint, { method: "PATCH", json: { role: "viewer" } })).status).toBe(200);
    expect((await anna.req(endpoint, { method: "DELETE" })).status).toBe(204);
    expect((await member.req(audit)).status).toBe(404);
    const response = await anna.req(audit);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const result = await response.json();
    expect(result.more).toBe(false);
    expect(result.events).toHaveLength(4);
    expect(result.events.map((e: any) => [e.subject_id, e.actor_id, e.action, e.old_role, e.new_role])).toEqual([
      [target, owner, "removed", "viewer", null],
      [target, owner, "role_changed", "member", "viewer"],
      [target, null, "added", null, "member"],
      [owner, owner, "added", null, "owner"],
    ]);
    const direct = new pg.Client({ connectionString: process.env.GC_APP_DATABASE_URL });
    await direct.connect();
    try {
      await direct.query("begin");
      await direct.query("select set_config('app.user_id',$1,true)", [target]);
      expect((await direct.query("select * from membership_audit where workspace_id=$1", [ws])).rowCount).toBe(0);
      await direct.query("rollback");
      await direct.query("begin");
      await direct.query("select set_config('app.user_id',$1,true)", [owner]);
      expect((await direct.query("select * from membership_audit where workspace_id=$1", [ws])).rowCount).toBe(4);
      await expect(direct.query("delete from membership_audit where workspace_id=$1", [ws])).rejects.toThrow(/permission denied/);
      await direct.query("rollback");
    } finally { await direct.end(); }
  });

  it("rechecks authority after waiting behind an existing workspace writer", async () => {
    const created = await anna.req("/api/workspaces", { method: "POST", json: { name: "Queued access exercise", kind: "exercise" } });
    expect(created.status).toBe(201);
    const ws = (await created.json()).id as string;
    const member = new Client("queued-access@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: member.email, role: "member" } })).status).toBe(201);
    expect((await member.signUp()).ok).toBe(true);
    const op: Op = { type: "create", opId: randomUUID(), itemId: randomUUID(), fields: newItemFields("note", null), clientTime: now() };
    expect((await (await member.push(ws, [op])).json()).results[0].status).toBe("applied");
    const before = await (await anna.pull(ws)).json();
    const admin = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
    await admin.connect();
    let queued: Promise<Response> | undefined;
    try {
      await admin.query("begin");
      await admin.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
      queued = member.push(ws, [op]);
      // Observe an actual waiter on this exact lock, rather than relying on a sleep.
      const deadline = Date.now() + 5000;
      let waiting = false;
      do {
        const { rows } = await admin.query(`select exists (
          select 1 from pg_locks h join pg_locks w on w.locktype = h.locktype
            and w.database = h.database and w.classid = h.classid and w.objid = h.objid
            and w.objsubid = h.objsubid
          where h.pid = pg_backend_pid() and h.locktype = 'advisory' and h.granted and not w.granted
        ) as waiting`);
        waiting = rows[0].waiting;
        if (!waiting) await new Promise(r => setTimeout(r, 20));
      } while (!waiting && Date.now() < deadline);
      expect(waiting).toBe(true);
      expect((await admin.query(`update memberships set role = 'viewer' where workspace_id = $1
        and user_id = (select id from "user" where email = $2)`, [ws, member.email])).rowCount).toBe(1);
      await admin.query("commit");
      const response = await queued;
      expect(response.status).toBe(200);
      expect((await response.json()).results).toEqual([{ opId: op.opId, status: "rejected", reason: "role cannot write" }]);
      expect(await (await anna.pull(ws)).json()).toEqual(before);
    } finally {
      await admin.query("rollback");
      if (queued) await queued.catch(() => undefined);
      await admin.end();
    }
  }, 15000);

  it("rechecks an existing session and cached operation after role downgrade and membership removal", async () => {
    // Isolated synthetic workspace. The disposable database owner changes the
    // fixture membership; this does not exercise a product revocation endpoint.
    const created = await anna.req("/api/workspaces", { method: "POST", json: { name: "Access exercise", kind: "exercise" } });
    expect(created.status).toBe(201);
    const ws = (await created.json()).id as string;
    const member = new Client("access-change@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: member.email, role: "member" } })).status).toBe(201);
    expect((await member.signUp()).ok).toBe(true);
    const op: Op = { type: "create", opId: randomUUID(), itemId: randomUUID(), fields: newItemFields("note", null), clientTime: now() };
    expect((await (await member.push(ws, [op])).json()).results[0]).toMatchObject({ status: "applied", version: 1 });
    expect((await (await member.push(ws, [op])).json()).results[0]).toMatchObject({ status: "duplicate" });
    const before = await (await anna.pull(ws)).json();
    const admin = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
    await admin.connect();
    try {
      const changed = await admin.query(`update memberships set role = 'viewer' where workspace_id = $1
        and user_id = (select id from "user" where email = $2)`, [ws, member.email]);
      expect(changed.rowCount).toBe(1);
      expect((await member.pull(ws)).status).toBe(200);
      const denied = await (await member.push(ws, [op, { type: "patch", opId: randomUUID(),
        itemId: op.itemId, baseVersion: 1, fields: { title: "denied exercise edit" }, clientTime: now() }])).json();
      expect(denied.results).toHaveLength(2);
      expect(denied.results).toEqual([
        expect.objectContaining({ opId: op.opId, status: "rejected", reason: "role cannot write" }),
        expect.objectContaining({ status: "rejected", reason: "role cannot write" }),
      ]);
      const removed = await admin.query(`delete from memberships where workspace_id = $1
        and user_id = (select id from "user" where email = $2)`, [ws, member.email]);
      expect(removed.rowCount).toBe(1);
      const list = await member.req("/api/workspaces");
      expect(list.status).toBe(200); // session still works; membership no longer does
      expect((await list.json()).some((w: any) => w.id === ws)).toBe(false);
      expect((await member.pull(ws)).status).toBe(404);
      expect((await member.req(`/api/workspaces/${ws}/conflicts`)).status).toBe(404);
      expect((await member.push(ws, [op])).status).toBe(404);
      expect(await (await anna.pull(ws)).json()).toEqual(before);
    } finally { await admin.end(); }
  });
});

describe("geographic relationship: Turf vs PostGIS on real MET polygons", () => {
  it("agree for every alert × probe geometry", async () => {
    const notices = parseMetAlerts(JSON.parse(readFileSync(new URL("./fixtures/metalerts_current.json", import.meta.url), "utf8")), now()).items;
    const probes = [
      { type: "Point", coordinates: [11.05, 59.955] }, { type: "Point", coordinates: [5.32, 60.39] },
      { type: "Point", coordinates: [18.95, 69.65] }, { type: "Point", coordinates: [10.39, 63.43] },
      { type: "Polygon", coordinates: [[[7.0, 58.0], [9.0, 58.0], [9.0, 60.0], [7.0, 58.0]]] },
      { type: "LineString", coordinates: [[5.0, 59.0], [12.0, 64.0]] },
    ] as const;
    const c = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
    await c.connect();
    let compared = 0, disagreements: string[] = [];
    for (const n of notices) for (const p of probes) {
      const r = await c.query("select ST_Intersects(ST_SetSRID(ST_GeomFromGeoJSON($1),4326), ST_SetSRID(ST_GeomFromGeoJSON($2),4326)) as hit", [JSON.stringify(n.geometry), JSON.stringify(p)]);
      const turf = relation(n, p as any) === "overlaps_warning_area";
      compared++;
      if (r.rows[0].hit !== turf) disagreements.push(`${n.providerId} × ${JSON.stringify(p).slice(0, 40)}`);
    }
    await c.end();
    console.log(`compared ${compared} pairs, ${disagreements.length} disagreements`, disagreements);
    expect(disagreements).toEqual([]);
  });
});


describe("membership generation boundary (GC-ADR-005 A21)",()=>{
 it("refuses changes and reads made for an earlier membership after removal and a new invitation",async()=>{
  const ws=(await (await anna.req("/api/workspaces",{method:"POST",json:{name:"Generation group",kind:"shared"}})).json()).id as string;
  const member=new Client("generation-member@example.test");
  expect((await anna.req(`/api/workspaces/${ws}/invitations`,{method:"POST",json:{email:member.email,role:"member"}})).status).toBe(201);
  expect((await member.signUp()).ok).toBe(true);
  const listed=async()=>((await (await member.req("/api/workspaces")).json()) as any[]).find(g=>g.id===ws);
  const first=(await listed()).generation as string;
  expect(first).toMatch(/^[0-9]+$/);
  const op=():Op=>({type:"create",opId:randomUUID(),itemId:randomUUID(),fields:newItemFields("note",null),clientTime:now()});
  expect((await member.push(ws,[op()],{"x-gc-member-generation":first})).status).toBe(200);
  const id=(await (await member.req("/api/account/access")).json()).account.id;
  expect((await anna.req(`/api/workspaces/${ws}/members/${encodeURIComponent(id)}`,{method:"DELETE"})).status).toBe(204);
  expect((await anna.req(`/api/workspaces/${ws}/invitations`,{method:"POST",json:{email:member.email,role:"member"}})).status).toBe(201);
  const inv=((await (await member.req("/api/invitations")).json()) as any[]).find(i=>i.workspace.id===ws);
  expect((await member.req(`/api/invitations/${inv.id}/accept`,{method:"POST"})).ok).toBe(true);
  const second=(await listed()).generation as string;
  expect(second).not.toBe(first);
  const stale=op();
  const refused=await member.push(ws,[stale],{"x-gc-member-generation":first});
  expect(refused.status).toBe(412);
  expect((await member.req(`/api/workspaces/${ws}/pull?since=0`,{headers:{"x-gc-member-generation":first}})).status).toBe(412);
  expect((await (await anna.pull(ws)).json()).items.some((i:any)=>i.id===stale.itemId)).toBe(false);
  // GC-PROD-02: an operation that names no membership (an older client, or a cache whose membership record
  // is missing or damaged) is refused before it is applied, never taken as the current membership.
  const unnamed=op();
  const absent=await member.req(`/api/workspaces/${ws}/push`,{method:"POST",json:{ops:[unnamed]}});
  expect(absent.status).toBe(428);
  expect((await member.push(ws,[unnamed],{"x-gc-member-generation":""})).status).toBe(428);
  expect((await member.push(ws,[unnamed],{"x-gc-member-generation":"12x"})).status).toBe(412);
  expect((await member.req(`/api/workspaces/${ws}/pull?since=0`)).status).toBe(428);
  expect((await (await anna.pull(ws)).json()).items.some((i:any)=>i.id===unnamed.itemId)).toBe(false);
  expect((await member.push(ws,[op()],{"x-gc-member-generation":second})).status).toBe(200);
  // The attention summary carries role and generation, so a change of either is noticed.
  const attention=await (await member.req("/api/comm/attention")).json();
  if (attention.groups) expect(attention.groups.find((g:any)=>g.id===ws)).toMatchObject({role:"member",generation:second});
 });
});

describe("group planning boundary (GC-ADR-005 A20)",()=>{
 it("accepts a group's own planning values and links inside the group, refuses personal fields and outside links",async()=>{
  const make=async(name:string)=>{const r=await anna.req("/api/workspaces",{method:"POST",json:{name,kind:"exercise"}});expect(r.status).toBe(201);return (await r.json()).id as string;};
  const ws=await make("Planning boundary"), other=await make("Other group");
  const id=randomUUID(), point=randomUUID(), outside=randomUUID();
  const creates:Op[]=[{type:"create",opId:randomUUID(),itemId:id,fields:newItemFields("task",null),clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:point,fields:newItemFields("point",{type:"Point",coordinates:[11,60]}),clientTime:now()}];
  expect((await (await anna.push(ws,creates)).json()).results.map((r:any)=>r.status)).toEqual(["applied","applied"]);
  expect((await (await anna.push(other,[{type:"create",opId:randomUUID(),itemId:outside,fields:newItemFields("task",null),clientTime:now()}])).json()).results[0].status).toBe("applied");
  const allowed:Op[]=[{type:"patch",opId:randomUUID(),itemId:id,baseVersion:1,fields:{priority:"high",dueAt:"2027-01-10T08:00:00.000Z",relatedItemId:point},clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:randomUUID(),fields:{...newItemFields("task",null),prerequisiteTaskIds:[id]},clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:randomUUID(),fields:{...newItemFields("line",{type:"LineString",coordinates:[[11,60],[12,61]]}),waypointNames:[{position:[11,60],name:"Brua"}],locationLabel:"Bru"},clientTime:now()}];
  expect((await (await anna.push(ws,allowed)).json()).results.map((r:any)=>r.status)).toEqual(["applied","applied","applied"]);
  const before=await (await anna.pull(ws)).json();
  const refused:Op[]=[{type:"patch",opId:randomUUID(),itemId:id,baseVersion:2,fields:{referenceName:"Synthetic name"},clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:randomUUID(),fields:{...newItemFields("note",null),referenceName:"Synthetic name"},clientTime:now()},
    {type:"patch",opId:randomUUID(),itemId:id,baseVersion:2,fields:{sortKey:"a1"},clientTime:now()},
    {type:"patch",opId:randomUUID(),itemId:id,baseVersion:2,fields:{waypointNames:[{position:[11,60],name:"Synthetic"}]},clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:randomUUID(),fields:{...newItemFields("task",null),prerequisiteTaskIds:[outside]},clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:randomUUID(),fields:{...newItemFields("task",null),relatedItemId:randomUUID()},clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:randomUUID(),fields:{...newItemFields("task",null),prerequisiteTaskIds:[point]},clientTime:now()},
    {type:"create",opId:randomUUID(),itemId:randomUUID(),fields:{...newItemFields("note",null),priority:"high"},clientTime:now()}];
  expect((await (await anna.push(ws,refused)).json()).results.map((r:any)=>r.status)).toEqual(refused.map(()=>"rejected"));
  expect(await (await anna.pull(ws)).json()).toEqual(before);
 });
});


describe("explicit shared snapshot export", () => {
  it("returns only live items from the selected workspace to its current owner", async () => {
    const ws = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Export exercise", kind: "exercise" } })).json()).id;
    const member = new Client("snapshot-export-member@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: member.email, role: "member" } })).status).toBe(201);
    expect((await member.signUp()).ok).toBe(true);
    const kept = randomUUID(), deleted = randomUUID();
    const fields = { ...newItemFields("note", null), title: "Synthetic export item" };
    const ops: Op[] = [kept, deleted].map(itemId => ({ type: "create", itemId, opId: randomUUID(), fields, clientTime: now() }));
    expect((await (await anna.push(ws, ops)).json()).results.map((x: any) => x.status)).toEqual(["applied", "applied"]);
    expect((await (await anna.push(ws, [{ type: "delete", itemId: deleted, opId: randomUUID(), baseVersion: 1, clientTime: now() }])).json()).results[0].status).toBe("applied");
    const path = `/api/workspaces/${ws}/export`;
    const confirmed = { method: "POST", json: { confirm: true } };
    expect((await anna.req(path, { method: "POST", json: { confirm: false } })).status).toBe(400);
    expect((await member.req(path, confirmed)).status).toBe(403);
    expect((await cato.req(path, confirmed)).status).toBe(404);
    expect((await new Client("snapshot-anonymous@example.test").req(path, confirmed)).status).toBe(401);
    const response = await anna.req(path, confirmed);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const snapshot = await response.json();
    expect(snapshot).toEqual({
      format: "green-core-shared-snapshot", version: 1, scope: "live-items-only",
      workspace: { id: ws, name: "Export exercise", kind: "exercise" },
      exportedAt: expect.any(String),
      items: [{ id: kept, version: 1, fields, createdAt: expect.any(String), updatedAt: expect.any(String) }],
    });
    const personal = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Private exercise", kind: "personal" } })).json()).id;
    expect((await anna.req(`/api/workspaces/${personal}/export`, confirmed)).status).toBe(400);
  });

  it("refuses an oversized snapshot rather than silently truncating", async () => {
    const ws = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Large export exercise", kind: "exercise" } })).json()).id;
    const owner = (await (await anna.req(`/api/workspaces/${ws}/members`)).json())[0].user_id;
    const admin = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
    await admin.connect();
    const path = `/api/workspaces/${ws}/export`;
    try {
      const fields = newItemFields("note", null);
      await admin.query(`insert into items (workspace_id,id,version,fields,field_versions,last_seq,created_by,updated_by)
        select $1,gen_random_uuid(),1,$2::jsonb,'{}',n,$3,$3 from generate_series(1,201) n`, [ws, JSON.stringify(fields), owner]);
      const response = await anna.req(path, { method: "POST", json: { confirm: true } });
      expect(response.status).toBe(413);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toEqual({ error: "snapshot exceeds reference export limit" });
      await admin.query("delete from items where workspace_id=$1", [ws]);
      await admin.query(`insert into items (workspace_id,id,version,fields,field_versions,last_seq,created_by,updated_by)
        select $1,gen_random_uuid(),1,$2::jsonb,'{}',n,$3,$3 from generate_series(1,60) n`,
        [ws, JSON.stringify({ ...fields, note: "x".repeat(20000) }), owner]);
      expect((await anna.req(path, { method: "POST", json: { confirm: true } })).status).toBe(413);
    } finally { await admin.end(); }
  });
});


describe("shared retention review", () => {
  it("reports only selected workspace counts and dates without deleting records", async () => {
    const ws = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Retention review exercise", kind: "exercise" } })).json()).id;
    const member = new Client("retention-review-member@example.test");
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: member.email, role: "member" } })).status).toBe(201);
    expect((await member.signUp()).ok).toBe(true);
    const expiredEmail = "expired-retention-review@example.test";
    expect((await anna.req(`/api/workspaces/${ws}/invitations`, { method: "POST", json: { email: expiredEmail, role: "viewer" } })).status).toBe(201);
    const admin = new pg.Client({ connectionString: process.env.GC_OWNER_DATABASE_URL });
    await admin.connect();
    try {
      await admin.query("update invitations set expires_at=now()-interval '1 day' where workspace_id=$1 and email=$2", [ws, expiredEmail]);
    } finally { await admin.end(); }
    const kept = randomUUID(), deleted = randomUUID();
    const fields = { ...newItemFields("note", null), title: "Private synthetic content excluded" };
    const ops: Op[] = [kept, deleted].map(itemId => ({ type:"create", itemId, opId:randomUUID(), fields, clientTime:now() }));
    expect((await (await anna.push(ws, ops)).json()).results.map((x:any)=>x.status)).toEqual(["applied","applied"]);
    expect((await (await anna.push(ws, [{ type:"delete", itemId:deleted, opId:randomUUID(), baseVersion:1, clientTime:now() }])).json()).results[0].status).toBe("applied");
    const path = `/api/workspaces/${ws}/retention-review`;
    const before = await (await anna.pull(ws)).json();
    expect((await member.req(path)).status).toBe(403);
    expect((await cato.req(path)).status).toBe(404);
    expect((await new Client("retention-review-anonymous@example.test").req(path)).status).toBe(401);
    const res = await anna.req(path);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const review = await res.json();
    expect(review).toMatchObject({version:1, scope:"workspace-server-records", policy:"not-configured", automaticDeletion:false, checkedAt:expect.any(String)});
    expect(Object.fromEntries(review.categories.map((x:any)=>[x.category,x.count]))).toEqual({
      liveItems:1, deletedItems:1, operations:3, openConflicts:0, resolvedConflicts:0, pendingInvitations:0,
      expiredInvitations:1, acceptedInvitations:1, memberships:2, membershipAudit:2,
    });
    for (const row of review.categories) expect(row.oldest).toEqual(row.count ? expect.any(String) : null);
    expect(JSON.stringify(review)).not.toContain(fields.title);
    expect(JSON.stringify(review)).not.toContain(member.email);
    expect(JSON.stringify(review)).not.toContain(expiredEmail);
    expect(await (await anna.pull(ws)).json()).toEqual(before);
    expect((await (await anna.req(path)).json()).categories).toEqual(review.categories);
    const personal = (await (await anna.req("/api/workspaces", { method:"POST", json:{name:"Private review",kind:"personal"} })).json()).id;
    expect((await anna.req(`/api/workspaces/${personal}/retention-review`)).status).toBe(400);
  });
});

// Existing exercise kind is a separate workspace, not a copied live record set.
it("isolates synthetic exercise records, membership and workspace-kind readback",async()=>{
 const created=await anna.req("/api/workspaces",{method:"POST",json:{name:"Synthetic isolated exercise",kind:"exercise"}});
 expect(created.status).toBe(201);
 const ws=(await created.json()).id as string;
 const exerciseClient=new Client("exercise-isolation@example.test");
 expect((await anna.req(`/api/workspaces/${ws}/invitations`,{method:"POST",json:{email:exerciseClient.email,role:"member"}})).status).toBe(201);
 expect((await exerciseClient.signUp()).ok).toBe(true);
 const exerciseList=await (await exerciseClient.req("/api/workspaces")).json();
 expect(exerciseList.map((w:any)=>({id:w.id,kind:w.kind,role:w.role}))).toEqual([{id:ws,kind:"exercise",role:"member"}]);
 const id=randomUUID();
 const op:Op={type:"create",opId:randomUUID(),itemId:id,fields:{...newItemFields("task",null),title:"Synthetic exercise only"},clientTime:now()};
 expect((await (await exerciseClient.push(ws,[op])).json()).results[0].status).toBe("applied");
 const response=await anna.pull(ws);
 expect(response.headers.get("cache-control")).toBe("no-store");
 expect((await response.json()).items.map((row:any)=>[row.id,row.workspaceId])).toEqual([[id,ws]]);
 expect((await bjorn.pull(ws)).status).toBe(404);
 expect((await exerciseClient.pull(W)).status).toBe(404);
 expect((await exerciseClient.push(W,[{...op,opId:randomUUID()}])).status).toBe(404);
 expect((await (await anna.pull(W)).json()).items.some((row:any)=>row.id===id)).toBe(false);
 const ownerList=await (await anna.req("/api/workspaces")).json();
 expect(ownerList.find((row:any)=>row.id===ws)?.kind).toBe("exercise");
 expect(ownerList.find((row:any)=>row.id===W)?.kind).toBe("shared");
});
