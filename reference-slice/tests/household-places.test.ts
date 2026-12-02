import "fake-indexeddb/auto";
import {expect,test} from "vitest";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {applyActivityTemplate} from "../apps/web/src/activity-templates.ts";
import {createItem,patchItem,deleteItem,restoreDeletedItem} from "../apps/web/src/repo.ts";
import {householdPlaceRows,linkHouseholdPlace} from "../apps/web/src/household-places.ts";
import {exportPersonalArchive,restorePersonalArchive} from "../apps/web/src/workspace-archive.ts";
test("household references preserve a single authored point, reject stale or nonpoint links and recover with archive",async()=>{
 const db=new GreenCoreDB("household-"+crypto.randomUUID()),dest=new GreenCoreDB("household-copy-"+crypto.randomUUID());
 try{
  const task=(await applyActivityTemplate(db,"household",[2])).added[0]!;
  const place=await createItem(db,ws,"local-user","point",{type:"Point",coordinates:[11,60]});
  await patchItem(db,place.id,"local-user",{title:"Avtalt møtested"});
  const line=await createItem(db,ws,"local-user","line",{type:"LineString",coordinates:[[11,60],[12,61]]});
  await expect(linkHouseholdPlace(db,task.id,null,line.id)).rejects.toThrow();
  await linkHouseholdPlace(db,task.id,null,place.id);
  await expect(linkHouseholdPlace(db,task.id,null,null)).rejects.toThrow(/changed/);
  expect(await db.items.count()).toBe(3);
  expect(householdPlaceRows(await db.items.toArray()).tasks[0]?.point?.id).toBe(place.id);
  await deleteItem(db,place.id,"local-user");
  expect(householdPlaceRows(await db.items.toArray()).tasks[0]?.point).toBeUndefined();
  await expect(linkHouseholdPlace(db,task.id,place.id,place.id)).rejects.toThrow();
  await restorePersonalArchive(dest,await exportPersonalArchive(db));
  await restoreDeletedItem(dest,place.id);
  expect(householdPlaceRows(await dest.items.toArray()).tasks[0]?.point?.id).toBe(place.id);
  await linkHouseholdPlace(dest,task.id,place.id,null);
  expect((await dest.items.get(task.id))?.relatedItemId).toBeNull();
 }finally{await db.delete();await dest.delete();}
});
test("exercise and foreign workspaces cannot be used for household place association",async()=>{
 const exercise=new GreenCoreDB("green-core-exercise-v1"),personal=new GreenCoreDB("household-scope-"+crypto.randomUUID());
 try{
  const task=(await applyActivityTemplate(exercise,"household",[2])).added[0]!;
  const point=await createItem(exercise,ws,"local-user","point",{type:"Point",coordinates:[11,60]});
  await expect(linkHouseholdPlace(exercise,task.id,null,point.id)).rejects.toThrow();
  const own=(await applyActivityTemplate(personal,"household",[2])).added[0]!;
  const foreign=await createItem(personal,crypto.randomUUID(),"other","point",{type:"Point",coordinates:[11,60]});
  await expect(linkHouseholdPlace(personal,own.id,null,foreign.id)).rejects.toThrow();
  expect(householdPlaceRows(await personal.items.toArray()).points).toHaveLength(0);
 }finally{await exercise.delete();await personal.delete();}
});
