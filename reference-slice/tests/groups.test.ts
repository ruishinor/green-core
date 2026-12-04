// Optional shared groups (GC-ADR-005 amendment 1) and the server-side switch for messages.
// Messages are off in this file (GC_COMM unset): every communication route must answer 404.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { serve } from "@hono/node-server";
import { commConfig, commAllowed, vapidConfig } from "../apps/server/src/config.ts";
import { generateVapidKeys } from "../apps/server/src/webpush.ts";

delete process.env.GC_COMM;
const BASE = "http://localhost:8799";
let server: any;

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
    const account = (await (await this.req("/api/account/access")).json()).account;
    this.id = account.id; this.name = account.name; // the owner account may come from another test file
  }
  async groups() { return (await this.req("/api/workspaces")).json() as Promise<{ id: string; name: string; kind: string; icon: string; role: string; members: number }[]>; }
  async invitations() { return (await this.req("/api/invitations")).json() as Promise<{ id: string; workspace: { id: string; name: string; icon: string }; from: string }[]>; }
}
const anna = new Person("anna@example.test", "Anna");
const tor = new Person("group-tor@example.test", "Tor");
const siv = new Person("group-siv@example.test", "Siv");
const ola = new Person("group-ola@example.test", "Ola");

beforeAll(async () => {
  const { app } = await import("../apps/server/src/app.ts");
  server = serve({ fetch: app.fetch, port: 8799 });
  await new Promise(r => setTimeout(r, 200));
  await anna.enter();
  // Tor and Siv get accounts through a first group, so later invitations reach existing accounts.
  const seed = (await (await anna.req("/api/workspaces", { method: "POST", json: { name: "Første", kind: "shared" } })).json()).id;
  for (const p of [tor, siv]) await anna.req(`/api/workspaces/${seed}/invitations`, { method: "POST", json: { email: p.email, role: "member" } });
  for (const p of [tor, siv]) await p.enter();
});
afterAll(() => server?.close());

describe("joining a group is the person's choice", () => {
  let fam = "";
  it("creates a named group with an icon and lists it with its member count", async () => {
    const r = await anna.req("/api/workspaces", { method: "POST", json: { name: "Familien", kind: "shared", icon: "home" } });
    expect(r.status).toBe(201);
    fam = (await r.json()).id;
    expect((await anna.groups()).find(g => g.id === fam)).toMatchObject({ name: "Familien", icon: "home", role: "owner", members: 1 });
  });
  it("does not add an existing account until it accepts; declining leaves it out", async () => {
    expect((await anna.req(`/api/workspaces/${fam}/invitations`, { method: "POST", json: { email: tor.email, role: "member" } })).status).toBe(201);
    expect((await anna.req(`/api/workspaces/${fam}/invitations`, { method: "POST", json: { email: siv.email, role: "member" } })).status).toBe(201);
    expect((await tor.groups()).some(g => g.id === fam)).toBe(false);
    expect((await tor.req(`/api/workspaces/${fam}/people`)).status).toBe(404);
    const inv = (await tor.invitations()).find(i => i.workspace.id === fam)!;
    expect(inv).toMatchObject({ workspace: { name: "Familien", icon: "home" }, from: anna.name });
    expect(JSON.stringify(await tor.invitations())).not.toContain("@");
    // Someone else cannot answer Tor's invitation.
    expect((await siv.req(`/api/invitations/${inv.id}/accept`, { method: "POST" })).status).toBe(404);
    expect((await tor.req(`/api/invitations/${inv.id}/accept`, { method: "POST" })).status).toBe(200);
    expect((await tor.groups()).find(g => g.id === fam)).toMatchObject({ role: "member", members: 2 });
    const sivInv = (await siv.invitations()).find(i => i.workspace.id === fam)!;
    expect((await siv.req(`/api/invitations/${sivInv.id}/decline`, { method: "POST" })).status).toBe(200);
    expect((await siv.invitations()).some(i => i.workspace.id === fam)).toBe(false);
    expect((await siv.groups()).some(g => g.id === fam)).toBe(false);
    // Asked again, it is a new question.
    await anna.req(`/api/workspaces/${fam}/invitations`, { method: "POST", json: { email: siv.email, role: "member" } });
    expect((await siv.invitations()).some(i => i.workspace.id === fam)).toBe(true);
  });
  it("lets members see each other's names and roles, never e-mail addresses or other groups", async () => {
    const people = await (await tor.req(`/api/workspaces/${fam}/people`)).json();
    expect(people.people.map((p: { name: string }) => p.name)).toEqual(["Tor", anna.name]);
    expect(JSON.stringify(people)).not.toContain("@");
    expect((await tor.groups()).map(g => g.name)).not.toContain("Annet");
    expect((await tor.req(`/api/workspaces/${fam}/members`)).status).toBe(403); // the owner roster stays owner-only
  });
  it("lets a member leave, keeps the owner from leaving, and lets only the owner delete the group", async () => {
    expect((await anna.req(`/api/workspaces/${fam}/membership`, { method: "DELETE" })).status).toBe(409);
    expect((await tor.req(`/api/workspaces/${fam}`, { method: "DELETE" })).status).toBe(404);
    expect((await tor.req(`/api/workspaces/${fam}/membership`, { method: "DELETE" })).status).toBe(204);
    expect((await tor.groups()).some(g => g.id === fam)).toBe(false);
    expect((await tor.req(`/api/workspaces/${fam}/people`)).status).toBe(404);
    // Leaving the group does not touch the person's other groups.
    expect((await tor.groups()).some(g => g.name === "Første")).toBe(true);
    const ownSpace = (await (await ola.req("/api/workspaces")).status);
    expect(ownSpace).toBe(401);
    expect((await anna.req(`/api/workspaces/${fam}`, { method: "DELETE" })).status).toBe(204);
    expect((await anna.groups()).some(g => g.id === fam)).toBe(false);
    expect((await siv.invitations()).some(i => i.workspace.id === fam)).toBe(false);
  });
  it("refuses group changes from an untrusted page", async () => {
    const g = (await anna.groups()).find(x => x.name === "Første")!;
    const r = await fetch(`${BASE}/api/workspaces/${g.id}/membership`, { method: "DELETE", headers: { cookie: tor.cookie, origin: "https://evil.example" } });
    expect(r.status).toBe(403);
    const inv = await fetch(`${BASE}/api/invitations/00000000-0000-4000-8000-000000000000/accept`, { method: "POST", headers: { cookie: tor.cookie, origin: "https://evil.example" } });
    expect(inv.status).toBe(403);
  });
});

