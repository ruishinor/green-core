import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { PreparednessDB, savePreparedness, setTemplateEligible } from "../apps/web/src/preparedness.ts";
import { createItem, patchItem, liveItems } from "../apps/web/src/repo.ts";
import { saveTemplate, applyTemplate, previewTemplate, exportTemplateFile, importTemplateFile, taskPrivateLinks, entriesFromItems, templateDraft } from "../apps/web/src/personal-templates.ts";
import { exportPersonalArchive, restorePersonalArchive, PERSONAL_TEMPLATE_ARCHIVE_FORMAT } from "../apps/web/src/workspace-archive.ts";
import { sortItems } from "../apps/web/src/ordering.ts";

const WS = PERSONAL_WORKSPACE_ID, ACTOR = "local-user";
let n = 0;
const fresh = () => {
  const id = crypto.randomUUID();
  // PreparednessDB names come from the mode; use a unique name per test.
  const prep = new PreparednessDB("personal", "prep-" + id);
  return { db: new GreenCoreDB("tpl-" + id + "-" + n++), prep };
};
const task = (title: string) => ({ entryId: crypto.randomUUID(), kind: "task" as const, title, note: "" });
const tasks = async (db: GreenCoreDB) => sortItems((await liveItems(db, WS)).filter(i => i.kind === "task"));
const cleanup = async (db: GreenCoreDB, prep: PreparednessDB) => { await db.delete(); await prep.delete(); };

