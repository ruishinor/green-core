// Virtual-world exchange core for WoW: Forever (research reference, no dependencies).
// Positions are fractions of a map's canvas: x to the right, y downward, 0..1. They are NOT longitude
// and latitude and must never be written into a Green Core `geometry` field.
import { LuaTable, parseSavedVariables } from "./lua-literal.mjs";

export const FORMAT = "green-core-vw/forever-notes@1";
export const FLAVOR = "forever";
const ID = /^(hn|gcvw|ws):[A-Za-z0-9:_-]{1,80}$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;   // newline and tab are allowed in text
const SOURCES = ["handynotes", "gcvw-addon", "workspace"];

// ---------- coordinates ----------
export const validFraction = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
/** CSS position of a marker: independent of image size, zoom and pan. */
export const toPercent = (x, y) => ({ left: `${+(x * 100).toFixed(4)}%`, top: `${+(y * 100).toFixed(4)}%` });
/** Pixel position on an image of the full map canvas (or any scaled copy of it). */
export const toPixels = (x, y, width, height) => ({ px: x * width, py: y * height });
/** HandyNotes stores a position as one integer: 4 decimals of x, then 4 decimals of y (HandyNotes.lua getCoord/getXY). */
export const handyNotesCoord = (x, y) => Math.floor(x * 10000 + 0.5) * 10000 + Math.floor(y * 10000 + 0.5);
export const handyNotesXY = (coord) => [Math.floor(coord / 10000) / 10000, (coord % 10000) / 10000];
/** Reads what a player types or sees: "42.1, 65.9", "42.1 65.9" (map percent) → fractions, or null. */
export function parseGameCoords(input) {
  const m = /^\s*(\d{1,2}(?:\.\d{1,4})?|100(?:\.0+)?)\s*[, ]\s*(\d{1,2}(?:\.\d{1,4})?|100(?:\.0+)?)\s*$/.exec(String(input));
  if (!m) return null;
  return { x: Math.round(Number(m[1]) * 100) / 10000, y: Math.round(Number(m[2]) * 100) / 10000 }; // HandyNotes resolution
}
/** Chat command that makes HandyNotes open its note editor at this spot. Works only while the player is in that map's zone. */
export function hnnewCommand(x, y) {
  if (!validFraction(x) || !validFraction(y) || x <= 0.01 || x >= 1 || y <= 0.01 || y >= 1) return null; // HandyNotes accepts 1 < value < 100
  return `/hnnew ${(x * 100).toFixed(2)} ${(y * 100).toFixed(2)}`;
}

// ---------- interchange record ----------
/** Validate one note. Returns { note } with a clean copy, or { error }. */
export function validateNote(n) {
  if (!n || typeof n !== "object" || Array.isArray(n)) return { error: "not an object" };
  if (typeof n.id !== "string" || !ID.test(n.id)) return { error: "invalid id" };
  if (!Number.isInteger(n.uiMapId) || n.uiMapId < 1 || n.uiMapId > 1_000_000) return { error: "invalid uiMapId" };
  const hasPos = n.x !== null && n.y !== null && n.x !== undefined && n.y !== undefined;
  if (hasPos && (!validFraction(n.x) || !validFraction(n.y))) return { error: "position outside the map (x and y must be 0..1)" };
  if (!hasPos && !(n.x == null && n.y == null)) return { error: "give both x and y, or neither" };
  for (const [k, max] of [["title", 200], ["text", 20000]]) {
    const v = n[k] ?? "";
    if (typeof v !== "string" || v.length > max || (k === "title" ? /[\n\t]/.test(v) || CONTROL.test(v) : CONTROL.test(v))) return { error: `invalid ${k}` };
  }
  if (!SOURCES.includes(n.source)) return { error: "invalid source" };
  for (const k of ["createdAt", "updatedAt"]) if (n[k] != null && (typeof n[k] !== "string" || Number.isNaN(Date.parse(n[k])))) return { error: `invalid ${k}` };
  return { note: { id: n.id, source: n.source, uiMapId: n.uiMapId, x: hasPos ? n.x : null, y: hasPos ? n.y : null,
    title: n.title ?? "", text: n.text ?? "", ...(n.createdAt ? { createdAt: n.createdAt } : {}), ...(n.updatedAt ? { updatedAt: n.updatedAt } : {}) } };
}

