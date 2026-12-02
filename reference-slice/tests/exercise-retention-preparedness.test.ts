import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {PreparednessDB,savePreparedness} from "../apps/web/src/preparedness.ts";
import {EXERCISE_DATABASE_NAME,journalNamespace} from "../apps/web/src/workspace-mode.ts";
import {retentionDate,retentionDue,saveExerciseRetention,readExerciseRetention} from "../apps/web/src/exercise-lifecycle.ts";
import {eraseExerciseData} from "../apps/web/src/exercise-data.ts";
import {createItem} from "../apps/web/src/repo.ts";
import {exportExerciseArchive} from "../apps/web/src/workspace-archive.ts";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
test("retention is an explicit review date, not a deletion action",()=>{
 expect(retentionDate(null)).toBeNull();
 expect(retentionDate("2026-12-02")).toBe("2026-12-02");
 expect(()=>retentionDate("2026-02-30")).toThrow();
 expect(()=>retentionDate("2026-1-1")).toThrow();
 expect(retentionDue("2026-12-02",new Date("2026-12-02T00:00:00Z"))).toBe(true);
 expect(retentionDue("2026-12-03",new Date("2026-12-02T23:59:59Z"))).toBe(false);
});

test("exercise erasure includes separate preparedness records and review date, not personal contacts",async()=>{
 const db=new GreenCoreDB(EXERCISE_DATABASE_NAME),prep=new PreparednessDB("exercise"),personal=new PreparednessDB("personal");
 const keys=new Map([["gc-draft-v1:"+journalNamespace("exercise",ws)+":fixture","malformed"],["gc-draft-v1:"+ws+":fixture","keep"]]);
 const store={get length(){return keys.size;},key:(i:number)=>Array.from(keys.keys())[i]??null,getItem:(k:string)=>keys.get(k)??null,setItem:(k:string,v:string)=>{keys.set(k,v);},removeItem:(k:string)=>{keys.delete(k);}};
 try{
  await createItem(db,ws,"local-user","task",null);
  await savePreparedness(prep,{kind:"contact",label:"Exercise fixture",method:"Synthetic"});
  await savePreparedness(personal,{kind:"contact",label:"Personal fixture",method:"Private"});
  await saveExerciseRetention(prep,"2026-12-02");
  await expect(saveExerciseRetention(personal,"2026-12-02")).rejects.toThrow();
  expect(await readExerciseRetention(prep)).toBe("2026-12-02");
  const backup=await exportExerciseArchive(db);
  expect(backup).not.toContain("Exercise fixture");expect(backup).not.toContain("exerciseRetentionUntil");
  await eraseExerciseData(db,store);
  expect(await db.items.count()).toBe(0);expect(await prep.records.count()).toBe(0);expect(await readExerciseRetention(prep)).toBeNull();
  expect(await personal.records.count()).toBe(1);expect(keys.get("gc-draft-v1:"+ws+":fixture")).toBe("keep");
 }finally{await db.delete();await prep.delete();await personal.delete();}
});
