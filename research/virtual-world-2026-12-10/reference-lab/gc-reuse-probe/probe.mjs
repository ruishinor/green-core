// Green Core reuse probe (research only).
// Runs UNMODIFIED Green Core write-path code (repo.ts, local-db.ts, workspace-archive.ts, io.ts)
// headlessly in Node against an in-memory IndexedDB, under an isolated database name.
// Question: which Green Core code can a virtual-world workspace really exercise, and where are the
// terrestrial assumptions? Each check prints PASS/FAIL with the observed value.
import "fake-indexeddb/auto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const gcRoot = path.resolve(process.env.GC_ROOT ?? path.join(here, "../../../.."));
const web = (f) => import(pathToFileURL(path.join(gcRoot, "reference-slice/apps/web/src", f)).href);
let rev = "unknown";
try { rev = execFileSync("git", ["-C", gcRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch {}

const { GreenCoreDB } = await web("local-db.ts");
const repo = await web("repo.ts");
const archive = await web("workspace-archive.ts");
const io = await web("io.ts");
const { PERSONAL_WORKSPACE_ID } = await import("@gc/domain");

const results = [];
async function check(id, claim, fn) {
  try { const observed = await fn(); results.push({ id, pass: true, claim, observed }); console.log(`PASS ${id} ${claim} :: ${JSON.stringify(observed)}`); }
  catch (e) { results.push({ id, pass: false, claim, error: String(e?.message ?? e) }); console.log(`FAIL ${id} ${claim} :: ${e?.message ?? e}`); }
}
const rejects = async (p) => { try { await p; } catch (e) { return String(e?.message ?? e).slice(0, 120); } throw new Error("expected rejection, but it was accepted"); };
const assert = (c, m) => { if (!c) throw new Error(m); };
const ACTOR = "local-user";
const W = PERSONAL_WORKSPACE_ID;

// The virtual workspace's own database: Green Core's schema (v1..v5) plus ONE extra table for
// virtual placements. Different database name, so the civilian "green-core" database is never opened.
class VwDB extends GreenCoreDB {
  constructor(name = "gc-vw-forever-v1") {
    super(name);
    this.version(6).stores({ vwPlacements: "itemId, [flavor+uiMapId]" });
  }
}
let db = new VwDB();

await check("B1", "Isolated database opens with Green Core schema plus placement table", async () => {
  await db.open();
  const names = (await indexedDB.databases()).map(d => d.name);
  assert(!names.includes("green-core"), "civilian database was created");
  return { databases: names, tables: db.tables.map(t => t.name) };
});

let note, task1, task2;
await check("B2", "Mapless note: createItem(kind note, geometry null) + patchItem title/note", async () => {
  note = await repo.createItem(db, W, ACTOR, "note", null);
  note = await repo.patchItem(db, note.id, ACTOR, { title: "Herb spot by the river", note: "Peacebloom x3, respawn ~5 min" });
  assert(note.geometry === null && note.title.startsWith("Herb"), "unexpected item");
  return { kind: note.kind, geometry: note.geometry, syncState: note.syncState };
});

await check("B3", "Task planning: priority, due date, prerequisite and manual order work without geometry", async () => {
  task1 = await repo.createItem(db, W, ACTOR, "task", null);
  task1 = await repo.patchItem(db, task1.id, ACTOR, { title: "Collect 10 Linen", priority: "high" });
  task2 = await repo.createItem(db, W, ACTOR, "task", null);
  task2 = await repo.patchItem(db, task2.id, ACTOR, { title: "Craft bandages", dueAt: "2026-12-12T18:00:00.000+00:00", prerequisiteTaskIds: [task1.id] });
  const order = (await repo.liveItems(db, W)).map(i => i.id);
  const moved = await repo.moveInOrder(db, ACTOR, order, task2.id, 0);
  const after = (await repo.liveItems(db, W)).map(i => i.title);
  assert(after[0] === "Craft bandages", "manual order not applied");
  return { order: after, sortKeys: moved.map(m => m.sortKey) };
});

await check("B4", "Cyclic prerequisite is refused by Green Core's task-graph check", async () =>
  rejects(repo.patchItem(db, task1.id, ACTOR, { prerequisiteTaskIds: [task2.id] })));

await check("B5", "Delete then Undo restores the record (unsent delete removed from outbox)", async () => {
  await repo.deleteItem(db, note.id, ACTOR);
  const hidden = (await repo.liveItems(db, W)).some(i => i.id === note.id);
  const restored = await repo.restoreDeletedItem(db, note.id);
  assert(!hidden && restored && !restored.deleted, "undo failed");
  return { hiddenAfterDelete: !hidden, restored: !!restored };
});

await check("B6", "GC-VW-01 still holds: location label on a geometry-less note is refused", async () =>
  rejects(repo.patchItem(db, note.id, ACTOR, { locationLabel: "Elwynn Forest" })));

await check("B7", "Task link to a place requires geometry: linking a task to a geometry-less note is refused", async () =>
  rejects(repo.patchItem(db, task1.id, ACTOR, { relatedItemId: note.id })));

await check("B8", "HAZARD: virtual coordinates are silently accepted as WGS84 longitude/latitude", async () => {
  const fraction = await repo.createItem(db, W, ACTOR, "point", { type: "Point", coordinates: [0.42, 0.65] });
  const percent = await repo.createItem(db, W, ACTOR, "point", { type: "Point", coordinates: [42, 65] });
  const pixels = await rejects(repo.createItem(db, W, ACTOR, "point", { type: "Point", coordinates: [420.84, 434.2] }));
  await repo.deleteItem(db, fraction.id, ACTOR); await repo.deleteItem(db, percent.id, ACTOR);
  return { "0.42,0.65 (fractions)": "accepted -> would be Gulf of Guinea", "42,65 (percent)": "accepted -> would be northern Russia", "420.84,434.2 (pixels)": "rejected: " + pixels.slice(0, 40) };
});

await check("B9", "Item and virtual placement commit atomically in one outer transaction", async () => {
  const tables = [db.items, db.outbox, db.meta, db.vwPlacements];
  const placed = await db.transaction("rw", tables, async () => {
    const item = await repo.createItem(db, W, ACTOR, "note", null);
    await repo.patchItem(db, item.id, ACTOR, { title: "Calibration NW (10,10)" });
    await db.vwPlacements.put({ itemId: item.id, flavor: "forever", uiMapId: 1429, x: 0.1, y: 0.1, source: "test" });
    return item.id;
  });
  let ghost;
  await rejects(db.transaction("rw", tables, async () => {
    const item = await repo.createItem(db, W, ACTOR, "note", null); ghost = item.id;
    await db.vwPlacements.put({ itemId: item.id, flavor: "forever", uiMapId: 1429, x: 2, y: 0.5, source: "test" });
    throw new Error("simulated validation failure after both writes");
  }));
  const ghostItem = await db.items.get(ghost), ghostPlacement = await db.vwPlacements.get(ghost);
  assert(!ghostItem && !ghostPlacement, "partial write survived");
  assert(await db.vwPlacements.get(placed), "committed placement missing");
  return { committed: true, rolledBackItem: !ghostItem, rolledBackPlacement: !ghostPlacement };
});

await check("B10", "Records survive closing and reopening the database (reload analogue)", async () => {
  db.close(); db = new VwDB(); await db.open();
  const items = await repo.liveItems(db, W), placements = await db.vwPlacements.count();
  assert(items.length === 4 && placements === 1, `got ${items.length} items, ${placements} placements`);
  return { liveItems: items.length, placements };
});

let archived;
await check("B11", "Green Core personal archive exports and restores the isolated database", async () => {
  archived = await archive.exportPersonalArchive(db);
  const fresh = new VwDB("gc-vw-forever-restore-test"); await fresh.open();
  await archive.restorePersonalArchive(fresh, archived);
  const n = (await repo.liveItems(fresh, W)).length, p = await fresh.vwPlacements.count();
  fresh.close();
  assert(n === 4, `restored ${n}`);
  return { format: JSON.parse(archived).format, restoredItems: n, restoredPlacements: p, note: "placements are NOT in Green Core's archive" };
});

const vwExport = JSON.stringify({ format: "green-core-vw/forever-notes@1", flavor: "forever", exportedAt: "2026-12-10T12:00:00.000Z",
  notes: [{ id: "hn:1429:42006500", uiMapId: 1429, x: 0.42, y: 0.65, title: "Synthetic test note", text: "" }] });
await check("B12", "Green Core GeoJSON import refuses a virtual-world interchange file", async () => rejects(Promise.resolve().then(() => io.fromGeoJSON(JSON.parse(vwExport)))));
await check("B13", "Green Core archive restore refuses a virtual-world interchange file", async () => {
  const target = new VwDB("gc-vw-negative-test"); await target.open();
  const msg = await rejects(archive.restorePersonalArchive(target, vwExport)); target.close(); return msg;
});
await check("B14", "Archive cannot tell a game archive from a civilian one (same format string)", async () => {
  const fmt = JSON.parse(archived).format; assert(fmt.startsWith("green-core/personal-local@"), fmt);
  return { format: fmt, consequence: "a game archive restored into the civilian app would be accepted" };
});

db.close();
const summary = { probe: "gc-vw-reuse-probe", greenCoreRevision: rev, node: process.version, ran: new Date().toISOString(),
  passed: results.filter(r => r.pass).length, failed: results.filter(r => !r.pass).length, results };
console.log("SUMMARY " + JSON.stringify({ greenCoreRevision: rev, node: process.version, passed: summary.passed, failed: summary.failed }));
if (process.env.PROBE_JSON) (await import("node:fs")).writeFileSync(process.env.PROBE_JSON, JSON.stringify(summary, null, 2) + "\n");
process.exit(summary.failed ? 1 : 0);
