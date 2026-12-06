import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { newItemFields, PERSONAL_WORKSPACE_ID, sharedCopyFields } from "@gc/domain";
import { GreenCoreDB, type LocalItem } from "../apps/web/src/local-db.ts";
import { createAccountDatabase } from "../apps/web/src/account-db.ts";
import { createSharedCopies } from "../apps/web/src/repo.ts";
import { copyFields, flushShares, pendingShares, personalValues, retryShare, shareToGroup, shareable, tally } from "../apps/web/src/share.ts";
import { adoptGeneration, pruneGroups, purgeGroup, storedGroups, purgeGroupJournal, groupJournal, rememberAccess, rememberedAccess, forgetAccess } from "../apps/web/src/group-cache.ts";
import { syncOnce } from "../apps/web/src/sync-client.ts";
import { classifySync, deleteHold, DELETE_HOLD_MS } from "../apps/web/src/group-sync.ts";
import { dismissRecovery } from "../apps/web/src/recovery-choice.ts";
import { groupFromUrl, groupUrl } from "../apps/web/src/workspace-context.ts";

const time = "2026-12-05T10:00:00.000Z";
/** A group as the server lists it: with the account's membership generation (GC-PROD-02). */
const member = (id: string) => ({ id, generation: "1" });
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
function personal(overrides: Partial<LocalItem> = {}): LocalItem {
  return { ...newItemFields("task", { type: "Point", coordinates: [11.05, 59.95] }), id: crypto.randomUUID(), workspaceId: PERSONAL_WORKSPACE_ID,
    version: 0, deleted: false, createdBy: "local-user", createdAt: time, updatedBy: "local-user", updatedAt: time, syncState: "local",
    title: "Ta med kart", note: "Ligger i skuffen", priority: "high", dueAt: "2026-12-06T08:00:00.000Z", referenceName: "Skuff 2",
    locationLabel: "Hjemme", sortKey: "a0", ...overrides } as LocalItem;
}
/** A server that applies every push and returns its own rows on pull. */
function server(status: "applied" | "rejected" | 404 | "offline" = "applied") {
  const pushed: any[] = [];
  const fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    if (status === "offline") throw new TypeError("Failed to fetch");
    if (status === 404) return json({ error: "not found" }, 404);
    if (String(url).includes("/push")) {
      const ops = JSON.parse(String(init!.body)).ops;
      pushed.push(...ops);
      return json({ results: ops.map((op: any) => status === "applied" ? { opId: op.opId, status: "applied", version: 1, seq: 1 } : { opId: op.opId, status: "rejected", reason: "role cannot write" }) });
    }
    return json({ items: [], cursor: 0, more: false });
  }) as typeof globalThis.fetch;
  return { pushed, deps: { baseUrl: "https://example.test", fetch } };
}

