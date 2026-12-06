// "Kopier til Mitt kart" (GC-ADR-005 A32): independent personal copies of a group's items.
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { newItemFields, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB, type LocalItem } from "../apps/web/src/local-db.ts";
import { createAccountDatabase } from "../apps/web/src/account-db.ts";
import { copyGroupItemsToPersonal, createSharedCopies, liveItems, patchItem } from "../apps/web/src/repo.ts";
import { sharedCopyFields } from "@gc/domain";
import { exportPersonalArchive, restorePersonalArchive, PERSONAL_ORIGIN_ARCHIVE_FORMAT } from "../apps/web/src/workspace-archive.ts";
import { toGeoJSON } from "../apps/web/src/io.ts";

const group = crypto.randomUUID(), member = "account-" + crypto.randomUUID(), time = "2026-12-05T10:00:00.000Z";
function groupItem(overrides: Partial<LocalItem>): LocalItem {
  return { ...newItemFields("point", { type: "Point", coordinates: [11.05, 59.95] }), id: crypto.randomUUID(), workspaceId: group, version: 3, deleted: false,
    createdBy: member, createdAt: time, updatedBy: member, updatedAt: time, syncState: "synced", ...overrides } as LocalItem;
}

describe("copying from a group's map to Mitt kart", () => {
  it("makes independent personal copies with links remapped and no group or member identifiers", async () => {
    const personal = new GreenCoreDB("copy-personal-" + crypto.randomUUID()), groupDb = createAccountDatabase(member);
    try {
      const place = groupItem({ title: "Møteplass", note: "Ved brua", locationLabel: "Brua", sourceType: "reported_by_other", verification: "confirmed" });
      const elsewhere = groupItem({ title: "Ikke valgt" });
      const task = groupItem({ ...newItemFields("task", null), title: "Hent nøkkel", priority: "high", dueAt: "2026-12-06T08:00:00.000Z",
        relatedItemId: place.id, prerequisiteTaskIds: [elsewhere.id] } as Partial<LocalItem>);
      const gone = groupItem({ title: "Slettet", deleted: true }), other = groupItem({ title: "Annen gruppe", workspaceId: crypto.randomUUID() });
      await groupDb.items.bulkAdd([place, elsewhere, task]);
      const rows = await copyGroupItemsToPersonal(personal, group, [place, task, gone, other]);
      expect(rows.map(r => r.title)).toEqual(["Møteplass", "Hent nøkkel"]);
      const [p, t] = rows;
      expect(p).toMatchObject({ workspaceId: PERSONAL_WORKSPACE_ID, version: 0, createdBy: "local-user", note: "Ved brua", locationLabel: "Brua",
        sourceType: "reported_by_other", verification: "confirmed" });
      expect(t).toMatchObject({ relatedItemId: p!.id, priority: "high", dueAt: "2026-12-06T08:00:00.000Z" });
      expect(t!.prerequisiteTaskIds).toBeUndefined();
      const stored = JSON.stringify([await personal.items.toArray(), await personal.outbox.toArray()]);
      for (const id of [member, group, place.id, task.id, elsewhere.id]) expect(stored).not.toContain(id);
      // Independent: editing the copy leaves the group's original alone, and the other way round.
      await patchItem(personal, p!.id, "local-user", { title: "Min møteplass" });
      expect((await groupDb.items.get(place.id))!.title).toBe("Møteplass");
      await groupDb.items.update(place.id, { title: "Ny møteplass" });
      expect((await personal.items.get(p!.id))!.title).toBe("Min møteplass");
      // The copies are ordinary personal items: listed, exported, kept on the device.
      expect((await liveItems(personal, PERSONAL_WORKSPACE_ID)).length).toBe(2);
      expect(JSON.stringify(toGeoJSON(await liveItems(personal, PERSONAL_WORKSPACE_ID), { workspaceName: "Mitt kart", exportedAt: time }))).toContain("Min møteplass");
      // Nothing to copy, or only items from elsewhere: refused, nothing written.
      await expect(copyGroupItemsToPersonal(personal, group, [other])).rejects.toThrow();
      expect(await personal.items.count()).toBe(2);
    } finally { await personal.delete(); await groupDb.delete(); }
  });

  it("notes where the copies came from, privately: editable, never shared or exported, kept in a backup (A35)", async () => {
    const personal = new GreenCoreDB("copy-origin-" + crypto.randomUUID()), restored = new GreenCoreDB("copy-origin-restored-" + crypto.randomUUID());
    try {
      const place = groupItem({ title: "Vannpost", note: "Ved skolen" });
      const [copy] = await copyGroupItemsToPersonal(personal, group, [place], "Vaktlag · 5. des. 2026");
      // Its own field: the note is unchanged, and nothing names the group's id or the person who made the original.
      expect(copy).toMatchObject({ title: "Vannpost", note: "Ved skolen", copiedFrom: "Vaktlag · 5. des. 2026" });
      expect(JSON.stringify(await personal.items.toArray())).not.toContain(group);
      expect(JSON.stringify(await personal.items.toArray())).not.toContain(member);
      // The person can change it or remove it.
      await patchItem(personal, copy!.id, "local-user", { copiedFrom: "Vaktlaget i desember" });
      expect((await personal.items.get(copy!.id))!.copiedFrom).toBe("Vaktlaget i desember");
      // Sharing the copy on: the origin is not part of it, and a group refuses it outright.
      const item = (await personal.items.get(copy!.id))!;
      expect(sharedCopyFields(item)).not.toHaveProperty("copiedFrom");
      await expect(createSharedCopies(personal, { workspaceId: group, actor: member }, [{ ...sharedCopyFields(item), copiedFrom: "x" }])).rejects.toThrow(/Personal fields/);
      // An export file leaves it out; a backup of this device keeps it.
      expect(JSON.stringify(toGeoJSON([item], { workspaceName: "Mitt kart", exportedAt: time }))).not.toContain("Vaktlaget i desember");
      const backup = await exportPersonalArchive(personal);
      expect(JSON.parse(backup).format).toBe(PERSONAL_ORIGIN_ARCHIVE_FORMAT);
      await restorePersonalArchive(restored, backup);
      expect((await restored.items.get(copy!.id))!.copiedFrom).toBe("Vaktlaget i desember");
      // An older backup format cannot carry it.
      await expect(restorePersonalArchive(new GreenCoreDB("copy-origin-old-" + crypto.randomUUID()), backup.replace(PERSONAL_ORIGIN_ARCHIVE_FORMAT, "green-core/personal-local@9"))).rejects.toThrow();
      // Removing it leaves an ordinary personal item.
      await patchItem(personal, copy!.id, "local-user", { copiedFrom: null });
      expect((await personal.items.get(copy!.id))!.copiedFrom).toBeNull();
    } finally { await personal.delete(); await restored.delete(); }
  });
});
