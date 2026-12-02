import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {PreparednessDB,savePreparedness} from "../apps/web/src/preparedness.ts";
import {EXERCISE_DATABASE_NAME,journalNamespace} from "../apps/web/src/workspace-mode.ts";
import {eraseExerciseStores,retentionDate,retentionDue,RETENTION_KEY} from "../apps/web/src/exercise-lifecycle.ts";
import {createItem} from "../apps/web/src/repo.ts";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
test("retention is an explicit review date, not a deletion action",()=>{
 expect(retentionDate(null)).toBeNull();
 expect(retentionDate("2026-12-02")).toBe("2026-12-02");
 expect(()=>retentionDate("2026-02-30")).toThrow();
 expect(()=>retentionDate("2026-1-1")).toThrow();
 expect(retentionDue("2026-12-02",new Date("2026-12-02T00:00:00Z"))).toBe(true);
 expect(retentionDue("2026-12-03",new Date("2026-12-02T23:59:59Z"))).toBe(false);
});
test("exercise erase removes scoped stores and malformed drafts without touching personal data",async()=>{
 const db=new GreenCoreDB(EXERCISE_DATABASE_NAME),personal=new GreenCoreDB("personal-fixture-"+crypto.randomUUID()),prep=new PreparednessDB("exercise"),privatePrep=new PreparednessDB("personal");
 await db.delete();await prep.delete();await privatePrep.delete();
 const exerciseKey="gc-draft-v1:"+journalNamespace("exercise",ws)+":fixture",personalKey="gc-draft-v1:"+ws+":fixture";
 const keys=new Map([[exerciseKey,"malformed"],[personalKey,"keep"],["gc-draft-v1:exercise-v1:other:fixture","keep"]]);
 const store={get length(){return keys.size;},key:(i:number)=>Array.from(keys.keys())[i]??null,removeItem:(key:string)=>{keys.delete(key);}};
 try{
  await createItem(db,ws,"local-user","task",null);
  await createItem(personal,ws,"local-user","task",null);
  await db.meta.put({key:RETENTION_KEY,value:"2026-12-02"});
  await savePreparedness(prep,{kind:"contact",label:"Exercise only",method:"Fixture"});
  await savePreparedness(privatePrep,{kind:"contact",label:"Personal only",method:"Fixture"});
  await expect(eraseExerciseStores(personal,prep,store)).rejects.toThrow();
  expect(keys.has(exerciseKey)).toBe(true);
  await expect(eraseExerciseStores(db,privatePrep,store)).rejects.toThrow();
  expect(await db.items.count()).toBe(1);
  await eraseExerciseStores(db,prep,store);
  expect(await db.items.count()).toBe(0);expect(await db.outbox.count()).toBe(0);expect(await db.meta.count()).toBe(0);expect(await prep.records.count()).toBe(0);
  expect(keys.has(exerciseKey)).toBe(false);expect(keys.get(personalKey)).toBe("keep");
  expect(await personal.items.count()).toBe(1);expect(await privatePrep.records.count()).toBe(1);
  await eraseExerciseStores(db,prep,store);
 }finally{await db.delete();await personal.delete();await prep.delete();await privatePrep.delete();}
});
