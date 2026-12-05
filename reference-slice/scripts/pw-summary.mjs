#!/usr/bin/env node
// Short Markdown summary of a Playwright JSON report: totals, each failure with its first error line,
// the page as Playwright saw it at the failure (accessibility snapshot, with field values), and the
// slowest tests. Written to the CI step summary, which the API serves without downloading artifacts
// (artifact storage is not reachable from every agent environment).  node scripts/pw-summary.mjs <report.json> [title]
import { readFileSync, appendFileSync, existsSync } from "node:fs";

const [file, title = "Browser tests"] = process.argv.slice(2);
const strip = s => String(s ?? "").replace(/\x1b\[[0-9;]*m/g, "");
const lines = [`### ${title}`, ""];
const MAX_SNAPSHOTS = 5, MAX_SNAPSHOT_LINES = 150;
// error-context.md holds the page snapshot as a yaml block; keep it, bounded, without fences.
function pageSnapshot(markdown) {
  const block = markdown.match(/```yaml\n([\s\S]*?)```/)?.[1] ?? "";
  const rows = block.split("\n").filter(l => l.trim()).map(l => l.replace(/`{3,}/g, "``"));
  return rows.length > MAX_SNAPSHOT_LINES ? [...rows.slice(0, MAX_SNAPSHOT_LINES), `# … ${rows.length - MAX_SNAPSHOT_LINES} more lines in the artifact`] : rows;
}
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
            project: t.projectName, status: r.status, expected: t.expectedStatus, ms: r.duration, error: r.error ?? r.errors?.[0],
            context: (r.attachments ?? []).find(a => a.name === "error-context" && a.path)?.path });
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
    // The page snapshot answers most "what was on screen" questions without the trace.
    for (const f of failed.filter(f => f.context && existsSync(f.context)).slice(0, MAX_SNAPSHOTS)) {
      const snapshot = pageSnapshot(readFileSync(f.context, "utf8"));
      if (snapshot.length) lines.push("", `<details><summary>Page at failure: ${f.project} \`${f.file}\`</summary>`, "", "```yaml", ...snapshot, "```", "", "</details>");
    }
  }
  const slow = results.filter(r => r.status !== "skipped").sort((a, b) => b.ms - a.ms).slice(0, 8);
  if (slow.length) lines.push("", "Slowest: " + slow.map(r => `${r.project} \`${r.file}\` ${Math.round(r.ms / 1000)} s`).join("; "));
}
const out = lines.join("\n") + "\n";
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out);
console.log(out);
