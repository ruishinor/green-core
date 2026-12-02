import { Geometry, Style, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { readDrafts, writeDraft, removeMatchingDraft, type JournalEntry } from "./draft-journal.ts";
import type { DrawKind } from "./map-core.ts";

const drawingScope = (namespace: string = PERSONAL_WORKSPACE_ID) => namespace + ":completed-drawing";
export type DrawingDraft = { id: string; kind: DrawKind; geometry: Geometry; style: Style };
export type PendingDrawing = DrawingDraft & { journal?: JournalEntry };
type Store = Parameters<typeof writeDraft>[0];

function parse(value: string): DrawingDraft {
  const d = JSON.parse(value);
  if (typeof d?.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(d.id))
    throw new Error("Invalid drawing identity");
  const geometry = Geometry.parse(d.geometry), style = Style.parse(d.style);
  if (!(d.kind === "area" && geometry.type === "Polygon" ||
        d.kind === "line" && geometry.type === "LineString" ||
        (d.kind === "point" || d.kind === "task" || d.kind === "note" || d.kind === "resource") && geometry.type === "Point")) throw new Error("Invalid drawing kind");
  return { id: d.id, kind: d.kind, geometry, style };
}
export function journalDrawing(store: Store, d: DrawingDraft, namespace: string = PERSONAL_WORKSPACE_ID): PendingDrawing {
  const value = JSON.stringify(parse(JSON.stringify(d)));
  return { ...d, journal: writeDraft(store, drawingScope(namespace), d.id, value) };
}
export function recoverDrawings(store: Store, onUnreadable: () => void, namespace: string = PERSONAL_WORKSPACE_ID): PendingDrawing[] {
  const drafts: PendingDrawing[] = [];
  for (const journal of readDrafts(store, drawingScope(namespace), onUnreadable)) {
    try {
      const d = parse(journal.value);
      if (!journal.key.endsWith(":" + d.id)) throw new Error("Drawing key mismatch");
      drafts.push({ ...d, journal });
    } catch { onUnreadable(); }
  }
  return drafts;
}
export function clearDrawing(store: Store, d: PendingDrawing): void {
  if (d.journal) removeMatchingDraft(store, d.journal);
}
