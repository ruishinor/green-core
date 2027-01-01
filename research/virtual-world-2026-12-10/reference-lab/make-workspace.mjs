// Assembles the first-slice workspace from this research lab into an empty folder.
//   node make-workspace.mjs <target-folder>
// Works the same on Windows (PowerShell), macOS and Linux. Writes only inside <target-folder>.
// It does not run Git, install packages or contact the network: the handbook does those steps.
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const lab = path.dirname(fileURLToPath(import.meta.url));
const target = process.argv[2];
if (!target) { console.error("Usage: node make-workspace.mjs <target-folder>"); process.exit(2); }
const out = path.resolve(target);
if (existsSync(out) && readdirSync(out).some(f => f !== ".git" && f !== "README.md" && f !== ".gitmodules" && f !== "vendor")) {
  console.error(`${out} already has files. Use an empty folder (a fresh clone is fine).`); process.exit(2);
}
const w = (rel, text) => { mkdirSync(path.dirname(path.join(out, rel)), { recursive: true }); writeFileSync(path.join(out, rel), text); };
const copy = (from, to) => cpSync(path.join(lab, from), path.join(out, to), { recursive: true });
const adapt = (from, to, pairs) => { let s = readFileSync(path.join(lab, from), "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(`${from}: missing "${a}"`); s = s.split(a).join(b); } w(to, s); };

// Reader and interchange (with its own tests and synthetic fixtures)
for (const f of ["lua-literal.mjs", "vw-core.mjs"]) copy(`vw-core/${f}`, `lib/vw-core/${f}`);
copy("vw-core/fixtures", "lib/vw-core/fixtures");
copy("vw-core/test", "lib/vw-core/test");
// Data layer and page
for (const f of ["db.ts", "records.ts", "import-handynotes.ts", "backup.ts", "main.ts"]) copy(`workspace-seed/src/${f}`, `src/${f}`);
copy("workspace-seed/index.html", "index.html");
copy("viewer/zone-schematic.svg", "tests/fixtures/zone-schematic.svg");
// Tests, with paths for the workspace layout
adapt("workspace-seed/test/seed.test.mjs", "tests/data.test.mjs", [
  ["../../vw-core/fixtures/HandyNotes.synthetic.lua", "../lib/vw-core/fixtures/HandyNotes.synthetic.lua"],
  ["// node --experimental-transform-types --no-warnings --import ./test/register.mjs --test test/seed.test.mjs", "// npm run test:data"]]);
adapt("workspace-seed/test/check-ui.mjs", "tests/check-ui.mjs", [
  ['lab = path.join(here, "../..")', 'lab = here'],
  ['path.join(lab, "viewer/zone-schematic.svg")', 'path.join(lab, "fixtures/zone-schematic.svg")'],
  ['path.join(lab, "vw-core/fixtures/HandyNotes.synthetic.lua")', 'path.join(here, "../lib/vw-core/fixtures/HandyNotes.synthetic.lua")']]);
w("tests/register.mjs", `// Lets Node's test runner use the same three aliases as vite.config.ts.
import { register } from "node:module";
register("./hooks.mjs", import.meta.url);
`);
w("tests/hooks.mjs", `const root = new URL("../", import.meta.url);
const gc = (p) => new URL("vendor/green-core/reference-slice/" + p, root).href;
export async function resolve(spec, ctx, next) {
  if (spec === "@gc/domain") return { url: gc("packages/domain/src/index.ts"), shortCircuit: true };
  if (spec.startsWith("gc-web/")) return { url: gc("apps/web/src/" + spec.slice(7)), shortCircuit: true };
  if (spec === "vw-core") return { url: new URL("lib/vw-core/vw-core.mjs", root).href, shortCircuit: true };
  return next(spec, ctx);
}
`);
w("vite.config.ts", `import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const gc = (p: string) => at(\`./vendor/green-core/reference-slice/\${p}\`);
export default defineConfig({
  resolve: { alias: { "@gc/domain": gc("packages/domain/src/index.ts"), "gc-web": gc("apps/web/src"), "vw-core": at("./lib/vw-core/vw-core.mjs") } },
  build: { target: "es2023" },
});
`);
w("tsconfig.json", JSON.stringify({ compilerOptions: { target: "ES2023", module: "ESNext", moduleResolution: "Bundler", strict: true,
  lib: ["ES2023", "DOM", "DOM.Iterable"], types: [], skipLibCheck: true, allowImportingTsExtensions: true, noEmit: true,
  isolatedModules: true, verbatimModuleSyntax: false, allowJs: true, checkJs: false,
  paths: { "@gc/domain": ["./vendor/green-core/reference-slice/packages/domain/src/index.ts"], "gc-web/*": ["./vendor/green-core/reference-slice/apps/web/src/*"], "vw-core": ["./lib/vw-core/vw-core.mjs"] } },
  include: ["src"] }, null, 2) + "\n");
w("package.json", JSON.stringify({ name: "green-core-vw", private: true, type: "module",
  description: "Forever virtual workspace (experiment). Uses Green Core's data layer from vendor/green-core, unmodified.",
  engines: { node: ">=24.11" },
  scripts: {
    dev: "vite --port 5175 --strictPort", build: "vite build", preview: "vite preview --port 4175 --strictPort", typecheck: "tsc -p tsconfig.json",
    "test:core": "node --test lib/vw-core/test/vw-core.test.mjs",
    "test:data": "node --experimental-transform-types --no-warnings --import ./tests/register.mjs --test tests/data.test.mjs",
    test: "npm run test:core && npm run test:data",
    "check:ui": "vite build && node tests/check-ui.mjs" },
  dependencies: { dexie: "4.4.7", zod: "4.6.7" },
  devDependencies: { vite: "8.4.0", typescript: "7.0.2", "fake-indexeddb": "6.2.8", "@tmcw/togeojson": "7.1.4" } }, null, 2) + "\n");
w(".gitignore", `node_modules/
dist/
# Never commit game images, saved game files or backups.
*.png
*.webp
*.jpg
backups/
*.lua
!lib/vw-core/fixtures/*.lua
forever-workspace-*.json
`);
w("README.md", `# green-core-vw — Forever virtual workspace (experiment)

Private, local-only experiment. See the handbook in ruishinor/green-core: research/virtual-world-2026-12-10/implementation-handbook.md.

- \`npm run dev\` — open http://localhost:5175/ (always this port: the browser keeps the data per address).
- \`npm test\` — reader and data-layer tests.
- \`npm run typecheck\`, \`npm run check:ui\` — type check; build and browser check with synthetic files.

Green Core is pinned in \`vendor/green-core\` (Git submodule) and used unmodified. Nothing here is deployed.
`);
console.log(`Workspace files written to ${out}. Next: add the Green Core submodule, then npm install (see the handbook, section C).`);
