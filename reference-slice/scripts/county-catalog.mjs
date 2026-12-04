#!/usr/bin/env node
// Split verified county packages into fixed-size parts and write the trusted
// build-time catalog the web app reads (apps/web/src/reference-data/county-packages.json).
// The parts are written to an external staging directory as <sha256>/<NNN>.part,
// ready to upload unchanged to the package host. Nothing is uploaded here.
//
// Usage: node scripts/county-catalog.mjs counties.json /package/dir /external/new-out-dir --origin=https://host/path
//        [--part-size=33554432] [--version=4.x.y] [--catalog=path/to/catalog.json]
import { createHash } from "node:crypto";
import { mkdir, open, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const PART_SIZE = 32 * 1024 * 1024;
const HEX = /^[a-f0-9]{64}$/;

/** Stream one file into parts; returns its whole and per-part digests. */
export async function splitPackage(file, outDir, partSize = PART_SIZE) {
  if (!Number.isSafeInteger(partSize) || partSize <= 0 || partSize > 64 * 1024 * 1024) throw new Error("Invalid part size");
  const handle = await open(file, "r");
  try {
    const { size } = await handle.stat();
    if (!size) throw new Error(`Empty package ${file}`);
    const whole = createHash("sha256"), parts = [], buffer = Buffer.alloc(partSize);
    // The directory is named by the whole-file digest, known only at the end.
    const incoming = join(outDir, ".incoming");
    await mkdir(incoming);
    for (let offset = 0, index = 0; offset < size; offset += partSize, index++) {
      const length = Math.min(partSize, size - offset);
      const { bytesRead } = await handle.read(buffer, 0, length, offset);
      if (bytesRead !== length) throw new Error(`Short read in ${file}`);
      const bytes = buffer.subarray(0, length);
      whole.update(bytes);
      parts.push(createHash("sha256").update(bytes).digest("hex"));
      await writeFile(join(incoming, `${String(index).padStart(3, "0")}.part`), bytes, { flag: "wx" });
    }
    const sha256 = whole.digest("hex");
    await rename(incoming, join(outDir, sha256));
    return { size, sha256, parts };
  } finally { await handle.close(); }
}

export function checkCatalog(catalog) {
  if (!/^\d{8}$/.test(catalog.build) || !/^\d{4}-\d{2}-\d{2}$/.test(catalog.sourceDate)) throw new Error("Invalid build");
  if (!/^\d+\.\d+\.\d+$/.test(catalog.basemapVersion)) throw new Error("Invalid basemap version");
  if (!/^(https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9._~-]+)*|\/[A-Za-z0-9._~/-]*)$/.test(catalog.partOrigin)) throw new Error("Invalid part origin");
  for (const c of catalog.counties) {
    if (!/^\d{2}$/.test(c.number) || !/^[a-z0-9-]+$/.test(c.slug) || !HEX.test(c.sha256)) throw new Error(`Invalid county ${c.number}`);
    if (c.parts.length !== Math.ceil(c.size / catalog.partSize) || !c.parts.every(p => HEX.test(p))) throw new Error(`Invalid parts ${c.number}`);
  }
  return catalog;
}

/** Build the catalog from a measurement record and the matching kept packages. */
export async function buildCatalog(record, packageDir, outDir, { origin, partSize = PART_SIZE, version }) {
  const counties = [];
  for (const county of record.counties) {
    const slug = county.slug ?? county.id;
    const split = await splitPackage(join(packageDir, `${slug}.pmtiles`), outDir, partSize);
    if (split.sha256 !== county.sha256 || split.size !== county.bytes) throw new Error(`Package changed since measurement: ${county.number}`);
    counties.push({ number: county.number, name: county.name, slug, bounds: county.bounds, size: split.size, sha256: split.sha256, parts: split.parts });
  }
  const build = record.build;
  return checkCatalog({ build, sourceDate: `${build.slice(0, 4)}-${build.slice(4, 6)}-${build.slice(6, 8)}`, basemapVersion: version,
    partSize, partOrigin: origin, maxZoom: record.maxZoom ?? 14, counties });
}

async function main(argv) {
  const [recordPath, packageDir, out, ...rest] = argv;
  const opt = Object.fromEntries(rest.filter(a => a.startsWith("--")).map(a => { const [k, v = ""] = a.slice(2).split("="); return [k, v]; }));
  if (!recordPath || !packageDir || !out || !opt.origin || !opt.version) throw new Error("Usage: node scripts/county-catalog.mjs counties.json /package/dir /external/new-out-dir --origin=URL --version=X.Y.Z");
  const repo = await realpath(resolve(dirname(fileURLToPath(import.meta.url)), "../.."));
  const target = resolve(out);
  if (target === repo || target.startsWith(repo + sep)) throw new Error("Output must be outside the repository");
  await mkdir(target);
  const record = JSON.parse(await readFile(recordPath, "utf8"));
  const catalog = await buildCatalog(record, resolve(packageDir), target, { origin: opt.origin, version: opt.version, partSize: opt["part-size"] ? Number(opt["part-size"]) : PART_SIZE });
  await writeFile(opt.catalog ?? join(target, "county-packages.json"), JSON.stringify(catalog, null, 2) + "\n");
  console.log(`${catalog.counties.length} counties, ${catalog.counties.reduce((n, c) => n + c.parts.length, 0)} parts`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