describe("sharing copies with a group", () => {
  it("copies what the preview shows to new identities and leaves the personal original untouched", async () => {
    const item = personal();
    expect(personalValues(item)).toEqual(["referenceName"]);
    const [fields] = copyFields([item]);
    expect(fields).toEqual(sharedCopyFields(item));
    expect(fields).toMatchObject({ priority: "high", dueAt: "2026-12-06T08:00:00.000Z", locationLabel: "Hjemme" });
    const db = createAccountDatabase("acc-" + crypto.randomUUID()), group = crypto.randomUUID();
    try {
      await expect(createSharedCopies(db, { workspaceId: PERSONAL_WORKSPACE_ID, actor: db.accountId }, [fields!])).rejects.toThrow(/group/);
      await expect(createSharedCopies(db, { workspaceId: group, actor: db.accountId }, [{ ...fields!, referenceName: "x" } as never])).rejects.toThrow(/Personal fields/);
      const { pushed, deps } = server();
      const outcome = await shareToGroup(db, member(group), [item], deps, new Map([[item.id, new Set(["note", "dueAt"] as const)]]));
      expect(tally(outcome)).toEqual({ shared: 1, queued: 0, uncertain: 0, refused: 0 });
      expect(pushed).toHaveLength(1);
      expect(pushed[0].type).toBe("create");
      expect(pushed[0].itemId).not.toBe(item.id);
      expect(pushed[0].fields).toEqual(sharedCopyFields(item, { exclude: ["note", "dueAt"] }));
      // Left out on purpose, or personal-only: never sent.
      expect(JSON.stringify(pushed)).not.toMatch(/Skuff 2|Ligger i skuffen|2026-12-06T08|"sortKey"/);
      const [copy] = await db.items.where("workspaceId").equals(group).toArray();
      expect(copy).toMatchObject({ title: "Ta med kart", createdBy: db.accountId, version: 1, priority: "high", note: "" });
      expect(item.note).toBe("Ligger i skuffen");
    } finally { await db.delete(); }
  });

  it("links a task to the copy of its place when both are shared, and drops links to what is not", async () => {
    const db = createAccountDatabase("acc-" + crypto.randomUUID()), group = crypto.randomUUID();
    const place = personal({ kind: "point", title: "Møteplass", workStatus: "none", priority: undefined, dueAt: undefined });
    const before = personal({ title: "Hent nøkkel" });
    const task = personal({ title: "Ta med kart", relatedItemId: place.id, prerequisiteTaskIds: [before.id, crypto.randomUUID()] } as never);
    try {
      const { pushed, deps } = server();
      // The task is listed first; its place and prerequisite are still created before it.
      await shareToGroup(db, member(group), [task, place, before], deps);
      const ids = new Map(pushed.map(op => [op.fields.title, op.itemId]));
      expect(pushed.map(op => op.fields.title).indexOf("Ta med kart")).toBe(2);
      const sent = pushed.find(op => op.fields.title === "Ta med kart");
      expect(sent.fields.relatedItemId).toBe(ids.get("Møteplass"));
      expect(sent.fields.prerequisiteTaskIds).toEqual([ids.get("Hent nøkkel")]);
      expect(JSON.stringify(pushed)).not.toContain(place.id);
      const alone = await shareToGroup(db, member(crypto.randomUUID()), [task], server().deps);
      const copy = await db.items.get(alone.copies[0]!.copyId);
      expect(copy!.relatedItemId).toBeUndefined();
      expect(copy!.prerequisiteTaskIds).toBeUndefined();
    } finally { await db.delete(); }
  });

  it("makes independent copies for two groups and skips deleted or other-map items", async () => {
    const db = createAccountDatabase("acc-" + crypto.randomUUID()), a = crypto.randomUUID(), b = crypto.randomUUID();
    const live = personal({ title: "Møteplass" }), gone = personal({ title: "Slettet", deleted: true }), other = personal({ title: "Annet kart", workspaceId: a });
    expect(shareable([live, gone, other]).map(i => i.title)).toEqual(["Møteplass"]);
    try {
      await shareToGroup(db, member(a), [live, gone, other], server().deps);
      await shareToGroup(db, member(b), [live], server().deps);
      const [ca] = await db.items.where("workspaceId").equals(a).toArray(), [cb] = await db.items.where("workspaceId").equals(b).toArray();
      expect(ca!.id).not.toBe(cb!.id);
      expect(await db.items.count()).toBe(2);
    } finally { await db.delete(); }
  });

  it("reports queued while offline, and keeps nothing the group refused or after removal", async () => {
    const item = personal();
    for (const [status, expected, left] of [["offline", "queued", 1], ["rejected", "refused", 0], [404, "refused", 0]] as const) {
      const db = createAccountDatabase("acc-" + crypto.randomUUID()), group = crypto.randomUUID();
      if (status === "offline") vi.stubGlobal("navigator", { onLine: false });
      try {
        const outcome = await shareToGroup(db, member(group), [item], server(status).deps);
        expect(outcome.copies.map(c => c.state)).toEqual([expected]);
        expect(await db.items.count()).toBe(left);
        expect(await db.outbox.count()).toBe(left);
        expect(await db.recovery.count()).toBe(0);
      } finally { vi.unstubAllGlobals(); await db.delete(); }
    }
  });

  it("tells shared, refused and unconfirmed copies apart and retries only what is unconfirmed, without a second copy", async () => {
    // A group server with an operation log: a repeated operation is answered as a duplicate.
    const log = new Map<string, any>(), rows: any[] = [];
    let mode: "mixed" | "lost" | "malformed" | "ok" = "mixed";
    const fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      if (!String(url).includes("/push")) return json({ items: [], cursor: 0, more: false });
      const ops = JSON.parse(String(init!.body)).ops as any[];
      const results = ops.map(op => {
        if (log.has(op.opId)) return { ...log.get(op.opId), status: log.get(op.opId).status === "applied" ? "duplicate" : log.get(op.opId).status };
        const refuse = mode === "mixed" && op.fields.title === "Privat";
        const r = refuse ? { opId: op.opId, status: "rejected", reason: "role cannot write" } : { opId: op.opId, status: "applied", version: 1, seq: log.size + 1 };
        log.set(op.opId, r); if (!refuse) rows.push(op.itemId);
        return r;
      });
      if (mode === "lost") throw new TypeError("network connection was lost");
      if (mode === "malformed") return json({ results: results.slice(1) });
      return json({ results });
    }) as typeof globalThis.fetch;
    const deps = { baseUrl: "https://example.test", fetch };
    const db = createAccountDatabase("acc-" + crypto.randomUUID()), group = crypto.randomUUID();
    try {
      const a = personal({ title: "Møteplass" }), b = personal({ title: "Privat" });
      const mixed = await shareToGroup(db, member(group), [a, b], deps);
      expect(Object.fromEntries(mixed.copies.map(c => [c.title, c.state]))).toEqual({ Møteplass: "shared", Privat: "refused" });
      expect(await db.items.where("workspaceId").equals(group).count()).toBe(1);

      // The answer is lost after the group took the copies: not confirmed, and a retry sends the same operations.
      mode = "lost";
      const c = personal({ title: "Bålplass" }), d = personal({ title: "Vann" });
      const lost = await shareToGroup(db, member(group), [c, d], deps);
      expect(tally(lost)).toMatchObject({ uncertain: 2, shared: 0 });
      mode = "malformed";
      const again = await retryShare(db, lost, deps);
      expect(tally(again).uncertain).toBe(2);
      mode = "ok";
      const done = await retryShare(db, again, deps);
      expect(tally(done)).toMatchObject({ shared: 2, uncertain: 0 });
      expect(rows).toHaveLength(3);
      expect(new Set(rows).size).toBe(3);
      expect(await db.items.where("workspaceId").equals(group).count()).toBe(3);
    } finally { await db.delete(); }
  });

  it("after a restart, sharing the same item again reuses the copy still waiting instead of making a second", async () => {
    const account = "acc-" + crypto.randomUUID(), group = crypto.randomUUID(), item = personal();
    const first = createAccountDatabase(account);
    vi.stubGlobal("navigator", { onLine: false });
    const queued = await shareToGroup(first, member(group), [item], server("offline").deps).finally(() => vi.unstubAllGlobals());
    expect(queued.copies[0]!.state).toBe("queued");
    first.close();
    const db = createAccountDatabase(account);
    try {
      const { pushed, deps } = server();
      const again = await shareToGroup(db, member(group), [item], deps);
      expect(again.copies[0]!.copyId).toBe(queued.copies[0]!.copyId);
      expect(again.copies[0]!.state).toBe("shared");
      expect(pushed).toHaveLength(1);
      expect(await db.items.where("workspaceId").equals(group).count()).toBe(1);
      // Once confirmed, sharing again is a new, deliberate copy.
      await shareToGroup(db, member(group), [item], deps);
      expect(await db.items.where("workspaceId").equals(group).count()).toBe(2);
    } finally { await db.delete(); }
  });
});

