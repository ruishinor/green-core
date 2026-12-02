import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { inspectPublication } from "./check-web-publication.mjs";

test("publication allowlist and exact map bytes", () => {
  const root = mkdtempSync(join(tmpdir(), "gc-public-"));
  const put = (name, data = "fixture") => writeFileSync(join(root, name), data);
  const map = "synthetic map";
  const expected = { size: Buffer.byteLength(map), sha256: createHash("sha256").update(map).digest("hex") };
  try {
    mkdirSync(join(root, "assets"));
    mkdirSync(join(root, "basemap"));
    for (const name of ["index.html", "manifest.webmanifest", "sw.js", "favicon.svg",
      "basemap/ATTRIBUTION.txt", "assets/index-Abc12345.js"]) put(name);
    put("basemap/lillestrom.pmtiles", map);
    assert.throws(() => inspectPublication(root, expected), /Missing basemap attribution/);
    put("basemap/ATTRIBUTION.txt", "OpenStreetMap · Protomaps https://www.openstreetmap.org/copyright https://opendatacommons.org/licenses/odbl/1-0/");
    assert.equal(inspectPublication(root, expected).length, 7);
    put("basemap/lillestrom.pmtiles", "x".repeat(map.length));
    assert.throws(() => inspectPublication(root, expected), /identity mismatch/);
    put("basemap/lillestrom.pmtiles", map);
    put("assets/internal.json");
    assert.throws(() => inspectPublication(root, expected), /Unexpected public entry/);
    rmSync(join(root, "assets/internal.json"));
    put("assets/index-Abc12345.js.map");
    assert.throws(() => inspectPublication(root, expected), /Unexpected public entry/);
    rmSync(join(root, "assets/index-Abc12345.js.map"));
    symlinkSync(join(root, "index.html"), join(root, "assets/link-Abc12345.js"));
    assert.throws(() => inspectPublication(root, expected), /Unexpected public entry/);
    rmSync(join(root, "assets/link-Abc12345.js"));
    rmSync(join(root, "sw.js"));
    assert.throws(() => inspectPublication(root, expected), /Missing public file/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
