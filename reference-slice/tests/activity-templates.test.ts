import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {applyActivityTemplate,templateTasks} from "../apps/web/src/activity-templates.ts";
import {createItem,patchItem,deleteItem,restoreDeletedItem} from "../apps/web/src/repo.ts";
import {TEMPLATE_SEED_IDS} from "../apps/web/src/template-identities.ts";
import {exportPersonalArchive,restorePersonalArchive} from "../apps/web/src/workspace-archive.ts";
test("selected template tasks are ordinary private items; retry and concurrent apply skip exact matches",async()=>{
 const db=new GreenCoreDB("template-"+crypto.randomUUID()),dest=new GreenCoreDB("template-"+crypto.randomUUID());
 try{
  const title=templateTasks("household")[0]!;
  const old=await createItem(db,ws,"local-user","task",null);
  await patchItem(db,old.id,"local-user",{title,workStatus:"done",note:"Keep"});
  const outcomes=await Promise.all([applyActivityTemplate(db,"household",[0,1]),applyActivityTemplate(db,"household",[0,1])]);
  expect(outcomes.reduce((n,r)=>n+r.added.length,0)).toBe(1);
  expect(outcomes.reduce((n,r)=>n+r.skipped,0)).toBe(3);
  expect(await db.items.count()).toBe(2);
  expect(await db.outbox.count()).toBe(2);
  const unchanged=await db.items.get(old.id);
  expect(unchanged?.note).toBe("Keep");
  expect(unchanged?.workStatus).toBe("done");
  const rows=await db.items.toArray();
  expect(rows.every(r=>r.workspaceId===ws&&r.geometry===null&&r.sourceType==="plan")).toBe(true);
  await expect(applyActivityTemplate(db,"household",[2,100])).rejects.toThrow();
  await expect(applyActivityTemplate(db,"household",[2,2])).rejects.toThrow();
  expect(await db.items.toArray()).toEqual(rows);
  await restorePersonalArchive(dest,await exportPersonalArchive(db));
  expect(await dest.items.toArray()).toEqual(rows);
 }finally{await db.delete();await dest.delete();}
});

test("injected failure rolls back the entire selection and all outbox writes",async()=>{
 const db=new GreenCoreDB("template-rollback-"+crypto.randomUUID());
 try {let count=0;db.items.hook("creating",()=>{if(++count===2)throw Error("injected failure");});
 await expect(applyActivityTemplate(db,"event",[0,1,2])).rejects.toThrow();
 expect(await db.items.count()).toBe(0);expect(await db.outbox.count()).toBe(0);
 }finally{await db.delete();}
});
test("all five templates can be applied and normalized matches are retained",async()=>{
 const db=new GreenCoreDB("template-all-"+crypto.randomUUID());
 try{for(const id of ["cleanup","search","event","shelter","household"] as const){const indices=templateTasks(id).map((_,i)=>i);await applyActivityTemplate(db,id,indices);expect((await applyActivityTemplate(db,id,indices)).added).toHaveLength(0);}
 const title=templateTasks("household")[0]!;
 const row=(await db.items.toArray()).find(x=>x.title===title)!;
 await patchItem(db,row.id,"local-user",{title:" "+title.toUpperCase()+" ",workStatus:"done"});
 expect((await applyActivityTemplate(db,"household",[0])).skipped).toBe(1);
 expect((await db.items.get(row.id))?.workStatus).toBe("done");
 }finally{await db.delete();}
});

test("language-independent seed identity survives arbitrary rename, archive restore and tombstone",async()=>{
 const db=new GreenCoreDB("template-seed-"+crypto.randomUUID()), dest=new GreenCoreDB("template-seed-copy-"+crypto.randomUUID());
 try{
  const {added}=await applyActivityTemplate(db,"household",[0]);
  const row=added[0]!;
  expect(row.id).toBe(TEMPLATE_SEED_IDS.household[0]);
  await patchItem(db,row.id,"local-user",{title:"Water and food",note:"Keep",workStatus:"done",sourceType:"own_observation"});
  expect((await applyActivityTemplate(db,"household",[0])).skipped).toBe(1);
  expect(await db.items.count()).toBe(1);
  await restorePersonalArchive(dest,await exportPersonalArchive(db));
  expect((await applyActivityTemplate(dest,"household",[0])).added).toEqual([]);
  expect(await dest.items.get(row.id)).toMatchObject({title:"Water and food",note:"Keep",workStatus:"done"});
  await deleteItem(dest,row.id,"local-user");
  const retry=await applyActivityTemplate(dest,"household",[0]);
  expect(retry).toEqual({added:[],present:[],skipped:1});
  expect((await dest.items.get(row.id))?.deleted).toBe(true);
  expect(await dest.items.count()).toBe(1);
  await restoreDeletedItem(dest,row.id);
  expect((await dest.items.get(row.id))?.deleted).toBe(false);
 }finally{await db.delete();await dest.delete();}
});
test("all template seed UUIDs are distinct and translation slots match",()=>{
 const all=Object.values(TEMPLATE_SEED_IDS).flat();
 expect(new Set(all).size).toBe(all.length);
 for(const id of Object.keys(TEMPLATE_SEED_IDS) as (keyof typeof TEMPLATE_SEED_IDS)[])
  expect(templateTasks(id)).toHaveLength(TEMPLATE_SEED_IDS[id].length);
});

import {getLanguage,setLanguage} from "../apps/web/src/i18n.ts";
test("built-in seed identity survives language change",async()=>{
 const prior=getLanguage(),db=new GreenCoreDB("template-locale-"+crypto.randomUUID());
 try{setLanguage("nb");await applyActivityTemplate(db,"household",[0]);const first=(await db.items.toArray())[0];setLanguage("en");expect((await applyActivityTemplate(db,"household",[0])).added).toHaveLength(0);expect(await db.items.toArray()).toEqual([first]);}finally{setLanguage(prior);await db.delete();}
});
