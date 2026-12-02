import Dexie,{type EntityTable} from "dexie";
import { z } from "zod";
import type { WorkspaceMode } from "./workspace-mode.ts";
import type {ExerciseTemplate,ExerciseAssignment} from "./exercise-planning-types.ts";

const label=z.string().trim().min(1).max(100);
const base=z.object({id:z.uuid(),label,updatedAt:z.iso.datetime()});
export const PreparednessRecord=z.discriminatedUnion("kind",[
 base.extend({kind:z.literal("place"),longitude:z.number().min(-180).max(180),latitude:z.number().min(-90).max(90)}).strict(),
 base.extend({kind:z.literal("contact"),method:z.string().trim().max(160)}).strict(),
]);
export type PreparednessRecord=z.infer<typeof PreparednessRecord>;
export type PreparednessInput={kind:"place";label:string;longitude:number;latitude:number}|{kind:"contact";label:string;method:string};
export const preparednessDbName=(mode:WorkspaceMode)=>"green-core-preparedness-"+mode+"-v1";
// Local-only, separate from map item storage, outbox, shared sync and ordinary archive.
export class PreparednessDB extends Dexie {
 records!:EntityTable<PreparednessRecord,"id">;
 preferences!:EntityTable<{key:string;value:unknown},"key">;
 templates!:EntityTable<ExerciseTemplate,"id">;
 assignments!:EntityTable<ExerciseAssignment,"taskId">;
 constructor(mode:WorkspaceMode){super(preparednessDbName(mode));this.version(1).stores({records:"id, kind"});this.version(2).stores({preferences:"key"});this.version(3).stores({templates:"id",assignments:"taskId"});}
}
export async function savePreparedness(db:PreparednessDB,input:PreparednessInput,expected?:PreparednessRecord){
 const row=PreparednessRecord.parse({...input,id:expected?.id??crypto.randomUUID(),updatedAt:new Date().toISOString()});
 return db.transaction("rw",db.records,async()=>{
  if(expected){
   const current=await db.records.get(expected.id);
   if(!current||current.kind!==row.kind||JSON.stringify(current)!==JSON.stringify(expected))throw Error("Record changed");
   await db.records.put(row);
  }else{
   if(await db.records.count()>=200)throw Error("Preparedness record limit");
   await db.records.add(row);
  }
  return row;
 });
}
export async function removePreparedness(db:PreparednessDB,expected:PreparednessRecord){
 return db.transaction("rw",db.records,async()=>{
  const current=await db.records.get(expected.id);
  if(!current||JSON.stringify(current)!==JSON.stringify(expected))throw Error("Record changed");
  await db.records.delete(expected.id);
 });
}
export async function readPreparedness(db:PreparednessDB){
 return (await db.records.toArray()).map(row=>PreparednessRecord.parse(row));
}
