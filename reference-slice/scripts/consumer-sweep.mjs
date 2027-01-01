#!/usr/bin/env node
// Lists files that the change does NOT touch but that use an exported name the change does touch.
// Those are the consumers most often missed (PR #162: a probe stub in scripts/ and recovery-choice.ts
// still used a field list whose meaning had changed). Advisory: it cannot judge whether a consumer is
// wrong, only that someone should look. Exit 0 unless git itself fails.
//
//   node scripts/consumer-sweep.mjs [base]        (default base: merge-base with origin/main)
//   GC_SWEEP_SUMMARY=path  also appends a Markdown summary (used for the CI step summary)
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 << 20 });
const top = git("rev-parse", "--show-toplevel").trim();
const run = (...args) => execFileSync("git", ["-C", top, "-c", "core.quotePath=false", ...args], { encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "ignore"] });

// These risks can change without touching an export. Include work in progress
// in the prompts only. The export comparison still uses two committed trees.
function earlyChecks(base) {
  const tracked = run("diff", "--name-only", "--no-renames", "-z", base, "--", "reference-slice");
  const added = run("ls-files", "--others", "--exclude-standard", "-z", "--", "reference-slice");
  const paths = new Set((tracked + added).split("\0"));
  const changed = (...names) => names.some(name => paths.has("reference-slice/" + name));
  const web = (...names) => changed(...names.map(name => `apps/web/src/${name}.ts`));
  const fixture = changed("package.json", "scripts/assemble-basemap.mjs", "tests/regional-measurement.test.ts")
    || [...paths].some(path => path.startsWith("reference-slice/test-assets/basemap/"));
  const overview = web("offline-basemap", "offline-pack", "sw") || changed("e2e/offline-norway.spec.ts");
  const parcel = changed("e2e/municipal-file.spec.ts") || web("reference/municipal");
  const storage = parcel || web("reference/store", "reference/local-file", "reference/saved-image");
  const lookup = parcel || web("map-core", "reference/parcels", "reference/use-reference", "reference/layers", "reference/area-search");

  const notes = [];
  if (fixture) notes.push("Before a build in a fresh worktree, use npm test -- tests/regional-measurement.test.ts with a disposable database.");
  if (overview || storage) notes.push("Write, disconnect, reopen and check recovery in Chromium and mobile WebKit.");
  if (lookup) notes.push("Check both sides and the exact shared point using original centre and label coordinates. Preserve ambiguity.");
  const specs = [];
  if (overview) specs.push("e2e/offline-norway.spec.ts");
  if (storage || lookup) specs.push("e2e/municipal-file.spec.ts");
  const available = specs.filter(spec => existsSync(join(top, "reference-slice", spec)));
  if (available.length) notes.push(`npm run e2e -- --project=desktop-chromium --project=mobile-webkit ${available.join(" ")}`);
  for (const spec of specs) if (!available.includes(spec))
    notes.push(`${spec} is absent on this branch. Identify the applicable coverage or record the gap.`);
  return notes;
}

function resolveBase(arg) {
  if (arg) return arg;
  for (const ref of ["origin/main", "main"]) {
    try { return run("merge-base", "HEAD", ref).trim(); } catch { /* try the next */ }
  }
  throw new Error("No base: pass a commit, or fetch origin/main");
}

const CODE = /\.(ts|tsx|mts|cts|js|mjs|cjs)$/;
const SKIP = /^(research-archive|research|prototypes)\//;
// Consumers worth reading: code, and workflow files that name scripts or exports.
const USER = /\.(ts|tsx|mts|cts|js|mjs|cjs|ya?ml)$/;
const EXPORT = /\bexport\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/g;
const EXPORT_LIST = /\bexport\s*(?:type\s*)?\{([^}]*)\}/g;

function exportedNames(text) {
  const names = new Set();
  for (const m of text.matchAll(EXPORT)) names.add(m[1]);
  for (const m of text.matchAll(EXPORT_LIST))
    for (const part of m[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/).pop()?.replace(/^type\s+/, "").trim();
      if (name && /^[A-Za-z_$][\w$]*$/.test(name)) names.add(name);
    }
  return names;
}
const show = (rev, file) => { try { return run("show", `${rev}:${file}`); } catch { return ""; } };

export function sweep(base, head = "HEAD") {
  const changed = run("diff", "--name-only", base, head).split("\n").filter(Boolean);
  const changedSet = new Set(changed);
  const touched = new Map(); // name -> files that define it and changed lines mentioning it
  for (const file of changed.filter(f => CODE.test(f) && !SKIP.test(f))) {
    const exported = new Set([...exportedNames(show(base, file)), ...exportedNames(show(head, file))]);
    if (!exported.size) continue;
    const lines = run("diff", "-U0", base, head, "--", file).split("\n")
      .filter(l => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l)).join("\n");
    for (const name of exported)
      if (name.length > 2 && new RegExp(`(^|[^\\w$])${name.replace(/\$/g, "\\$")}([^\\w$]|$)`).test(lines)) {
        if (!touched.has(name)) touched.set(name, new Set());
        touched.get(name).add(file);
      }
  }
  const findings = [];
  for (const [name, defs] of [...touched].sort(([a], [b]) => a.localeCompare(b))) {
    let hits = "";
    try { hits = run("grep", "-n", "-w", "-I", "-e", name, head, "--"); } catch { /* no matches */ }
    const users = new Map();
    for (const line of hits.split("\n").filter(Boolean)) {
      const [, file, lineNo] = line.match(/^[^:]+:([^:]+):(\d+):/) ?? [];
      if (!file || changedSet.has(file) || SKIP.test(file) || !USER.test(file)) continue;
      if (!users.has(file)) users.set(file, []);
      users.get(file).push(Number(lineNo));
    }
    if (users.size) findings.push({ name, definedIn: [...defs], unchangedUsers: [...users].map(([file, lines]) => ({ file, lines })) });
  }
  return { base, head, changedFiles: changed.length, touchedExports: touched.size, findings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = sweep(resolveBase(process.argv[2]));
  const out = [`Consumer sweep against ${result.base.slice(0, 12)}: ${result.changedFiles} changed files in HEAD, ${result.touchedExports} touched exports.`];
  const checks = earlyChecks(result.base);
  if (checks.length) out.push("Early checks for this checkout including local edits (advisory only). See agents/playbooks/candidate-preflight.md#early-checks.", ...checks, "");
  if (!result.findings.length) out.push("No unchanged file uses a touched export.");
  else {
    out.push("Unchanged files that use an export this change touches. Check each still holds:");
    for (const f of result.findings) {
      out.push(`- ${f.name} (changed in ${f.definedIn.join(", ")})`);
      for (const u of f.unchangedUsers) out.push(`    ${u.file}:${u.lines.slice(0, 5).join(",")}${u.lines.length > 5 ? ",…" : ""}`);
    }
  }
  console.log(out.join("\n"));
  if (process.env.GC_SWEEP_SUMMARY)
    appendFileSync(process.env.GC_SWEEP_SUMMARY, `### Consumer sweep (advisory)\n\n\`\`\`\n${out.join("\n")}\n\`\`\`\n`);
}
