// Reads the files the Lua test produced with the browser-side reader (vw-core.mjs).
import { readFileSync } from "node:fs";
import { readDocument, notesFromGreenCoreVW } from "../../vw-core/vw-core.mjs";
const dir = process.argv[2] ?? "../evidence";
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const exp = readDocument(readFileSync(`${dir}/addon-export.json`, "utf8"));
ok(exp.rejected.length === 0 && exp.notes.length === 2, `copy-paste export accepted: ${exp.notes.length} notes, ${exp.rejected.length} rejected`);
ok(exp.notes[0].title === 'Quote " and back\\slash' && exp.notes[0].x === 0.42 && exp.notes[1].x === null, "quotes, backslash and missing spot survive the export");
const sv = notesFromGreenCoreVW(readFileSync(`${dir}/GreenCoreVW.saved.lua`, "utf8"));
ok(sv.found && sv.notes.length === 2 && sv.skipped.length === 0, `saved file read: ${sv.notes.length} notes, ${sv.skipped.length} skipped`);
ok(JSON.stringify(sv.notes.map(n => [n.id, n.uiMapId, n.x, n.y, n.title])) === JSON.stringify(exp.notes.map(n => [n.id, n.uiMapId, n.x, n.y, n.title])),
  "saved file and copy-paste export describe the same notes");
console.log(`SUMMARY failures=${fail}`); process.exit(fail ? 1 : 0);
