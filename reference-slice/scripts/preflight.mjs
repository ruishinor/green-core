#!/usr/bin/env node
// Candidate preflight: the fast hosted checks in one local command, so a push is not the first run.
// It reports every step and what was not run; it does not replace hosted CI (WebKit, the full browser matrix).
//
//   npm run preflight                      sweep, probes, typecheck, integration tests*, build, docs
//   npm run preflight -- --base <commit>   compare the sweep with this base instead of origin/main
//   npm run preflight -- --e2e <args...>   then Playwright (Chromium) with these args, e.g. e2e/foo.spec.ts
//   * integration tests need a disposable database: GC_TEST_ADMIN_URL and GC_ALLOW_TEST_DB_RESET=1
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const argv = process.argv.slice(2);
const e2eAt = argv.indexOf("--e2e");
const e2eArgs = e2eAt >= 0 ? argv.slice(e2eAt + 1) : null;
const baseAt = argv.indexOf("--base");
const base = baseAt >= 0 ? argv[baseAt + 1] : undefined;
const results = [];

function step(name, cmd, args, { skip, advisory = false, env = {} } = {}) {
  if (skip) { results.push({ name, outcome: "not run", note: skip }); return; }
  console.log(`\n── ${name}: ${[cmd, ...args].join(" ")}`);
  const started = Date.now();
  // Windows runs npm and npx through their .cmd shims, which need a shell.
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env }, shell: process.platform === "win32" });
  const ok = r.status === 0;
  results.push({ name, outcome: ok ? "passed" : advisory ? "advisory" : "FAILED", seconds: (Date.now() - started) / 1000 });
}
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const db = process.env.GC_TEST_ADMIN_URL && process.env.GC_ALLOW_TEST_DB_RESET === "1";
const python = spawnSync(process.platform === "win32" ? "py" : "python3", ["--version"]).status === 0;

step("Consumer sweep (advisory)", process.execPath, ["scripts/consumer-sweep.mjs", ...(base ? [base] : [])], { advisory: true });
step("Probes and browser-test conventions", npm, ["run", "--silent", "probes"]);
step("Typecheck", npm, ["run", "--silent", "typecheck"]);
step("Integration tests", npm, ["test"], { skip: db ? undefined : "no disposable database (GC_TEST_ADMIN_URL, GC_ALLOW_TEST_DB_RESET=1); hosted CI runs them" });
step("Build", npm, ["run", "--silent", "build"]);
step("Build inventory", process.execPath, ["--test", "scripts/check-web-publication.test.mjs"]);
step("Documentation links", python ? (process.platform === "win32" ? "py" : "python3") : "python3", ["../tests/check_docs.py"],
  { skip: python && existsSync(`${root}../tests/check_docs.py`) ? undefined : "Python 3 not found" });
if (e2eArgs) step("Browser tests (Chromium)", process.platform === "win32" ? "npx.cmd" : "npx", ["--no-install", "playwright", "test", "--project=desktop-chromium", ...e2eArgs]);

console.log("\nPreflight summary");
for (const r of results) console.log(`  ${r.outcome.padEnd(9)} ${r.name}${r.seconds !== undefined ? ` (${r.seconds.toFixed(1)} s)` : ""}${r.note ? ` — ${r.note}` : ""}`);
console.log(`  not run   WebKit and the full browser matrix — hosted CI${e2eArgs ? "" : "; add --e2e <spec> for a targeted Chromium run"}`);
process.exit(results.some(r => r.outcome === "FAILED") ? 1 : 0);
