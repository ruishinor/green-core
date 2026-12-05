#!/usr/bin/env node
// Short Markdown summary of a Playwright JSON report: totals, each failure with its first error line,
// and the slowest tests. Written to the CI step summary (readable through the API without downloading
// artifacts) or printed locally.  node scripts/pw-summary.mjs <report.json> [title]
import { readFileSync, appendFileSync, existsSync } from "node:fs";

const [file, title = "Browser tests"] = process.argv.slice(2);
const strip = s => String(s ?? "").replace(/\x1b\[[0-9;]*m/g, "");
const lines = [`### ${title}`, ""];
if (!file || !existsSync(file)) {
  lines.push(`No report at \`${file}\`: the run stopped before Playwright wrote it. See the step log.`);
} else {
  const report = JSON.parse(readFileSync(file, "utf8"));
  const results = [];
  const walk = (suite, path) => {
    for (const spec of suite.specs ?? [])
      for (const t of spec.tests ?? [])
        for (const r of t.results ?? [])
          results.push({ title: [...path, spec.title].filter(Boolean).join(" › "), file: `${spec.file}:${spec.line}`,
            project: t.projectName, status: r.status, expected: t.expectedStatus, ms: r.duration, error: r.error ?? r.errors?.[0] });
    for (const child of suite.suites ?? []) walk(child, child.title && !/\.spec\.ts$/.test(child.title) ? [...path, child.title] : path);
  };
  for (const s of report.suites ?? []) walk(s, []);
  const s = report.stats ?? {};
  lines.push(`${s.expected ?? 0} passed, ${s.unexpected ?? 0} failed, ${s.flaky ?? 0} flaky, ${s.skipped ?? 0} skipped in ${Math.round((s.duration ?? 0) / 1000)} s (workers: ${report.config?.metadata?.actualWorkers ?? report.config?.workers ?? "?"}).`);
  const failed = results.filter(r => r.status !== r.expected && r.status !== "skipped");
  if (failed.length) {
    lines.push("", "| Project | Test | First error |", "| --- | --- | --- |");
    for (const f of failed) {
      const first = strip(f.error?.message).split("\n").find(l => l.trim()) ?? f.status;
      const at = f.error?.location ? ` (${f.error.location.file.split("/").slice(-2).join("/")}:${f.error.location.line})` : "";
      lines.push(`| ${f.project} | \`${f.file}\` ${f.title.replace(/\|/g, "\\|")} | ${first.replace(/\|/g, "\\|").slice(0, 300)}${at} |`);
    }
  }
  const slow = results.filter(r => r.status !== "skipped").sort((a, b) => b.ms - a.ms).slice(0, 8);
  if (slow.length) lines.push("", "Slowest: " + slow.map(r => `${r.project} \`${r.file}\` ${Math.round(r.ms / 1000)} s`).join("; "));
}
const out = lines.join("\n") + "\n";
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out);
console.log(out);