describe("messages are switched on by the server, not by the web build", () => {
  it("answers 404 on every communication route while off", async () => {
    const g = (await anna.groups()).find(x => x.name === "Første")!;
    for (const path of [`/api/workspaces/${g.id}/comm`, `/api/workspaces/${g.id}/comm/people`, "/api/comm/attention", "/api/push/key", "/api/push/summary"])
      expect((await anna.req(path)).status, path).toBe(404);
    expect((await anna.req(`/api/workspaces/${g.id}/comm/commands`, { method: "POST", json: {} })).status).toBe(404);
    expect(await (await anna.req("/api/comm-status")).json()).toMatchObject({ enabled: false, push: false, signedIn: true });
    expect(await (await new Person("x@example.test", "X").req("/api/comm-status")).json()).toMatchObject({ enabled: false, signedIn: false });
  });
  it("admits only reserved test domains in synthetic mode and refuses real-participant mode", () => {
    const c = commConfig({ GC_COMM: "synthetic" } as NodeJS.ProcessEnv);
    expect(commAllowed(c, "ada@example.test")).toBe(true);
    expect(commAllowed(c, "ada@sub.example.test")).toBe(true);
    expect(commAllowed(c, "ada@gmail.com")).toBe(false);
    expect(commAllowed(commConfig({} as NodeJS.ProcessEnv), "ada@example.test")).toBe(false);
    expect(() => commConfig({ GC_COMM: "on" } as NodeJS.ProcessEnv)).toThrow(/release decision/);
    expect(() => commConfig({ GC_COMM: "synthetic", GC_COMM_SYNTHETIC_DOMAINS: "gmail.com" } as NodeJS.ProcessEnv)).toThrow(/reserved/);
    expect(() => commConfig({ GC_COMM: "yes" } as NodeJS.ProcessEnv)).toThrow();
    expect(commConfig({ GC_RETAIN_HELP_DAYS: "120" } as NodeJS.ProcessEnv).retention.helpDays).toBe(120);
    expect(() => commConfig({ GC_RETAIN_RECEIPT_DAYS: "1" } as NodeJS.ProcessEnv)).toThrow();
  });
  it("stops at startup on half or malformed push keys", () => {
    const k = generateVapidKeys();
    expect(vapidConfig({} as NodeJS.ProcessEnv)).toBeNull();
    expect(vapidConfig({ GC_VAPID_PUBLIC_KEY: k.publicKey, GC_VAPID_PRIVATE_KEY: k.privateKey } as NodeJS.ProcessEnv)).toMatchObject({ publicKey: k.publicKey });
    expect(() => vapidConfig({ GC_VAPID_PUBLIC_KEY: k.publicKey } as NodeJS.ProcessEnv)).toThrow(/both/);
    expect(() => vapidConfig({ GC_VAPID_PUBLIC_KEY: "abc", GC_VAPID_PRIVATE_KEY: k.privateKey } as NodeJS.ProcessEnv)).toThrow(/P-256/);
    expect(() => vapidConfig({ GC_VAPID_PUBLIC_KEY: k.publicKey, GC_VAPID_PRIVATE_KEY: k.privateKey, GC_VAPID_SUBJECT: "someone" } as NodeJS.ProcessEnv)).toThrow(/mailto/);
  });
});
