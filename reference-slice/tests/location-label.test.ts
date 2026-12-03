import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem } from "../apps/web/src/repo.ts";
import { exportPersonalArchive, restorePersonalArchive, PERSONAL_LOCATION_ARCHIVE_FORMAT } from "../apps/web/src/workspace-archive.ts";

const WS = PERSONAL_WORKSPACE_ID, ACTOR = "local-user";
const fresh = () => new GreenCoreDB("loc-" + crypto.randomUUID());

describe("location label (WP-D2)", () => {
  it("needs a map position and is cleared when the point moves elsewhere", async () => {
    const db = fresh();
    try {
      const note = await createItem(db, WS, ACTOR, "note", null);
      await expect(patchItem(db, note.id, ACTOR, { locationLabel: "Storgata 1" })).rejects.toThrow(/map item/);
      const point = await createItem(db, WS, ACTOR, "point", { type: "Point", coordinates: [11, 60] });
      expect((await patchItem(db, point.id, ACTOR, { locationLabel: "Storgata 1" })).locationLabel).toBe("Storgata 1");
      expect((await patchItem(db, point.id, ACTOR, { geometry: { type: "Point", coordinates: [11, 60] } })).locationLabel).toBe("Storgata 1");
      expect((await patchItem(db, point.id, ACTOR, { geometry: { type: "Point", coordinates: [11.2, 60.1] } })).locationLabel).toBeNull();
      const area = await createItem(db, WS, ACTOR, "area", { type: "Polygon", coordinates: [[[10, 59], [10.1, 59], [10.1, 59.1], [10, 59]]] });
      await patchItem(db, area.id, ACTOR, { locationLabel: "Langs elva" });
      expect((await patchItem(db, area.id, ACTOR, { geometry: { type: "Polygon", coordinates: [[[10, 59], [10.2, 59], [10.1, 59.1], [10, 59]]] } })).locationLabel).toBe("Langs elva");
    } finally { await db.delete(); }
  });
  it("travels in archive @9 and older formats refuse it", async () => {
    const db = fresh(), target = fresh();
    try {
      const point = await createItem(db, WS, ACTOR, "point", { type: "Point", coordinates: [11, 60] });
      await patchItem(db, point.id, ACTOR, { locationLabel: "Nær Storgata 1" });
      const text = await exportPersonalArchive(db);
      expect(JSON.parse(text).format).toBe(PERSONAL_LOCATION_ARCHIVE_FORMAT);
      await restorePersonalArchive(target, text);
      expect((await target.items.get(point.id))?.locationLabel).toBe("Nær Storgata 1");
      await expect(restorePersonalArchive(fresh(), JSON.stringify({ ...JSON.parse(text), format: "green-core/personal-local@8" }))).rejects.toThrow();
    } finally { await db.delete(); await target.delete(); }
  });
});
