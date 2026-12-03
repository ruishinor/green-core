import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, liveItems, moveInOrder } from "../apps/web/src/repo.ts";

const WS = PERSONAL_WORKSPACE_ID, ACTOR = "local-user";

describe("manual order (WP-C3)", () => {
  it("the first move keys every task in its current order, then moves one; later moves patch only the moved task", async () => {
    const db = new GreenCoreDB("order-" + crypto.randomUUID());
    try {
      const a = await createItem(db, WS, ACTOR, "task", null), b = await createItem(db, WS, ACTOR, "task", null), c = await createItem(db, WS, ACTOR, "task", null);
      const order = (await liveItems(db, WS)).map(i => i.id);
      expect(order).toEqual([a.id, b.id, c.id]);
      const first = await moveInOrder(db, ACTOR, order, c.id, 0);
      expect(first).toHaveLength(3);
      expect((await liveItems(db, WS)).map(i => i.id)).toEqual([c.id, a.id, b.id]);
      await db.outbox.clear(); // as if sent
      const second = await moveInOrder(db, ACTOR, [c.id, a.id, b.id], b.id, 1);
      expect(second.map(i => i.id)).toEqual([b.id]);
      expect((await liveItems(db, WS)).map(i => i.id)).toEqual([c.id, b.id, a.id]);
      const ops = (await db.outbox.toArray()).map(o => o.op);
      expect(ops).toHaveLength(1);
      expect(ops[0]).toMatchObject({ type: "patch", itemId: b.id });
      expect(Object.keys((ops[0] as any).fields)).toEqual(["sortKey"]);
      await expect(moveInOrder(db, ACTOR, [c.id, b.id, a.id], a.id, 3)).rejects.toThrow();
    } finally { await db.delete(); }
  });
});
