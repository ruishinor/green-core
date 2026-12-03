import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem, commitItemForm, FormCommitError, liveItems, deleteItem } from "../apps/web/src/repo.ts";
import { journalDraft, draftKey, workspaceDrafts, changedFields, migrateLegacyFieldDrafts } from "../apps/web/src/form-drafts.ts";
import { exportPersonalArchive } from "../apps/web/src/workspace-archive.ts";
import { toGeoJSON } from "../apps/web/src/io.ts";
import { writeDraft } from "../apps/web/src/draft-journal.ts";

const WS = PERSONAL_WORKSPACE_ID, ACTOR = "local-user";
const fresh = () => new GreenCoreDB("form-" + crypto.randomUUID());
class MemoryStore { map = new Map<string, string>();
  get length() { return this.map.size; } key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.get(k) ?? null; } setItem(k: string, v: string) { this.map.set(k, v); } removeItem(k: string) { this.map.delete(k); } }

// GC-UX-301 (P0): Add created a committed blank record and typing committed without Save.
describe("form transaction (WP-B1/B2)", () => {
  it("creating writes nothing until Save, then exactly one create op with all fields", async () => {
    const db = fresh();
    try {
      const id = crypto.randomUUID(), key = draftKey(WS, id);
      await journalDraft(db, { key, workspaceId: WS, recordId: id, isNew: true, kind: "task", baseUpdatedAt: null, base: {}, fields: { title: "Sjekk vann", note: "Tre kanner" } });
      expect(await db.items.count()).toBe(0);
      expect(await db.outbox.count()).toBe(0);
      const saved = await commitItemForm(db, { workspaceId: WS, actor: ACTOR, recordId: id, isNew: true, kind: "task", changed: { title: "Sjekk vann", note: "Tre kanner", priority: "high" }, base: {}, draftKey: key });
      expect(saved).toMatchObject({ id, title: "Sjekk vann", note: "Tre kanner", priority: "high", kind: "task" });
      const ops = (await db.outbox.toArray()).map(o => o.op);
      expect(ops).toHaveLength(1);
      expect(ops[0]).toMatchObject({ type: "create", itemId: id, fields: { title: "Sjekk vann", note: "Tre kanner", priority: "high" } });
      expect(await db.drafts.count()).toBe(0);
    } finally { await db.delete(); }
  });

  it("editing writes one patch op containing every changed field", async () => {
    const db = fresh();
    try {
      const item = await createItem(db, WS, ACTOR, "task", null);
      await db.outbox.clear(); // pretend the create was sent
      const key = draftKey(WS, item.id);
      const saved = await commitItemForm(db, { workspaceId: WS, actor: ACTOR, recordId: item.id, isNew: false, kind: "task",
        changed: { title: "Ny", note: "Notat", workStatus: "done" }, base: { title: "", note: "", workStatus: item.workStatus }, draftKey: key });
      expect(saved).toMatchObject({ title: "Ny", note: "Notat", workStatus: "done" });
      const ops = (await db.outbox.toArray()).map(o => o.op);
      expect(ops).toHaveLength(1);
      expect(ops[0]).toMatchObject({ type: "patch", fields: { title: "Ny", note: "Notat", workStatus: "done" } });
    } finally { await db.delete(); }
  });

  it("refuses to overwrite a field changed elsewhere since editing began, and writes nothing", async () => {
    const db = fresh();
    try {
      const item = await createItem(db, WS, ACTOR, "note", null);
      await patchItem(db, item.id, ACTOR, { title: "Fra en annen fane" });
      const before = await db.items.get(item.id), queue = await db.outbox.toArray();
      const attempt = commitItemForm(db, { workspaceId: WS, actor: ACTOR, recordId: item.id, isNew: false, kind: "note", changed: { title: "Min versjon" }, base: { title: "" }, draftKey: draftKey(WS, item.id) });
      await expect(attempt).rejects.toBeInstanceOf(FormCommitError);
      await expect(attempt).rejects.toMatchObject({ reason: "stale", fields: ["title"] });
      expect(await db.items.get(item.id)).toEqual(before);
      expect(await db.outbox.toArray()).toEqual(queue);
      // A change to an untouched field is not a clash.
      await commitItemForm(db, { workspaceId: WS, actor: ACTOR, recordId: item.id, isNew: false, kind: "note", changed: { note: "Mitt notat" }, base: { note: "" }, draftKey: draftKey(WS, item.id) });
      expect(await db.items.get(item.id)).toMatchObject({ title: "Fra en annen fane", note: "Mitt notat" });
    } finally { await db.delete(); }
  });

  it("reports a deleted record as gone", async () => {
    const db = fresh();
    try {
      const item = await createItem(db, WS, ACTOR, "note", null);
      await deleteItem(db, item.id, ACTOR);
      await expect(commitItemForm(db, { workspaceId: WS, actor: ACTOR, recordId: item.id, isNew: false, kind: "note", changed: { title: "x" }, base: { title: "" }, draftKey: draftKey(WS, item.id) }))
        .rejects.toMatchObject({ reason: "gone" });
    } finally { await db.delete(); }
  });

  it("drafts never appear in items, GeoJSON or the personal archive", async () => {
    const db = fresh();
    try {
      await createItem(db, WS, ACTOR, "point", { type: "Point", coordinates: [11, 60] });
      const id = crypto.randomUUID();
      await journalDraft(db, { key: draftKey(WS, id), workspaceId: WS, recordId: id, isNew: true, kind: "note", baseUpdatedAt: null, base: {}, fields: { title: "secret draft" } });
      expect(await workspaceDrafts(db, WS)).toHaveLength(1);
      const live = await liveItems(db, WS);
      expect(JSON.stringify(live)).not.toContain("secret draft");
      expect(JSON.stringify(toGeoJSON(live, { workspaceName: "x", exportedAt: new Date().toISOString() }))).not.toContain("secret draft");
      expect(await exportPersonalArchive(db)).not.toContain("secret draft");
    } finally { await db.delete(); }
  });

  it("an empty change removes the draft; changedFields compares by value", async () => {
    const db = fresh();
    try {
      const key = draftKey(WS, "x");
      await journalDraft(db, { key, workspaceId: WS, recordId: "x", isNew: false, kind: "note", baseUpdatedAt: null, base: {}, fields: { title: "a" } });
      expect(await db.drafts.count()).toBe(1);
      await journalDraft(db, { key, workspaceId: WS, recordId: "x", isNew: false, kind: "note", baseUpdatedAt: null, base: {}, fields: {} });
      expect(await db.drafts.count()).toBe(0);
      expect(changedFields({ title: "a", prerequisiteTaskIds: ["1"] }, { title: "a", prerequisiteTaskIds: ["1"], note: "n" })).toEqual({ note: "n" });
    } finally { await db.delete(); }
  });
});

