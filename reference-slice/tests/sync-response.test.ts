import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { newItemFields } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem } from "../apps/web/src/repo.ts";
import { syncOnce } from "../apps/web/src/sync-client.ts";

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
    const first = row(ws, 1), second = row(ws, 2);
    try {
      const cases = [
        { items: [first, { ...second, title: 42 }], cursor: 2, more: false },
        { items: [first, { ...second, workspaceId: crypto.randomUUID() }], cursor: 2, more: false },
        { items: [first, { ...second, version: 0 }], cursor: 2, more: false },
        { items: [first, { ...second, seq: 1 }], cursor: 1, more: false },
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
});