describe("a changed choice after an earlier share (GC-PROD-01) and two tabs at once (GC-PROD-01b)", () => {
  /** An old deletion still inside its Undo window holds back everything queued after it, unsent. */
  async function holdQueue(db: ReturnType<typeof createAccountDatabase>, ws: string) {
    const opId = crypto.randomUUID();
    await db.outbox.add({ opId, workspaceId: ws, createdAt: new Date(Date.now() - 1000).toISOString(), attempts: 0,
      op: { type: "delete", opId, itemId: crypto.randomUUID(), baseVersion: 1, clientTime: time } } as never);
    return async () => { const e = (await db.outbox.get(opId))!; e.createdAt = new Date(Date.now() - DELETE_HOLD_MS - 5000).toISOString(); await db.outbox.put(e); };
  }

  it("sends what was reviewed last when the earlier copy never left the device, as one copy", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), group = crypto.randomUUID();
    try {
      await adoptGeneration(db, group, "1");
      const release = await holdQueue(db, group);
      const item = personal({ note: "Notat A" }), { pushed, deps } = server();
      const first = await shareToGroup(db, member(group), [item], deps);
      expect(first.copies[0]!.state).toBe("queued");
      expect(pushed.filter(o => o.type === "create")).toHaveLength(0);
      // The person changes the item and leaves the note out, then shares again.
      const changed = { ...item, title: "Ta med kart og kompass", note: "Notat B" };
      const second = await shareToGroup(db, member(group), [changed], deps, new Map([[item.id, new Set(["note"] as const)]]));
      expect(second.copies[0]!.copyId).toBe(first.copies[0]!.copyId);
      expect(second.copies[0]!.kept).toBeUndefined();
      await release();
      await retryShare(db, second, deps);
      const creates = pushed.filter(o => o.type === "create");
      expect(creates).toHaveLength(1);
      expect(creates[0].itemId).toBe(first.copies[0]!.copyId);
      expect(creates[0].fields).toEqual(sharedCopyFields(changed, { exclude: ["note"] }));
      expect(JSON.stringify(pushed)).not.toMatch(/Notat A|Notat B/);
      expect(await db.items.get(first.copies[0]!.copyId)).toMatchObject({ title: "Ta med kart og kompass", note: "" });
    } finally { await db.delete(); }
  });

  it("retries an unconfirmed copy exactly as it was sent and says so, instead of claiming the new choice", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), group = crypto.randomUUID();
    try {
      let answer = false;
      const pushed: any[] = [];
      const fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
        if (String(url).includes("/push")) {
          const ops = JSON.parse(String(init!.body)).ops; pushed.push(...ops);
          if (!answer) throw new TypeError("connection reset");
          return json({ results: ops.map((op: any) => ({ opId: op.opId, status: "duplicate", version: 1, seq: 1 })) });
        }
        return json({ items: [], cursor: 0, more: false });
      }) as typeof globalThis.fetch;
      const deps = { baseUrl: "https://example.test", fetch };
      const item = personal({ note: "Notat A" });
      const first = await shareToGroup(db, member(group), [item], deps);
      expect(first.copies[0]!.state).toBe("uncertain");
      const before = await pendingShares(db, group, [item.id]);
      expect(before.get(item.id)).toMatchObject({ copyId: first.copies[0]!.copyId, sent: true, fields: expect.objectContaining({ note: "Notat A" }) });
      answer = true;
      const second = await shareToGroup(db, member(group), [{ ...item, note: "Notat B" }], deps, new Map([[item.id, new Set(["note"] as const)]]));
      expect(second.copies[0]).toMatchObject({ copyId: first.copies[0]!.copyId, state: "shared", kept: true });
      // The same operation twice, never a second copy and never the new note.
      expect(pushed.map(o => o.opId)).toEqual([pushed[0].opId, pushed[0].opId]);
      expect(pushed.every(o => o.fields.note === "Notat A")).toBe(true);
    } finally { await db.delete(); }
  });

  it("two tabs sharing the same item with the same group at the same moment make one copy", async () => {
    const account = "acc-" + crypto.randomUUID(), group = crypto.randomUUID(), item = personal();
    const tabA = createAccountDatabase(account), tabB = createAccountDatabase(account);
    try {
      await adoptGeneration(tabA, group, "1");
      const { pushed, deps } = server();
      const [a, b] = await Promise.all([shareToGroup(tabA, member(group), [item], deps), shareToGroup(tabB, member(group), [item], deps)]);
      expect(a.copies[0]!.copyId).toBe(b.copies[0]!.copyId);
      await retryShare(tabA, a, deps);
      const creates = pushed.filter(o => o.type === "create");
      expect(new Set(creates.map(o => o.itemId)).size).toBe(1);
      expect(new Set(creates.map(o => o.opId)).size).toBe(1);
      expect(await tabA.items.where("workspaceId").equals(group).count()).toBe(1);
      // Two different groups, or a new share after the first was confirmed, are separate copies on purpose.
      const other = crypto.randomUUID();
      await adoptGeneration(tabA, other, "1");
      await shareToGroup(tabA, member(other), [item], deps);
      await shareToGroup(tabB, member(group), [item], deps);
      expect(await tabA.items.where("workspaceId").equals(group).count()).toBe(2);
      expect(await tabA.items.where("workspaceId").equals(other).count()).toBe(1);
    } finally { tabB.close(); await tabA.delete(); }
  });
});

