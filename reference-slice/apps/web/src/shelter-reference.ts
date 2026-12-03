// Reference data is separate from user items, exports, editing and the outbox.
import snapshot from "./reference-data/dsb-public-shelters.json";

export type ShelterReferenceRow = {
  id: string; lon: number; lat: number; places: number | null; roomNumber?: string; address?: string;
};
export type ShelterReferenceSnapshot = {
  source: "dsb-public-shelters-geonorge" | "synthetic-test";
  sourceDate: string;
  sha256: string;
  rows: ShelterReferenceRow[];
};

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
export function parseShelterReference(value: unknown, allowSynthetic = false): ShelterReferenceSnapshot {
  const raw = record(value);
  if (!raw || (raw.source !== "dsb-public-shelters-geonorge" && !(allowSynthetic && raw.source === "synthetic-test")) ||
      typeof raw.sourceDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.sourceDate) ||
      !Number.isFinite(Date.parse(raw.sourceDate)) || new Date(raw.sourceDate).toISOString().slice(0,10) !== raw.sourceDate ||
      typeof raw.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(raw.sha256) ||
      !Array.isArray(raw.rows) || raw.rows.length < 1 || raw.rows.length > 10000) throw new Error("Invalid reference snapshot");
  const ids = new Set<string>();
  const rooms = new Set<string>();
  const rows = raw.rows.map(value => {
    const row = record(value);
    if (!row || typeof row.id !== "string" || !row.id.trim() || row.id.length > 200 || ids.has(row.id) ||
        typeof row.lon !== "number" || !Number.isFinite(row.lon) || Math.abs(row.lon) > 180 ||
        typeof row.lat !== "number" || !Number.isFinite(row.lat) || Math.abs(row.lat) > 85.05112878 ||
        !(row.places === null || (typeof row.places === "number" && Number.isSafeInteger(row.places) && row.places >= 0)))
      throw new Error("Invalid reference feature");
    ids.add(row.id);
    const point = { id: row.id, lon: row.lon, lat: row.lat, places: row.places };
    if (raw.source === "synthetic-test") return point;
    if (typeof row.roomNumber !== "string" || !/^\d{1,12}$/.test(row.roomNumber) || rooms.has(row.roomNumber) ||
        typeof row.address !== "string" || !row.address.trim() || row.address.length > 240)
      throw new Error("Invalid shelter address or room number");
    rooms.add(row.roomNumber);
    return { ...point, roomNumber: row.roomNumber, address: row.address };
  });
  return {source: raw.source, sourceDate: raw.sourceDate, sha256: raw.sha256, rows};
}

export const qualifiedShelterReference = parseShelterReference(snapshot);
