// The only module that writes records. Each change goes through Green Core's own write path
// (repo.ts) and writes the placement in the same transaction, so the two can never disagree.
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { createItem, patchItem, deleteItem, restoreDeletedItem, liveItems, type ItemPatch } from "gc-web/repo.ts";
import type { LocalItem } from "gc-web/local-db.ts";
import { validFraction } from "vw-core";
import type { VwDB, Placement } from "./db.ts";

const ACTOR = "local-user";
const W = PERSONAL_WORKSPACE_ID;
export type Spot = { uiMapId: number; x: number | null; y: number | null };

export const writeTables = (db: VwDB) => [db.items, db.outbox, db.meta, db.vwPlacements];

export function checkSpot(s: Spot): void {
  if (!Number.isInteger(s.uiMapId) || s.uiMapId < 1) throw new Error("Unknown map");
  const none = s.x === null && s.y === null;
  if (!none && !(validFraction(s.x) && validFraction(s.y))) throw new Error("The spot must be on the map");
}

export async function addRecord(db: VwDB, kind: "note" | "task", title: string, spot: Spot,
  opts: { text?: string; origin?: Placement["origin"]; externalId?: string } = {}): Promise<LocalItem> {
  checkSpot(spot);
  return db.transaction("rw", writeTables(db), async () => {
    const created = await createItem(db, W, ACTOR, kind, null);          // geometry is always null: not a place on Earth
    const item = await patchItem(db, created.id, ACTOR, { title: title.slice(0, 200), note: (opts.text ?? "").slice(0, 20000) });
    await db.vwPlacements.add({ itemId: item.id, flavor: "forever", uiMapId: spot.uiMapId, x: spot.x, y: spot.y,
      origin: opts.origin ?? "workspace", ...(opts.externalId ? { externalId: opts.externalId } : {}) });
    return item;
  });
}

/** Edit text, status or planning fields. Notes that came from the game are edited in the game, not here. */
export async function editRecord(db: VwDB, id: string, patch: Omit<ItemPatch, "geometry" | "locationLabel" | "relatedItemId" | "kind">): Promise<LocalItem> {
  return db.transaction("rw", writeTables(db), async () => {
    const p = await db.vwPlacements.get(id);
    if (!p) throw new Error("Not a workspace record");
    if (p.origin === "handynotes" && ("title" in patch || "note" in patch)) throw new Error("Edit this note in the game; it comes from HandyNotes");
    return patchItem(db, id, ACTOR, patch as ItemPatch);
  });
}

export async function moveRecord(db: VwDB, id: string, spot: Spot): Promise<void> {
  checkSpot(spot);
  await db.transaction("rw", writeTables(db), async () => {
    const p = await db.vwPlacements.get(id);
    if (!p || p.origin !== "workspace") throw new Error("Only workspace records can be moved here");
    await db.vwPlacements.update(id, { uiMapId: spot.uiMapId, x: spot.x, y: spot.y });
  });
}

/** Delete keeps the placement, so Undo brings the record back exactly where it was. */
export const removeRecord = (db: VwDB, id: string) => deleteItem(db, id, ACTOR);
export const undoRemove = (db: VwDB, id: string) => restoreDeletedItem(db, id);

export async function recordsOnMap(db: VwDB, uiMapId: number): Promise<{ item: LocalItem; placement: Placement }[]> {
  const placements = new Map((await db.vwPlacements.where("[flavor+uiMapId]").equals(["forever", uiMapId]).toArray()).map(p => [p.itemId, p]));
  return (await liveItems(db, W)).filter(i => placements.has(i.id)).map(item => ({ item, placement: placements.get(item.id)! }));
}
