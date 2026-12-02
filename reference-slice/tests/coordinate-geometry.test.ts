import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {createItem,patchItem,deleteItem} from "../apps/web/src/repo.ts";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
import {coordinateText,graphicalGeometrySupported,parseCoordinates,replacePersonalGeometry} from "../apps/web/src/coordinate-geometry.ts";
test("explicit coordinates retain longitude order, precision and polygon closure",()=>{
 expect(parseCoordinates("Point","11,05 59,95")).toEqual({type:"Point",coordinates:[11.05,59.95]});
 expect(parseCoordinates("LineString","11 60\n12 61")).toEqual({type:"LineString",coordinates:[[11,60],[12,61]]});
 expect(parseCoordinates("Polygon","11 60\n12 60\n12 61")).toEqual({type:"Polygon",coordinates:[[[11,60],[12,60],[12,61],[11,60]]]});
 for(const [type,value] of [["Point","11 91"],["Point","0x10 60"],["Point","11 60\n12 60"],["LineString","11 60\n11 60"],["Polygon","11 60\n12 61\n11 61\n12 60"],["Polygon","11 60\n12 60\n13 60"],["Polygon","179 60\n-179 60\n179 61"]] as const) expect(()=>parseCoordinates(type,value)).toThrow();
 expect(coordinateText({type:"Point",coordinates:[11,60,500]})).toBeNull();
});
test("replacement is atomic, retains other fields and rejects stale or deleted records",async()=>{
 const db=new GreenCoreDB("geometry-"+crypto.randomUUID());
 try{
  const first=parseCoordinates("Point","11 60"), next=parseCoordinates("Point","12 61");
  const item=await createItem(db,ws,"local-user","point",first);
  await patchItem(db,item.id,"local-user",{title:"Behold",note:"Æ ø å"});
  const edited=await replacePersonalGeometry(db,item.id,first,next);
  expect(edited).toMatchObject({id:item.id,title:"Behold",note:"Æ ø å",geometry:next});
  const before=await db.outbox.toArray();
  expect(before).toHaveLength(1);
  expect(before[0].op).toMatchObject({type:"create",fields:{geometry:next,title:"Behold"}});
  await expect(replacePersonalGeometry(db,item.id,first,next)).rejects.toThrow();
  expect(await db.outbox.toArray()).toEqual(before);
  await deleteItem(db,item.id,"local-user");
  const deleted=await db.outbox.toArray();
  await expect(replacePersonalGeometry(db,item.id,next,first)).rejects.toThrow();
  expect(await db.outbox.toArray()).toEqual(deleted);
  expect((await db.items.get(item.id))?.geometry).toEqual(next);
 }finally{await db.delete();}
});

test("graphical edit accepts only unchanged valid simple geometry",()=>{
 expect(graphicalGeometrySupported(parseCoordinates("Polygon","11 60\n12 60\n12 61"))).toBe(true);
 expect(graphicalGeometrySupported({type:"Polygon",coordinates:[[[11,60],[12,61],[11,61],[12,60],[11,60]]]})).toBe(false);
 expect(graphicalGeometrySupported({type:"Point",coordinates:[11,60,1]})).toBe(false);
 expect(graphicalGeometrySupported({type:"LineString",coordinates:[[11,60],[11,60]]})).toBe(false);
});
