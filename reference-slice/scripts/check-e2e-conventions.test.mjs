// Fast static checks for browser-test conventions whose absence has produced misleading results.
// Run: node --test scripts/check-e2e-conventions.test.mjs (no browser, no dependencies).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const specs = dir => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? specs(path) : name.endsWith(".spec.ts") ? [path] : [];
});
const files = ["e2e", "e2e-comm"].flatMap(d => specs(join(root, d)));

// The app registers a service worker. In WebKit, page.route is not called for requests the worker
// handles, so a routed or aborted request silently reaches the server (PR #162, run 47550429142).
// A spec that routes requests blocks service workers for that context, or says on a
// `// sw-route-safe: <reason>` line why the worker cannot handle the routed request.
test("specs that route requests block service workers or state why they need not", () => {
  const offenders = files.filter(path => {
    const src = readFileSync(path, "utf8");
    if (!/\.(route|routeFromHAR|routeWebSocket)\(/.test(src)) return false;
    return !/serviceWorkers\s*:\s*["']block["']/.test(src) && !/\/\/\s*sw-route-safe:\s*\S/.test(src);
  }).map(path => relative(root, path));
  assert.deepEqual(offenders, [], "Add test.use({ serviceWorkers: \"block\" }) to the routed test, or a `// sw-route-safe: <reason>` comment");
});

test("the convention check sees the spec folders", () => {
  assert.ok(files.length > 20, `only ${files.length} specs found`);
});