describe("confirming exactly what the preview showed (GC-PROD-04)", () => {
  function flaky() {
    let answer = false;
    const pushed: any[] = [];
    const fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(url).includes("/push")) {
        const ops = JSON.parse(String(init!.body)).ops; pushed.push(...ops);
        if (!answer) throw new TypeError("connection reset");
        return json({ results: ops.map((op: any) => ({ opId: op.opId, status: "applied", version: 1, seq: 1 })) });
      }
      return json({ items: [], cursor: 0, more: false });
    }) as typeof globalThis.fetch;
    return { pushed, deps: { baseUrl: "https://example.test", fetch }, answer: () => { answer = true; } };
  }

  it("writes and sends nothing when an earlier copy was sent after the preview was read, and returns what is waiting", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), group = crypto.randomUUID();
    try {
      await adoptGeneration(db, group, "1");
      const item = personal({ note: "Notat A" }), net = flaky();
      // The preview (another tab, or before the lookup finished) saw nothing waiting.
      const seen = await pendingShares(db, group, [item.id]);
      expect(seen.size).toBe(0);
      const first = await shareToGroup(db, member(group), [item], net.deps);
      expect(first.copies[0]!.state).toBe("uncertain");
      const before = net.pushed.length, queue = await db.outbox.count();
      // The person left the note out in the stale preview and confirms.
      const second = await shareToGroup(db, member(group), [item], net.deps, new Map([[item.id, new Set(["note"] as const)]]), seen);
      expect(second.copies).toEqual([]);
      expect(second.changed?.get(item.id)).toMatchObject({ copyId: first.copies[0]!.copyId, sent: true, fields: expect.objectContaining({ note: "Notat A" }) });
      expect(net.pushed.length).toBe(before);
      expect(await db.outbox.count()).toBe(queue);
      // Confirming again with the refreshed preview resends the earlier copy unchanged, once.
      net.answer();
      const third = await shareToGroup(db, member(group), [item], net.deps, new Map([[item.id, new Set(["note"] as const)]]), second.changed);
      expect(third.copies[0]).toMatchObject({ copyId: first.copies[0]!.copyId, state: "shared", kept: true });
      expect(new Set(net.pushed.map(o => o.opId)).size).toBe(1);
    } finally { await db.delete(); }
  });

  it("goes ahead when the waiting copy is the one the preview showed, or when nothing it would send differs", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), group = crypto.randomUUID();
    try {
      await adoptGeneration(db, group, "1");
      const item = personal({ note: "Notat A" }), net = flaky();
      await shareToGroup(db, member(group), [item], net.deps);
      const seen = await pendingShares(db, group, [item.id]);
      net.answer();
      const again = await shareToGroup(db, member(group), [item], net.deps, new Map(), seen);
      expect(again.changed).toBeUndefined();
      expect(again.copies[0]!.state).toBe("shared");
      // A new item with nothing waiting and a preview that saw nothing: shared as usual.
      const other = personal({ title: "Ny" });
      const fresh = await shareToGroup(db, member(group), [other], net.deps, new Map(), new Map());
      expect(fresh.changed).toBeUndefined();
      expect(fresh.copies[0]!.state).toBe("shared");
    } finally { await db.delete(); }
  });

  it("asks again when the earlier copy the preview showed was confirmed meanwhile, because a new copy would be made", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), group = crypto.randomUUID();
    try {
      await adoptGeneration(db, group, "1");
      const item = personal(), net = flaky();
      await shareToGroup(db, member(group), [item], net.deps);
      const seen = await pendingShares(db, group, [item.id]);
      net.answer();
      await retryShare(db, { groupId: group, copies: [{ sourceId: item.id, copyId: seen.get(item.id)!.copyId, title: item.title, kind: item.kind, state: "uncertain" }] }, net.deps);
      const result = await shareToGroup(db, member(group), [item], net.deps, new Map(), seen);
      expect(result.changed?.size).toBe(0);
      expect(await db.items.where("workspaceId").equals(group).count()).toBe(1);
    } finally { await db.delete(); }
  });
});

