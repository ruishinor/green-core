// Explicit, bounded geographic address lookup. No persistence or geolocation.
export type NearbyAddress = { address: string; municipality: string; distance: number };
export const ADDRESS_RADIUS_METRES = 100;
const LIMIT = 5;
const MAX_BYTES = 64 * 1024;

export function nearbyAddressUrl(lon: number, lat: number): URL {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90)
    throw new Error("Invalid stored position");
  const url = new URL("https://ws.geonorge.no/adresser/v1/punktsok");
  url.search = new URLSearchParams({
    lon: String(lon), lat: String(lat), radius: String(ADDRESS_RADIUS_METRES),
    koordsys: "4326", utkoordsys: "4326", treffPerSide: String(LIMIT), side: "0",
    filtrer: "adresser.adressetekst,adresser.kommunenavn,adresser.meterDistanseTilPunkt",
  }).toString();
  return url;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function field(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim() || value.length > 250 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  return value.trim();
}

export function parseNearbyAddresses(value: unknown): NearbyAddress[] {
  const rows = record(value)?.adresser;
  if (!Array.isArray(rows) || rows.length > LIMIT) throw new Error("Unexpected address response");
  return rows.map(value => {
    const row = record(value);
    const address = field(row?.adressetekst), municipality = field(row?.kommunenavn);
    const distance = row?.meterDistanseTilPunkt;
    if (!address || !municipality || typeof distance !== "number" || !Number.isFinite(distance) ||
        distance < 0 || distance > ADDRESS_RADIUS_METRES) throw new Error("Invalid nearby address");
    return { address, municipality, distance };
  }).sort((a, b) => a.distance - b.distance);
}

export async function lookupNearbyAddresses(lon: number, lat: number, signal: AbortSignal): Promise<NearbyAddress[]> {
  const response = await fetch(nearbyAddressUrl(lon, lat), {
    signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: "error",
    headers: { Accept: "application/json" },
  });
  if (!response.ok || !/^application\/(?:json|[^;]+\+json)(?:\s*;|$)/i.test(response.headers.get("content-type") ?? ""))
    throw new Error("Address lookup unavailable");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty response");
  let bytes = 0, body = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_BYTES) throw new Error("Address response too large");
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  return parseNearbyAddresses(JSON.parse(body));
}
