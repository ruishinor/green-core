import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { syncOnce } from "../apps/web/src/sync-client.ts";
const response = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
describe("sync overlap guards", () => {
  it("refuses an overlapping call for the same database/workspace without invoking its credentials", async () => {
    const name = "overlap-" + crypto.randomUUID(), db = new GreenCoreDB(name), other = new GreenCoreDB(name);
    await db.meta.put({ key: "membership:workspace", value: "1" });
    let release!: () => void, entered!: () => void;
    const gate = new Promise<void>(r => { release = r; }), started = new Promise<void>(r => { entered = r; });
    let secondCalls = 0;
    const firstFetch = (async () => { entered(); await gate; return response({ items: [], cursor: 0, more: false }); }) as typeof fetch;
    const secondFetch = (async () => { secondCalls++; return response({ items: [], cursor: 0, more: false }); }) as typeof fetch;
    try {
      const first = syncOnce(db, "workspace", { baseUrl: "https://example.test", fetch: firstFetch });
      await started;
      expect((await syncOnce(other, "workspace", { baseUrl: "https://example.test", fetch: secondFetch })).error).toBe("sync already in progress");
      expect(secondCalls).toBe(0);
      release(); expect((await first).error).toBeUndefined();
      expect((await syncOnce(other, "workspace", { baseUrl: "https://example.test", fetch: secondFetch })).error).toBeUndefined();
      expect(secondCalls).toBe(1);
    } finally { release(); other.close(); await db.delete(); }
  });
  it("does not regress a cursor advanced by another context while a pull was in flight", async () => {
    const db = new GreenCoreDB("cursor-overlap-" + crypto.randomUUID());
    await db.meta.put({ key: "membership:workspace", value: "1" });
    const requests: string[] = [];
    const f = (async (url: RequestInfo | URL) => {
      requests.push(String(url));
      if (requests.length === 1) {
        await db.meta.put({ key: "cursor:workspace", value: 7 });
        return response({ items: [], cursor: 0, more: false });
      }
      return response({ items: [], cursor: 7, more: false });
    }) as typeof fetch;
    try {
      expect((await syncOnce(db, "workspace", { baseUrl: "https://example.test", fetch: f })).error).toBeUndefined();
      expect(requests.map(x => new URL(x).searchParams.get("since"))).toEqual(["0", "7"]);
      expect((await db.meta.get("cursor:workspace"))?.value).toBe(7);
    } finally { await db.delete(); }
  });
});

import { pushBatch, PUSH_BATCH_MAX_OPS } from "../apps/web/src/sync-client.ts";
describe("push batch bounds (GC-ADR-003)", () => {
  const entry = (n: number, size: number) => ({ id: n, op: { note: "x".repeat(size) } });
  it("keeps queue order, caps count and encoded size, and always sends the first entry", () => {
    const many = Array.from({ length: 450 }, (_, i) => entry(i, 10));
    expect(pushBatch(many).map(e => e.id)).toEqual(many.slice(0, PUSH_BATCH_MAX_OPS).map(e => e.id));
    const large = Array.from({ length: 10 }, (_, i) => entry(i, 400_000));
    expect(pushBatch(large).map(e => e.id)).toEqual([0, 1, 2, 3, 4]);
    expect(pushBatch([entry(0, 5_000_000), entry(1, 1)]).map(e => e.id)).toEqual([0]);
    // Multi-byte text counts in bytes, not characters.
    expect(pushBatch([entry(0, 10), { id: 1, op: { note: "ø".repeat(60) } }], 200, 100).map(e => e.id)).toEqual([0]);
  });
});
describe("push batch byte counting", () => {
  it("counts encoded UTF-8 bytes exactly, including astral characters", () => {
    for (const note of ["abc", "æøå", "€", "🗺️ kart", "\u0000", "x\ud800y"]) {
      const bytes = new TextEncoder().encode(JSON.stringify({ note })).length + 1;
      expect(pushBatch([{ op: { note } }, { op: {} }], 200, bytes).length).toBe(1);
      expect(pushBatch([{ op: { note } }, { op: {} }], 200, bytes + 3).length).toBe(2);
    }
  });
});
