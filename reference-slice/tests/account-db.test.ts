import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import Dexie from "dexie";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createAccountDatabase, eraseAccountDatabase } from "../apps/web/src/account-db.ts";
import { createItem, liveItems } from "../apps/web/src/repo.ts";

describe("account-scoped shared IndexedDB cache", () => {
  it("rejects missing identifiers and email addresses without selecting personal storage", async () => {
    for (const invalid of ["", " ", "anna@example.test", "../green-core"]) {
      expect(() => createAccountDatabase(invalid)).toThrow("Invalid account identifier");
      await expect(eraseAccountDatabase(invalid)).rejects.toThrow("Invalid account identifier");
    }
  });

  it("keeps the same workspace isolated and erases every account table without touching personal or another account", async () => {
    const aId = "synthetic-a-" + crypto.randomUUID();
    const bId = "synthetic-b-" + crypto.randomUUID();
    const ws = crypto.randomUUID();
    const a = createAccountDatabase(aId);
    const b = createAccountDatabase(bId);
    const personal = new GreenCoreDB();
    try {
      const itemA = await createItem(a, ws, aId, "note", null);
      const itemB = await createItem(b, ws, bId, "note", null);
      const privateItem = await createItem(personal, PERSONAL_WORKSPACE_ID, "local-user", "note", null);
      const queued = (await a.outbox.toArray())[0];
      expect(queued).toBeDefined();
      await a.recovery.add({
        opId: queued.opId, workspaceId: ws, op: queued.op,
        result: { opId: queued.opId, status: "rejected", reason: "synthetic denial" },
        recordedAt: new Date().toISOString(),
      });
      await a.meta.put({ key: "cursor:" + ws, value: 7 });
      await b.meta.put({ key: "cursor:" + ws, value: 2 });
      expect((await liveItems(a, ws)).map(i => i.id)).toEqual([itemA.id]);
      expect((await liveItems(b, ws)).map(i => i.id)).toEqual([itemB.id]);
      expect(await b.recovery.count()).toBe(0);
      expect(await b.meta.get("cursor:" + ws)).toMatchObject({ value: 2 });
      expect(await personal.items.get(itemA.id)).toBeUndefined();
      a.close();
      await eraseAccountDatabase(aId);
      expect(await Dexie.exists(a.name)).toBe(false);
      const reopened = createAccountDatabase(aId);
      try {
        expect(await reopened.items.count()).toBe(0);
        expect(await reopened.outbox.count()).toBe(0);
        expect(await reopened.meta.count()).toBe(0);
        expect(await reopened.recovery.count()).toBe(0);
      } finally { reopened.close(); }
      expect((await liveItems(b, ws)).map(i => i.id)).toEqual([itemB.id]);
      expect(await b.outbox.count()).toBe(1);
      expect(await b.meta.get("cursor:" + ws)).toMatchObject({ value: 2 });
      expect(await personal.items.get(privateItem.id)).toBeDefined();
    } finally {
      a.close();
      b.close();
      personal.close();
      await eraseAccountDatabase(aId);
      await eraseAccountDatabase(bId);
      await Dexie.delete(personal.name);
    }
  });
});
