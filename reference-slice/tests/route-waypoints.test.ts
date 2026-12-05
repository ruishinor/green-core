import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { PERSONAL_WORKSPACE_ID as ws } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, deleteItem, patchItem } from "../apps/web/src/repo.ts";
import { movePersonalWaypoint, moveWaypoint, namePersonalWaypoint, routeText, type Line } from "../apps/web/src/route-waypoints.ts";
import { exportPersonalArchive, restorePersonalArchive, PERSONAL_WAYPOINT_ARCHIVE_FORMAT, EXERCISE_WAYPOINT_ARCHIVE_FORMAT, exportExerciseArchive, restoreExerciseArchive } from "../apps/web/src/workspace-archive.ts";
const line: Line = { type: "LineString", coordinates: [[11, 60, 3], [12, 61, 4], [13, 62, 5]] };
test("reordering preserves coordinates and identity, persists to archive and rejects stale/deleted/shared writes", async () => {
  const db = new GreenCoreDB("route-" + crypto.randomUUID());
  const dest = new GreenCoreDB("route-copy-" + crypto.randomUUID());
  try {
    const item = await createItem(db, ws, "local-user", "line", line);
    await patchItem(db, item.id, "local-user", { title: "Møteplass", note: "Behold notat" });
    const firstExpected: Line = { type: "LineString", coordinates: [[12, 61, 4], [11, 60, 3], [13, 62, 5]] };
    const secondExpected: Line = { type: "LineString", coordinates: [[11, 60, 3], [13, 62, 5], [12, 61, 4]] };
    const results = await Promise.allSettled([
      movePersonalWaypoint(db, item.id, "local-user", line, 0, 1),
      movePersonalWaypoint(db, item.id, "local-user", line, 2, 1),
    ]);
    expect(results.map(result => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    const expected = results[0]?.status === "fulfilled" ? firstExpected : secondExpected;
    const saved = (await db.items.get(item.id))!;
    expect(saved).toMatchObject({ id: item.id, geometry: expected, title: "Møteplass", note: "Behold notat" });
    expect(await db.items.count()).toBe(1);
    expect((await db.outbox.toArray())[0]?.op).toMatchObject({ type: "create", fields: { geometry: expected } });
    expect(routeText(saved)).toContain(expected.coordinates.map((p,i)=>`${i+1}. ${p.join(", ")}`).join("\n"));
    expect(() => moveWaypoint(line, -1, 0)).toThrow();
    expect(() => moveWaypoint(line, 0, 3)).toThrow();
    await restorePersonalArchive(dest, await exportPersonalArchive(db));
    expect(await dest.items.get(item.id)).toEqual(saved);
    await deleteItem(db, item.id, "local-user");
    await expect(movePersonalWaypoint(db, item.id, "local-user", expected, 0, 1)).rejects.toThrow();
    const shared = await createItem(db, crypto.randomUUID(), "actor", "line", line);
    // A route on a group's map can be reordered too (GC-ADR-005 A20).
    expect((await movePersonalWaypoint(db, shared.id, "actor", line, 0, 1)).geometry).toEqual(moveWaypoint(line, 0, 1));
  } finally { await db.delete(); await dest.delete(); }
});

test("large lines cannot be reordered through the bounded editor",()=>{expect(()=>moveWaypoint({type:"LineString",coordinates:Array.from({length:101},()=>[10,60])},0,1)).toThrow();});

test("named waypoint survives order, geometry edits, archive and GeoJSON without reassignment",async()=>{
 const db=new GreenCoreDB("named-"+crypto.randomUUID()),dest=new GreenCoreDB("named-copy-"+crypto.randomUUID());
 const g:Line={type:"LineString",coordinates:[[11,60],[12,61],[13,62]]};
 try{
  const item=await createItem(db,ws,"local-user","line",g);
  const named=await namePersonalWaypoint(db,item.id,g,[],g.coordinates[1]!,"Møtested");
  expect(named.waypointNames).toEqual([{position:[12,61],name:"Møtested"}]);
  await expect(namePersonalWaypoint(db,item.id,g,[],g.coordinates[0]!,"Stale")).rejects.toThrow();
  const reordered=await movePersonalWaypoint(db,item.id,"local-user",g,1,0);
  expect(routeText(reordered)).toContain("1. 12, 61 — Møtested");
  expect(reordered.waypointNames).toEqual(named.waypointNames);
  const {replacePersonalGeometry}=await import("../apps/web/src/coordinate-geometry.ts");
  const changed:Line={type:"LineString",coordinates:[[12.5,61],[11,60],[13,62]]};
  await expect(replacePersonalGeometry(db,item.id,reordered.geometry!,changed)).rejects.toThrow(/unique/);
  const added:Line={type:"LineString",coordinates:[[12,61],[11,60],[11.5,60.5],[13,62]]};
  const edited=await replacePersonalGeometry(db,item.id,reordered.geometry!,added);
  expect(edited.waypointNames).toEqual(named.waypointNames);
  const backup=await exportPersonalArchive(db);
  expect(JSON.parse(backup).format).toBe(PERSONAL_WAYPOINT_ARCHIVE_FORMAT);
  await restorePersonalArchive(dest,backup);
  expect(await dest.items.get(item.id)).toEqual(edited);
  const {toGeoJSON,fromGeoJSON}=await import("../apps/web/src/io.ts");
  const report=fromGeoJSON(toGeoJSON([edited],{workspaceName:"Synthetic",exportedAt:new Date().toISOString()}));
  expect(report.fields[0]?.waypointNames).toEqual(named.waypointNames);
  const malformed=toGeoJSON([edited],{workspaceName:"Synthetic",exportedAt:new Date().toISOString()});
  malformed.features[0]!.properties.waypointNames=[{position:[0,0],name:"Wrong"}];
  expect(fromGeoJSON(malformed).skipped).toHaveLength(1);
  await namePersonalWaypoint(db,item.id,added,edited.waypointNames!,g.coordinates[1]!,"");
  expect((await replacePersonalGeometry(db,item.id,added,changed)).waypointNames).toEqual([]);
  const shared=await createItem(db,crypto.randomUUID(),"member","line",g);
  // Stop names on a group's map are the group's own (A20); they still have to name a point of the route.
  expect((await patchItem(db,shared.id,"member",{waypointNames:[{position:[12,61],name:"Group stop"}]})).waypointNames).toEqual([{position:[12,61],name:"Group stop"}]);
  await expect(patchItem(db,shared.id,"member",{waypointNames:[{position:[0,0],name:"Nowhere"}]})).rejects.toThrow();
 }finally{await db.delete();await dest.delete();}
});
test("ambiguous coordinates cannot carry names and exercise archive stays distinct",async()=>{
 const db=new GreenCoreDB("green-core-exercise-v1"),personal=new GreenCoreDB("named-private-"+crypto.randomUUID());
 const g:Line={type:"LineString",coordinates:[[11,60],[12,61],[11,60]]};
 const store={length:0,key:()=>null,getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
 try{
  const item=await createItem(db,ws,"local-user","line",g);
  await expect(namePersonalWaypoint(db,item.id,g,[],g.coordinates[0]!,"Ambiguous")).rejects.toThrow();
  await namePersonalWaypoint(db,item.id,g,[],g.coordinates[1]!,"Synthetic");
  const archive=await exportExerciseArchive(db);
  expect(JSON.parse(archive).format).toBe(EXERCISE_WAYPOINT_ARCHIVE_FORMAT);
  await expect(restorePersonalArchive(personal,archive)).rejects.toThrow();
  await db.delete();
  const reopened=new GreenCoreDB("green-core-exercise-v1");
  try{await restoreExerciseArchive(reopened,archive,store);expect((await reopened.items.get(item.id))?.waypointNames).toEqual([{position:[12,61],name:"Synthetic"}]);}finally{await reopened.delete();}
 }finally{await db.delete();await personal.delete();}
});
