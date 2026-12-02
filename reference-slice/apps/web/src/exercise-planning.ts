import {PERSONAL_WORKSPACE_ID,type Style} from "@gc/domain";
import type {GreenCoreDB,LocalItem} from "./local-db.ts";
import {PreparednessDB,preparednessDbName} from "./preparedness.ts";
import {isExerciseDatabase} from "./workspace-mode.ts";
import {createItem,patchItem} from "./repo.ts";
import {ExerciseTemplate,ExerciseAssignment,normalizeTask,type ExerciseTemplateInput} from "./exercise-planning-types.ts";
function scope(prep:PreparednessDB,db?:GreenCoreDB){
 if(prep.name!==preparednessDbName("exercise")||(db&&!isExerciseDatabase(db.name)))throw Error("Exercise scope required");
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const validTask=(row:LocalItem|undefined):row is LocalItem=>!!row&&!row.deleted&&row.workspaceId===PERSONAL_WORKSPACE_ID&&row.kind==="task";
export async function saveExerciseTemplate(prep:PreparednessDB,input:ExerciseTemplateInput,expected?:ExerciseTemplate){
 scope(prep);
 const next=ExerciseTemplate.parse({...input,id:expected?.id??crypto.randomUUID(),revision:crypto.randomUUID()});
 return prep.transaction("rw",prep.templates,async()=>{
  if(expected){if(!same(await prep.templates.get(expected.id),expected))throw Error("Template changed");await prep.templates.put(next);}
  else{if(await prep.templates.count()>=50)throw Error("Template limit");await prep.templates.add(next);}
  return next;
 });
}
export async function deleteExerciseTemplate(prep:PreparednessDB,expected:ExerciseTemplate){
 scope(prep);
 await prep.transaction("rw",prep.templates,async()=>{
  if(!same(await prep.templates.get(expected.id),expected))throw Error("Template changed");
  await prep.templates.delete(expected.id);
 });
}
export async function applyExerciseTemplate(prep:PreparednessDB,db:GreenCoreDB,expected:ExerciseTemplate,style?:Style){
 scope(prep,db);
 const current=ExerciseTemplate.parse(await prep.templates.get(expected.id));
 if(!same(current,expected))throw Error("Template changed");
 // Separate local stores cannot share a transaction. The exclusive exercise
 // session and UI write guard serialize template editing/application.
 // The ordinary item/outbox batch itself commits atomically.
 return db.transaction("rw",db.items,db.outbox,db.meta,async()=>{
  const live=(await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray()).filter(validTask);
  const titles=new Set(live.map(row=>normalizeTask(row.title)));
  const added:LocalItem[]=[];let skipped=0;
  for(const title of current.tasks){
   const key=normalizeTask(title);if(titles.has(key)){skipped++;continue;}
   const row=await createItem(db,PERSONAL_WORKSPACE_ID,"local-user","task",null,style);
   added.push(await patchItem(db,row.id,"local-user",{title}));titles.add(key);
  }
  return {added,skipped};
 });
}
export async function saveExerciseAssignment(prep:PreparednessDB,db:GreenCoreDB,taskId:string,role:ExerciseAssignment["role"],expected?:ExerciseAssignment){
 scope(prep,db);
 const row=ExerciseAssignment.parse({taskId,role,revision:crypto.randomUUID()});
 if(!validTask(await db.items.get(taskId)))throw Error("Exercise task unavailable");
 return prep.transaction("rw",prep.assignments,async()=>{
  if(!same(await prep.assignments.get(taskId),expected))throw Error("Assignment changed");
  if(!expected&&await prep.assignments.count()>=500)throw Error("Assignment limit");
  await prep.assignments.put(row);return row;
 });
}
export async function deleteExerciseAssignment(prep:PreparednessDB,expected:ExerciseAssignment){
 scope(prep);
 await prep.transaction("rw",prep.assignments,async()=>{
  if(!same(await prep.assignments.get(expected.taskId),expected))throw Error("Assignment changed");
  await prep.assignments.delete(expected.taskId);
 });
}
