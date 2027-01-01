import { pathToFileURL } from "node:url";
import path from "node:path";
let d;
export function initialize(data) { d = data; }
export async function resolve(spec, ctx, next) {
  if (spec === "@gc/domain") return { url: pathToFileURL(path.join(d.gcRoot, "reference-slice/packages/domain/src/index.ts")).href, shortCircuit: true };
  if (spec.startsWith("gc-web/")) return { url: pathToFileURL(path.join(d.gcRoot, "reference-slice/apps/web/src", spec.slice(7))).href, shortCircuit: true };
  if (spec === "vw-core") return { url: pathToFileURL(d.vwCore).href, shortCircuit: true };
  if (/^(dexie|zod|fake-indexeddb|@tmcw\/togeojson)(\/|$)/.test(spec)) return next(spec, { ...ctx, parentURL: pathToFileURL(d.deps).href });
  return next(spec, ctx);
}
