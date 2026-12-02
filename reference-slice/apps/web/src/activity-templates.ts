import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB, LocalItem } from "./local-db.ts";
import { createItem, patchItem } from "./repo.ts";
import { t } from "./i18n.ts";

export type TemplateId = keyof typeof t.activityTemplates;
export function templateTasks(id: TemplateId): readonly string[] {
  if (!Object.hasOwn(t.activityTemplates,id)) throw Error("Unknown template");
  return t.activityTemplates[id].tasks;
}

// Seed only explicitly selected task titles. Existing matching live tasks
// remain untouched (including completed or cancelled tasks). There is no
// second copy of the task list in a template-specific store.
export async function applyActivityTemplate(db:GreenCoreDB,id:TemplateId,indices:readonly number[]) {
  const tasks=templateTasks(id);
  if(!indices.length||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=tasks.length))
    throw Error("Invalid selection");
  return db.transaction("rw",db.items,db.outbox,db.meta,async()=>{
    const existing=await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray();
    const titles=new Set(existing.filter(x=>!x.deleted&&x.kind==="task").map(x=>x.title));
    const added:LocalItem[]=[];
    let skipped=0;
    for(const i of indices){
      const title=tasks[i]!;
      if(titles.has(title)){skipped++;continue;}
      const item=await createItem(db,PERSONAL_WORKSPACE_ID,"local-user","task",null);
      const row=await patchItem(db,item.id,"local-user",{title});
      added.push(row);titles.add(title);
    }
    return {added,skipped};
  });
}
