import { PERSONAL_WORKSPACE_ID, type Style } from "@gc/domain";
import type { GreenCoreDB, LocalItem } from "./local-db.ts";
import { createPersonalTemplateTask } from "./repo.ts";
import { TEMPLATE_SEED_IDS, type TemplateId } from "./template-identities.ts";
export type { TemplateId } from "./template-identities.ts";
import { t } from "./i18n.ts";

export function templateTasks(id: TemplateId): readonly string[] {
  if (!Object.hasOwn(t.activityTemplates,id)) throw Error("Unknown template");
  const tasks = t.activityTemplates[id].tasks;
  if (tasks.length !== TEMPLATE_SEED_IDS[id].length) throw Error("Template translation does not match seed registry");
  return tasks;
}

// Seed only explicitly selected task titles. Existing matching live tasks
// remain untouched (including completed or cancelled tasks). There is no
// second copy of the task list in a template-specific store.
export async function applyActivityTemplate(db:GreenCoreDB,id:TemplateId,indices:readonly number[],style?:Style) {
  const tasks=templateTasks(id);
  if(!indices.length||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=tasks.length))
    throw Error("Invalid selection");
  return db.transaction("rw",db.items,db.outbox,db.meta,async()=>{
    const existing=await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray();
    const normalize=(s:string)=>s.trim().normalize("NFC").toLocaleLowerCase("nb-NO");
    const titles=new Map(existing.filter(x=>!x.deleted&&x.kind==="task").map(x=>[normalize(x.title),x]));
    const present:LocalItem[]=[];
    const added:LocalItem[]=[];
    let skipped=0;
    for(const i of indices){
      const title=tasks[i]!, seedId=TEMPLATE_SEED_IDS[id][i]!;
      const seed=await db.items.get(seedId);
      if(seed){
        if(seed.workspaceId!==PERSONAL_WORKSPACE_ID||seed.kind!=="task"||seed.createdBy!=="local-user"||seed.updatedBy!=="local-user"||seed.version!==0||seed.syncState!=="pending") throw Error("Template identity collision");
        if(!seed.deleted)present.push(seed);
        skipped++;continue; // A deleted seed is never silently recreated or restored.
      }
      const key=normalize(title),match=titles.get(key);
      if(match){present.push(match);skipped++;continue;}
      const row=await createPersonalTemplateTask(db,seedId,title,style);
      added.push(row);present.push(row);titles.set(key,row);
    }
    return {added,skipped,present};
  });
}
