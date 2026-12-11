import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { readWorkspaceName,saveWorkspaceName } from "../apps/web/src/workspace-name.ts";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem, deleteItem, undeleteItem } from "../apps/web/src/repo.ts";
import { PERSONAL_WORKSPACE_ID, exportPersonalArchive, restorePersonalArchive } from "../apps/web/src/workspace-archive.ts";

const point = { type: "Point" as const, coordinates: [11, 60] };
const db = () => new GreenCoreDB("archive-" + crypto.randomUUID());

async function seed(source: GreenCoreDB) {
  const a = await createItem(source, PERSONAL_WORKSPACE_ID, "local-user", "point", point);
  const b = await createItem(source, PERSONAL_WORKSPACE_ID, "local-user", "point", point);
  const edited = await patchItem(source, a.id, "local-user", { title: "Møtepunkt", note: "Æ ø å", style: { fill: "#1971c2" } });
  await source.meta.put({ key: "lastStyle", value: edited.style });
  await deleteItem(source, b.id, "local-user");
  return { a, b };
}

describe("local-only personal workspace archive v1", () => {
  it("restores exact committed identities, tombstones, pending operations and style", async () => {
    const source = db(), target = db();
    try {
      const { b } = await seed(source);
      await restorePersonalArchive(target, await exportPersonalArchive(source));
      expect(await target.items.toArray()).toEqual(await source.items.toArray());
      expect(await target.outbox.toArray()).toEqual(await source.outbox.toArray());
      expect(await target.meta.toArray()).toEqual(await source.meta.toArray());
      expect(await undeleteItem(target, b.id)).toBe(true);
      expect((await target.items.get(b.id))?.deleted).toBe(false);
    } finally { await source.delete(); await target.delete(); }
  });

  it("rejects foreign, attempted, duplicate, malformed and inconsistent records before writing", async () => {
    const source = db(), target = db();
    try {
      await seed(source);
      const text = await exportPersonalArchive(source);
      const mutations = [
        (a: any) => { a.format = "unknown@2"; },
        (a: any) => { a.items[0].workspaceId = crypto.randomUUID(); },
        (a: any) => { a.items[0].version = 1; },
        (a: any) => { a.items[0].syncState = "conflict"; },
        (a: any) => { a.items[0].geometry.coordinates[0] = 999; },
        (a: any) => { a.items.push(a.items[0]); },
        (a: any) => { a.outbox[0].attempts = 1; },
        (a: any) => { a.outbox.push(a.outbox[0]); },
        (a: any) => { a.outbox[0].op.itemId = crypto.randomUUID(); },
        (a: any) => { a.outbox.pop(); },
        (a: any) => { a.items[0].note = "changed without operation"; },
        (a: any) => { a.meta = [{ key: "cursor", value: 900 }]; },
      ];
      for (const mutate of mutations) {
        const a = JSON.parse(text);
        mutate(a);
        await expect(restorePersonalArchive(target, JSON.stringify(a))).rejects.toThrow();
        expect(await target.items.count()).toBe(0);
        expect(await target.outbox.count()).toBe(0);
        expect(await target.meta.count()).toBe(0);
      }
    } finally { await source.delete(); await target.delete(); }
  });

  it("does not overwrite a nonempty destination, even when only metadata is present", async () => {
    const source = db(), target = db();
    try {
      await seed(source);
      const text = await exportPersonalArchive(source);
      await target.meta.put({ key: "existing", value: "preserve" });
      await expect(restorePersonalArchive(target, text)).rejects.toThrow(/empty local database/);
      await expect(restorePersonalArchive(target, text)).rejects.toMatchObject({ reason: "not-empty" });
      await expect(restorePersonalArchive(target, "{}")).rejects.toMatchObject({ reason: "invalid" });
      await expect(restorePersonalArchive(target, "not json")).rejects.toMatchObject({ reason: "invalid" });
      expect(await target.meta.toArray()).toEqual([{ key: "existing", value: "preserve" }]);
      expect(await target.items.count()).toBe(0);
      expect(await target.outbox.count()).toBe(0);
    } finally { await source.delete(); await target.delete(); }
  });

  it("rolls back items if writing pending operations fails", async () => {
    const source = db(), target = db();
    try {
      await seed(source);
      const text = await exportPersonalArchive(source);
      const failure = vi.spyOn(target.outbox, "bulkAdd").mockRejectedValueOnce(new Error("synthetic write failure"));
      try {
        await expect(restorePersonalArchive(target, text)).rejects.toThrow(/synthetic write failure/);
      } finally { failure.mockRestore(); }
      expect(await target.items.count()).toBe(0);
      expect(await target.outbox.count()).toBe(0);
      expect(await target.meta.count()).toBe(0);
    } finally { await source.delete(); await target.delete(); }
  });

  it("refuses to export mixed workspace or unrecognised metadata", async () => {
    const source = db();
    try {
      await seed(source);
      await source.meta.put({ key: "cursor:shared", value: 10 });
      await expect(exportPersonalArchive(source)).rejects.toThrow(/metadata/);
      await source.meta.delete("cursor:shared");
      await createItem(source, crypto.randomUUID(), "local-user", "point", point);
      await expect(exportPersonalArchive(source)).rejects.toThrow(/personal items/);
    } finally { await source.delete(); }
  });
});

