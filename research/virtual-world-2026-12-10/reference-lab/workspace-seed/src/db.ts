// The workspace's own database: Green Core's schema (versions 1–5) plus two tables for the game.
// A different name from Green Core's "green-core", so the civilian database is never opened.
import type { Table } from "dexie";
import { GreenCoreDB } from "gc-web/local-db.ts";

/** Where a record is in the game. x and y are fractions (0..1) of the map image, x right, y down; both null = no exact spot. */
export type Placement = {
  itemId: string; flavor: "forever"; uiMapId: number; x: number | null; y: number | null;
  origin: "handynotes" | "workspace"; externalId?: string; missingSince?: string;
};
export type MapImage = { uiMapId: number; blob: Blob; width: number; height: number; source: "wow.export" | "screenshot"; addedAt: string };

export const VW_DB_NAME = "gc-vw-forever-v1";

export class VwDB extends GreenCoreDB {
  declare vwPlacements: Table<Placement, string>;
  declare vwImages: Table<MapImage, number>;
  constructor(name = VW_DB_NAME) {
    super(name);
    // Never edit a released version block; add version(7) for the next change.
    this.version(6).stores({ vwPlacements: "itemId, [flavor+uiMapId], externalId", vwImages: "uiMapId" });
  }
}
