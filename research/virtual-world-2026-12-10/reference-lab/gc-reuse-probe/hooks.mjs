import { pathToFileURL } from "node:url";
import path from "node:path";
let here, gcRoot;
export function initialize(data) { ({ here, gcRoot } = data); }
const local = new Set(["dexie", "zod", "fake-indexeddb", "@tmcw/togeojson"]);
export async function resolve(specifier, context, next) {
  if (specifier === "@gc/domain")
    return { url: pathToFileURL(path.join(gcRoot, "reference-slice/packages/domain/src/index.ts")).href, shortCircuit: true };
  const base = specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0];
  if (local.has(base)) return next(specifier, { ...context, parentURL: pathToFileURL(path.join(here, "probe.mjs")).href });
  return next(specifier, context);
}
