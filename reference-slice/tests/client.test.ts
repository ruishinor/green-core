import "fake-indexeddb/auto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Dexie from "dexie";
import { DOMParser } from "@xmldom/xmldom";
import { serve } from "@hono/node-server";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createAccountDatabase, eraseAccountDatabase } from "../apps/web/src/account-db.ts";
import { createItem, commitPersonalDrawing, patchItem, deleteItem, undeleteItem, liveItems } from "../apps/web/src/repo.ts";
import { PushRequest, Geometry, DEFAULT_STYLE } from "@gc/domain";
import { syncOnce, listSyncRecovery } from "../apps/web/src/sync-client.ts";
import { adoptGeneration } from "../apps/web/src/group-cache.ts";
import { toGeoJSON, fromGeoJSON, toKML, fromKML, toGPX, fromGPX } from "../apps/web/src/io.ts";
import type { Item } from "@gc/domain";

const parse = (s: string) => new DOMParser().parseFromString(s, "text/xml") as unknown as Document;

describe("local schema migration v1 -> v3", () => {
  it("adds syncState from outbox/version and keeps all data", async () => {
    const name = "mig-test";
    const v1 = new Dexie(name);
    v1.version(1).stores({ items: "id, workspaceId, updatedAt", outbox: "opId, createdAt", meta: "key" });
    await v1.open();
    await v1.table("items").bulkAdd([
      { id: "a", workspaceId: "w", version: 0, title: "never synced" },
      { id: "b", workspaceId: "w", version: 3, title: "synced" },
      { id: "c", workspaceId: "w", version: 2, title: "edited offline" },
    ]);
    await v1.table("outbox").add({ opId: "o1", createdAt: "2026-12-01T00:00:00Z", op: { itemId: "c", workspaceId: "w" }, attempts: 0 });
    v1.close();
    const db = new GreenCoreDB(name);
    await db.open();
    expect(db.verno).toBe(5);
    expect(await db.drafts.count()).toBe(0);
    expect(await db.templates.count()).toBe(0);
    expect(await db.recovery.count()).toBe(0);
    const st = Object.fromEntries((await db.items.toArray()).map((i) => [i.id, i.syncState]));
    expect(st).toEqual({ a: "local", b: "synced", c: "pending" });
    expect((await db.items.where("[workspaceId+syncState]").equals(["w", "pending"]).toArray()).map((i) => i.id)).toEqual(["c"]);
    db.close();
  });
});

describe("geometry boundaries", () => {
  it("rejects an open polygon ring", () => {
    expect(Geometry.safeParse({ type: "Polygon", coordinates: [[]] }).success).toBe(false);
    expect(Geometry.safeParse({ type: "Polygon", coordinates: [[[10, 60], [11, 60], [11, 61], [10, 61]]] }).success).toBe(false);
    expect(Geometry.safeParse({ type: "Polygon", coordinates: [[[10, 60], [11, 60], [11, 61], [10, 60]]] }).success).toBe(true);
  });
});

