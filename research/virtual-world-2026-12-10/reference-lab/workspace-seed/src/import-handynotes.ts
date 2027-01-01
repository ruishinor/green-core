// Reads HandyNotes' saved file and mirrors its notes into the workspace.
// Same note → updated; new note → added; a note no longer in the file → marked, never deleted.
import { patchItem } from "gc-web/repo.ts";
import { notesFromHandyNotes } from "vw-core";
import { addRecord, writeTables } from "./records.ts";
import type { VwDB } from "./db.ts";

export type ImportResult = { read: number; added: number; changed: number; missing: number; unreadable: number };

export async function importHandyNotes(db: VwDB, text: string, now = new Date().toISOString()): Promise<ImportResult> {
  const { notes, skipped, found } = notesFromHandyNotes(text);
  if (!found) throw new Error("No HandyNotes notes in this file. Choose HandyNotes.lua from the SavedVariables folder.");
  return db.transaction("rw", writeTables(db), async () => {
    const mirrored = await db.vwPlacements.where("externalId").startsWith("hn:").toArray();
    const byId = new Map(mirrored.map(p => [p.externalId!, p]));
    const r: ImportResult = { read: notes.length, added: 0, changed: 0, missing: 0, unreadable: skipped.length };
    for (const n of notes) {
      const p = byId.get(n.id);
      if (!p) { await addRecord(db, "note", n.title, n, { text: n.text, origin: "handynotes", externalId: n.id }); r.added++; continue; }
      const item = await db.items.get(p.itemId);
      if (item && !item.deleted && (item.title !== n.title || item.note !== n.text)) { await patchItem(db, item.id, "local-user", { title: n.title, note: n.text }); r.changed++; }
      if (p.missingSince) await db.vwPlacements.update(p.itemId, { missingSince: undefined });
    }
    const seen = new Set(notes.map(n => n.id));
    for (const p of mirrored) if (!seen.has(p.externalId!) && !p.missingSince) { await db.vwPlacements.update(p.itemId, { missingSince: now }); r.missing++; }
    return r;
  });
}