describe("a copy that cannot name its membership (GC-PROD-02)", () => {
  it("sends nothing and marks nothing attempted without a readable membership", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), ws = crypto.randomUUID();
    try {
      await createSharedCopies(db, { workspaceId: ws, actor: account }, copyFields([personal()]));
      await db.meta.put({ key: "membership:" + ws, value: "damaged" });
      let calls = 0;
      const fetch = (async () => { calls++; return json({}); }) as typeof globalThis.fetch;
      const report = await syncOnce(db, ws, { baseUrl: "https://example.test", fetch, headers: () => ({ "x-gc-member-generation": "5" }) });
      expect(calls).toBe(0);
      expect(classifySync(report)).toBe("generation");
      expect((await db.outbox.toArray()).every(e => e.attempts === 0)).toBe(true);
      expect(classifySync({ pushed: 0, duplicates: 0, conflicts: 0, rejected: 0, pulled: 0, error: "push HTTP 428" })).toBe("generation");
      // When the server names the membership, what was waiting without one is not adopted into it.
      expect(await adoptGeneration(db, ws, "5")).toEqual({ reset: true, discarded: 1 });
      expect(await db.items.where("workspaceId").equals(ws).count()).toBe(0);
      // A share without a membership writes nothing.
      const none = crypto.randomUUID();
      expect(tally(await shareToGroup(db, none, [personal()], server().deps))).toMatchObject({ refused: 1 });
      expect(await db.items.where("workspaceId").equals(none).count()).toBe(0);
    } finally { await db.delete(); }
  });
});