describe("import/export round trip", () => {
  const items: Item[] = [
    { id: crypto.randomUUID(), workspaceId: crypto.randomUUID(), version: 1, deleted: false, createdBy: "u", createdAt: "2026-12-01T10:00:00.000Z", updatedBy: "u", updatedAt: "2026-12-01T10:00:00.000Z",
      kind: "area", geometry: { type: "Polygon", coordinates: [[[11.04, 59.95], [11.06, 59.95], [11.06, 59.96], [11.04, 59.95]]] }, title: "Område <A> & B", note: "Æ ø å — «sitat»",
      style: { fill: "#1971c2", fillOpacity: 0.25, stroke: "#1971c2", strokeWidth: 3 }, verification: "confirmed", sourceType: "own_observation", workStatus: "none", observedAt: "2026-12-01T09:00:00.000Z", validUntil: null },
    { id: crypto.randomUUID(), workspaceId: crypto.randomUUID(), version: 1, deleted: false, createdBy: "u", createdAt: "2026-12-01T10:00:00.000Z", updatedBy: "u", updatedAt: "2026-12-01T10:00:00.000Z",
      kind: "point", geometry: { type: "Point", coordinates: [11.0496, 59.9556] }, title: "Møtepunkt", note: "Ved stasjonen",
      style: { fill: "#d9480f", fillOpacity: 0.3, stroke: "#d9480f", strokeWidth: 2 }, verification: "unverified", sourceType: "plan", workStatus: "open", observedAt: null, validUntil: "2026-12-02T10:00:00.000Z" },
    { id: crypto.randomUUID(), workspaceId: crypto.randomUUID(), version: 1, deleted: false, createdBy: "u", createdAt: "2026-12-01T10:00:00.000Z", updatedBy: "u", updatedAt: "2026-12-01T10:00:00.000Z",
      kind: "line", geometry: { type: "LineString", coordinates: [[11.04, 59.95], [11.05, 59.955], [11.06, 59.96]] }, title: "Rute", note: "",
      style: { fill: "#2f9e44", fillOpacity: 0.3, stroke: "#2f9e44", strokeWidth: 4 }, verification: "unverified", sourceType: "plan", workStatus: "none", observedAt: null, validUntil: null },
  ];
  const stripMeta = ({ id, workspaceId, version, deleted, createdBy, createdAt, updatedBy, updatedAt, ...f }: Item) => f;

  it("GeoJSON is lossless for all user fields", () => {
    const back = fromGeoJSON(JSON.parse(JSON.stringify(toGeoJSON(items, { workspaceName: "T", exportedAt: "2026-12-01T12:00:00Z" }))));
    expect(back.skipped).toEqual([]);
    expect(back.fields).toEqual(items.map(stripMeta));
  });
  it("declared Green Core exports reject unknown enum values without reclassifying the item", () => {
    const exported = toGeoJSON(items, { workspaceName: "T", exportedAt: "2026-12-01T12:00:00Z" });
    const modified = { ...exported, features: exported.features.map((f, index) => index === 0 ? { ...f, properties: { ...f.properties, verification: "future-assessment" } } : f) };
    const back = fromGeoJSON(modified);
    expect(back.skipped).toEqual([{ index: 0, reason: "unsupported Green Core item fields" }]);
    expect(back.fields).toEqual(items.slice(1).map(stripMeta));
  });
  it("XML export rejects invalid text instead of silently corrupting it", () => {
    const point = { ...items[1], title: "bad\u0000text" };
    expect(() => toKML([point], "T")).toThrow(/XML 1.0/);
    expect(() => toGPX([point], "T")).toThrow(/XML 1.0/);
    const valid = { ...items[1], title: "Æ & <😀>", note: "A\rB" };
    expect(toKML([valid], "T")).toContain("Æ &amp; &lt;😀&gt;");
    expect(toGPX([valid], "T")).toContain("A&#13;B");
    expect(fromKML(toKML([valid], "T"), parse).fields[0].title).toBe(valid.title);
  });
  it("KML keeps geometry, title and note (lossy by design)", () => {
    const back = fromKML(toKML(items, "T"), parse);
    expect(back.fields.map((f) => [f.kind, f.title, f.geometry])).toEqual(items.map((i) => [i.kind, i.title, i.geometry]));
    expect(back.fields[0].note).toContain("Æ ø å — «sitat»");
  });
  it("GPX keeps points and lines", () => {
    const back = fromGPX(toGPX(items, "T"), parse);
    // Note: @tmcw/togeojson emits tracks before waypoints, so order is not preserved; compare sorted.
    back.fields.sort((x, y) => (x.kind === "point" ? -1 : 1) - (y.kind === "point" ? -1 : 1));
    expect(back.fields.map((f) => [f.kind, f.title, f.geometry])).toEqual([[items[1].kind, items[1].title, items[1].geometry], [items[2].kind, items[2].title, items[2].geometry]]);
  });
  it("foreign GeoJSON: unknown properties go into the note, bad geometry is reported", () => {
    const r = fromGeoJSON({ type: "FeatureCollection", features: [
      { type: "Feature", geometry: { type: "Point", coordinates: [10, 60] }, properties: { navn: "Tilfluktsrom 776", plasser: 400 } },
      { type: "Feature", geometry: { type: "GeometryCollection", geometries: [] }, properties: {} } ] });
    expect(r.fields[0]).toMatchObject({ title: "Tilfluktsrom 776", note: "plasser: 400", sourceType: "reported_by_other" });
    expect(r.skipped).toEqual([{ index: 1, reason: "unsupported geometry GeometryCollection" }]);
  });
});

