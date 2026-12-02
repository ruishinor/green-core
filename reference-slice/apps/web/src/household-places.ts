import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB, LocalItem } from "./local-db.ts";
import { patchItem } from "./repo.ts";
import { isExerciseDatabase } from "./workspace-mode.ts";
import { TEMPLATE_SEED_IDS } from "./template-identities.ts";
const seeds: ReadonlySet<string> = new Set(TEMPLATE_SEED_IDS.household);
const isTask=(row:LocalItem)=>!row.deleted && row.workspaceId===PERSONAL_WORKSPACE_ID && row.kind==="task" && seeds.has(row.id);
const isPoint=(row:LocalItem)=>!row.deleted && row.workspaceId===PERSONAL_WORKSPACE_ID && row.kind!=="task" && row.geometry?.type==="Point";
export function householdPlaceRows(items:readonly LocalItem[]){
 const tasks=items.filter(isTask);
 const points=items.filter(isPoint);
 const byId=new Map(points.map(row=>[row.id,row]));
 return {tasks:tasks.map(task=>({task,point:task.relatedItemId?byId.get(task.relatedItemId):undefined})),points};
}
export async function linkHouseholdPlace(db:GreenCoreDB,taskId:string,expected:string|null,targetId:string|null){
 if(isExerciseDatabase(db.name))throw Error("Household places require the personal workspace");
 return db.transaction("rw",db.items,db.outbox,db.meta,async()=>{
  const task=await db.items.get(taskId);
  if(!task||!isTask(task)||(task.relatedItemId??null)!==expected)throw Error("Household task changed");
  if(targetId!==null){const target=await db.items.get(targetId);if(!target||!isPoint(target))throw Error("Point unavailable");}
  return patchItem(db,taskId,"local-user",{relatedItemId:targetId});
 });
}
