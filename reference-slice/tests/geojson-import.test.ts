import "fake-indexeddb/auto";
import {test,expect,vi} from "vitest";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {importPersonalItems,createItem} from "../apps/web/src/repo.ts";
import {previewGeoJSON} from "../apps/web/src/import-preview.ts";
import {PERSONAL_WORKSPACE_ID,exportPersonalArchive,restorePersonalArchive} from "../apps/web/src/workspace-archive.ts";
const fixture={type:"FeatureCollection",features:[
 {type:"Feature",id:"foreign",geometry:{type:"Point",coordinates:[11,60]},properties:{name:"Møtepunkt"}},
 {type:"Feature",geometry:{type:"Point",coordinates:[999,60]},properties:{}},
 {type:"Feature",geometry:null,properties:{name:"Notat"}},
 null
]};
test("preview is bounded, reports skipped features and imports exactly the accepted subset atomically",async()=>{
 const db=new GreenCoreDB("import-"+crypto.randomUUID()),target=new GreenCoreDB("import-target-"+crypto.randomUUID());
 try{
  const existing=await createItem(db,PERSONAL_WORKSPACE_ID,"local-user","note",null);
  const preview=previewGeoJSON(JSON.stringify(fixture));
  expect(preview.skipped).toEqual([2,4]);
  expect(preview.fields.map(f=>f.title)).toEqual(["Møtepunkt","Notat"]);
  expect(await db.items.count()).toBe(1);
  const fail=vi.spyOn(db.outbox,"bulkAdd").mockRejectedValueOnce(new Error("synthetic failure"));
  try{await expect(importPersonalItems(db,preview.fields)).rejects.toThrow();}finally{fail.mockRestore();}
  expect(await db.items.toArray()).toEqual([existing]);
  expect(await db.outbox.count()).toBe(1);
  const rows=await importPersonalItems(db,preview.fields);
  expect(rows.map(r=>r.sourceType)).toEqual(["reported_by_other","reported_by_other"]);
  expect(rows.every(r=>r.verification==="unverified"&&r.id!=="foreign")).toBe(true);
  expect(await db.items.count()).toBe(3);expect(await db.outbox.count()).toBe(3);
  await restorePersonalArchive(target,await exportPersonalArchive(db));
  expect(await target.items.toArray()).toEqual(await db.items.toArray());
 }finally{await db.delete();await target.delete();}
});
test("rejects malformed, oversized, non-WGS84 and oversized collections",()=>{
 expect(()=>previewGeoJSON("{")).toThrow();
 expect(()=>previewGeoJSON(" ".repeat(2*1024*1024+1))).toThrow();
 expect(()=>previewGeoJSON(JSON.stringify({...fixture,crs:{type:"name",properties:{name:"EPSG:25832"}}}))).toThrow();
 expect(()=>previewGeoJSON(JSON.stringify({type:"FeatureCollection",features:Array(501).fill(fixture.features[0])}))).toThrow();
});