/** Validate an interchange document. Bad notes are reported, never silently dropped; a wrong format or flavor rejects the whole file. */
export function readDocument(json) {
  const doc = typeof json === "string" ? JSON.parse(json) : json;
  if (doc?.format !== FORMAT) throw new Error(`Not a ${FORMAT} file`);
  if (doc.flavor !== FLAVOR) throw new Error(`Wrong game flavor: ${doc.flavor} (expected ${FLAVOR})`);
  if (!Array.isArray(doc.notes) || doc.notes.length > 5000) throw new Error("Missing or too many notes");
  const notes = [], rejected = [], seen = new Set();
  doc.notes.forEach((raw, index) => {
    const r = validateNote(raw);
    if (r.error) return rejected.push({ index, reason: r.error });
    if (seen.has(r.note.id)) return rejected.push({ index, reason: "duplicate id" });
    seen.add(r.note.id); notes.push(r.note);
  });
  return { notes, rejected };
}
export const writeDocument = (notes, exportedAt = new Date().toISOString()) =>
  JSON.stringify({ format: FORMAT, flavor: FLAVOR, exportedAt, notes }, null, 2) + "\n";

/**
 * Apply a full snapshot from one source (for example a freshly read HandyNotes file).
 * Same id → updated in place; new id → added; an id from that source that is no longer in the snapshot is
 * reported as `missing` and kept, so a note moved or deleted in the game never silently deletes workspace data.
 */
export function mergeSnapshot(existing, incoming, source) {
  const byId = new Map(existing.map(n => [n.id, n])), seen = new Set();
  const out = { added: [], updated: [], unchanged: [], missing: [] };
  for (const n of incoming) {
    seen.add(n.id);
    const cur = byId.get(n.id);
    if (!cur) out.added.push(n);
    else if (JSON.stringify(cur) === JSON.stringify(n)) out.unchanged.push(n);
    else out.updated.push(n);
  }
  for (const n of existing) if (n.source === source && !seen.has(n.id)) out.missing.push(n);
  return out;
}

// ---------- SavedVariables readers ----------
const isInt = (v) => typeof v === "number" && Number.isInteger(v);

/**
 * Notes from HandyNotes' file (WTF/Account/<ACCOUNT>/SavedVariables/HandyNotes.lua).
 * Reads only HandyNotes_HandyNotesDB.global[uiMapID][coord] = { title, desc, icon, cont }.
 * Ignores everything else, including `profileKeys` (character and realm names): they are never returned.
 */
export function notesFromHandyNotes(text) {
  const g = parseSavedVariables(text).get("HandyNotes_HandyNotesDB");
  const notes = [], skipped = [];
  const global = g instanceof LuaTable ? g.get("global") : undefined;
  if (!(global instanceof LuaTable)) return { notes, skipped, found: false };
  for (const [mapKey, mapTable] of global.entries) {
    if (!isInt(mapKey) || mapKey < 1) { skipped.push({ map: String(mapKey), reason: "not a map number (old HandyNotes format)" }); continue; }
    if (!(mapTable instanceof LuaTable)) continue;
    for (const [coord, data] of mapTable.entries) {
      if (!isInt(coord) || coord < 0 || coord > 100_010_000 || !(data instanceof LuaTable)) { skipped.push({ map: String(mapKey), reason: "unreadable position" }); continue; }
      const [x, y] = handyNotesXY(coord);
      const r = validateNote({ id: `hn:${mapKey}:${coord}`, source: "handynotes", uiMapId: mapKey, x, y,
        title: typeof data.get("title") === "string" ? data.get("title").replace(/[\n\t]/g, " ").slice(0, 200) : "",
        text: typeof data.get("desc") === "string" ? data.get("desc").slice(0, 20000) : "" });
      if (r.error) skipped.push({ map: String(mapKey), reason: r.error }); else notes.push(r.note);
    }
  }
  return { notes, skipped, found: true };
}

/** Notes from the optional GreenCoreVW add-on's file (SavedVariables/GreenCoreVW.lua), GCVW_DB.notes[]. */
export function notesFromGreenCoreVW(text) {
  const db = parseSavedVariables(text).get("GCVW_DB");
  const notes = [], skipped = [];
  if (!(db instanceof LuaTable) || db.get("version") !== 1) return { notes, skipped, found: false };
  const list = db.get("notes");
  for (const [, n] of list instanceof LuaTable ? list.entries : []) {
    if (!(n instanceof LuaTable)) continue;
    const at = n.get("at");
    const r = validateNote({ id: n.get("id"), source: "gcvw-addon", uiMapId: n.get("map"), x: n.get("x") ?? null, y: n.get("y") ?? null,
      title: n.get("title") ?? "", text: n.get("text") ?? "", ...(isInt(at) ? { createdAt: new Date(at * 1000).toISOString() } : {}) });
    if (r.error) skipped.push({ id: String(n.get("id")), reason: r.error }); else notes.push(r.note);
  }
  return { notes, skipped, found: true };
}
