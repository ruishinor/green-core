// node --experimental-transform-types --no-warnings --import ./test/register.mjs --test test/seed.test.mjs
import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VwDB } from "../src/db.ts";
import { addRecord, editRecord, moveRecord, removeRecord, undoRemove, recordsOnMap } from "../src/records.ts";
import { importHandyNotes } from "../src/import-handynotes.ts";
import { makeBackup, restoreBackup } from "../src/backup.ts";
import { fromGeoJSON } from "gc-web/io.ts";
import { restorePersonalArchive } from "gc-web/workspace-archive.ts";

const hn = readFileSync(new URL("../../vw-core/fixtures/HandyNotes.synthetic.lua", import.meta.url), "utf8");
let n = 0; const fresh = () => new VwDB(`seed-test-${++n}`);

test("records: add with and without a spot; geometry stays null; list per map", async () => {
  const db = fresh();
  const a = await addRecord(db, "note", "Synthetic spot", { uiMapId: 1429, x: 0.42, y: 0.65 });
  const t = await addRecord(db, "task", "Synthetic plan", { uiMapId: 1429, x: null, y: null });
  assert.equal(a.geometry, null); assert.equal(t.geometry, null); assert.equal(t.workStatus, "open");
  const on = await recordsOnMap(db, 1429);
  assert.equal(on.length, 2); assert.equal(on.find(r => r.item.id === a.id).placement.x, 0.42);
  await assert.rejects(addRecord(db, "note", "Off map", { uiMapId: 1429, x: 42, y: 65 }), /on the map/);
  await assert.rejects(addRecord(db, "note", "Half spot", { uiMapId: 1429, x: 0.5, y: null }), /on the map/);
  assert.equal((await db.items.toArray()).length, 2, "a refused record left nothing behind");
});

test("records: edit, move, delete and Undo keep item and placement together", async () => {
  const db = fresh();
  const a = await addRecord(db, "task", "Collect", { uiMapId: 1429, x: 0.1, y: 0.1 });
  await editRecord(db, a.id, { title: "Collect 10 Linen", priority: "high", workStatus: "in_progress" });
  await moveRecord(db, a.id, { uiMapId: 1429, x: 0.2, y: 0.3 });
  await removeRecord(db, a.id);
  assert.equal((await recordsOnMap(db, 1429)).length, 0);
  assert.ok(await undoRemove(db, a.id));
  const [r] = await recordsOnMap(db, 1429);
  assert.deepEqual([r.item.title, r.item.priority, r.item.workStatus, r.placement.x, r.placement.y], ["Collect 10 Linen", "high", "in_progress", 0.2, 0.3]);
});

test("HandyNotes import: first read adds, second read changes nothing, a vanished note is marked not deleted", async () => {
  const db = fresh();
  const first = await importHandyNotes(db, hn, "2026-12-10T10:00:00.000Z");
  assert.deepEqual(first, { read: 4, added: 4, changed: 0, missing: 0, unreadable: 1 });
  assert.deepEqual(await importHandyNotes(db, hn), { read: 4, added: 0, changed: 0, missing: 0, unreadable: 1 });
  const edited = hn.replace('"Synthetic test note"', '"Renamed in game"').replace(/\[90009000\] = \{[^}]*\},/s, "");
  const third = await importHandyNotes(db, edited, "2026-12-11T10:00:00.000Z");
  assert.deepEqual(third, { read: 3, added: 0, changed: 1, missing: 1, unreadable: 1 });
  const gone = await db.vwPlacements.where("externalId").equals("hn:1429:90009000").first();
  assert.equal(gone.missingSince, "2026-12-11T10:00:00.000Z"); assert.ok(await db.items.get(gone.itemId));
  const mirror = (await recordsOnMap(db, 1429)).find(r => r.placement.externalId === "hn:1429:42006500");
  await assert.rejects(editRecord(db, mirror.item.id, { title: "x" }), /Edit this note in the game/);
  await assert.rejects(importHandyNotes(db, "SomethingElse = {}"), /No HandyNotes notes/);
});

test("backup: round trip into an empty workspace; refuses a non-empty one and foreign files", async () => {
  const db = fresh();
  await importHandyNotes(db, hn);
  await addRecord(db, "task", "Synthetic plan", { uiMapId: 2521, x: null, y: null });
  const text = await makeBackup(db, "2026-12-10T12:00:00.000Z");
  const target = fresh(); await restoreBackup(target, text);
  const norm = async (d) => (await d.vwPlacements.toArray()).map(p => [p.itemId, p.uiMapId, p.x, p.y, p.origin, p.externalId ?? null]).sort();
  assert.deepEqual(await norm(target), await norm(db));
  assert.equal((await target.items.count()), await db.items.count());
  await assert.rejects(restoreBackup(target, text), /empty/);
  const doc = JSON.parse(text);
  await assert.rejects(restoreBackup(fresh(), doc.greenCoreArchive), /not a Forever workspace backup/);
  await assert.rejects(restoreBackup(fresh(), JSON.stringify({ ...doc, placements: [{ ...doc.placements[0], x: 42 }] })), /damaged/);
  const damaged = fresh();
  await assert.rejects(restoreBackup(damaged, JSON.stringify({ ...doc, placements: [...doc.placements, { ...doc.placements[0], itemId: "00000000-0000-4000-8000-0000000000ff" }] })), /damaged/);
  assert.equal(await damaged.items.count(), 0, "a failed restore left nothing behind");
});

test("Green Core's civilian importers refuse the workspace backup", async () => {
  const db = fresh(); await addRecord(db, "note", "Synthetic", { uiMapId: 1429, x: 0.5, y: 0.5 });
  const text = await makeBackup(db);
  assert.throws(() => fromGeoJSON(JSON.parse(text)), /Not GeoJSON/);
  await assert.rejects(restorePersonalArchive(fresh(), text), /Unsupported or invalid personal archive/);
});
