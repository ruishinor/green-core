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
