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

export function coordinateInputValue(value: number): string {
  const text = String(value);
  if (!text.includes("e")) return text;
  const [mantissa, exponent] = text.split("e");
  const negative = mantissa.startsWith("-");
  const unsigned = negative ? mantissa.slice(1) : mantissa;
  const [whole, fraction = ""] = unsigned.split(".");
  const digits = whole + fraction;
  const at = whole.length + Number(exponent);
  const expanded = at <= 0 ? "0." + "0".repeat(-at) + digits :
    at >= digits.length ? digits + "0".repeat(at - digits.length) :
    digits.slice(0, at) + "." + digits.slice(at);
  return (negative ? "-" : "") + expanded;
}
