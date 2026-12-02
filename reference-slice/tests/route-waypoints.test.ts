import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { PERSONAL_WORKSPACE_ID as ws } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, deleteItem, patchItem } from "../apps/web/src/repo.ts";
import { getLanguage, setLanguage, t } from "../apps/web/src/i18n.ts";
import { movePersonalWaypoint, moveWaypoint, routeText, type Line } from "../apps/web/src/route-waypoints.ts";
import { exportPersonalArchive, restorePersonalArchive } from "../apps/web/src/workspace-archive.ts";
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
    await expect(movePersonalWaypoint(db, shared.id, "actor", line, 0, 1)).rejects.toThrow();
  } finally { await db.delete(); await dest.delete(); }
});

test("large lines cannot be reordered through the bounded editor",()=>{expect(()=>moveWaypoint({type:"LineString",coordinates:Array.from({length:101},()=>[10,60])},0,1)).toThrow();});

test("route handover keeps full coordinates and provenance in both languages",async()=>{
 const db=new GreenCoreDB("route-language-"+crypto.randomUUID());
 const before=getLanguage();
 try {
  const row=await createItem(db,ws,"local-user","line",line);
  const stamp="2026-12-03T09:00:00.000Z";
  const saved=await patchItem(db,row.id,"local-user",{title:"Øvingsrute",validUntil:stamp,verification:"confirmed"});
  setLanguage("nb");
  expect(t.routeFilename).toBe("green-core-rutepunkter.txt");
  expect(routeText(saved)).toContain("Gyldig til: "+stamp);
  setLanguage("en");
  expect(t.routeFilename).toBe("green-core-waypoints.txt");
  const text=routeText(saved);
  expect(text).toContain("Øvingsrute");
  expect(text).toContain(t.verification+": "+t.verifications.confirmed);
  expect(text).toContain(t.validUntil+": "+stamp);
  expect(text).toContain("1. 11, 60, 3");
  expect(text).toContain("2. 12, 61, 4");
 } finally {setLanguage(before);await db.delete();}
});