describe("membership generation (GC-ADR-005 A21)", () => {
  it("drops a copy, its unsent changes and refused changes from an earlier membership, and sends the generation", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), ws = crypto.randomUUID();
    try {
      expect(await adoptGeneration(db, ws, "7")).toEqual({ reset: false, discarded: 0 });
      await createSharedCopies(db, { workspaceId: ws, actor: account }, copyFields([personal()]));
      expect(await adoptGeneration(db, ws, "7")).toEqual({ reset: false, discarded: 0 });
      const headers: Record<string, string>[] = [];
      const fetch = (async (_: RequestInfo | URL, init?: RequestInit) => { headers.push(init!.headers as Record<string, string>); return json({ error: "membership changed" }, 412); }) as typeof globalThis.fetch;
      const report = await syncOnce(db, ws, { baseUrl: "https://example.test", fetch });
      expect(headers[0]!["x-gc-member-generation"]).toBe("7");
      expect(classifySync(report)).toBe("generation");
      expect(await adoptGeneration(db, ws, "9")).toEqual({ reset: true, discarded: 1 });
      expect(await db.items.where("workspaceId").equals(ws).count()).toBe(0);
      expect(await db.outbox.where("workspaceId").equals(ws).count()).toBe(0);
      expect((await db.meta.get("membership:" + ws))?.value).toBe("9");
    } finally { await db.delete(); }
  });
  it("does not send waiting copies from an earlier membership when the connection returns", async () => {
    const account = "acc-" + crypto.randomUUID(), ws = crypto.randomUUID(), db = createAccountDatabase(account);
    await adoptGeneration(db, ws, "3");
    await shareToGroup(db, { id: ws, generation: "3" }, [personal()], server("offline").deps);
    db.close();
    const { pushed, deps } = server();
    await flushShares(account, [{ id: ws, generation: "4" }], deps);
    expect(pushed).toHaveLength(0);
    const check = createAccountDatabase(account);
    try { expect(await check.outbox.count()).toBe(0); } finally { await check.delete(); }
  });
  it("a reset found in the server's list is reported apart from a removal", async () => {
    const account = "acc-" + crypto.randomUUID(), ws = crypto.randomUUID(), gone = crypto.randomUUID(), db = createAccountDatabase(account);
    try {
      for (const id of [ws, gone]) { await adoptGeneration(db, id, "1"); await createSharedCopies(db, { workspaceId: id, actor: account }, copyFields([personal()])); }
      const result = await pruneGroups(account, [{ id: ws, generation: "2" }], () => createAccountDatabase(account));
      expect([...result]).toEqual([gone]);
      expect(result.reset).toEqual([ws]);
    } finally { await db.delete(); }
  });
});

