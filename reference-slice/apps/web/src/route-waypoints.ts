import { PERSONAL_WORKSPACE_ID, positionKey, waypointName, type WaypointName, type Geometry, type Item } from "@gc/domain";
import type { GreenCoreDB } from "./local-db.ts";
import { patchItem } from "./repo.ts";
import { t, catalogLabel } from "./i18n.ts";
import { coordinateText, replacePersonalGeometry } from "./coordinate-geometry.ts";

export const MAX_EDITABLE_WAYPOINTS=100;
export type Line = Extract<Geometry, { type: "LineString" }>;

// Keep complete positions, including any additional ordinates, and never
// derive a new route or copy geometry to a second record.
export function moveWaypoint(line: Line, from: number, to: number): Line {
  const count = line.coordinates.length;
  if (count>MAX_EDITABLE_WAYPOINTS || ![from, to].every(i => Number.isInteger(i) && i >= 0 && i < count) || from === to)
    throw new Error("Invalid waypoint move");
  const coordinates = line.coordinates.slice();
  const point = coordinates[from]!;
  coordinates.splice(from, 1);
  coordinates.splice(to, 0, point);
  return { type: "LineString", coordinates };
}

// Check the snapshot inside the same transaction as the normal item/outbox
// write. A stale tab must not overwrite a newer geometry or restore a deletion.
export async function movePersonalWaypoint(db: GreenCoreDB, id: string, actor: string, expected: Line, from: number, to: number) {
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const current = await db.items.get(id);
    if (!current || current.deleted ||
        current.kind !== "line" || current.geometry?.type !== "LineString" ||
        JSON.stringify(current.geometry.coordinates) !== JSON.stringify(expected.coordinates))
      throw new Error("Route changed or unavailable");
    const next=moveWaypoint(current.geometry, from, to);
    if(coordinateText(current.geometry)!==null&&actor==="local-user") return replacePersonalGeometry(db,id,current.geometry,next);
    // Preserve the existing ordinate-aware reorder for imported non-2D lines.
    return patchItem(db, id, actor, { geometry: next });
  });
}

// Stop names belong to the route on whichever map it is: the personal map, or a group's map (A20).
export async function namePersonalWaypoint(db:GreenCoreDB,id:string,expected:Line,expectedNames:readonly WaypointName[],position:WaypointName["position"],name:string,actor="local-user"){
  return db.transaction("rw",db.items,db.outbox,db.meta,async()=>{
    const row=await db.items.get(id);
    if(!row||row.deleted||row.kind!=="line"||row.geometry?.type!=="LineString"||
       JSON.stringify(row.geometry)!==JSON.stringify(expected)||JSON.stringify(row.waypointNames??[])!==JSON.stringify(expectedNames))
      throw Error("Route changed or unavailable");
    const key=positionKey(position);
    if(row.geometry.coordinates.filter(point=>positionKey(point)===key).length!==1)throw Error("Ambiguous waypoint");
    const names=(row.waypointNames??[]).filter(entry=>positionKey(entry.position)!==key);
    const cleaned=name.trim();
    if(cleaned)names.push({position,name:cleaned});
    return patchItem(db,id,actor,{waypointNames:names});
  });
}
export function orderedWaypointLines(item:Item):string[]{
  if(item.kind!=="line"||item.geometry?.type!=="LineString")return [];
  return item.geometry.coordinates.map((point,index)=>{
    const name=waypointName(item,point);
    return (index+1)+". "+point.join(", ")+(name?" — "+name:"");
  });
}

export function routeText(item: Item): string {
  if (item.deleted || item.workspaceId !== PERSONAL_WORKSPACE_ID || item.kind !== "line" || item.geometry?.type !== "LineString")
    throw new Error("Route unavailable");
  const title = (item.title || t.untitled("line")).replace(/\r\n?/g, "\n").split("\n").map(s => "  " + s).join("\n");
  return [t.routeHeading, t.routeDisclosure, t.routePrivate, t.routeTitle + ":", title,
    t.sourceType+": "+catalogLabel(t.sources,item.sourceType),t.verification+": "+catalogLabel(t.verifications,item.verification),
    t.observedAt+": "+(item.observedAt??t.notRecorded),t.validUntil+": "+(item.validUntil??t.notRecorded),t.updatedAt+": "+item.updatedAt, t.routeCoordinates,
    ...orderedWaypointLines(item)].join("\n") + "\n";
}
