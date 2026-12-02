import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {newItemFields} from "@gc/domain";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {importPersonalItems} from "../apps/web/src/repo.ts";
import {previewGeoJSON} from "../apps/web/src/import-preview.ts";
test("interchange cannot rebind geographic links or prerequisites",async()=>{
 const target=crypto.randomUUID(),prerequisite=crypto.randomUUID();
 const fields={...newItemFields("task",null),title:"Imported",relatedItemId:target,prerequisiteTaskIds:[prerequisite],priority:"high" as const,dueAt:"2026-12-03T09:00:00.000Z",verification:"confirmed" as const};
 const preview=previewGeoJSON(JSON.stringify({type:"FeatureCollection",greenCore:{format:"green-core/items@1"},features:[{type:"Feature",geometry:null,properties:fields}]}));
 expect(preview.unresolvedLinks).toBe(2);expect(preview.fields[0]?.relatedItemId).toBeUndefined();expect(preview.fields[0]?.prerequisiteTaskIds).toBeUndefined();
 const db=new GreenCoreDB("import-links-"+crypto.randomUUID());
 try{
  const [row]=await importPersonalItems(db,[fields]);
  expect(row).toMatchObject({kind:"task",priority:"high",dueAt:fields.dueAt,verification:"unverified",sourceType:"reported_by_other"});
  expect(row?.relatedItemId).toBeUndefined();expect(row?.prerequisiteTaskIds).toBeUndefined();
 }finally{await db.delete();}
});
