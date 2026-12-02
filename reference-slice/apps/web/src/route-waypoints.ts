import { PERSONAL_WORKSPACE_ID, type Geometry, type Item } from "@gc/domain";
import type { GreenCoreDB } from "./local-db.ts";
import { patchItem } from "./repo.ts";
import { t } from "./i18n.ts";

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
    if (!current || current.deleted || current.workspaceId !== PERSONAL_WORKSPACE_ID ||
        current.kind !== "line" || current.geometry?.type !== "LineString" ||
        JSON.stringify(current.geometry.coordinates) !== JSON.stringify(expected.coordinates))
      throw new Error("Route changed or unavailable");
    return patchItem(db, id, actor, { geometry: moveWaypoint(current.geometry, from, to) });
  });
}

export function routeText(item: Item): string {
  if (item.deleted || item.workspaceId !== PERSONAL_WORKSPACE_ID || item.kind !== "line" || item.geometry?.type !== "LineString")
    throw new Error("Route unavailable");
  const title = (item.title || t.untitled("line")).replace(/\r\n?/g, "\n").split("\n").map(s => "  " + s).join("\n");
  return [t.routeHeading, t.routeDisclosure, t.routePrivate, t.routeTitle + ":", title,
    t.sourceType + ": " + t.sources[item.sourceType],
    t.verification + ": " + t.verifications[item.verification],
    t.observedAt + ": " + (item.observedAt ?? t.notRecorded),
    t.validUntil + ": " + (item.validUntil ?? t.notRecorded),
    t.updatedAt + ": " + item.updatedAt, t.routeCoordinates,
    ...item.geometry.coordinates.map((point, index) => (index + 1) + ". " + point.join(", "))].join("\n") + "\n";
}
