import type { Geometry } from "@gc/domain";

// WGS84 GeoJSON is longitude, latitude. Human readback is explicitly latitude,
// longitude. Use the stored values rather than adding misleading decimal places.
export function pointReadback(geometry: Geometry | null): string | null {
  if (geometry?.type !== "Point") return null;
  const [longitude, latitude] = geometry.coordinates;
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) ||
      Math.abs(longitude) > 180 || Math.abs(latitude) > 90) return null;
  return `${latitude}, ${longitude}`;
}
