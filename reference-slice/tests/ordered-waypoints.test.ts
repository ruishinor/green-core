import "fake-indexeddb/auto";
import {test,expect} from "vitest";
import {PERSONAL_WORKSPACE_ID as ws} from "@gc/domain";
import {GreenCoreDB} from "../apps/web/src/local-db.ts";
import {createItem,deleteItem,patchItem} from "../apps/web/src/repo.ts";
import {commitWaypointMove,moveWaypoint} from "../apps/web/src/ordered-waypoints.ts";
import {toBriefText} from "../apps/web/src/brief-export.ts";
import {exportPersonalArchive,restorePersonalArchive} from "../apps/web/src/workspace-archive.ts";
const line={type:"LineString" as const,coordinates:[[10,60,5],[11,61,7],[12,62,9]]};
test("ordered waypoints preserve item identity, altitude, brief and backup",async()=>{
 const db=new GreenCoreDB("route-"+crypto.randomUUID()), dest=new GreenCoreDB("route-"+crypto.randomUUID());
 try {
  const row=await createItem(db,ws,"local-user","line",line);
  const changed=await commitWaypointMove(db,row.id,line,2,0);
  expect(changed.id).toBe(row.id);
  expect(changed.geometry).toEqual({type:"LineString",coordinates:[[12,62,9],[10,60,5],[11,61,7]]});
  expect(line.coordinates[0]).toEqual([10,60,5]);
  expect(await db.items.count()).toBe(1);
  expect(toBriefText([changed],"2026-12-02T12:00:00Z")).toContain("1. 12, 62\n  2. 10, 60\n  3. 11, 61");
  await expect(commitWaypointMove(db,row.id,line,0,1)).rejects.toThrow();
  expect((await db.items.get(row.id))?.geometry).toEqual(changed.geometry);
  await restorePersonalArchive(dest,await exportPersonalArchive(db));
  expect(await dest.items.toArray()).toEqual(await db.items.toArray());
  expect(await dest.outbox.toArray()).toEqual(await db.outbox.toArray());
  await deleteItem(db,row.id,"local-user");
  if(changed.geometry?.type!=="LineString")throw Error("unexpected geometry");
  await expect(commitWaypointMove(db,row.id,changed.geometry,0,1)).rejects.toThrow();
  const foreign=await createItem(db,crypto.randomUUID(),"fixture","line",line);
  await expect(commitWaypointMove(db,foreign.id,line,0,1)).rejects.toThrow();
  expect(()=>moveWaypoint(line,-1,0)).toThrow();
  expect(()=>moveWaypoint(line,0,0)).toThrow();
  expect(()=>moveWaypoint({type:"LineString",coordinates:Array.from({length:101},()=>[10,60])},0,1)).toThrow();
 } finally {await db.delete();await dest.delete();}
});
test("moving a waypoint does not overwrite an unrelated note",async()=>{
 const db=new GreenCoreDB("route-"+crypto.randomUUID());
 try {
  const row=await createItem(db,ws,"local-user","line",line);
  await patchItem(db,row.id,"local-user",{note:"Keep this"});
  expect((await commitWaypointMove(db,row.id,line,0,1)).note).toBe("Keep this");
 } finally {await db.delete();}
});
