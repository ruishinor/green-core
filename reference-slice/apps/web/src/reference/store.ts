import Dexie, { type Table } from "dexie";
import { verifiedPackBytes } from "../offline-pack.ts";
import { areaKinds, AreaError, type Area, type AreaKind, type Bounds, type Point } from "./area.ts";
import type { Streets } from "./streets.ts";

// Private device data. An area is neither a published PMTiles region nor an
// authored item. The map and its optional cartography commit in one transaction.
// Listing the library never materialises all the images in memory.
export type Manifest = {
  version: 1;
  id: string;
  name: string;
  kind: AreaKind;
  center: Point;
  bounds: Bounds;
  savedAt: string;
  dates: string[];
  partialDates?: true;
  medium?: "satellite" | "aerial";
  archiveZoom?: 17 | 18;
  imported?: true;
  municipality?: string;
  size: number;
  sha256: string;
};
export type LibraryRow = Manifest | { id: string; damaged: true };
export type OpenArea = { manifest: Manifest; area: Area; streets?: Streets };
type Payload = { area: Area; streets?: Streets };
// Some WebKit stores reject Blobs even with ample free space. Use structured
// clone's byte representation, retaining read compatibility with Blob rows.
// Preserve the distinct shape of circular and municipal areas.
type AreaFields<T extends Area> = T extends Area ? Omit<T, "blob"> : never;
type BytePayload = {
  area: AreaFields<Area>;
  streets?: Streets;
  bytes: ArrayBuffer;
  mime: string;
};
const mib = 1024 * 1024;
export const libraryBytes = 96 * mib;
const packageBytes = 24 * mib;

// The library budget reserves a whole slot for any unreadable entry.
// Apply the same estimate on the device and in the save transaction.
export function usedBytes(rows: LibraryRow[]) {
  return rows.reduce((sum,row) => sum + ("damaged" in row || !valid(row) ? packageBytes : row.size),0);
}

function displayDates(area:Area) {
  if (area.kind !== "parcels") return area.dates;
  const days = [...new Set(area.municipal?.land)].sort();
  return days.length > 1 ? [days[0],days[days.length-1]] : days;
}

class AreaLibrary extends Dexie {
  manifests!: Table<Manifest, string>;
  payloads!: Table<BytePayload | Payload, string>;
  constructor() {
    super("gc-personal-reference-areas");
    this.version(1).stores({ manifests: "id, savedAt", payloads: "" });
  }
}
const db = new AreaLibrary();

// Bind the extent, date, source and label data as well as the file itself.
// This detects accidental corruption. It does not authenticate a publisher.
function content({ area, streets }: Payload, { sha256, size, ...identity }: Manifest) {
  const { blob, ...properties } = area;
  return new Blob([JSON.stringify([identity, properties, blob.type, streets]), "\n", blob]);
}

function checkAbort(signal: AbortSignal) {
  if (signal.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "write" : "cancelled");
}

