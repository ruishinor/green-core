// County detail packages (WP-R1 / WP-2.6): derive each county's bounding box
// from Kartverket's municipality information API, cut a zoom-14 Protomaps
// extract for it, verify and measure the archive, and record the result.
// Measurement only: package bytes stay in the external staging directory and
// are deleted unless --keep is given. Nothing is published or committed.
//
// Usage: node scripts/measure-county-packages.mjs /path/to/pmtiles /external/new-dir [--build=YYYYMMDD] [--only=03,46] [--keep]
import { mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { resolve, join, relative, isAbsolute, dirname, basename, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { measureOfflinePackage } from "./measure-offline-package.mjs";

export const COUNTY_API = "https://api.kartverket.no/kommuneinfo/v1";
export const BUILDS_INDEX = "https://build-metadata.protomaps.dev/builds.json";
export const DETAIL_ZOOM = 14;
// Mainland Norway with margin. A county box outside this is a data error.
export const NORWAY_ENVELOPE = [4, 57.5, 32, 71.6];
const MAX_PACKAGE_BYTES = 2 * 1024 * 1024 * 1024;

/** Smallest box around every coordinate of a GeoJSON geometry. */
export function geometryBounds(geometry) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (c) => {
    if (typeof c[0] === "number") {
      const [x, y] = c;
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("Invalid coordinate");
      w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
    } else for (const inner of c) visit(inner);
  };
  if (!geometry || !Array.isArray(geometry.coordinates)) throw new Error("Missing geometry");
  visit(geometry.coordinates);
  if (!(w < e && s < n)) throw new Error("Empty geometry");
  return [w, s, e, n];
}

/** Pad outward by `pad` degrees, round outward to 3 decimals, and check it lies in Norway. */
export function packageBounds([w, s, e, n], pad = 0.01) {
  const down = (v) => Math.floor((v - pad) * 1000) / 1000, up = (v) => Math.ceil((v + pad) * 1000) / 1000;
  const box = [down(w), down(s), up(e), up(n)];
  const [W, S, E, N] = NORWAY_ENVELOPE;
  if (box[0] < W || box[1] < S || box[2] > E || box[3] > N || box[0] >= box[2] || box[1] >= box[3])
    throw new Error(`County bounds outside mainland Norway: ${box.join(",")}`);
  return box;
}

/** County number as Kartverket writes it: two digits. */
export function countyNumber(value) {
  const s = String(value);
  if (!/^\d{2}$/.test(s)) throw new Error(`Unexpected county number ${s}`);
  return s;
}

/** A URL-safe id from a county name, e.g. "Møre og Romsdal" -> "more-og-romsdal". */
export function countySlug(name) {
  const map = { æ: "ae", ø: "o", å: "a", á: "a", č: "c", đ: "d", ŋ: "n", š: "s", ŧ: "t", ž: "z" };
  const base = String(name).split(/\s+[-–]\s+/)[0].toLowerCase();
  return base.replace(/[æøåáčđŋšŧž]/g, (c) => map[c]).normalize("NFKD").replace(/[^\x00-\x7f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Pick the newest daily build listed by Protomaps, unless one is given. */
export function latestBuild(index) {
  const names = (Array.isArray(index) ? index : []).map((b) => String(b?.key ?? b?.name ?? b)).map((k) => k.match(/(\d{8})\.pmtiles$/)?.[1]).filter(Boolean);
  if (!names.length) throw new Error("No Protomaps builds listed");
  return names.sort().at(-1);
}

async function getJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

export async function countyBounds() {
  const list = await getJson(`${COUNTY_API}/fylker`);
  if (!Array.isArray(list) || list.length < 10 || list.length > 20) throw new Error("Unexpected county list");
  const out = [];
  for (const c of list) {
    const number = countyNumber(c.fylkesnummer);
    const area = await getJson(`${COUNTY_API}/fylker/${number}/omrade?utkoordsys=4326`);
    const geometry = area?.omrade ?? area?.geometry ?? area;
    out.push({ number, name: String(c.fylkesnavn), id: countySlug(c.fylkesnavn), sourceBounds: geometryBounds(geometry) });
  }
  return out.sort((a, b) => a.number.localeCompare(b.number));
}

async function outsideRepository(destination) {
  const repository = await realpath(fileURLToPath(new URL("../../", import.meta.url)));
  const parent = await realpath(dirname(resolve(destination)));
  const outputDir = resolve(parent, basename(resolve(destination)));
  const rel = relative(repository, outputDir);
  if (rel === "" || (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep))) throw new Error("Staging directory must be outside the repository");
  await mkdir(outputDir); // exclusive
  return outputDir;
}

export async function measureCounties(cli, destination, { build, only, keep = false } = {}) {
  const outputDir = await outsideRepository(destination);
  const pinned = build ?? latestBuild(await getJson(BUILDS_INDEX));
  if (!/^\d{8}$/.test(pinned)) throw new Error("Build must be YYYYMMDD");
  const source = `https://build.protomaps.com/${pinned}.pmtiles`;
  const counties = (await countyBounds()).filter((c) => !only || only.includes(c.number));
  const results = [];
  for (const county of counties) {
    const bounds = packageBounds(county.sourceBounds);
    const file = join(outputDir, `${county.id}.pmtiles`);
    const started = Date.now();
    execFileSync(cli, ["extract", source, file, `--bbox=${bounds.join(",")}`, `--maxzoom=${DETAIL_ZOOM}`, "--download-threads=4", "--overfetch=0"],
      { stdio: "inherit", timeout: 30 * 60_000, killSignal: "SIGKILL" });
    execFileSync(cli, ["verify", file], { stdio: "inherit", timeout: 10 * 60_000, killSignal: "SIGKILL" });
    const measured = await measureOfflinePackage(file);
    if (measured.tileType !== 1 || measured.minZoom !== 0 || measured.maxZoom !== DETAIL_ZOOM || measured.bytes > MAX_PACKAGE_BYTES)
      throw new Error(`Unexpected package for ${county.id}`);
    results.push({ ...county, bounds, zoom: DETAIL_ZOOM, file: `${county.id}.pmtiles`, seconds: Math.round((Date.now() - started) / 1000), ...measured });
    console.log(`${county.number} ${county.name}: ${(measured.bytes / 1048576).toFixed(1)} MiB`);
    if (!keep) await rm(file);
  }
  const record = {
    qualification: "measurement only; not published",
    source, build: pinned, countyApi: COUNTY_API, retrievedAt: new Date().toISOString(),
    licence: "ODbL-1.0 Produced Work; Natural Earth public domain",
    attribution: "© OpenStreetMap contributors; Protomaps; Natural Earth",
    totalBytes: results.reduce((n, r) => n + r.bytes, 0), counties: results,
  };
  await writeFile(join(outputDir, "counties.json"), JSON.stringify(record, null, 2) + "\n", { flag: "wx" });
  console.log(`total ${(record.totalBytes / 1048576).toFixed(1)} MiB for ${results.length} counties`);
  return record;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cli, dest, ...flags] = process.argv.slice(2);
  if (!cli || !dest) throw new Error("Usage: node scripts/measure-county-packages.mjs /path/to/pmtiles /external/new-dir [--build=YYYYMMDD] [--only=03,46] [--keep]");
  const opt = Object.fromEntries(flags.map((f) => f.replace(/^--/, "").split("=")));
  await measureCounties(resolve(cli), dest, { build: opt.build, only: opt.only?.split(","), keep: "keep" in opt });
}
