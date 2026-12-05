import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { newItemFields, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem, deleteItem } from "../apps/web/src/repo.ts";
import { syncOnce, listSyncRecovery } from "../apps/web/src/sync-client.ts";

const response = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
const baseUrl = "https://example.test";
const now = "2026-12-02T00:00:00Z";
function row(ws: string, seq: number) {
  return { ...newItemFields("task", null), id: crypto.randomUUID(), workspaceId: ws,
    version: 1, deleted: false, createdBy: "fixture", createdAt: now, updatedBy: "fixture", updatedAt: now, seq };
}

describe("sync response integrity", () => {
  it("retains a queued create if a rejection acknowledgement is malformed", async () => {
    const db = new GreenCoreDB("ack-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    try {
      const item = await createItem(db, ws, "fixture", "task", null);
      const [entry] = await db.outbox.toArray();
      const f = (async () => response({ results: [{ opId: entry.opId, status: "rejected" }] })) as typeof fetch;
      expect((await syncOnce(db, ws, { baseUrl, fetch: f })).error).toBe("invalid push results");
      expect(await db.outbox.count()).toBe(1);
      expect((await db.outbox.get(entry.opId))?.op).toEqual(entry.op);
      expect(await db.items.get(item.id)).toMatchObject({ version: 0, syncState: "pending" });
    } finally { await db.delete(); }
  });
  it("rejects malformed and mismatched pages before any row or cursor is committed", async () => {
    const db = new GreenCoreDB("pull-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    const first = row(ws, 1), second = row(ws, 2);
    try {
      const cases = [
        { items: [first, { ...second, title: 42 }], cursor: 2, more: false },
        { items: [first, { ...second, workspaceId: crypto.randomUUID() }], cursor: 2, more: false },
        { items: [first, { ...second, version: 0 }], cursor: 2, more: false },
        { items: [first, { ...second, seq: 1 }], cursor: 1, more: false },
        { items: [first, { ...first, seq: 2, version: 2, title: "duplicate row" }], cursor: 2, more: false },
        { items: [first], cursor: 9, more: false },
        { items: [first], cursor: 1, more: "false" },
        { items: [], cursor: 0, more: true },
      ];
      for (const page of cases) {
        const f = (async () => response(page)) as typeof fetch;
        const report = await syncOnce(db, ws, { baseUrl, fetch: f });
        expect(report.error).toBeTruthy();
        expect(report.pulled).toBe(0);
        expect(await db.items.count()).toBe(0);
        expect(await db.meta.get("cursor:" + ws)).toBeUndefined();
      }
      const f = (async () => response({ items: [first, second], cursor: 2, more: false })) as typeof fetch;
      expect(await syncOnce(db, ws, { baseUrl, fetch: f })).toMatchObject({ pulled: 2 });
      expect(await db.items.count()).toBe(2);
      expect((await db.meta.get("cursor:" + ws))?.value).toBe(2);
    } finally { await db.delete(); }
  });
  it("rejects a corrupt durable cursor before marking queued attempts or resolving credentials", async () => {
    const db = new GreenCoreDB("invalid-cursor-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    try {
      const item = await createItem(db, ws, "fixture", "task", null);
      const before = await db.outbox.toArray();
      const fetch = vi.fn(async () => { throw new Error("unexpected network"); });
      const headers = vi.fn(() => ({ authorization: "synthetic" }));
      for (const value of [null, undefined, "7", -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN]) {
        await db.meta.put({ key: `cursor:${ws}`, value });
        const report = await syncOnce(db, ws, { baseUrl, fetch: fetch as typeof globalThis.fetch, headers });
        expect(report).toMatchObject({ error: "invalid stored cursor", pushed: 0, pulled: 0 });
        expect(await db.outbox.toArray()).toEqual(before);
        expect(await db.items.get(item.id)).toEqual(item);
        expect(await db.meta.get(`cursor:${ws}`)).toEqual({ key: `cursor:${ws}`, value });
      }
      expect(fetch).not.toHaveBeenCalled();
      expect(headers).not.toHaveBeenCalled();
    } finally { await db.delete(); }
  });
});

describe("terminal sync outcome recovery", () => {
  it("retains submitted intent across server pull and database reopen, without replay", async () => {
    const name = "terminal-" + crypto.randomUUID(), db = new GreenCoreDB(name), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    const other = crypto.randomUUID();
    let reopened: GreenCoreDB | undefined;
    try {
      const original = await createItem(db, ws, "fixture", "task", null);
      await db.outbox.clear();
      await db.items.update(original.id, { version: 1, syncState: "synced" });
      await patchItem(db, original.id, "fixture", { note: "local exercise draft" });
      const [pending] = await db.outbox.toArray();
      const rejection = { opId: pending.opId, status: "rejected", reason: "role cannot write" };
      const server = { ...row(ws, 2), id: original.id, version: 2, note: "server exercise state" };
      const f = (async (url: RequestInfo | URL) => String(url).includes("/push") ? response({ results: [rejection] }) :
        response({ items: [server], cursor: 2, more: false })) as typeof fetch;
      expect(await syncOnce(db, ws, { baseUrl, fetch: f })).toMatchObject({ rejected: 1, pulled: 1 });
      expect(await db.outbox.count()).toBe(0);
      expect(await db.items.get(original.id)).toMatchObject({ note: "server exercise state", syncState: "conflict" });
      db.close();
      reopened = new GreenCoreDB(name);
      expect(await listSyncRecovery(reopened, ws)).toMatchObject([{ opId: pending.opId, workspaceId: ws, op: pending.op, result: rejection }]);
      expect(await listSyncRecovery(reopened, other)).toEqual([]);
      const noReplay = (async (url: RequestInfo | URL) => {
        expect(String(url)).not.toContain("/push");
        return response({ items: [], cursor: 2, more: false });
      }) as typeof fetch;
      expect((await syncOnce(reopened, ws, { baseUrl, fetch: noReplay })).error).toBeUndefined();
      expect(await reopened.recovery.count()).toBe(1);
    } finally { reopened?.close(); await db.delete(); }
  });

  it("rolls back recovery and acknowledgement if queue removal fails", async () => {
    const db = new GreenCoreDB("terminal-rollback-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    try {
      const item = await createItem(db, ws, "fixture", "task", null);
      const [pending] = await db.outbox.toArray();
      const rejection = { opId: pending.opId, status: "rejected", reason: "role cannot write" };
      const f = (async () => response({ results: [rejection] })) as typeof fetch;
      const failure = vi.spyOn(db.outbox, "delete").mockRejectedValueOnce(new Error("synthetic acknowledgement failure"));
      try {
        const report = await syncOnce(db, ws, { baseUrl, fetch: f });
        expect(report.error).toContain("synthetic acknowledgement failure");
        expect(report.rejected).toBe(0);
      } finally { failure.mockRestore(); }
      expect(await db.recovery.count()).toBe(0);
      expect(await db.outbox.count()).toBe(1);
      expect(await db.items.get(item.id)).toMatchObject({ syncState: "pending" });
      const retry = (async (url: RequestInfo | URL) => String(url).includes("/push") ? response({ results: [rejection] }) :
        response({ items: [], cursor: 0, more: false })) as typeof fetch;
      expect(await syncOnce(db, ws, { baseUrl, fetch: retry })).toMatchObject({ rejected: 1, pulled: 0 });
      expect(await db.recovery.count()).toBe(1);
      expect(await db.outbox.count()).toBe(0);
    } finally { await db.delete(); }
  });
});

describe("durable outbox order", () => {
  it("preserves creation and deletion order when the clock moves backwards", async () => {
    const db = new GreenCoreDB("queue-clock-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    try {
      const item = await createItem(db, ws, "fixture", "task", null);
      const [create] = await db.outbox.toArray();
      const future = "2099-01-01T00:00:00.000Z";
      await db.outbox.put({ ...create, createdAt: future });
      await deleteItem(db, item.id, "fixture");
      const entries = await db.outbox.where("workspaceId").equals(ws).sortBy("createdAt");
      expect(entries.map(e => e.op.type)).toEqual(["create", "delete"]);
      expect(entries[1].createdAt).toBe("2099-01-01T00:00:00.001Z");
      expect(entries[1].op.clientTime < future).toBe(true);
    } finally { await db.delete(); }
  });

  it("sends a legacy tied create before its tombstone, irrespective of UUID order", async () => {
    const db = new GreenCoreDB("queue-tie-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    try {
      const item = await createItem(db, ws, "fixture", "task", null);
      await deleteItem(db, item.id, "fixture");
      const entries = await db.outbox.toArray();
      const createdAt = "2026-12-02T00:00:00.000Z";
      await db.transaction("rw", db.outbox, async () => {
        await db.outbox.clear();
        for (const e of entries) {
          const opId = e.op.type === "create" ? "ffffffff-ffff-4fff-8fff-ffffffffffff" : "00000000-0000-4000-8000-000000000002";
          await db.outbox.add({ ...e, opId, createdAt, op: { ...e.op, opId } });
        }
      });
      const f = (async (url: RequestInfo | URL, init?: RequestInit) => {
        if (!String(url).includes("/push")) return response({ items: [], cursor: 0, more: false });
        const { ops } = JSON.parse(String(init?.body));
        expect(ops.map((op: { type: string }) => op.type)).toEqual(["create", "delete"]);
        return response({ results: ops.map((op: { opId: string }, i: number) => ({ opId: op.opId, status: "applied", version: i + 1, seq: i + 1 })) });
      }) as typeof fetch;
      expect(await syncOnce(db, ws, { baseUrl, fetch: f })).toMatchObject({ pushed: 2 });
      expect(await db.outbox.count()).toBe(0);
      expect(await db.items.get(item.id)).toMatchObject({ deleted: true, version: 2 });
    } finally { await db.delete(); }
  });
});

describe("private boundary and terminal rehydration", () => {
  it("does not transmit or mark local-only personal operations attempted", async () => {
    const db = new GreenCoreDB("private-boundary-" + crypto.randomUUID());
    try {
      await createItem(db, PERSONAL_WORKSPACE_ID, "local-user", "task", null);
      const prior = await db.outbox.toArray();
      const fetch = vi.fn(async () => { throw new Error("unexpected network"); });
      const headers = vi.fn(() => ({ authorization: "synthetic" }));
      expect((await syncOnce(db, PERSONAL_WORKSPACE_ID, { baseUrl, fetch: fetch as typeof globalThis.fetch, headers })).error).toBe("personal workspace is local only");
      expect(fetch).not.toHaveBeenCalled();
      expect(headers).not.toHaveBeenCalled();
      expect(await db.outbox.toArray()).toEqual(prior);
      expect(await db.meta.count()).toBe(0);
    } finally { await db.delete(); }
  });

  it("revisits unchanged authoritative state after a rejected edit and interrupted pull", async () => {
    const db = new GreenCoreDB("terminal-rehydrate-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    try {
      const server = { ...row(ws, 12), note: "authoritative" };
      const pull = (async () => response({ items: [server], cursor: 12, more: false })) as typeof fetch;
      expect((await syncOnce(db, ws, { baseUrl, fetch: pull })).pulled).toBe(1);
      await patchItem(db, server.id, "fixture", { note: "rejected local intention" });
      const [op] = await db.outbox.toArray();
      const rejected = (async (url: RequestInfo | URL) => {
        if (String(url).includes("/push")) return response({ results: [{ opId: op.opId, status: "rejected", reason: "role cannot write" }] });
        throw new Error("interrupted pull");
      }) as typeof fetch;
      expect(await syncOnce(db, ws, { baseUrl, fetch: rejected })).toMatchObject({ rejected: 1, error: "interrupted pull" });
      expect((await db.meta.get("cursor:" + ws))?.value).toBe(0);
      expect(await listSyncRecovery(db, ws)).toMatchObject([{ op: { fields: { note: "rejected local intention" } } }]);
      const retry = (async (url: RequestInfo | URL) => {
        expect(String(url)).toContain("since=0");
        return response({ items: [server], cursor: 12, more: false });
      }) as typeof fetch;
      expect(await syncOnce(db, ws, { baseUrl, fetch: retry })).toMatchObject({ pulled: 1 });
      expect(await db.items.get(server.id)).toMatchObject({ note: "authoritative", syncState: "conflict" });
      expect(await db.outbox.count()).toBe(0);
      expect(await listSyncRecovery(db, ws)).toHaveLength(1);
    } finally { await db.delete(); }
  });
});

it("requests uncached shared push and pull responses", async () => {
  const db = new GreenCoreDB("http-cache-" + crypto.randomUUID()), ws = crypto.randomUUID();
  await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
  try {
    await createItem(db, ws, "fixture", "task", null);
    const [entry] = await db.outbox.toArray();
    const seen: string[] = [];
    const f = (async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.cache).toBe("no-store");
      if (String(url).includes("/push")) {
        seen.push("push");
        return response({ results: [{ opId: entry.opId, status: "applied", version: 1, seq: 1 }] });
      }
      seen.push("pull");
      return response({ items: [], cursor: 0, more: false });
    }) as typeof fetch;
    expect(await syncOnce(db, ws, { baseUrl, fetch: f })).toMatchObject({ pushed: 1 });
    expect(seen).toEqual(["push", "pull"]);
  } finally { await db.delete(); }
});