async function hexDigest(bytes:ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export async function saveArea(payload: Payload, name: string, signal: AbortSignal): Promise<OpenArea & { reused?: boolean }> {
  checkAbort(signal);
  const { kind, center, bounds } = payload.area;
  const manifest: Manifest = {
    version: 1, id: crypto.randomUUID(), name: name.trim().slice(0, 60), kind, center, bounds,
    savedAt: new Date().toISOString(), dates: displayDates(payload.area),
    ...(payload.area.kind !== "parcels" && payload.area.partialDates && { partialDates: true }),
    medium: payload.area.kind !== "parcels" ? payload.area.medium : undefined,
    archiveZoom: payload.area.kind !== "parcels" ? payload.area.archiveZoom : undefined,
    municipality: payload.area.kind === "parcels" ? payload.area.municipal?.number : undefined,
    size: 0, sha256: "",
  };
  // A selection can be retried after a bad file, a full disk or a restart.
  // Key verified imports by displayed name and contents, excluding the
  // time of this attempt. A new revision must get its own copy. Online
  // acquisitions keep independent IDs, even for a repeated download.
  const imported = payload.area.headerHash !== undefined;
  if (imported) {
    manifest.imported = true;
    // The verified header binds payload bytes and metadata. Keep display
    // fields out of this key so they can evolve without creating duplicates.
    const key = JSON.stringify([manifest.name,payload.area.headerHash]);
    manifest.id = "file-" + await hexDigest(new TextEncoder().encode(key).buffer);
    checkAbort(signal);
    const exists = await db.manifests.get(manifest.id).catch(() => { throw new AreaError("read"); });
    if (exists) {
      // Only repair a verified defect. A temporary read failure must not replace a good copy.
      const existing = await openArea(manifest.id).catch(error => {
        if (error instanceof AreaError && error.reason === "corrupt") return null;
        throw error;
      });
      checkAbort(signal);
      if (existing) return { ...existing, reused:true };
    }
  }
  const data = content(payload, manifest);
  if (!payload.area.blob.size || data.size > packageBytes) throw new AreaError("large");
  manifest.size = data.size;
  const buffer = await data.arrayBuffer();
  manifest.sha256 = await hexDigest(buffer);
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
  if (estimate?.quota !== undefined && estimate.usage !== undefined && estimate.quota - estimate.usage < data.size)
    throw new AreaError("capacity");
  const { blob, ...area } = payload.area;
  const stored: BytePayload = { area, streets: payload.streets, mime: blob.type, bytes: buffer.slice(-blob.size) };
  try {
    await db.transaction("rw", db.manifests, db.payloads, async tx => {
      checkAbort(signal);
      const abort = () => tx.abort();
      signal.addEventListener("abort", abort, { once: true });
      try {
        const saved = await db.manifests.toArray();
        const previous = saved.filter(row => row.id !== manifest.id);
        if (usedBytes(previous) + data.size > libraryBytes) throw new AreaError("capacity");
        // Repair either half of a damaged import atomically. The key
        // includes all the validated contents, including the source dates.
        if (imported) {
          await db.payloads.put(stored, manifest.id);
          await db.manifests.put(manifest);
        } else {
          await db.payloads.add(stored, manifest.id);
          await db.manifests.add(manifest);
        }
        checkAbort(signal);
      } finally { signal.removeEventListener("abort", abort); }
    });
  } catch (error) {
    checkAbort(signal);
    if (error instanceof AreaError) throw error;
    throw new AreaError(error instanceof Error && error.name === "QuotaExceededError" ? "capacity" : "write");
  }
  return { manifest, ...payload };
}

function valid(m: Manifest) {
  if (!m || m.version !== 1 || !areaKinds.includes(m.kind) ||
      typeof m.id !== "string" || typeof m.name !== "string" || m.name.length > 60 ||
      !Number.isSafeInteger(m.size) || m.size <= 0 || m.size > packageBytes ||
      typeof m.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(m.sha256) ||
      typeof m.savedAt !== "string" || !Number.isFinite(Date.parse(m.savedAt)) ||
      new Date(m.savedAt).toISOString() !== m.savedAt ||
      !(m.medium === undefined || m.medium === "aerial" || m.medium === "satellite") ||
      !(m.imported === undefined || m.imported === true) ||
      !(m.archiveZoom === undefined || (m.kind.startsWith("wayback-") && (m.archiveZoom === 17 || m.archiveZoom === 18))) ||
      !(m.municipality === undefined || m.kind === "parcels" && typeof m.municipality === "string" && /^\d{4}$/.test(m.municipality)) ||
      !Array.isArray(m.dates) || m.dates.length > 30 ||
      !(m.partialDates === undefined || (m.partialDates === true && m.kind.startsWith("wayback-") && m.dates.length > 0)) ||
      !m.dates.every(day => typeof day === "string" && /^\d{4}(-(0[1-9]|1[0-2])(-\d\d)?|–\d{4})?$/.test(day)) ||
      !Array.isArray(m.center) || m.center.length !== 2 || !m.center.every(Number.isFinite) ||
      !Array.isArray(m.bounds) || m.bounds.length !== 4 || !m.bounds.every(Number.isFinite)) return false;
  const [x, y] = m.center, [w, s, e, n] = m.bounds;
  return w < x && x < e && s < y && y < n && w > -180 && e < 180 && s > -85 && n < 85;
}

// Read by primary key, so even a broken or missing savedAt index entry can
// be removed. Validate before using any row for coordinates or comparisons.
export async function listAreas(): Promise<LibraryRow[]> {
  // If the initial schema read failed, Dexie can report an open connection
  // without an initialized table. Start clean on retry, keeping the data.
  if (db.isOpen() && !db.manifests.core) db.close({ disableAutoOpen: false });
  if (!db.isOpen()) await db.open();
  return (await db.manifests.toArray()).map((row): LibraryRow => valid(row) ? row : { id: row.id, damaged: true })
    .sort((a, b) => ("damaged" in b ? "" : b.savedAt).localeCompare("damaged" in a ? "" : a.savedAt));
}

export async function openArea(id: string): Promise<OpenArea> {
  const [manifest, stored] = await db.transaction("r", db.manifests, db.payloads, () =>
    Promise.all([db.manifests.get(id), db.payloads.get(id)])).catch(() => { throw new AreaError("read"); });
  try {
    if (!manifest || !valid(manifest) || !stored || stored.area.kind !== manifest.kind)
      throw new AreaError("corrupt");
    let payload: Payload;
    if ("bytes" in stored) {
      if (!(stored.bytes instanceof ArrayBuffer) || !stored.bytes.byteLength || stored.bytes.byteLength > manifest.size ||
          typeof stored.mime !== "string") throw new AreaError("corrupt");
      payload = { area: { ...stored.area, blob: new Blob([stored.bytes], { type: stored.mime }) }, streets: stored.streets };
    } else payload = stored;
    if (!(payload.area.blob instanceof Blob) || !await verifiedPackBytes(new Response(content(payload, manifest)), manifest))
      throw new AreaError("corrupt");
    return { manifest, ...payload };
  } catch { throw new AreaError("corrupt"); }
}

export function removeArea(id: string) {
  return db.transaction("rw", db.manifests, db.payloads, async () => {
    await db.payloads.delete(id);
    await db.manifests.delete(id);
  }).catch(() => { throw new AreaError("delete"); });
}
