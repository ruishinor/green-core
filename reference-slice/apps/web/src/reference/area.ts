import { flightKinds } from "./flight-catalogue.ts";

/** A small, explicitly requested reference at a fixed place. Always WGS84 lon, lat.
 * Independent of terrain PMTiles, authored objects and sync. */
export type Point = [longitude: number, latitude: number];
export type Bounds = [west: number, south: number, east: number, north: number];
// A municipal limit can follow an actual boundary or a guide. Preserve
// other administrative codes without drawing them as municipal limits.
export const municipalLimits = ["Kommunegrense","Fylkesgrense","Riksgrense"] as const;
export const administrativeCodes = [...municipalLimits,"LandsdelGrense","Territorialgrense"] as const;
export function eligibleCenter([lon,lat]:Point) {
  return (lon>=3 && lon<=33 && lat>=57 && lat<=72) || (lon>=9 && lon<=36 && lat>=74 && lat<=81.5)
    || (lon>=-9.3 && lon<=-7.7 && lat>=70.7 && lat<=71.3);
}
const historyKinds = ["trd-1973", "trd-1999", "trd-2026", "bergen-1951", "bergen-2022",
  "oslo-1937", "oslo-latest", "lyr-recent", "lyr-archive", ...flightKinds, "n5", "m711"] as const;
export const archiveKinds = ["wayback-2026", "wayback-2020", "wayback-2018", "wayback-2014"] as const;
const landscapeKinds = ["sentinel-2018", "sentinel-2025", "jan-mayen-2019"] as const;
export const areaKinds = ["parcels", ...archiveKinds, ...historyKinds, ...landscapeKinds, "orthophoto"] as const;
export type HistoryKind = typeof historyKinds[number];
export type ArchiveKind = typeof archiveKinds[number];
export type LandscapeKind = typeof landscapeKinds[number];
export type ImageKind = HistoryKind | ArchiveKind | LandscapeKind | "orthophoto";
export type AreaKind = "parcels" | ImageKind;
export type ParcelInfo = {
  number: string;
  municipality: string;
  sourceId: string;
  uuid?: string;
  note?: string;
  quality?: string;
  updated?: string;
  disputed?: boolean;
  multiple?: boolean;
};
type AreaBase = { center: Point; bounds: Bounds; blob: Blob; headerHash?: string };
export type ParcelArea = AreaBase & {
  kind: "parcels";
  parcels: number;
  addresses: number | null;
  /** Subset of addresses using cadastral notation instead of a street. */
  cadastralAddresses?: number;
  buildings: number | null;
  boundaries: number | null;
} & ({ radius: number; municipal?: never } | {
  radius: null;
  municipal: { number: string; land: string[]; addresses: string[]; buildings: string[]; roads?: string[] };
});
export type PhotoOrigin = { type:"local" } | { type:"oam"; item:string; uri:string; catalog:string };
export type ImageArea = AreaBase & {
  width: number;
  height: number;
  /** Capture, project date(s) or sheet year. Empty if unknown. */
  dates: string[];
  /** Known archive dates cover only part of the result. */
  partialDates?: true;
  source?: string;
  medium?: "satellite" | "aerial";
  sheet?: string;
  sourceMetres?: number;
  pixelMetres: number;
  accuracyMetres?: number;
  weakDetail?: boolean;
  /** The original download time carried by an imported image. */
  downloadedAt?: string;
  archiveZoom?: 17 | 18;
  gaps: boolean;
} & ({ kind: HistoryKind | ArchiveKind | LandscapeKind; file?: never } | {
  kind: "orthophoto";
  file: { provenance: PhotoOrigin; generatedAt: string; metadataDate: string | null; sha256: string };
});
export type Area = ParcelArea | ImageArea;

export type Failure = "outside" | "empty" | "invalid" | "dense" | "large" | "capacity" | "read" | "write" | "delete" | "fileTimeout" | "network" | "corrupt" | "cancelled" | "file" | "unsupported" | "detail";
export class AreaError extends Error {
  readonly reason: Failure;
  constructor(reason: Failure) { super(reason); this.reason = reason; }
}

// Metric windows are defined at the requested latitude. Keep the same projected
// edges for WMS and MapLibre, even when comparing different grid resolutions.
export function square([lon, lat]: Point, metres: number): { bounds: Bounds; bbox: string } {
  const r = 6378137, rad = Math.PI / 180;
  const x = lon * r * rad, y = r * Math.asinh(Math.tan(lat * rad));
  const d = metres / (2 * Math.cos(lat * rad));
  const latitude = (v: number) => Math.atan(Math.sinh(v / r)) / rad;
  return {
    bounds: [(x - d) / (r * rad), latitude(y - d), (x + d) / (r * rad), latitude(y + d)],
    bbox: [x - d, y - d, x + d, y + d].join(","),
  };
}

// The parcel API returns areas intersecting a circle, including whole polygons
// beyond it. A point in the bounding rectangle alone is not a coverage check.
export function withinRadius([x,y]: Point, [lon,lat]: Point, radius: number) {
  const rad = Math.PI / 180;
  const a = Math.sin((y-lat)*rad/2) ** 2 + Math.cos(y*rad)*Math.cos(lat*rad)*Math.sin((x-lon)*rad/2) ** 2;
  // Allow half a metre for rounding and the source's distance model. A
  // returned address near a circular edge can lie centimetres beyond it
  // in this spherical approximation. This controls the coverage hint only.
  return 2 * 6378137 * Math.asin(Math.sqrt(a)) <= radius + 0.5;
}
