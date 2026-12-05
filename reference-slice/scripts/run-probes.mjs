#!/usr/bin/env node
// The same fast checks locally and in CI (about a second, no database or browser):
// component probes (need the TypeScript 5.8 JS API, kept in node_modules/.cache) and browser-test conventions.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const tools = join(root, "node_modules/.cache/gc-probe-tools");
const ts = process.env.GC_TYPESCRIPT_PATH || join(tools, "node_modules/typescript");
if (!process.env.GC_TYPESCRIPT_PATH && !existsSync(join(ts, "package.json")))
  // The app compiles with TypeScript 7, which has no JS compiler API; the probes transpile with 5.8.
  execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["install", "--prefix", tools, "--no-save", "--ignore-scripts", "--no-audit", "--no-fund", "typescript@5.8.3"], { stdio: "inherit", shell: process.platform === "win32" });
const r = spawnSync(process.execPath, ["--test", "scripts/intake-probes.cjs", "scripts/check-e2e-conventions.test.mjs"],
  { cwd: root, stdio: "inherit", env: { ...process.env, GC_TYPESCRIPT_PATH: ts } });
process.exit(r.status ?? 1);
