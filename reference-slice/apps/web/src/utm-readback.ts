import type { Geometry } from "@gc/domain";
import proj4 from "proj4";

export type UtmReadback = { zone: number; epsg: number; easting: number; northing: number };

// Standard UTM zones, including the Norway and Svalbard exceptions. The
// displayed datum is WGS84; this is not EUREF89 or a survey transformation.
export function northernUtmZone(lon: number, lat: number): number | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < 0 || lat > 84) return null;
  if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) return 32;
  if (lat >= 72 && lat < 84 && lon >= 0 && lon < 42) {
    if (lon < 9) return 31;
    if (lon < 21) return 33;
    if (lon < 33) return 35;
    return 37;
  }
  return Math.min(60, Math.floor((lon + 180) / 6) + 1);
}

export function pointUtmReadback(geometry: Geometry | null): UtmReadback | null {
  if (geometry?.type !== "Point") return null;
  const [lon, lat] = geometry.coordinates;
  const zone = northernUtmZone(lon, lat);
  if (zone === null) return null;
  try {
    const [easting, northing] = proj4("EPSG:4326", `+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs +type=crs`, [lon, lat]);
    if (!Number.isFinite(easting) || !Number.isFinite(northing)) return null;
    return { zone, epsg: 32600 + zone, easting, northing };
  } catch { return null; }
}

export function utmCopyValue(value: UtmReadback): string {
  return `WGS84 UTM ${value.zone}N (EPSG:${value.epsg}): E ${Math.round(value.easting)} m, N ${Math.round(value.northing)} m`;
}