it("personal archive never silently omits or overwrites shared recovery records", async () => {
  const source = db(), target = db();
  try {
    const ws = crypto.randomUUID();
    const item = await createItem(target, ws, "fixture", "point", point);
    const [entry] = await target.outbox.toArray();
    await target.recovery.add({ opId: entry.opId, workspaceId: ws, op: entry.op,
      result: { opId: entry.opId, status: "rejected", reason: "fixture rejection" }, recordedAt: new Date().toISOString() });
    await target.items.delete(item.id);
    await target.outbox.clear();
    await expect(exportPersonalArchive(target)).rejects.toThrow(/recovery records/);
    await seed(source);
    await expect(restorePersonalArchive(target, await exportPersonalArchive(source))).rejects.toThrow(/empty local database/);
    expect(await target.recovery.count()).toBe(1);
    expect(await target.items.count()).toBe(0);
  } finally { await source.delete(); await target.delete(); }
});

it("preserves an explicitly named workspace in v5 without changing older unnamed archives",async()=>{const source=db(),target=db(),invalid=db();try{await seed(source);const legacy=JSON.parse(await exportPersonalArchive(source));expect(legacy.format).toBe("green-core/personal-local@1");expect(legacy).not.toHaveProperty("workspaceName");await saveWorkspaceName(source,"  Hytta <Nord>  ");expect(await readWorkspaceName(source)).toBe("Hytta <Nord>");const snapshot=JSON.parse(await exportPersonalArchive(source));expect(snapshot.format).toBe("green-core/personal-local@5");expect(snapshot.workspaceName).toBe("Hytta <Nord>");await restorePersonalArchive(target,JSON.stringify(snapshot));expect(await readWorkspaceName(target)).toBe("Hytta <Nord>");expect(await target.items.toArray()).toEqual(await source.items.toArray());expect(await target.outbox.toArray()).toEqual(await source.outbox.toArray());for(const value of ["", "x".repeat(81), "name\nline", 42]){await expect(restorePersonalArchive(invalid,JSON.stringify({...snapshot,workspaceName:value}))).rejects.toThrow();expect(await invalid.meta.count()).toBe(0);expect(await invalid.items.count()).toBe(0);}await saveWorkspaceName(source,"");expect(await readWorkspaceName(source)).toBe("");expect(JSON.parse(await exportPersonalArchive(source)).format).toBe(legacy.format);}finally{await source.delete();await target.delete();await invalid.delete();}});

it("round-trips optional references without changing actor identity",async()=>{const source=db(),target=db();try{const {a}=await seed(source);await patchItem(source,a.id,"local-user",{referenceName:"Eksempelnavn"});const snap=JSON.parse(await exportPersonalArchive(source));expect(snap.format).toBe("green-core/personal-local@6");await restorePersonalArchive(target,JSON.stringify(snap));expect((await target.items.get(a.id))?.referenceName).toBe("Eksempelnavn");expect((await target.items.get(a.id))?.updatedBy).toBe("local-user");expect(await target.outbox.toArray()).toEqual(await source.outbox.toArray());}finally{await source.delete();await target.delete();}});
// WP-C3: manual order is user data; it needs archive @7 and older formats refuse it rather than drop it.
it("round-trips manual order in archive @7 and refuses it in older formats",async()=>{const source=db(),target=db();try{const {a}=await seed(source);await patchItem(source,a.id,"local-user",{sortKey:"V"});const snap=JSON.parse(await exportPersonalArchive(source));expect(snap.format).toBe("green-core/personal-local@7");await expect(restorePersonalArchive(target,JSON.stringify({...snap,format:"green-core/personal-local@6"}))).rejects.toThrow();expect(await target.items.count()).toBe(0);await restorePersonalArchive(target,JSON.stringify(snap));expect((await target.items.get(a.id))?.sortKey).toBe("V");}finally{await source.delete();await target.delete();}});
