import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { PERSONAL_WORKSPACE_ID as ws } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem, movePersonalPoint, deleteItem } from "../apps/web/src/repo.ts";
import { coordinateInputValue, parsePointCoordinates } from "../apps/web/src/point-coordinates.ts";

describe("non-pointer point capture and correction", () => {
  it("parses explicit decimal degrees, rejects missing, ambiguous and out-of-range values", () => {
    expect(parsePointCoordinates("59,95", "11.05")).toEqual([11.05, 59.95]);
    expect(parsePointCoordinates("-90", "+180")).toEqual([180, -90]);
    for (const input of ["", " ", "59,9.5", "Infinity", "91", "0x10", "1e1"])
      expect(parsePointCoordinates(input, "11")).toBeNull();
    expect(parsePointCoordinates("59", "-181")).toBeNull();
    expect(parsePointCoordinates(coordinateInputValue(-1e-7), coordinateInputValue(2e-8))).toEqual([2e-8, -1e-7]);
  });
  it("moves one live personal point atomically without overwriting unrelated fields", async () => {
    const db = new GreenCoreDB("point-move-" + crypto.randomUUID());
    try {
      const point = await createItem(db, ws, "local-user", "point", { type: "Point", coordinates: [11, 59] });
      await patchItem(db, point.id, "local-user", { note: "retain note" });
      const moved = await movePersonalPoint(db, point.id, [11, 59], [12, 60]);
      expect(moved).toMatchObject({ id: point.id, note: "retain note", style: point.style,
        geometry: { type: "Point", coordinates: [12, 60] } });
      const ops = await db.outbox.toArray();
      expect(ops).toHaveLength(1);
      expect(ops[0].op).toMatchObject({ type: "create", itemId: point.id, fields: { geometry: moved.geometry, note: moved.note } });
      await expect(movePersonalPoint(db, point.id, [11, 59], [13, 61])).rejects.toThrow();
      await expect(movePersonalPoint(db, point.id, [12, 60], [181, 0])).rejects.toThrow();
      expect(await db.items.get(point.id)).toEqual(moved);
      expect(await db.outbox.toArray()).toEqual(ops);
      expect(await movePersonalPoint(db, point.id, [12, 60], [12, 60])).toEqual(moved);
      expect(await db.outbox.toArray()).toEqual(ops);
      await deleteItem(db, point.id, "local-user");
      const deleted = await db.items.get(point.id), after = await db.outbox.toArray();
      await expect(movePersonalPoint(db, point.id, [12, 60], [13, 61])).rejects.toThrow();
      expect(await db.items.get(point.id)).toEqual(deleted);
      expect(await db.outbox.toArray()).toEqual(after);
    } finally { await db.delete(); }
  });
  it("refuses foreign, non-point and 3D geometry rather than dropping information", async () => {
    const db = new GreenCoreDB("point-scope-" + crypto.randomUUID());
    try {
      const foreign = await createItem(db, crypto.randomUUID(), "fixture", "point", { type: "Point", coordinates: [11, 59] });
      const line = await createItem(db, ws, "local-user", "line", { type: "LineString", coordinates: [[11, 59], [12, 60]] });
      const elevated = await createItem(db, ws, "local-user", "point", { type: "Point", coordinates: [11, 59, 15] });
      const before = { items: await db.items.toArray(), outbox: await db.outbox.toArray() };
      for (const item of [foreign, line, elevated])
        await expect(movePersonalPoint(db, item.id, [11, 59], [12, 60])).rejects.toThrow();
      expect({ items: await db.items.toArray(), outbox: await db.outbox.toArray() }).toEqual(before);
    } finally { await db.delete(); }
  });
});
