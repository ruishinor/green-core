import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {PreparednessDB,savePreparedness,readPreparedness,removePreparedness} from "../apps/web/src/preparedness.ts";
import {preparednessFeatures} from "../apps/web/src/preparedness-overlay.ts";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {createItem,patchItem,deleteItem} from "../apps/web/src/repo.ts";
import {exportPersonalArchive} from "../apps/web/src/workspace-archive.ts";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
test("private and exercise preparedness records remain isolated; contacts never become map data",async()=>{
 const personal=new PreparednessDB("personal"),exercise=new PreparednessDB("exercise"),ordinary=new GreenCoreDB("prep-fixture-"+crypto.randomUUID());
 await personal.records.clear();await exercise.records.clear();
 try{
  const place=await savePreparedness(personal,{kind:"place",label:"Synthetic place",longitude:11,latitude:60});
  const contact=await savePreparedness(personal,{kind:"contact",label:"Synthetic contact",method:"Fixture only"});
  const newer=await savePreparedness(personal,{kind:"place",label:"Changed place",longitude:12,latitude:61},place);
  await expect(savePreparedness(personal,{kind:"place",label:"Stale",longitude:13,latitude:62},place)).rejects.toThrow();
  await expect(removePreparedness(personal,place)).rejects.toThrow();
  await expect(savePreparedness(personal,{kind:"place",label:"Bad",longitude:181,latitude:60})).rejects.toThrow();
  await savePreparedness(exercise,{kind:"contact",label:"Exercise fixture",method:"Never real"});
  const exPlace=await savePreparedness(exercise,{kind:"place",label:"Exercise meeting place",longitude:14,latitude:63});
  const rows=await readPreparedness(personal);
  expect(rows).toHaveLength(2);
  const data=preparednessFeatures(rows);
  expect(data.features).toEqual([{type:"Feature",geometry:{type:"Point",coordinates:[12,61]},properties:{kind:"place"}}]);
  expect(JSON.stringify(data)).not.toContain(contact.label);
  if(contact.kind!=="contact")throw Error("Expected contact");
  expect(JSON.stringify(data)).not.toContain(contact.method);
  expect(await ordinary.items.count()).toBe(0);expect(await ordinary.outbox.count()).toBe(0);
  expect(await exportPersonalArchive(ordinary)).not.toContain("Synthetic");
  const exerciseTask=await createItem(ordinary,ws,"local-user","task",{type:"Point",coordinates:[15,64]});
  await patchItem(ordinary,exerciseTask.id,"local-user",{title:"Sensitive test title"});
  const foreign=await createItem(ordinary,crypto.randomUUID(),"fixture","point",{type:"Point",coordinates:[16,65]});
  const removed=await createItem(ordinary,ws,"local-user","point",{type:"Point",coordinates:[17,66]});await deleteItem(ordinary,removed.id,"local-user");
  const projected=preparednessFeatures(await readPreparedness(exercise),await ordinary.items.toArray());
  expect(projected.features).toEqual([
   {type:"Feature",geometry:{type:"Point",coordinates:[14,63]},properties:{kind:"place"}},
   {type:"Feature",geometry:{type:"Point",coordinates:[15,64]},properties:{kind:"exercise"}},
  ]);
  expect(JSON.stringify(projected)).not.toContain(exerciseTask.id);
  expect(JSON.stringify(projected)).not.toContain(foreign.id);
  await removePreparedness(personal,newer);await removePreparedness(personal,contact);
  expect(await readPreparedness(personal)).toEqual([]);
  expect((await readPreparedness(exercise)).some(row=>row.id===exPlace.id)).toBe(true);
 }finally{await personal.delete();await exercise.delete();await ordinary.delete();}
});

test("private places and contacts keep an optional note; older records without one still read",async()=>{
 const db=new PreparednessDB("personal","prep-note-"+crypto.randomUUID());
 try{
  const old=await savePreparedness(db,{kind:"contact",label:"Synthetic neighbour",method:"Fixture"});
  expect(old.note).toBeUndefined();
  const noted=await savePreparedness(db,{kind:"contact",label:"Synthetic neighbour",method:"Fixture",note:"Has a spare key"},old);
  const place=await savePreparedness(db,{kind:"place",label:"Synthetic meeting place",longitude:11,latitude:60,note:"By the gate"});
  expect((await readPreparedness(db)).map(r=>r.note).sort()).toEqual(["By the gate","Has a spare key"]);
  await expect(savePreparedness(db,{kind:"place",label:"Too long",longitude:11,latitude:60,note:"x".repeat(501)})).rejects.toThrow();
  expect(noted.id).toBe(old.id);expect(place.kind).toBe("place");
 }finally{db.close();await db.delete();}
});
