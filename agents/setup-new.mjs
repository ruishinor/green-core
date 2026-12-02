// Explicit, local-only scaffold for a NEW project; no network or Git writes.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
const [destination, repo, tracker, docDir = "documentation"] = process.argv.slice(2);
if (!destination || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? "") ||
    !/^https:\/\/[^\s]+$/.test(tracker ?? "") ||
    !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(docDir) ||
    [".github", "tests", "specifications"].includes(docDir)) {
  throw new Error("Usage: node agents/setup-new.mjs NEW_DIRECTORY owner/repo HTTPS_TRACKER [doc-directory]");
}
const root = resolve(destination);
mkdirSync(root); // Existing destinations fail closed.
for (const dir of [docDir, "specifications", "tests", ".github/ISSUE_TEMPLATE"]) {
  mkdirSync(join(root, dir), { recursive: true });
}
for (const [dir, body] of [
  [docDir, "# Documentation\n\nRecord accepted decisions and current status here.\n"],
  ["specifications", "# Specifications\n\nRecord observable requirements and acceptance criteria here.\n"],
  ["tests", "# Tests\n\nRecord executable verification and reproducible commands here.\n"],
]) writeFileSync(join(root, dir, "README.md"), body, { flag: "wx" });
for (const name of ["bug", "enhancement", "documentation"]) {
  writeFileSync(join(root, ".github/ISSUE_TEMPLATE", name + ".md"),
    "---\nname: " + name + "\nabout: Describe a bounded " + name +
    " task\nlabels: " + name + "\n---\n\n## Current behaviour\n\n## Desired outcome\n\n## Acceptance evidence\n",
    { flag: "wx" });
}
writeFileSync(join(root, "project-setup.json"), JSON.stringify({
  repository: repo, issueTracker: tracker, documentationDirectory: docDir,
  suggestedLabels: ["enhancement", "bug", "documentation"],
  remoteChangesApplied: false,
}, null, 2) + "\n", { flag: "wx" });
