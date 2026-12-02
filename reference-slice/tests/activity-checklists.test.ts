import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { PERSONAL_WORKSPACE_ID as ws } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem, deleteItem } from "../apps/web/src/repo.ts";
import { applyPersonalTemplate, templateIds } from "../apps/web/src/activity-checklists.ts";
import { t } from "../apps/web/src/i18n.ts";
import { exportPersonalArchive, restorePersonalArchive } from "../apps/web/src/workspace-archive.ts";
test("concurrent template application creates only missing private tasks and retains existing status", async () => {
  const db = new GreenCoreDB("templates-" + crypto.randomUUID()), dest = new GreenCoreDB("templates-copy-" + crypto.randomUUID()), clean = new GreenCoreDB("templates-clean-" + crypto.randomUUID());
  try {
    const title = t.activityTemplates.cleanup.titles[0]!;
    const prior = await createItem(db, ws, "local-user", "task", null);
    await patchItem(db, prior.id, "local-user", { title, workStatus: "done" });
    const shared = await createItem(db, crypto.randomUUID(), "other", "task", null);
    await patchItem(db, shared.id, "other", { title: t.activityTemplates.cleanup.titles[1]! });
    const results = await Promise.all([applyPersonalTemplate(db, "local-user", "cleanup"),applyPersonalTemplate(db, "local-user", "cleanup")]);
    expect(results.reduce((sum, r) => sum + r.created, 0)).toBe(3);
    expect((await db.items.get(prior.id))?.workStatus).toBe("done");
    expect((await db.items.where("workspaceId").equals(ws).toArray()).map(i => i.title).sort()).toEqual([...t.activityTemplates.cleanup.titles].sort());
    for (const id of templateIds.filter(id => id !== "cleanup")) {
      expect((await applyPersonalTemplate(db, "local-user", id)).created).toBe(t.activityTemplates[id].titles.length);
      expect((await applyPersonalTemplate(db, "local-user", id)).created).toBe(0);
    }
    const household = (await db.items.where("workspaceId").equals(ws).toArray()).find(i=>i.title===t.activityTemplates.household.titles[0])!;
    await deleteItem(db, household.id, "local-user");
    expect((await applyPersonalTemplate(db,"local-user","household")).created).toBe(1);
    // A mixed database must remain ineligible for the personal archive.
    await expect(exportPersonalArchive(db)).rejects.toThrow(/Only never-synced personal/);
    await applyPersonalTemplate(clean, "local-user", "household");
    await applyPersonalTemplate(clean, "local-user", "event");
    await restorePersonalArchive(dest, await exportPersonalArchive(clean));
    expect(await dest.items.toArray()).toEqual(await clean.items.toArray());
    expect(await dest.outbox.toArray()).toEqual(await clean.outbox.toArray());
    expect((await db.items.get(shared.id))?.title).toBe(t.activityTemplates.cleanup.titles[1]);
  } finally { await db.delete(); await dest.delete(); await clean.delete(); }
});
test("failure in the second task rolls back the whole batch and outbox", async () => {
  const db = new GreenCoreDB("templates-rollback-" + crypto.randomUUID());
  try {
    let count = 0;
    db.items.hook("creating", () => { if (++count === 2) throw new Error("injected write failure"); });
    await expect(applyPersonalTemplate(db, "local-user", "event")).rejects.toThrow();
    expect(await db.items.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  } finally { await db.delete(); }
});