describe("personal templates (WP-C4, O-4)", () => {
  it("applies ticked entries in template order after the last task and skips open duplicates", async () => {
    const { db, prep } = fresh();
    try {
      const a = await createItem(db, WS, ACTOR, "task", null); await patchItem(db, a.id, ACTOR, { title: "Sjekk vann" });
      const b = await createItem(db, WS, ACTOR, "task", null); await patchItem(db, b.id, ACTOR, { title: "Lad hodelykt", workStatus: "done" });
      const t = await saveTemplate(db, prep, { name: "Hytta", entries: [task("Sjekk vann"), task("Lad hodelykt"), task("Pakk mat")] });
      const preview = await previewTemplate(db, prep, t);
      // Only not-done tasks count as duplicates.
      expect(preview.map(r => r.duplicate)).toEqual([true, false, false]);
      const chosen = preview.filter(r => !r.duplicate).map(r => r.entry.entryId);
      const { added } = await applyTemplate(db, prep, t, chosen);
      expect(added.map(i => i.title)).toEqual(["Lad hodelykt", "Pakk mat"]);
      expect((await tasks(db)).map(i => i.title)).toEqual(["Sjekk vann", "Lad hodelykt", "Lad hodelykt", "Pakk mat"]);
      expect(added.every(i => i.workStatus === "open")).toBe(true);
    } finally { await cleanup(db, prep); }
  });

  it("editing a template does not change tasks created from it, and bumps the version", async () => {
    const { db, prep } = fresh();
    try {
      const t = await saveTemplate(db, prep, { name: "Hytta", entries: [task("Sjekk vann")] });
      await applyTemplate(db, prep, t, [t.entries[0]!.entryId]);
      const draft = await templateDraft(prep, t);
      const edited = await saveTemplate(db, prep, { ...draft, entries: [{ ...draft.entries[0]!, title: "Sjekk vann og ved" }] });
      expect(edited.version).toBe(2);
      expect((await tasks(db)).map(i => i.title)).toEqual(["Sjekk vann"]);
    } finally { await cleanup(db, prep); }
  });

  it("copies map geometry only when ticked, and never status, references or links", async () => {
    const { db, prep } = fresh();
    try {
      const area = await createItem(db, WS, ACTOR, "area", { type: "Polygon", coordinates: [[[10, 59], [10.1, 59], [10.1, 59.1], [10, 59]]] });
      await patchItem(db, area.id, ACTOR, { title: "Sankeområde", referenceName: "Ref 1" });
      const t1 = await createItem(db, WS, ACTOR, "task", { type: "Point", coordinates: [10, 59] });
      await patchItem(db, t1.id, ACTOR, { title: "Møt her", workStatus: "done", relatedItemId: area.id, priority: "high" });
      const t2 = await createItem(db, WS, ACTOR, "task", { type: "Point", coordinates: [11, 60] });
      await patchItem(db, t2.id, ACTOR, { title: "Uten sted" });
      const rows = (await liveItems(db, WS));
      const entries = entriesFromItems(rows, new Set([t1.id]));
      const tpl = await saveTemplate(db, prep, { name: "Tur", entries });
      const json = JSON.stringify(tpl);
      for (const leak of ["Ref 1", "relatedItemId", "priority", "workStatus", area.id]) expect(json).not.toContain(leak);
      expect(tpl.entries.find(e => e.title === "Møt her")?.geometry).toEqual({ type: "Point", coordinates: [10, 59] });
      expect(tpl.entries.find(e => e.title === "Uten sted")?.geometry).toBeUndefined();
      expect(tpl.entries.find(e => e.title === "Sankeområde")?.geometry?.type).toBe("Polygon");
    } finally { await cleanup(db, prep); }
  });

  it("private places and contacts never reach items, the archive or a template file", async () => {
    const { db, prep } = fresh();
    try {
      const place = await savePreparedness(prep, { kind: "place", label: "Skolen Storgata 1", longitude: 11.05, latitude: 59.95 });
      const kari = await savePreparedness(prep, { kind: "contact", label: "Kari Nordmann", method: "+47 400 00 000" });
      await expect(saveTemplate(db, prep, { name: "Hytta", entries: [{ ...task("Møt ved skolen"), placeId: place.id }] })).rejects.toThrow(/Not available/);
      await setTemplateEligible(prep, [place.id, kari.id], true);
      const t = await saveTemplate(db, prep, { name: "Hytta", entries: [{ ...task("Møt ved skolen"), placeId: place.id, contactIds: [kari.id] }] });
      const preview = await previewTemplate(db, prep, t);
      expect(preview[0]).toMatchObject({ place: { label: "Skolen Storgata 1", available: true }, contacts: [{ label: "Kari Nordmann", method: "+47 400 00 000", available: true }] });
      const { added, unavailable } = await applyTemplate(db, prep, t, [t.entries[0]!.entryId]);
      expect(unavailable).toBe(0);
      expect(await taskPrivateLinks(prep, added[0]!.id)).toMatchObject({ place: { label: "Skolen Storgata 1" }, contacts: [{ label: "Kari Nordmann" }] });
      const file = exportTemplateFile(t);
      expect(file.omitted).toBe(2);
      for (const blob of [await exportPersonalArchive(db), file.text, JSON.stringify(await liveItems(db, WS)), JSON.stringify(await db.templates.toArray())]) {
        for (const secret of ["Skolen", "Storgata", "Kari", "+47", "11.05", "59.95", place.id, kari.id]) expect(blob).not.toContain(secret);
      }
      expect(added[0]!.geometry).toBeNull();
    } finally { await cleanup(db, prep); }
  });

  it("a contact switched off later is skipped and reported; the task is still created", async () => {
    const { db, prep } = fresh();
    try {
      const kari = await savePreparedness(prep, { kind: "contact", label: "Kari", method: "SMS" });
      const ola = await savePreparedness(prep, { kind: "contact", label: "Ola", method: "Ring" });
      await setTemplateEligible(prep, [kari.id, ola.id], true);
      const t = await saveTemplate(db, prep, { name: "Hytta", entries: [{ ...task("Ring hjem"), contactIds: [kari.id, ola.id] }] });
      await setTemplateEligible(prep, [kari.id], false);
      const preview = await previewTemplate(db, prep, t);
      expect(preview[0]!.contacts.map(c => c.available)).toEqual([false, true]);
      const { added, unavailable } = await applyTemplate(db, prep, t, [t.entries[0]!.entryId]);
      expect(unavailable).toBe(1);
      expect((await taskPrivateLinks(prep, added[0]!.id))?.contacts.map(c => c.label)).toEqual(["Ola"]);
    } finally { await cleanup(db, prep); }
  });

  it("archive @8 keeps templates without private links and restores them", async () => {
    const { db, prep } = fresh();
    const target = new GreenCoreDB("tpl-restore-" + crypto.randomUUID());
    try {
      const kari = await savePreparedness(prep, { kind: "contact", label: "Kari", method: "SMS" });
      await setTemplateEligible(prep, [kari.id], true);
      await saveTemplate(db, prep, { name: "Hytta", entries: [{ ...task("Ring hjem"), contactIds: [kari.id] }, task("Pakk")] });
      const text = await exportPersonalArchive(db);
      const parsed = JSON.parse(text);
      expect(parsed.format).toBe(PERSONAL_TEMPLATE_ARCHIVE_FORMAT);
      expect(parsed.templates[0].entries.map((e: { title: string }) => e.title)).toEqual(["Ring hjem", "Pakk"]);
      expect(text).not.toContain("contactRefs");
      await restorePersonalArchive(target, text);
      expect((await target.templates.toArray()).map(t => t.name)).toEqual(["Hytta"]);
      // An older format may not carry templates.
      await expect(restorePersonalArchive(new GreenCoreDB("tpl-old-" + crypto.randomUUID()), JSON.stringify({ ...parsed, format: "green-core/personal-local@7" }))).rejects.toThrow();
    } finally { await cleanup(db, prep); await target.delete(); }
  });

  it("importing never overwrites: an existing id becomes a copy marked imported", async () => {
    const { db, prep } = fresh();
    try {
      const t = await saveTemplate(db, prep, { name: "Hytta", entries: [task("Pakk")] });
      const copy = await importTemplateFile(db, exportTemplateFile(t).text, "(importert)");
      expect(copy.id).not.toBe(t.id);
      expect(copy).toMatchObject({ name: "Hytta (importert)", origin: "imported", version: 1 });
      expect((await db.templates.get(t.id))?.name).toBe("Hytta");
    } finally { await cleanup(db, prep); }
  });
});