describe("offline client -> server sync (fake-indexeddb + real server)", () => {
  const BASE = "http://localhost:8798";
  let server: any;
  const jar: Record<string, string> = {};
  const f = (who: string) => (async (url: any, init: any = {}) => {
    const r = await fetch(url, { ...init, headers: { origin: "http://localhost:8799", ...(init.headers ?? {}), ...(jar[who] ? { cookie: jar[who] } : {}) } });
    const sc = r.headers.getSetCookie(); if (sc.length) jar[who] = sc.map((c) => c.split(";")[0]).join("; ");
    return r;
  }) as typeof fetch;
  let W = "";
  beforeAll(async () => {
    const { app } = await import("../apps/server/src/app.ts");
    server = serve({ fetch: app.fetch, port: 8798 });
    await new Promise((r) => setTimeout(r, 200));
    // anna exists from server.test.ts when run in the same session; sign in or sign up.
    let r = await f("anna")(`${BASE}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "anna@example.test", password: "correct horse battery" }) });
    if (!r.ok) r = await f("anna")(`${BASE}/api/auth/sign-up/email`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "anna@example.test", password: "correct horse battery", name: "anna" }) });
    expect(r.ok).toBe(true);
    W = (await (await f("anna")(`${BASE}/api/workspaces`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Klient-test", kind: "shared" }) })).json()).id;
  });
  afterAll(() => server?.close());
  // A device's copy of a shared workspace belongs to one membership (GC-ADR-005 A21, GC-PROD-02).
  const generationOf = async (who: string, ws: string) =>
    ((await (await f(who)(`${BASE}/api/workspaces`)).json()) as { id: string; generation: string }[]).find(w => w.id === ws)!.generation;
  const pullAs = async (who: string, ws: string) =>
    f(who)(`${BASE}/api/workspaces/${ws}/pull?since=0`, { headers: { "x-gc-member-generation": await generationOf(who, ws) } });
  const join = async (who: string, ws: string, ...dbs: GreenCoreDB[]) => {
    const list = await (await f(who)(`${BASE}/api/workspaces`)).json() as { id: string; generation: string }[];
    for (const db of dbs) await adoptGeneration(db, ws, list.find(w => w.id === ws)!.generation);
  };

  it("does not send an account's pending intent under another account's valid session", async () => {
    const owner = await (await f("anna")(`${BASE}/api/auth/get-session`)).json();
    expect(typeof owner.user.id).toBe("string");
    const made = await f("anna")(`${BASE}/api/workspaces`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Account boundary exercise", kind: "exercise" }) });
    expect(made.status).toBe(201);
    const ws = (await made.json()).id as string;
    const email = "account-switch-" + crypto.randomUUID() + "@example.test";
    const invite = await f("anna")(`${BASE}/api/workspaces/${ws}/invitations`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, role: "member" }) });
    expect(invite.status).toBe(201);
    const other = f("account-switch");
    const signup = await other(`${BASE}/api/auth/sign-up/email`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "correct horse battery", name: "Synthetic switch" }) });
    expect(signup.ok).toBe(true);
    const otherSession = await (await other(`${BASE}/api/auth/get-session`)).json();
    expect(otherSession.user.id).not.toBe(owner.user.id);
    expect((await pullAs("account-switch", ws)).status).toBe(200);
    const db = createAccountDatabase(owner.user.id);
    try {
      await join("anna", ws, db);
      const item = await createItem(db, ws, owner.user.id, "note", null);
      const stale = await syncOnce(db, ws, { baseUrl: BASE, fetch: other,
        headers: () => ({ "X-GC-Account-ID": otherSession.user.id }) });
      expect(stale.error).toBe("push HTTP 409");
      expect(await db.outbox.count()).toBe(1);
      expect((await (await pullAs("account-switch", ws)).json()).items).toEqual([]);
      expect((await syncOnce(db, ws, { baseUrl: BASE, fetch: f("anna") })).error).toBeUndefined();
      expect(await db.outbox.count()).toBe(0);
      const same = await (await pullAs("anna", ws)).json();
      expect(same.items.map((row: Item) => row.id)).toEqual([item.id]);
      expect((await syncOnce(db, ws, { baseUrl: BASE, fetch: other })).error).toBe("pull HTTP 409");
      expect((await liveItems(db, ws)).map(row => row.id)).toEqual([item.id]);
    } finally {
      db.close();
      await eraseAccountDatabase(owner.user.id);
    }
  });

  it("edits made offline are queued, survive an interrupted push, and arrive exactly once", async () => {
    const phone = new GreenCoreDB("phone"), laptop = new GreenCoreDB("laptop");
    await join("anna", W, phone, laptop);
    const a = await createItem(phone, W, "anna", "area", { type: "Polygon", coordinates: [[[11.04, 59.95], [11.06, 59.95], [11.06, 59.96], [11.04, 59.95]]] });
    await patchItem(phone, a.id, "anna", { title: "Oversvømt kjeller", note: "Vann i kjelleren" });   // coalesced into the create
    expect(await phone.outbox.count()).toBe(1);
    // offline: network down
    const down = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
    expect((await syncOnce(phone, W, { baseUrl: BASE, fetch: down })).error).toMatch(/fetch failed/);
    expect(await phone.outbox.count()).toBe(1);
    // flaky: server commits, response lost
    const drop = (async (u: any, i: any = {}) => f("anna")(u, { ...i, headers: { ...(i.headers ?? {}), "x-gc-fault": "drop-response" } })) as typeof fetch;
    expect((await syncOnce(phone, W, { baseUrl: BASE, fetch: drop })).error).toBeTruthy();
    expect(await phone.outbox.count()).toBe(1);
    // back online
    const rep = await syncOnce(phone, W, { baseUrl: BASE, fetch: f("anna") });
    if (rep.error) console.log("SYNC REPORT", rep);
    expect(rep.error).toBeUndefined();
    expect(rep).toMatchObject({ duplicates: 1, conflicts: 0 });
    expect(await phone.outbox.count()).toBe(0);
    expect((await phone.items.get(a.id))?.syncState).toBe("synced");
    // second device
    const rep2 = await syncOnce(laptop, W, { baseUrl: BASE, fetch: f("anna") });
    expect(rep2.pulled).toBe(1);
    expect((await liveItems(laptop, W)).map((i) => i.title)).toEqual(["Oversvømt kjeller"]);
  });
  it("preserves same-account independent replica edits and rejects stale overlapping intent", async () => {
    const one = new GreenCoreDB("replica-one-" + crypto.randomUUID());
    const two = new GreenCoreDB("replica-two-" + crypto.randomUUID());
    const deps = { baseUrl: BASE, fetch: f("anna") };
    try {
      await join("anna", W, one, two);
      const item = await createItem(one, W, "anna", "note", null);
      expect((await syncOnce(one, W, deps)).error).toBeUndefined();
      expect((await syncOnce(two, W, deps)).error).toBeUndefined();
      await patchItem(one, item.id, "anna", { title: "one title" });
      await patchItem(two, item.id, "anna", { note: "two note" });
      const [op1] = await one.outbox.toArray(), [op2] = await two.outbox.toArray();
      expect(op1.op.replicaId).toBeTruthy();
      expect(op2.op.replicaId).toBeTruthy();
      expect(op1.op.replicaId).not.toBe(op2.op.replicaId);
      expect(await syncOnce(one, W, deps)).toMatchObject({ pushed: 1, conflicts: 0 });
      expect(await syncOnce(two, W, deps)).toMatchObject({ pushed: 1, conflicts: 0 });
      // one still has not observed two's note. A lost pull must not turn an
      // unrelated successful push acknowledgement into an observation.
      await patchItem(one, item.id, "anna", { title: "one newer title" });
      const interrupted = (async (url: any, init: any) => {
        if (String(url).includes("/pull?")) throw new Error("synthetic interrupted pull");
        return f("anna")(url, init);
      }) as typeof fetch;
      expect(await syncOnce(one, W, { ...deps, fetch: interrupted })).toMatchObject({ pushed: 1, error: "synthetic interrupted pull" });
      expect((await one.items.get(item.id))?.observedVersion).toBe(2);
      await patchItem(one, item.id, "anna", { note: "unseen conflicting note" });
      expect(await syncOnce(one, W, deps)).toMatchObject({ conflicts: 1 });
      expect(await one.items.get(item.id)).toMatchObject({ title: "one newer title", note: "two note" });
      expect(await listSyncRecovery(one, W)).toEqual([expect.objectContaining({ op: expect.objectContaining({ fields: { note: "unseen conflicting note" } }) })]);
      // Same replica's next offline intention remains ordered even before a pull.
      await patchItem(two, item.id, "anna", { note: "two next note" });
      const [next] = await two.outbox.toArray();
      expect(next.op.replicaId).toBe(op2.op.replicaId);
      expect(await syncOnce(two, W, deps)).toMatchObject({ pushed: 1, conflicts: 0 });
      expect(await two.items.get(item.id)).toMatchObject({ note: "two next note" });
    } finally { await one.delete(); await two.delete(); }
  });

  it("keystroke bursts coalesce into one op, and an edit made while a push is in flight is never lost", async () => {
    const phone = new GreenCoreDB("phone2"), laptop = new GreenCoreDB("laptop2");
    await join("anna", W, phone, laptop);
    const a = await createItem(phone, W, "anna", "area", { type: "Polygon", coordinates: [[[11.04, 59.95], [11.06, 59.95], [11.06, 59.96], [11.04, 59.95]]] });
    expect((await syncOnce(phone, W, { baseUrl: BASE, fetch: f("anna") })).error).toBeUndefined();
    // a typing burst after the item reached the server: many patches, one outbox entry
    for (const t of ["S", "Sa", "Sam", "Saml", "Samlingspunkt"]) await patchItem(phone, a.id, "anna", { title: t });
    expect(await phone.outbox.count()).toBe(1);
    // gate the push so we can edit while it is in flight
    let release!: () => void; const gate = new Promise<void>((r) => (release = r));
    const slow = (async (u: any, i: any = {}) => { if (String(u).includes("/push")) await gate; return f("anna")(u, i); }) as typeof fetch;
    const inflight = syncOnce(phone, W, { baseUrl: BASE, fetch: slow });
    await new Promise((r) => setTimeout(r, 50));           // push batch has been read and marked
    await patchItem(phone, a.id, "anna", { note: "Oppmøte ved porten" }); // must NOT merge into the in-flight op
    expect(await phone.outbox.count()).toBe(2);
    release();
    const rep = await inflight;
    expect(rep.error).toBeUndefined();
    expect(await phone.outbox.count()).toBe(1);           // the in-flight-time edit is still queued
    expect((await syncOnce(phone, W, { baseUrl: BASE, fetch: f("anna") })).conflicts).toBe(0); // same actor: no false conflict
    await syncOnce(laptop, W, { baseUrl: BASE, fetch: f("anna") });
    expect(await laptop.items.get(a.id)).toMatchObject({ title: "Samlingspunkt", note: "Oppmøte ved porten" });
  });
});

describe("style edits (regression for EXP-01 lost update)", () => {
  it("two rapid partial style patches issued without awaiting both survive, locally and in the outbox", async () => {
    const db = new GreenCoreDB("style-race");
    const a = await createItem(db, "ws-local", "anna", "area", { type: "Polygon", coordinates: [[[11.04, 59.95], [11.06, 59.95], [11.06, 59.96], [11.04, 59.95]]] });
    // Mirrors the UI: colour tap then opacity tap, the second issued before the first has re-rendered.
    await Promise.all([
      patchItem(db, a.id, "anna", { style: { fill: "#1971c2", stroke: "#1971c2" } }),
      patchItem(db, a.id, "anna", { style: { fillOpacity: 0.15 } }),
    ]);
    const cur = await db.items.get(a.id);
    expect(cur?.style).toMatchObject({ fill: "#1971c2", stroke: "#1971c2", fillOpacity: 0.15, strokeWidth: a.style.strokeWidth });
    const ops = await db.outbox.toArray();
    expect(ops).toHaveLength(1); // folded into the pending create
    expect(ops[0].op.type === "create" && ops[0].op.fields.style).toMatchObject({ fill: "#1971c2", fillOpacity: 0.15 });
  });
});

describe("F-W13: undo after delete must not poison the outbox", () => {
  const geometry = { type: "Point" as const, coordinates: [11, 60] };
  it("unsent delete + undo leaves no ops and a valid outbox; empty patch is a no-op", async () => {
    const db = new GreenCoreDB("fw13-" + Math.random());
    const it0 = await createItem(db, "ws1", "u1", "point", geometry);
    await db.outbox.clear(); await db.items.update(it0.id, { version: 1, syncState: "synced" });
    await deleteItem(db, it0.id, "u1");
    expect(await undeleteItem(db, it0.id)).toBe(true);
    await patchItem(db, it0.id, "u1", {});
    expect(await db.outbox.count()).toBe(0);
    const restored = await db.items.get(it0.id);
    expect(restored?.deleted).toBe(false);
    expect(restored?.syncState).toBe("synced");
  });
  it("repeated local deletes enqueue one operation and undo removes it", async () => {
    const db = new GreenCoreDB("fw13-repeat-" + crypto.randomUUID());
    try {
      const item = await createItem(db, "ws1", "u1", "point", geometry);
      await Promise.all([deleteItem(db, item.id, "u1"), deleteItem(db, item.id, "u1")]);
      expect((await db.outbox.toArray()).map((o) => o.op.type).sort()).toEqual(["create", "delete"]);
      expect((await db.items.get(item.id))?.deleted).toBe(true);
      expect(await undeleteItem(db, item.id)).toBe(true);
      expect((await db.outbox.toArray()).map((o) => o.op.type)).toEqual(["create"]);
      expect((await db.items.get(item.id))?.deleted).toBe(false);
      expect(PushRequest.safeParse({ ops: (await db.outbox.toArray()).map((o) => o.op) }).success).toBe(true);
    } finally { await db.delete(); }
  });
  it("repeated delete preserves the original attempted operation", async () => {
    const db = new GreenCoreDB("fw13-attempt-" + crypto.randomUUID());
    try {
      const item = await createItem(db, "ws1", "u1", "point", geometry);
      await db.outbox.clear(); await db.items.update(item.id, { version: 1, syncState: "synced" });
      await deleteItem(db, item.id, "u1");
      const [original] = await db.outbox.toArray();
      await db.outbox.put({ ...original, attempts: 1 });
      await deleteItem(db, item.id, "u1");
      expect(await db.outbox.toArray()).toEqual([{ ...original, attempts: 1 }]);
      expect(await undeleteItem(db, item.id)).toBe(false);
      expect((await db.items.get(item.id))?.deleted).toBe(true);
    } finally { await db.delete(); }
  });
  it("after the delete was sent, undo is refused and the outbox stays schema-valid", async () => {
    const db = new GreenCoreDB("fw13b-" + Math.random());
    const it0 = await createItem(db, "ws1", "u1", "point", geometry);
    await db.outbox.clear(); await db.items.update(it0.id, { version: 1, syncState: "synced" });
    await deleteItem(db, it0.id, "u1");
    const [e] = await db.outbox.toArray(); await db.outbox.put({ ...e, attempts: 1 });
    expect(await undeleteItem(db, it0.id)).toBe(false);
    await patchItem(db, it0.id, "u1", {});
    const ops = (await db.outbox.toArray()).map((o) => o.op);
    expect(PushRequest.safeParse({ ops }).success).toBe(true);
  });
});

describe("completed drawing identity", () => {
  it("concurrent or repeated recovery creates one item and preserves subsequent edits and tombstones", async () => {
    const db = new GreenCoreDB("drawing-recovery-" + crypto.randomUUID());
    const id = crypto.randomUUID(), geometry = { type: "Point" as const, coordinates: [11, 60] };
    try {
      const write = () => commitPersonalDrawing(db, id, "point", geometry, DEFAULT_STYLE);
      const [a, b] = await Promise.all([write(), write()]);
      expect(a.id).toBe(id); expect(b.id).toBe(id);
      expect(await db.items.count()).toBe(1);
      expect(await db.outbox.count()).toBe(1);
      await patchItem(db, id, "local-user", { title: "Preserve later edit" });
      expect((await write()).title).toBe("Preserve later edit");
      await deleteItem(db, id, "local-user");
      expect((await write()).deleted).toBe(true);
      expect(await db.items.count()).toBe(1);
      expect(await db.outbox.count()).toBe(2);
    } finally { await db.delete(); }
  });
});
