import { AreaError, type AreaKind, type Point } from "./area.ts";
import { acquireArchive, isArchive } from "./archive.ts";
import { acquireHistory, historyChoices } from "./history.ts";
import { acquireParcels } from "./parcels.ts";
import { acquireStreets } from "./streets.ts";
import { saveArea } from "./store.ts";
import { flights, isFlight } from "./flight-catalogue.ts";
import { acquireLandscape, isLandscape, landscapeChoices } from "./landscape.ts";

export const recent = (kind: AreaKind) => kind === "wayback-2026" || kind === "trd-2026" ||
  kind === "bergen-2022" || kind === "lyr-recent" || kind === "oslo-latest" ||
  (isFlight(kind) && flights[kind].modern);

// Catalogue envelopes are deliberately coarse. Never imply uniform coverage.
export function choices(center: Point): AreaKind[] {
  const [lon, lat] = center;
  if (!((lon >= 3 && lon <= 33 && lat >= 57 && lat <= 72) ||
        (lon >= 9 && lon <= 36 && lat >= 74 && lat <= 81.5) ||
        (lon >= -9.3 && lon <= -7.7 && lat >= 70.7 && lat <= 71.3))) return [];
  return [
    ...(lon >= 0 ? ["parcels" as const] : []),
    "wayback-2026", "wayback-2018", "wayback-2014", ...historyChoices(center), ...landscapeChoices(center),
  ];
}

export async function acquire(kind: AreaKind, center: Point, name: string, signal: AbortSignal, level: 17 | 18 = 17) {
  if (kind === "orthophoto" || !choices(center).includes(kind)) throw new AreaError("outside");
  const area = kind === "parcels" ? await acquireParcels(center, signal)
    : isArchive(kind) ? await acquireArchive(kind, center, signal, level)
    : isLandscape(kind) ? await acquireLandscape(kind, center, signal)
    : await acquireHistory(kind, center, signal);
  const streets = recent(kind) || kind === "parcels" ? await acquireStreets(area, signal) : undefined;
  return saveArea({ area, streets }, name, signal);
}
