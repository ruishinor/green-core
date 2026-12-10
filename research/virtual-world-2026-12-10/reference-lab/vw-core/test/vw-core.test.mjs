// node --test   (Node 20 or newer; no dependencies)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSavedVariables, LuaTable } from "../lua-literal.mjs";
import { notesFromHandyNotes, notesFromGreenCoreVW, readDocument, writeDocument, mergeSnapshot, handyNotesCoord, handyNotesXY,
  toPercent, toPixels, parseGameCoords, hnnewCommand, validateNote } from "../vw-core.mjs";

const fixture = (f) => readFileSync(new URL(`../fixtures/${f}`, import.meta.url), "utf8");

test("coordinate packing matches HandyNotes getCoord/getXY", () => {
  assert.equal(handyNotesCoord(0.42, 0.65), 42006500);
  assert.deepEqual(handyNotesXY(42006500), [0.42, 0.65]);
  assert.deepEqual(handyNotesXY(handyNotesCoord(0.12345, 0.98765)), [0.1235, 0.9877]); // 4 decimals, rounded
});

test("worked example: Elwynn Forest 1429 marker position on the canvas, at any display size", () => {
  const [x, y] = handyNotesXY(42006500);
  assert.deepEqual(toPercent(x, y), { left: "42%", top: "65%" });
  const full = toPixels(x, y, 1002, 668), half = toPixels(x, y, 501, 334);
  assert.ok(Math.abs(full.px - 420.84) < 1e-9 && Math.abs(full.py - 434.2) < 1e-9);
  assert.ok(Math.abs(half.px - full.px / 2) < 1e-9 && Math.abs(half.py - full.py / 2) < 1e-9);
});

test("HandyNotes file: notes are read, old-format entries reported, character names never returned", () => {
  const r = notesFromHandyNotes(fixture("HandyNotes.synthetic.lua"));
  assert.equal(r.found, true);
  assert.deepEqual(r.notes.map(n => n.id).sort(), ["hn:1429:10001000", "hn:1429:42006500", "hn:1429:90009000", "hn:2521:50005000"]);
  const n = r.notes.find(n => n.id === "hn:1429:42006500");
  assert.deepEqual([n.uiMapId, n.x, n.y, n.title], [1429, 0.42, 0.65, "Synthetic test note"]);
  assert.equal(n.text, 'Line one\nLine "two" with æøå');
  assert.deepEqual(r.skipped, [{ map: "ElwynnLegacy", reason: "not a map number (old HandyNotes format)" }]);
  assert.ok(!JSON.stringify(r).includes("Testchar"), "character/realm names leaked");
});

test("GreenCoreVW add-on file: notes with and without a position", () => {
  const r = notesFromGreenCoreVW(fixture("GreenCoreVW.synthetic.lua"));
  assert.equal(r.notes.length, 2);
  assert.equal(r.notes[1].x, null); assert.equal(r.notes[1].uiMapId, 2652);
  assert.equal(r.notes[0].createdAt, "2026-12-10T09:46:40.000Z");
});

test("the reader refuses code and malformed files instead of running or guessing", () => {
  for (const bad of ['X = os.execute("calc")', "X = { [1] = print }", "X = 1 + 1", "X = {", 'X = "unterminated', "X = { a = b }", "X = 0x10", "X = [[long]]"])
    assert.throws(() => parseSavedVariables(bad), Error, bad);
});

test("the reader keeps key types: [1429] and [\"1429\"] are different", () => {
  const t = parseSavedVariables('T = { [1429] = "n", ["1429"] = "s", plain = true, "positional" }').get("T");
  assert.ok(t instanceof LuaTable);
  assert.equal(t.get(1429), "n"); assert.equal(t.get("1429"), "s"); assert.equal(t.get("plain"), true); assert.equal(t.get(1), "positional");
});

test("interchange: valid document round-trips; bad notes are reported, not dropped silently", () => {
  const { notes, rejected } = readDocument(fixture("forever-notes.sample.json"));
  assert.equal(notes.length, 2); assert.deepEqual(rejected, []);
  const again = readDocument(writeDocument(notes, "2026-12-10T12:00:00.000Z"));
  assert.deepEqual(again.notes, notes);
  const mixed = readDocument({ format: "green-core-vw/forever-notes@1", flavor: "forever", notes: [
    notes[0], { ...notes[0] }, { ...notes[0], id: "hn:1429:1", x: 1.5 }, { ...notes[0], id: "hn:1429:2", x: 0.5, y: null },
    { ...notes[0], id: "hn:1429:3", title: "a\u0000b" }, { ...notes[0], id: "evil id" }, { ...notes[0], id: "hn:1429:4", uiMapId: "1429" }] });
  assert.equal(mixed.notes.length, 1);
  assert.deepEqual(mixed.rejected.map(r => r.reason), ["duplicate id", "position outside the map (x and y must be 0..1)", "give both x and y, or neither", "invalid title", "invalid id", "invalid uiMapId"]);
});

test("interchange: wrong format, wrong game flavor and Green Core files are refused whole", () => {
  assert.throws(() => readDocument({ format: "green-core/personal-local@7", items: [] }), /Not a green-core-vw/);
  assert.throws(() => readDocument({ type: "FeatureCollection", features: [] }), /Not a green-core-vw/);
  assert.throws(() => readDocument({ format: "green-core-vw/forever-notes@1", flavor: "retail", notes: [] }), /Wrong game flavor/);
});

test("virtual positions can never look like WGS84 in the interchange record", () => {
  assert.ok(validateNote({ id: "ws:a", source: "workspace", uiMapId: 1429, x: 42, y: 65, title: "", text: "" }).error);
  assert.ok(validateNote({ id: "ws:a", source: "workspace", uiMapId: 1429, lon: 0.42, lat: 0.65, title: "", text: "" }).note.x === null);
});

test("re-reading a HandyNotes file: same note updates, new note adds, vanished note is reported and kept", () => {
  const first = notesFromHandyNotes(fixture("HandyNotes.synthetic.lua")).notes;
  const edited = first.filter(n => n.id !== "hn:1429:90009000").map(n => n.id === "hn:1429:42006500" ? { ...n, title: "Renamed" } : n);
  edited.push({ ...first[0], id: "hn:1429:55005500", x: 0.55, y: 0.55 });
  const m = mergeSnapshot(first, edited, "handynotes");
  assert.deepEqual([m.added.length, m.updated.length, m.unchanged.length, m.missing.length], [1, 1, 2, 1]);
  assert.equal(m.missing[0].id, "hn:1429:90009000");
});

test("player-typed coordinates and the HandyNotes command", () => {
  assert.deepEqual(parseGameCoords("42.1, 65.9"), { x: 0.421, y: 0.659 });
  assert.deepEqual(parseGameCoords("42 65"), { x: 0.42, y: 0.65 });
  for (const bad of ["", "142, 3", "-1, 5", "42", "42,65,3", "abc"]) assert.equal(parseGameCoords(bad), null, bad);
  assert.equal(hnnewCommand(0.42, 0.65), "/hnnew 42.00 65.00");
  assert.equal(hnnewCommand(0.005, 0.5), null);
});
