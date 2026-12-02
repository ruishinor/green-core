// Form input is human latitude/longitude; canonical storage is GeoJSON lon/lat.
export type CoordinatePair = [number, number];
export function validCoordinatePair(value: CoordinatePair): boolean {
  return value.length === 2 && Number.isFinite(value[0]) && Number.isFinite(value[1]) &&
    Math.abs(value[0]) <= 180 && Math.abs(value[1]) <= 90;
}
function decimal(text: string): number | null {
  const value = text.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value)) return null;
  const result = Number(value.replace(",", "."));
  return Number.isFinite(result) ? result : null;
}
export function parsePointCoordinates(latitude: string, longitude: string): CoordinatePair | null {
  const lat = decimal(latitude), lon = decimal(longitude);
  if (lat === null || lon === null) return null;
  const pair: CoordinatePair = [lon, lat];
  return validCoordinatePair(pair) ? pair : null;
}
