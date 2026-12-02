import { Geometry, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB } from "./local-db.ts";
import { patchItem } from "./repo.ts";

type Line = Extract<Geometry, { type: "LineString" }>;
export const MAX_EDITABLE_WAYPOINTS = 100;
export function moveWaypoint(line: Line, from: number, to: number): Line {
  const valid = Geometry.parse(line);
  if (valid.type !== "LineString" || valid.coordinates.length > MAX_EDITABLE_WAYPOINTS ||
      !Number.isInteger(from) || !Number.isInteger(to) ||
      from < 0 || to < 0 || from >= valid.coordinates.length || to >= valid.coordinates.length || from === to)
    throw new Error("Invalid waypoint move");
  const coordinates = valid.coordinates.slice();
  const [point] = coordinates.splice(from, 1);
  coordinates.splice(to, 0, point!);
  return {type:"LineString", coordinates};
}

// Keep the existing item identity, archive format and outbox. Reject a stale
// geometry or tombstone inside the same transaction as the existing patch.
export async function commitWaypointMove(db: GreenCoreDB, id: string, expected: Line, from: number, to: number) {
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const row = await db.items.get(id);
    if (!row || row.deleted || row.workspaceId !== PERSONAL_WORKSPACE_ID || row.kind !== "line" ||
        row.geometry?.type !== "LineString" ||
        JSON.stringify(row.geometry.coordinates) !== JSON.stringify(expected.coordinates))
      throw new Error("Route changed or unavailable");
    return patchItem(db, id, "local-user", {geometry: moveWaypoint(row.geometry, from, to)});
  });
}
