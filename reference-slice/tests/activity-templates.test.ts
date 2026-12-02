import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {applyActivityTemplate,templateTasks} from "../apps/web/src/activity-templates.ts";
import {createItem,patchItem} from "../apps/web/src/repo.ts";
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
