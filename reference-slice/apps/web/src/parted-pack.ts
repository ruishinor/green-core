// Large offline packages are published as fixed-size parts with trusted
// build-time digests. Each part is verified on its own before it is cached,
// so memory stays bounded by one part and an interrupted download resumes
// from the first missing part. The service worker answers PMTiles range
// requests by slicing the cached parts; it never fetches a part itself.
import { MAX_WHOLE_PACK_BYTES, type PackIdentity } from "./offline-pack.ts";

export type PartedPack = {
  /** Whole archive length in bytes. */
  size: number;
  /** Length of every part except the last. */
  partSize: number;
  /** SHA-256 of each part, in order. */
  parts: readonly string[];
  /** Absolute URL or same-origin path that holds `000.part`, `001.part`, ... */
  partBase: string;
};

const HEX = /^[a-f0-9]{64}$/;

export function validParted(pack: PartedPack): boolean {
  const { size, partSize, parts } = pack;
  if (!Number.isSafeInteger(size) || size <= 0) return false;
  if (!Number.isSafeInteger(partSize) || partSize <= 0 || partSize > MAX_WHOLE_PACK_BYTES) return false;
  if (!parts.length || parts.length !== Math.ceil(size / partSize)) return false;
  return parts.every(sha => HEX.test(sha));
}

export function partIdentity(pack: PartedPack, index: number): PackIdentity {
  if (!validParted(pack) || !Number.isInteger(index) || index < 0 || index >= pack.parts.length) throw new Error("Invalid package part");
  const last = index === pack.parts.length - 1;
  return { size: last ? pack.size - pack.partSize * index : pack.partSize, sha256: pack.parts[index]! };
}

export function partUrl(pack: PartedPack, index: number, origin: string): string {
  partIdentity(pack, index);
  return new URL(`${pack.partBase.replace(/\/+$/, "")}/${String(index).padStart(3, "0")}.part`, origin).href;
}

/** A single satisfiable byte range, or null for anything else (multi-range, malformed). */
export function parseRange(header: string | null, total: number): { start: number; end: number } | "unsatisfiable" | null {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match || (!match[1] && !match[2])) return null;
  let start: number, end: number;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return "unsatisfiable";
    start = Math.max(0, total - suffix); end = total - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return null;
  }
  return start > end || start >= total ? "unsatisfiable" : { start, end };
}

/** Answer one Range request from cached parts. A missing part is reported, never repaired. */
export async function rangeFromParts(rangeHeader: string | null, pack: PartedPack, readPart: (index: number) => Promise<Blob | null>): Promise<Response> {
  const range = parseRange(rangeHeader, pack.size);
  if (range === null) return new Response(null, { status: 400, statusText: "Range required" });
  if (range === "unsatisfiable") return new Response(null, { status: 416, headers: { "content-range": `bytes */${pack.size}` } });
  const first = Math.floor(range.start / pack.partSize), last = Math.floor(range.end / pack.partSize);
  const pieces: Blob[] = [];
  for (let index = first; index <= last; index++) {
    const blob = await readPart(index);
    if (!blob || blob.size !== partIdentity(pack, index).size) return new Response(null, { status: 503, statusText: "Offline package part unavailable" });
    const offset = index * pack.partSize;
    pieces.push(blob.slice(Math.max(range.start, offset) - offset, Math.min(range.end + 1, offset + blob.size) - offset));
  }
  const body = new Blob(pieces);
  return new Response(body, { status: 206, headers: {
    "content-type": "application/octet-stream",
    "content-length": String(body.size),
    "content-range": `bytes ${range.start}-${range.end}/${pack.size}`,
  } });
}
