import { open } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// PMTiles v3 fixed header. This measures an existing, locally acquired file.
// It does not acquire data, certify tile coverage, or grant publication rights.
export function inspectHeader(header, size) {
  if (!Number.isSafeInteger(size) || size < 127 || header.length < 127 ||
      header.subarray(0, 7).toString("ascii") !== "PMTiles" || header[7] !== 3)
    throw new Error("Expected a PMTiles v3 archive");
  const ranges = [[8,16],[24,32],[40,48],[56,64]].map(([a,b]) => ({
    start: header.readBigUInt64LE(a), length: header.readBigUInt64LE(b),
  }));
  if (ranges[0].length === 0n || ranges[3].length === 0n) throw new Error("Empty root or tile data");
  for (const {start,length} of ranges) {
    if (start > BigInt(size) || start + length > BigInt(size) || (length > 0n && start < 127n))
      throw new Error("Archive section outside file");
  }
  const used = ranges.filter(r => r.length > 0n).sort((a,b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
  for (let i=1;i<used.length;i++) if (used[i-1].start + used[i-1].length > used[i].start)
    throw new Error("Overlapping archive sections");
  const minZoom = header[100], maxZoom = header[101];
  const bounds = [102,106,110,114].map(offset => header.readInt32LE(offset) / 1e7);
  const [west,south,east,north] = bounds;
  if (minZoom > maxZoom || maxZoom > 31 || west < -180 || east > 180 || south < -90 || north > 90 ||
      west > east || south > north) throw new Error("Invalid regional bounds or zoom");
  return { format: "PMTiles v3", bounds, minZoom, maxZoom, tileType: header[99],
    addressedTiles: header.readBigUInt64LE(72).toString(), tileEntries: header.readBigUInt64LE(80).toString(),
    tileContents: header.readBigUInt64LE(88).toString() };
}

export async function measureOfflinePackage(path) {
  const file = await open(path, "r");
  try {
    const before = await file.stat();
    if (!before.isFile() || !Number.isSafeInteger(before.size) || before.size < 127) throw new Error("Expected an existing PMTiles file");
    const header = Buffer.alloc(127);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    if (bytesRead !== header.length) throw new Error("Truncated header");
    const description = inspectHeader(header, before.size);
    const hash = createHash("sha256");
    let size = 0;
    // Read and hash the same opened file; do not allocate a region-sized buffer.
    for await (const chunk of file.createReadStream({start:0, autoClose:false})) {
      size += chunk.length;
      if (size > before.size) throw new Error("Archive changed while measuring");
      hash.update(chunk);
    }
    const after = await file.stat();
    if (size !== before.size || after.size !== before.size || after.mtimeMs !== before.mtimeMs || after.ctimeMs !== before.ctimeMs)
      throw new Error("Archive changed while measuring");
    return { ...description, bytes:size, sha256:hash.digest("hex") };
  } finally { await file.close(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) throw new Error("Usage: node scripts/measure-offline-package.mjs path/to/region.pmtiles");
  console.log(JSON.stringify(await measureOfflinePackage(process.argv[2]), null, 2));
}
