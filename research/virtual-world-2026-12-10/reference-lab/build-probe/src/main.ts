// Unmodified Green Core data layer, bundled by Vite and run in a real browser.
import { GreenCoreDB } from "gc-web/local-db.ts";
import { createItem, patchItem, liveItems } from "gc-web/repo.ts";
import { exportPersonalArchive } from "gc-web/workspace-archive.ts";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";

class VwDB extends GreenCoreDB {
  vwPlacements!: import("dexie").Table<{ itemId: string; flavor: "forever"; uiMapId: number; x: number; y: number }, string>;
  constructor() { super("gc-vw-forever-v1"); this.version(6).stores({ vwPlacements: "itemId, [flavor+uiMapId]" }); }
}
async function run() {
  const db = new VwDB();
  await db.transaction("rw", [db.items, db.outbox, db.meta, db.vwPlacements], async () => {
    const item = await createItem(db, PERSONAL_WORKSPACE_ID, "local-user", "note", null);
    await patchItem(db, item.id, "local-user", { title: "Build probe note" });
    await db.vwPlacements.put({ itemId: item.id, flavor: "forever", uiMapId: 1429, x: 0.42, y: 0.65 });
  });
  const items = await liveItems(db, PERSONAL_WORKSPACE_ID);
  const archive = JSON.parse(await exportPersonalArchive(db));
  const result = { items: items.length, placements: await db.vwPlacements.count(), archiveFormat: archive.format,
    databases: (await indexedDB.databases()).map(d => d.name) };
  document.getElementById("out")!.textContent = JSON.stringify(result);
}
run().catch(e => { document.getElementById("out")!.textContent = "ERROR " + (e?.message ?? e); });
