import Dexie,{type EntityTable} from "dexie";
import { z } from "zod";
import type { WorkspaceMode } from "./workspace-mode.ts";
import type {ExerciseTemplate,ExerciseAssignment} from "./exercise-planning-types.ts";

const label=z.string().trim().min(1).max(100);
// templateEligible: set only by the "Use in templates" toggle in Resources (O-4); absent means off.
// note: optional free text for the person's own use (owner feedback, 4 Dec 2026); absent on older records.
const base=z.object({id:z.uuid(),label,updatedAt:z.iso.datetime(),templateEligible:z.boolean().optional(),note:z.string().trim().min(1).max(500).optional()});
export const PreparednessRecord=z.discriminatedUnion("kind",[
 // address (handbook D2, O-6): how the place was chosen, so Resources can show "Storgata 1, 2000 Lillestrøm".
 base.extend({kind:z.literal("place"),longitude:z.number().min(-180).max(180),latitude:z.number().min(-90).max(90),
  address:z.object({label:z.string().trim().min(1).max(200),method:z.enum(["address","place","coordinates"]),municipality:z.string().trim().min(1).max(100).optional()}).strict().optional()}).strict(),
 base.extend({kind:z.literal("contact"),method:z.string().trim().max(160)}).strict(),
]);
export type PreparednessRecord=z.infer<typeof PreparednessRecord>;
export type PlaceAddress={label:string;method:"address"|"place"|"coordinates";municipality?:string};
export type PreparednessInput=({kind:"place";label:string;longitude:number;latitude:number;address?:PlaceAddress}|{kind:"contact";label:string;method:string})&{note?:string};
/** Device-only link from a template entry to a place or contact (O-4). */
export type TemplateLink={id:string;templateId:string;recordType:"place"|"contact";recordId:string};
/** Device-only links from a task created from a template to a place and contacts ("Who to contact"). */
export type TaskPrivateLinks={taskId:string;placeId?:string;contactIds:string[]};
export const preparednessDbName=(mode:WorkspaceMode)=>"green-core-preparedness-"+mode+"-v1";
// Local-only, separate from map item storage, outbox, shared sync and ordinary archive.
export class PreparednessDB extends Dexie {
 records!:EntityTable<PreparednessRecord,"id">;
 preferences!:EntityTable<{key:string;value:unknown},"key">;
 templates!:EntityTable<ExerciseTemplate,"id">;
 assignments!:EntityTable<ExerciseAssignment,"taskId">;
 templateLinks!:EntityTable<TemplateLink,"id">;
 taskLinks!:EntityTable<TaskPrivateLinks,"taskId">;
 constructor(mode:WorkspaceMode,name=preparednessDbName(mode)){super(name);this.version(1).stores({records:"id, kind"});this.version(2).stores({preferences:"key"});this.version(3).stores({templates:"id",assignments:"taskId"});
  // v4 (O-4): template links and task links stay on this device only.
  this.version(4).stores({templateLinks:"id, templateId",taskLinks:"taskId"});}
}
export async function savePreparedness(db:PreparednessDB,input:PreparednessInput,expected?:PreparednessRecord){
 const row=PreparednessRecord.parse({...input,id:expected?.id??crypto.randomUUID(),updatedAt:new Date().toISOString(),...(expected?.templateEligible!==undefined?{templateEligible:expected.templateEligible}:{})});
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
/** Resources › Use in templates (O-4): switch records on or off for templates. */
export async function setTemplateEligible(db:PreparednessDB,ids:readonly string[],eligible:boolean){
 return db.transaction("rw",db.records,async()=>{
  for(const id of ids){const row=await db.records.get(id);if(!row)throw Error("Record changed");await db.records.put(PreparednessRecord.parse({...row,templateEligible:eligible}));}
 });
}
