// Resolve hook for the reuse probe. Maps "@gc/domain" to the Green Core source tree and
// lets unmodified Green Core files find dexie/zod/togeojson in this probe's node_modules.
// GC_ROOT selects the Green Core checkout (default: this repository). Nothing is written there.
import { register } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const gcRoot = path.resolve(process.env.GC_ROOT ?? path.join(here, "../../../.."));
register(pathToFileURL(path.join(here, "hooks.mjs")), { data: { here, gcRoot } });
