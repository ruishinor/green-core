import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem, deleteItem, restoreDeletedItem, liveItems } from "../apps/web/src/repo.ts";
import { PERSONAL_WORKSPACE_ID as ws, exportPersonalArchive, restorePersonalArchive } from "../apps/web/src/workspace-archive.ts";
import { linkTarget } from "../apps/web/src/task-links.ts";
import { toBriefText } from "../apps/web/src/brief-export.ts";
import { fromGeoJSON, toGeoJSON } from "../apps/web/src/io.ts";
const point = {type:"Point" as const, coordinates:[11,60]};
const actor = "local-user";
test("personal links preserve identity without copied geometry, survive deletion and backup", async () => {
  const db = new GreenCoreDB("link-"+crypto.randomUUID()), dest=new GreenCoreDB("link-restore-"+crypto.randomUUID());
  try {
    const target=await createItem(db,ws,actor,"point",point);
    const task=await createItem(db,ws,actor,"task",null);
    await expect(patchItem(db,target.id,actor,{relatedItemId:task.id})).rejects.toThrow();
    await expect(patchItem(db,task.id,actor,{relatedItemId:task.id})).rejects.toThrow();
    await expect(patchItem(db,task.id,actor,{relatedItemId:crypto.randomUUID()})).rejects.toThrow();
    expect(JSON.parse(await exportPersonalArchive(db)).format).toBe("green-core/personal-local@1");
    await patchItem(db,task.id,actor,{relatedItemId:target.id});
    await patchItem(db,target.id,actor,{title:"Ny møteplass"});
    const committed=(await db.items.get(task.id))!;
    expect(committed.geometry).toBeNull();
    expect(linkTarget(committed,await liveItems(db,ws))?.title).toBe("Ny møteplass");
    expect(toBriefText(await liveItems(db,ws),"2026-12-02T12:00:00Z")).toContain("Tilknyttet kartelement:\n  Ny møteplass");
    const exchange=fromGeoJSON(toGeoJSON(await liveItems(db,ws),{workspaceName:"Test",exportedAt:"2026-12-02T12:00:00Z"}));
    expect(exchange.unresolvedLinks).toEqual([{index:(await liveItems(db,ws)).findIndex(i=>i.id===task.id),sourceItemId:target.id}]);
    expect(exchange.fields.every(i=>!i.relatedItemId)).toBe(true);
    await deleteItem(db,target.id,actor);
    expect(linkTarget(committed,await liveItems(db,ws))).toBeUndefined();
    const saved=await exportPersonalArchive(db);
    expect(JSON.parse(saved).format).toBe("green-core/personal-local@2");
    const wrongVersion=JSON.parse(saved);wrongVersion.format="green-core/personal-local@1";
    await expect(restorePersonalArchive(dest,JSON.stringify(wrongVersion))).rejects.toThrow();
    expect(await dest.items.count()).toBe(0);
    await restorePersonalArchive(dest,saved);
    expect(await dest.items.toArray()).toEqual(await db.items.toArray());
    expect(await dest.outbox.toArray()).toEqual(await db.outbox.toArray());
    expect(linkTarget((await dest.items.get(task.id))!,await liveItems(dest,ws))).toBeUndefined();
    await restoreDeletedItem(dest,target.id);
    expect(linkTarget((await dest.items.get(task.id))!,await liveItems(dest,ws))?.id).toBe(target.id);
    await patchItem(dest,task.id,actor,{relatedItemId:null});
    expect((await dest.items.get(task.id))?.relatedItemId).toBeNull();
  } finally {await db.delete();await dest.delete();}
});
test("reject links across workspaces and to other tasks",async()=>{
 const db=new GreenCoreDB("link-scope-"+crypto.randomUUID());
 try{
   const task=await createItem(db,ws,actor,"task",null);
   const otherTask=await createItem(db,ws,actor,"task",point);
   const foreign=await createItem(db,crypto.randomUUID(),"fixture","point",point);
   const shared=await createItem(db,foreign.workspaceId,"fixture","task",null);
   await expect(patchItem(db,task.id,actor,{relatedItemId:foreign.id})).rejects.toThrow();
   await expect(patchItem(db,task.id,actor,{relatedItemId:otherTask.id})).rejects.toThrow();
   // Inside one group a task may link to that group's place (GC-ADR-005 A20).
   expect((await patchItem(db,shared.id,"fixture",{relatedItemId:foreign.id})).relatedItemId).toBe(foreign.id);
   await expect(patchItem(db,shared.id,"fixture",{relatedItemId:otherTask.id})).rejects.toThrow();
   expect((await db.items.get(task.id))?.relatedItemId).toBeUndefined();
 }finally{await db.delete();}
});