describe("legacy journal migration (WP-B3)", () => {
  it("moves per-field localStorage drafts for live records into the drafts table without committing them", async () => {
    const db = fresh(), store = new MemoryStore();
    try {
      const item = await createItem(db, WS, ACTOR, "task", null);
      const ops = await db.outbox.count();
      writeDraft(store, `${WS}:${item.id}:title`, crypto.randomUUID(), "Uncommitted title");
      writeDraft(store, `${WS}:${item.id}:dueAt`, crypto.randomUUID(), "2026-12-05T09:00");
      writeDraft(store, `${WS}:${item.id}:dueAt`, crypto.randomUUID(), "not a date");
      writeDraft(store, `${WS}:${crypto.randomUUID()}:title`, crypto.randomUUID(), "Orphan");
      writeDraft(store, `${WS}:completed-drawing`, crypto.randomUUID(), "{}");
      expect(await migrateLegacyFieldDrafts(db, store, WS, WS)).toBe(2);
      const [draft] = await workspaceDrafts(db, WS);
      expect(draft).toMatchObject({ recordId: item.id, isNew: false, fields: { title: "Uncommitted title", dueAt: "2026-12-05T09:00:00.000Z" }, base: { title: "", dueAt: null } });
      expect(await db.items.get(item.id)).toMatchObject({ title: "" });
      expect(await db.outbox.count()).toBe(ops);
      // The unparseable date, the orphan and the drawing journal stay in the old journal.
      expect(store.length).toBe(3);
    } finally { await db.delete(); }
  });
});
