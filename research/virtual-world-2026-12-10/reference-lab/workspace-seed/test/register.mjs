// Test-only resolver: maps the workspace aliases (as vite.config.ts does) and reuses the reuse probe's node_modules.
import { register } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const gcRoot = path.resolve(process.env.GC_ROOT ?? path.join(here, "../../../../.."));
register(pathToFileURL(path.join(here, "hooks.mjs")), { data: { gcRoot, vwCore: path.join(here, "../../vw-core/vw-core.mjs"), deps: path.join(here, "../../gc-reuse-probe/probe.mjs") } });
