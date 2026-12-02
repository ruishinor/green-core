import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { PERSONAL_WORKSPACE_ID as ws } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, deleteItem, patchItem } from "../apps/web/src/repo.ts";
import { exportExerciseArchive, restoreExerciseArchive, exportPersonalArchive, restorePersonalArchive, EXERCISE_ARCHIVE_FORMAT } from "../apps/web/src/workspace-archive.ts";
import { eraseExerciseData } from "../apps/web/src/exercise-data.ts";
import { journalNamespace, workspaceDbName } from "../apps/web/src/workspace-mode.ts";
import { writeDraft, scopedDraftKeys } from "../apps/web/src/draft-journal.ts";
function memoryStorage(){
 const data=new Map<string,string>();
 return {get length(){return data.size;},key:(i:number)=>[...data.keys()][i]??null,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
}
test("exercise-only backup and scoped erase preserve personal records and journal, restore exact exercise data",async()=>{
 const exercise=new GreenCoreDB(workspaceDbName("exercise")),personal=new GreenCoreDB("personal-lifecycle-"+crypto.randomUUID()),empty=new GreenCoreDB("personal-empty-"+crypto.randomUUID());
 const store=memoryStorage(),ns=journalNamespace("exercise",ws);
 try {
  const own=await createItem(personal,ws,"local-user","task",null);
  const e=await createItem(exercise,ws,"local-user","task",null);
  await patchItem(exercise,e.id,"local-user",{title:"Synthetic exercise",priority:"high"});
  await deleteItem(exercise,e.id,"local-user");
  const saved=await exercise.items.toArray(),ops=await exercise.outbox.toArray();
  const personalBackup=await exportPersonalArchive(personal);
  const backup=await exportExerciseArchive(exercise);
  expect(JSON.parse(backup).format).toBe(EXERCISE_ARCHIVE_FORMAT);
  await expect(restorePersonalArchive(empty,backup)).rejects.toThrow();
  await expect(restoreExerciseArchive(exercise,personalBackup,store)).rejects.toThrow();
  await expect(restoreExerciseArchive(exercise,backup,store)).rejects.toThrow(/empty/);
  await expect(exportExerciseArchive(personal)).rejects.toThrow();
  const personalDraft=writeDraft(store,ws+":item:title","personal","Private");
  const unrelated=writeDraft(store,ns+"-other:item:title","other","Unrelated");
  writeDraft(store,ns+":item:title","exercise","Synthetic");
  store.setItem("gc-draft-v1:"+ns+":malformed","{");
  await expect(eraseExerciseData(personal,store)).rejects.toThrow();
  await eraseExerciseData(exercise,store);
  expect(await exercise.items.count()).toBe(0);expect(await exercise.outbox.count()).toBe(0);
  expect(await personal.items.get(own.id)).toBeDefined();
  expect(store.getItem(personalDraft.key)).toBe(personalDraft.raw);
  expect(store.getItem(unrelated.key)).toBe(unrelated.raw);
  expect(scopedDraftKeys(store,ns)).toEqual([]);
  writeDraft(store,ns+":item:title","old","Old exercise");
  await expect(restoreExerciseArchive(exercise,backup,store)).rejects.toThrow(/drafts/);
  expect(await exercise.items.count()).toBe(0);
  await eraseExerciseData(exercise,store);
  await restoreExerciseArchive(exercise,backup,store);
  expect(await exercise.items.toArray()).toEqual(saved);
  expect(await exercise.outbox.toArray()).toEqual(ops);
 } finally {await exercise.delete();await personal.delete();await empty.delete();}
});
test("failed draft erase does not remove committed exercise data; foreign data fails closed",async()=>{
 const db=new GreenCoreDB(workspaceDbName("exercise")),store=memoryStorage(),ns=journalNamespace("exercise",ws);
 try{
  const item=await createItem(db,ws,"local-user","task",null);
  writeDraft(store,ns+":item:title","a","Synthetic");
  const denied={...store,get length(){return store.length;},removeItem:()=>{throw Error("denied");}};
  await expect(eraseExerciseData(db,denied)).rejects.toThrow("denied");
  expect(await db.items.get(item.id)).toBeDefined();expect(await db.outbox.count()).toBe(1);
  const foreign=await createItem(db,crypto.randomUUID(),"other","task",null);
  await expect(eraseExerciseData(db,store)).rejects.toThrow(/scope/);
  expect(await db.items.get(foreign.id)).toBeDefined();expect(scopedDraftKeys(store,ns)).toHaveLength(1);
 } finally {await db.delete();}
});
