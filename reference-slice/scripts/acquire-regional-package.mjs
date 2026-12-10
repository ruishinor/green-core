// Explicit bounded acquisition for source qualification; never publish into the app.
import { mkdir, realpath, stat, writeFile } from "node:fs/promises";
import { resolve, join, relative, isAbsolute, dirname, basename, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { measureOfflinePackage } from "./measure-offline-package.mjs";

// Explicit staging requalification pin; never silently select a different build.
const BUILD = "20261209";
const SOURCE = "https://build.protomaps.com/" + BUILD + ".pmtiles";
const MAX_BYTES = 64 * 1024 * 1024;
export const regions = {
  "mainland-overview": {bbox:[4,57.8,32,71.5],zoom:8},
  "svalbard-overview": {bbox:[8,73.8,35,81],zoom:8},
  "jan-mayen-overview": {bbox:[-10,70.7,-7.8,71.3],zoom:8},
  "bergen-detail": {bbox:[5.25,60.34,5.42,60.45],zoom:14},
};
export function extractionArgs(region, output) {
  if (!Object.hasOwn(regions,region)) throw new Error("Unsupported region");
  const {bbox,zoom}=regions[region];
  return ["extract", SOURCE, output, "--bbox="+bbox.join(","), "--maxzoom="+zoom, "--download-threads=2", "--overfetch=0"];
}
function run(cli,args) {
  execFileSync(cli,args,{stdio:"inherit",timeout:180000,killSignal:"SIGKILL"});
}
export async function acquire(cli,destination,region) {
  if (!Object.hasOwn(regions,region)) throw new Error("Unsupported region");
  const repository = await realpath(fileURLToPath(new URL("../../",import.meta.url)));
  const target = resolve(destination);
  const parent = await realpath(dirname(target));
  const outputDir = resolve(parent, basename(target));
  const rel = relative(repository,outputDir);
  if (rel === "" || (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep))) throw new Error("Staging directory must be outside the repository");
  await mkdir(outputDir); // exclusive; never overwrite previous output
  const output = join(outputDir,region+".pmtiles");
  run(cli,extractionArgs(region,output));
  const size = (await stat(output)).size;
  if (size <= 0 || size > MAX_BYTES) throw new Error("Package exceeds prototype budget");
  run(cli,["verify",output]);
  const measured = await measureOfflinePackage(output);
  if (measured.tileType !== 1 || measured.minZoom !== 0 || measured.maxZoom !== regions[region].zoom || measured.bytes > MAX_BYTES)
    throw new Error("Unexpected tile format, zoom or size");
  const descriptor = {
    qualification:"staging only; not approved for publication or complete geographic coverage",
    region, source:SOURCE, build:BUILD, requestedBounds:regions[region].bbox, requestedZoom:regions[region].zoom,
    retrievedAt:new Date().toISOString(), licence:"ODbL-1.0 Produced Work; Natural Earth public domain",
    attribution:"© OpenStreetMap contributors; Protomaps; Natural Earth", file:region+".pmtiles", ...measured
  };
  await writeFile(join(outputDir,"measurement.json"),JSON.stringify(descriptor,null,2)+"\n",{flag:"wx"});
  await writeFile(join(outputDir,"ATTRIBUTION.txt"),[
    descriptor.attribution,"https://www.openstreetmap.org/copyright",
    "https://opendatacommons.org/licenses/odbl/1-0/","https://docs.protomaps.com/basemaps/downloads",
    "Source: "+SOURCE,"Requested bounds: "+regions[region].bbox.join(","),"Requested maximum zoom: "+regions[region].zoom,
    "Unqualified staging data; not approved for public distribution."
  ].join("\n")+"\n",{flag:"wx"});
  console.log(JSON.stringify(descriptor,null,2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 5) throw new Error("Usage: node scripts/acquire-regional-package.mjs /path/to/verified/pmtiles /external/new-staging-directory region");
  await acquire(resolve(process.argv[2]),process.argv[3],process.argv[4]);
}
