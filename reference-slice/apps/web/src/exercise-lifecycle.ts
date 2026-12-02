import { GreenCoreDB } from "./local-db.ts";
import { PreparednessDB, preparednessDbName } from "./preparedness.ts";
import { EXERCISE_DATABASE_NAME,journalNamespace } from "./workspace-mode.ts";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";

export const EXERCISE_LOCK="green-core:exercise-edit-v1";
export const RETENTION_KEY="exerciseRetentionUntil";
const PREFIX="gc-draft-v1:"+journalNamespace("exercise",PERSONAL_WORKSPACE_ID)+":";
type JournalStore=Pick<Storage,"length"|"key"|"removeItem">;
export function retentionDate(value:unknown):string|null {
 if(value===null||value===undefined)return null;
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error("Invalid retention date");
 const date=new Date(value+"T00:00:00Z");
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw Error("Invalid retention date");
 return value;
}
export function retentionDue(value:string|null,now=new Date()):boolean {
 return value!==null&&now.toISOString().slice(0,10)>=value;
}
export async function withExerciseExclusive<T>(work:()=>Promise<T>):Promise<T>{
 if(!navigator.locks)throw Error("Exclusive exercise lock unavailable");
 return navigator.locks.request(EXERCISE_LOCK,{mode:"exclusive",ifAvailable:true},async lock=>{
  if(!lock)throw Error("Close exercise tabs before continuing");
  return work();
 });
}
export async function eraseExerciseStores(db:GreenCoreDB,prep:PreparednessDB,store:JournalStore){
 if(db.name!==EXERCISE_DATABASE_NAME||prep.name!==preparednessDbName("exercise"))throw Error("Wrong exercise scope");
 // Collect first: removing entries shifts Storage indexes. Include unreadable
 // drafts in this exact namespace, but never touch personal journals.
 const keys:string[]=[];
 for(let i=0;i<store.length;i++){const key=store.key(i);if(key?.startsWith(PREFIX))keys.push(key);}
 for(const key of keys)store.removeItem(key);
 await db.transaction("rw",db.items,db.outbox,db.meta,db.recovery,async()=>{
  await db.items.clear();await db.outbox.clear();await db.meta.clear();await db.recovery.clear();
 });
 await prep.records.clear();
 // Each store is separately durable. A failed later operation is a partial
 // erasure, never a success; caller reports failure and offers an explicit retry.
 if(await db.items.count()||await db.outbox.count()||await db.meta.count()||await db.recovery.count()||await prep.records.count())throw Error("Exercise data remains");
 for(let i=0;i<store.length;i++)if(store.key(i)?.startsWith(PREFIX))throw Error("Exercise draft remains");
}
