import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { newItemFields, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { patchItem } from "../apps/web/src/repo.ts";
import { syncOnce } from "../apps/web/src/sync-client.ts";
import { readRecoveryReview } from "../apps/web/src/recovery-review.ts";

const response = (data: unknown) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
const baseUrl = "https://example.test";
const now = "2026-12-02T00:00:00Z";
describe("shared recovery review", () => {
  it("does not show an optimistic rejected edit as an authoritative value after interrupted pull", async () => {
    const db = new GreenCoreDB("recovery-review-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    const row = { ...newItemFields("note", null), id: crypto.randomUUID(), workspaceId: ws,
      version: 1, deleted: false, createdBy: "fixture", createdAt: now, updatedBy: "fixture", updatedAt: now,
      note: "last server note", seq: 5 };
    try {
      const pull = (async () => response({ items: [row], cursor: 5, more: false })) as typeof fetch;
      expect((await syncOnce(db, ws, { baseUrl, fetch: pull })).pulled).toBe(1);
      await patchItem(db, row.id, "fixture", { note: "optimistic edit" });
      const [entry] = await db.outbox.toArray();
      const conflict = { opId: entry.opId, status: "conflict", conflictId: crypto.randomUUID(), conflictingFields: ["note"], serverVersion: 2 };
      const failed = (async (url: RequestInfo | URL) => {
        if (String(url).includes("/push")) return response({ results: [conflict] });
        throw new Error("interrupted");
      }) as typeof fetch;
      expect(await syncOnce(db, ws, { baseUrl, fetch: failed })).toMatchObject({ conflicts: 1, error: "interrupted" });
      expect(await readRecoveryReview(db, ws)).toEqual([expect.objectContaining({
        entry: expect.objectContaining({ op: entry.op, result: conflict }), pendingChanges: false, lastPulled: null,
      })]);
      const newer = { ...row, seq: 6, version: 2, note: "another actor's server note" };
      const retry = (async () => response({ items: [newer], cursor: 6, more: false })) as typeof fetch;
      expect((await syncOnce(db, ws, { baseUrl, fetch: retry })).pulled).toBe(1);
      expect(await readRecoveryReview(db, ws)).toEqual([expect.objectContaining({
        entry: expect.objectContaining({ op: entry.op, result: conflict }),
        lastPulled: { version: 2, deleted: false, fields: expect.objectContaining({ note: newer.note }) },
      })]);
      expect(await readRecoveryReview(db, crypto.randomUUID())).toEqual([]);
      expect(await readRecoveryReview(db, PERSONAL_WORKSPACE_ID)).toEqual([]);
      expect(await db.recovery.count()).toBe(1);
      expect(await db.outbox.count()).toBe(0);
      await patchItem(db, row.id, "fixture", { note: "another local change" });
      expect(await readRecoveryReview(db, ws)).toEqual([expect.objectContaining({ pendingChanges: true, lastPulled: null })]);
      expect(await db.recovery.count()).toBe(1);
    } finally { await db.delete(); }
  });
  it("does not infer authority for an old unmarked recovery row", async () => {
    const db = new GreenCoreDB("legacy-review-" + crypto.randomUUID()), ws = crypto.randomUUID();
    await db.meta.put({ key: "membership:" + ws, value: "1" }); // GC-PROD-02: a group copy names its membership
    try {
      const id = crypto.randomUUID(), opId = crypto.randomUUID();
      await db.items.add({ ...newItemFields("note", null), id, workspaceId: ws, version: 2, observedVersion: 2,
        deleted: false, createdBy: "fixture", createdAt: now, updatedBy: "fixture", updatedAt: now,
        syncState: "conflict", note: "unknown whether optimistic or pulled" });
      await db.recovery.add({ opId, workspaceId: ws, recordedAt: now,
        op: { type: "patch", opId, itemId: id, baseVersion: 1, fields: { note: "proposal" }, clientTime: now },
        result: { opId, status: "rejected", reason: "role cannot write" } });
      expect(await readRecoveryReview(db, ws)).toEqual([expect.objectContaining({ lastPulled: null, pendingChanges: false })]);
    } finally { await db.delete(); }
  });
});
