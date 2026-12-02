import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {createItem,patchItem,deleteItem,restoreDeletedItem,liveItems} from "../apps/web/src/repo.ts";
import {PERSONAL_WORKSPACE_ID as ws,exportPersonalArchive,restorePersonalArchive} from "../apps/web/src/workspace-archive.ts";
import {pendingPrerequisites} from "../apps/web/src/task-planning.ts";
import {toBriefText} from "../apps/web/src/brief-export.ts";
const actor="local-user";
test("priorities, deadlines and prerequisites persist, avoid cycles and restore exactly",async()=>{
 const db=new GreenCoreDB("plan-"+crypto.randomUUID()),dest=new GreenCoreDB("plan-dest-"+crypto.randomUUID());
 try{
  const a=await createItem(db,ws,actor,"task",null),b=await createItem(db,ws,actor,"task",null),c=await createItem(db,ws,actor,"task",null);
  const note=await createItem(db,ws,actor,"note",null);
  await patchItem(db,a.id,actor,{title:"Sjekk adkomst",priority:"high",dueAt:"2026-12-03T09:00:00.000Z",prerequisiteTaskIds:[b.id]});
  await patchItem(db,b.id,actor,{title:"Åpne port",prerequisiteTaskIds:[c.id]});
  await expect(patchItem(db,c.id,actor,{prerequisiteTaskIds:[a.id]})).rejects.toThrow(/Cyclic/);
  await expect(patchItem(db,a.id,actor,{prerequisiteTaskIds:[note.id]})).rejects.toThrow();
  await expect(patchItem(db,note.id,actor,{priority:"high"})).rejects.toThrow();
  await expect(patchItem(db,a.id,actor,{prerequisiteTaskIds:[b.id,b.id]})).rejects.toThrow();
  expect(pendingPrerequisites((await db.items.get(a.id))!,await liveItems(db,ws))).toEqual([b.id]);
  await patchItem(db,b.id,actor,{workStatus:"done"});
  expect(pendingPrerequisites((await db.items.get(a.id))!,await liveItems(db,ws))).toEqual([]);
  await deleteItem(db,b.id,actor);
  expect(pendingPrerequisites((await db.items.get(a.id))!,await liveItems(db,ws))).toEqual([b.id]);
  const data=await exportPersonalArchive(db);expect(JSON.parse(data).format).toBe("green-core/personal-local@3");
  await restorePersonalArchive(dest,data);expect(await dest.items.toArray()).toEqual(await db.items.toArray());
  await restoreDeletedItem(dest,b.id);expect(pendingPrerequisites((await dest.items.get(a.id))!,await liveItems(dest,ws))).toEqual([]);
  const text=toBriefText(await liveItems(dest,ws),"2026-12-02T12:00:00Z");
  expect(text).toContain("Prioritet: Høy");expect(text).toContain("Frist (UTC): 2026-12-03T09:00:00.000Z");expect(text).toContain("Åpne port · Ferdig");
 }finally{await db.delete();await dest.delete();}
});
test("opposite concurrent prerequisite writes cannot both commit",async()=>{
 const db=new GreenCoreDB("plan-concurrent-"+crypto.randomUUID());
 try{
  const a=await createItem(db,ws,actor,"task",null),b=await createItem(db,ws,actor,"task",null);
  const results=await Promise.allSettled([patchItem(db,a.id,actor,{prerequisiteTaskIds:[b.id]}),patchItem(db,b.id,actor,{prerequisiteTaskIds:[a.id]})]);
  expect(results.map(r=>r.status).sort()).toEqual(["fulfilled","rejected"]);
 }finally{await db.delete();}
});