describe("leaving or losing a group", () => {
  it("removes everything stored for a group the account is no longer in, and nothing else", async () => {
    const account = "acc-" + crypto.randomUUID(), keep = crypto.randomUUID(), gone = crypto.randomUUID();
    const db = createAccountDatabase(account);
    try {
      for (const ws of [keep, gone]) {
        await createSharedCopies(db, { workspaceId: ws, actor: account }, copyFields([personal()]));
        await db.drafts.put({ key: `${ws}:x`, workspaceId: ws, recordId: crypto.randomUUID(), isNew: true, kind: "note", baseUpdatedAt: null, base: {}, fields: { title: "utkast" }, savedAt: time, tabId: "t" } as never);
        await db.meta.put({ key: `cursor:${ws}`, value: 3 });
      }
      expect((await storedGroups(db)).sort()).toEqual([keep, gone].sort());
      expect([...await pruneGroups(account, [keep], () => createAccountDatabase(account))]).toEqual([gone]);
      const check = createAccountDatabase(account);
      try {
        for (const table of [check.items, check.outbox, check.drafts]) expect(await table.where("workspaceId").equals(gone).count()).toBe(0);
        expect(await check.items.where("workspaceId").equals(keep).count()).toBe(1);
        expect(await check.meta.get(`cursor:${gone}`)).toBeUndefined();
        expect((await check.meta.get(`cursor:${keep}`))?.value).toBe(3);
      } finally { check.close(); }
    } finally { await db.delete(); }
  });

  it("never touches the personal database", async () => {
    const personalDb = new GreenCoreDB("personal-" + crypto.randomUUID());
    try {
      await personalDb.items.add(personal());
      await purgeGroup(personalDb, crypto.randomUUID());
      expect(await personalDb.items.count()).toBe(1);
    } finally { await personalDb.delete(); }
  });

  it("clears unsaved drawings and the remembered access", () => {
    const store = new Map<string, string>();
    const storage = { get length() { return store.size; }, key: (i: number) => [...store.keys()][i] ?? null, getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() } as Storage;
    const ws = crypto.randomUUID(), other = crypto.randomUUID();
    storage.setItem(`gc-draft-v1:${groupJournal("acc", ws)}:completed-drawing:1`, "x");
    storage.setItem(`gc-draft-v1:${groupJournal("acc", other)}:completed-drawing:1`, "y");
    purgeGroupJournal(storage, "acc", ws);
    expect([...store.keys()]).toEqual([`gc-draft-v1:${groupJournal("acc", other)}:completed-drawing:1`]);
    rememberAccess(storage, { accountId: "acc", groups: [{ id: ws, name: "Familie", icon: "home", role: "member" }] });
    expect(rememberedAccess(storage)?.groups[0]?.name).toBe("Familie");
    forgetAccess(storage);
    expect(rememberedAccess(storage)).toBeNull();
  });

  it("closes a refused new item and removes its local copy", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), ws = crypto.randomUUID();
    try {
      await adoptGeneration(db, ws, "1");
      await createSharedCopies(db, { workspaceId: ws, actor: account }, copyFields([personal()]));
      const report = await (await import("../apps/web/src/sync-client.ts")).syncOnce(db, ws, server("rejected").deps);
      expect(report.rejected).toBe(1);
      const [entry] = await db.recovery.toArray();
      await expect(dismissRecovery(db, "someone-else", ws, entry!.opId)).rejects.toThrow(/Wrong account/);
      expect(await dismissRecovery(db, account, ws, entry!.opId)).toEqual({ kind: "dismissed", version: 0 });
      expect(await db.items.count()).toBe(0);
      expect(await db.recovery.count()).toBe(1);
      await expect(dismissRecovery(db, account, ws, entry!.opId)).rejects.toThrow(/already/);
    } finally { await db.delete(); }
  });
});

