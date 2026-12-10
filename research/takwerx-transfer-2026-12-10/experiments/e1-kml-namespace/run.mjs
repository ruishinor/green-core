// E1: does Green Core's KML import path (browser DOMParser "application/xml" + parsererror
// rejection, as in reference-slice/apps/web/src/import-preview.ts) reject KML that uses
// undeclared namespace prefixes? Compare with @xmldom/xmldom (the unit-test parser).
// Usage: node run.mjs <path-to-node_modules-with-@tmcw/togeojson-and-@xmldom/xmldom>
import { createRequire as cr } from "node:module";
const { chromium } = cr(import.meta.url)("playwright");
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fixtures, declareUndeclaredPrefixes } from "./fixtures.mjs";
const modules = process.argv[2];
const require = createRequire(modules + "/");
const umd = readFileSync(modules + "/@tmcw/togeojson/dist/togeojson.umd.js", "utf8");
const { DOMParser: XmlDomParser } = require("@xmldom/xmldom");

function xmldomResult(text) {
  const errors = [];
  try {
    const doc = new XmlDomParser({ onError: (level, msg) => errors.push(level + ": " + String(msg).split("\n")[0]) }).parseFromString(text, "text/xml");
    return { ok: !!doc.documentElement && !errors.some(e => /^(error|fatalError)/.test(e)), errors };
  } catch (e) { return { ok: false, errors: [String(e.message).split("\n")[0]] }; }
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<!doctype html><title>e1</title>");
await page.addScriptTag({ content: umd });
const results = [];
for (const [name, text] of Object.entries(fixtures)) {
  for (const variant of ["as-is", "repaired"]) {
    const input = variant === "as-is" ? text : declareUndeclaredPrefixes(text).text;
    const browserResult = await page.evaluate((t) => {
      // Mirrors previewMapXML's parse/reject logic and the togeojson call.
      const doc = new DOMParser().parseFromString(t, "application/xml");
      const root = doc.documentElement;
      const parserError = !root || doc.getElementsByTagNameNS("*", "parsererror").length > 0 || root.localName === "parsererror";
      if (parserError) {
        const msg = (doc.getElementsByTagNameNS("*", "parsererror")[0]?.textContent || "").replace(/\s+/g, " ").slice(0, 160);
        return { accepted: false, features: 0, message: msg };
      }
      const fc = toGeoJSON.kml(doc);
      return { accepted: true, features: fc.features.length, names: fc.features.map(f => f.properties?.name) };
    }, input);
    results.push({ fixture: name, variant, chromium: browserResult, xmldom: xmldomResult(input),
      addedDeclarations: variant === "repaired" ? declareUndeclaredPrefixes(text).added : [] });
  }
}
console.log(JSON.stringify({ chromium: browser.version(), node: process.version, results }, null, 2));
await browser.close();
