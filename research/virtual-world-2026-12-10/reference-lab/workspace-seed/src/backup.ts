// One backup file = Green Core's own personal archive (validated by Green Core) + the game placements.
// Map images are not included (they are large and can be exported again); their sizes are listed.
import { exportPersonalArchive, restorePersonalArchive } from "gc-web/workspace-archive.ts";
import { validFraction } from "vw-core";
import type { VwDB, Placement } from "./db.ts";

export const BACKUP_FORMAT = "green-core-vw/forever-backup@1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function makeBackup(db: VwDB, now = new Date().toISOString()): Promise<string> {
  const images = (await db.vwImages.toArray()).map(({ uiMapId, width, height, source }) => ({ uiMapId, width, height, source }));
  return JSON.stringify({ format: BACKUP_FORMAT, flavor: "forever", createdAt: now,
    greenCoreArchive: await exportPersonalArchive(db), placements: await db.vwPlacements.toArray(), images });
}

function validPlacement(p: any): p is Placement {
  const spot = (p.x === null && p.y === null) || (validFraction(p.x) && validFraction(p.y));
  return p && typeof p.itemId === "string" && UUID.test(p.itemId) && p.flavor === "forever" && Number.isInteger(p.uiMapId) && p.uiMapId > 0 && spot &&
    (p.origin === "workspace" || p.origin === "handynotes") && (p.externalId === undefined || typeof p.externalId === "string") &&
    (p.missingSince === undefined || typeof p.missingSince === "string");
}

/** Restores into an empty workspace only. Everything or nothing. */
export async function restoreBackup(db: VwDB, text: string): Promise<void> {
  const doc = JSON.parse(text);
  if (doc?.format !== BACKUP_FORMAT || doc.flavor !== "forever") throw new Error("This is not a Forever workspace backup");
  if (typeof doc.greenCoreArchive !== "string" || !Array.isArray(doc.placements) || !doc.placements.every(validPlacement))
    throw new Error("The backup is damaged");
  await db.transaction("rw", db.tables, async () => {
    if (await db.vwPlacements.count()) throw new Error("Restore requires an empty workspace");
    await restorePersonalArchive(db, doc.greenCoreArchive);            // Green Core checks the records and that the store is empty
    const ids = new Set((await db.items.toArray()).map(i => i.id));
    if (doc.placements.some((p: Placement) => !ids.has(p.itemId))) throw new Error("The backup is damaged");
    await db.vwPlacements.bulkAdd(doc.placements);
  });
}
