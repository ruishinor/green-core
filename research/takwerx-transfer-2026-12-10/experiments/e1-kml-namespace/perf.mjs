// Cost of the candidate repair on an input at Green Core's import limit (MAX_IMPORT_BYTES = 2 MiB).
import { declareUndeclaredPrefixes } from "./fixtures.mjs";
const pm = i => `<Placemark><name>Punkt ${i}</name><description>Synthetic</description><Point><coordinates>${(10+i%100/100).toFixed(5)},${(59+i%50/100).toFixed(5)},0</coordinates></Point></Placemark>`;
let body = ""; let i = 0; while (body.length < 2 * 1024 * 1024 - 400) body += pm(i++);
const text = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document xsi:schemaLocation="x y">${body}</Document></kml>`;
const runs = []; for (let r = 0; r < 20; r++) { const t0 = performance.now(); declareUndeclaredPrefixes(text); runs.push(performance.now() - t0); }
runs.sort((a, b) => a - b);
console.log(JSON.stringify({ bytes: text.length, placemarks: i, medianMs: +runs[10].toFixed(2), maxMs: +runs[19].toFixed(2), added: declareUndeclaredPrefixes(text).added, node: process.version }));
