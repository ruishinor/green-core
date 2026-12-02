import test from "node:test";
import assert from "node:assert/strict";
import { route } from "./context.mjs";
test("aliases and ordered declarations", () => {
  assert.equal(route("/grill-me", "2", "0,1").task, "grill-mission");
  assert.equal(route("/test-write", "1", "0").task, "create-test");
  assert.throws(() => route("/code-review", "2", "1"));
  assert.throws(() => route("/investigate", "4", "0,1,2"));
  assert.throws(() => route("../secret", "0"));
  assert.throws(() => route("/code-walk", "0", "secret"));
});

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

test("new project scaffold is local and refuses overwrite", () => {
  const temporary = mkdtempSync(join(tmpdir(), "gc-setup-"));
  const target = join(temporary, "project");
  const script = fileURLToPath(new URL("./setup-new.mjs", import.meta.url));
  const args = [script, target, "example/project", "https://example.invalid/issues"];
  try {
    execFileSync(process.execPath, args);
    const setup = JSON.parse(readFileSync(join(target, "project-setup.json"), "utf8"));
    assert.equal(setup.remoteChangesApplied, false);
    assert.deepEqual(setup.suggestedLabels, ["enhancement", "bug", "documentation"]);
    assert.match(readFileSync(join(target, ".github/ISSUE_TEMPLATE/bug.md"), "utf8"),
      /Acceptance evidence/);
    assert.notEqual(spawnSync(process.execPath, args).status, 0);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
