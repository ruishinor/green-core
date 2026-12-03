// Verify the bounded public build output, without network or deployment.
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const norway = JSON.parse(readFileSync(new URL("../apps/web/src/reference-data/norge-topo.json", import.meta.url), "utf8"));
const generatedAsset = /^assets\/[A-Za-z0-9_.-]+-[A-Za-z0-9_-]{6,}\.(?:js|mjs|css)$/;
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

export function inspectPublication(root, expected, expectedNorway = norway) {
  const maps = new Map([
    ["basemap/lillestrom.pmtiles", expected],
    ["basemap/norge-topo.pmtiles", expectedNorway],
  ]);
  for (const identity of maps.values()) {
    if (!Number.isSafeInteger(identity.size) || identity.size <= 0 ||
        !/^[a-f0-9]{64}$/.test(identity.sha256)) throw new Error("Invalid expected map identity");
  }
  const required = new Set(["index.html", "manifest.webmanifest", "sw.js", "favicon.svg",
    "basemap/ATTRIBUTION.txt", ...maps.keys()]);
  const inventory = [];
  function walk(directory, prefix = "") {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const relative = prefix + entry.name;
      const full = join(directory, entry.name);
      if (entry.isDirectory()) {
        if (relative !== "assets" && relative !== "basemap") throw new Error("Unexpected directory: " + relative);
        walk(full, relative + "/");
      } else {
        if (!entry.isFile() || (!required.has(relative) && !generatedAsset.test(relative))) {
          throw new Error("Unexpected public entry: " + relative);
        }
        const bytes = readFileSync(full);
        if (!bytes.length) throw new Error("Empty public file: " + relative);
        const digest = sha256(bytes);
        if (relative === "basemap/ATTRIBUTION.txt") {
          const notice = bytes.toString("utf8");
          if (!notice.includes("OpenStreetMap") || !notice.includes("https://www.openstreetmap.org/copyright") ||
              !notice.includes("https://opendatacommons.org/licenses/odbl/1-0/") || !notice.includes("Protomaps") ||
              !notice.includes("© Kartverket") || !notice.includes("https://creativecommons.org/licenses/by/4.0/") ||
              !notice.includes("DSB") || !notice.includes("https://data.norge.no/nlod/no/1.0"))
            throw new Error("Missing basemap attribution or licence notice");
        }
        const identity = maps.get(relative);
        if (identity && (bytes.length !== identity.size || digest !== identity.sha256)) {
          throw new Error("Published map identity mismatch: " + relative);
        }
        inventory.push({ path: relative, size: bytes.length, sha256: digest });
      }
    }
  }
  walk(root);
  const present = new Set(inventory.map(entry => entry.path));
  for (const name of required) {
    if (!present.has(name)) throw new Error("Missing public file: " + name);
  }
  if (!inventory.some(entry => /^assets\/.+\.js$/.test(entry.path))) throw new Error("Missing generated application script");
  return inventory.sort((a, b) => a.path.localeCompare(b.path));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL("../apps/web/dist/", import.meta.url));
  const manifest = JSON.parse(readFileSync(new URL("../test-assets/basemap/manifest.json", import.meta.url), "utf8"));
  console.log(JSON.stringify({ classification: "build-output-only", files: inspectPublication(root, manifest) }, null, 2));
}