describe("the group map address and sync outcomes", () => {
  it("accepts exactly one valid group id", () => {
    const id = crypto.randomUUID();
    expect(groupFromUrl(`?gc-group=${id.toUpperCase()}`)).toBe(id);
    expect(groupFromUrl(`?gc-group=${id}&gc-group=${crypto.randomUUID()}`)).toBeNull();
    expect(groupFromUrl("?gc-group=../../x")).toBeNull();
    expect(groupUrl(`https://x.test/?a=1&gc-group=${id}`, null)).toBe("https://x.test/?a=1");
  });
  it("maps a removed membership, another account and a lost connection to what the person sees", () => {
    const base = { pushed: 0, duplicates: 0, conflicts: 0, rejected: 0, pulled: 0 };
    expect(classifySync(base)).toBe("ok");
    expect(classifySync({ ...base, error: "pull HTTP 404" })).toBe("removed");
    expect(classifySync({ ...base, error: "push HTTP 409" })).toBe("account");
    expect(classifySync({ ...base, error: "pull HTTP 401" })).toBe("account");
    expect(classifySync({ ...base, error: "TypeError: Failed to fetch" })).toBe("offline");
    expect(classifySync({ ...base, error: "push HTTP 500" })).toBe("failed");
    expect(classifySync({ ...base, error: "push HTTP 412" })).toBe("generation");
  });
  it("keeps a fresh deletion, and what is queued after it, back at the sync boundary for every caller", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), ws = crypto.randomUUID();
    try {
      await adoptGeneration(db, ws, "1");
      const now = Date.now(), { pushed, deps } = server();
      const op = (type: "delete" | "patch", age: number, at: number) => ({ opId: crypto.randomUUID(), workspaceId: ws, createdAt: new Date(now - age + at).toISOString(), attempts: 0,
        op: { type, opId: crypto.randomUUID(), itemId: crypto.randomUUID(), baseVersion: 1, clientTime: time, ...(type === "patch" ? { fields: { title: "x" } } : {}) } });
      await db.outbox.bulkAdd([op("delete", DELETE_HOLD_MS + 5000, 0), op("delete", 1000, 1), op("patch", 1000, 2)] as never);
      for (const e of await db.outbox.toArray()) e.op.opId = e.opId, await db.outbox.put(e);
      const report = await syncOnce(db, ws, deps);
      expect(pushed.map(o => o.type)).toEqual(["delete"]);
      expect(report.held).toBe(2);
      expect((await db.outbox.toArray()).every(e => e.attempts === 0)).toBe(true);
      // flushShares (sending from Mitt kart) goes through the same boundary.
      await flushShares(account, [member(ws)], deps);
      expect(pushed).toHaveLength(1);
    } finally { await db.delete(); }
  });
  it("holds a fresh deletion back for the Undo window", async () => {
    const account = "acc-" + crypto.randomUUID(), db = createAccountDatabase(account), ws = crypto.randomUUID();
    try {
      const now = Date.now();
      await db.outbox.add({ opId: crypto.randomUUID(), workspaceId: ws, createdAt: new Date(now - 1000).toISOString(), attempts: 0,
        op: { type: "delete", opId: crypto.randomUUID(), itemId: crypto.randomUUID(), baseVersion: 1, clientTime: time } } as never);
      expect(await deleteHold(db, ws, now)).toBe(DELETE_HOLD_MS - 1000);
      expect(await deleteHold(db, ws, now + DELETE_HOLD_MS)).toBe(0);
    } finally { await db.delete(); }
  });
});
