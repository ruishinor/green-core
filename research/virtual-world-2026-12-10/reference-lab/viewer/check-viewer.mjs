// Executable check: markers land on the expected canvas position at several display sizes and zoom levels.
// Uses the pre-installed Playwright Chromium; serves reference-lab/ on a random local port.
import { createRequire } from "node:module";
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".lua": "text/plain", ".json": "application/json", ".png": "image/png" };
const server = http.createServer(async (req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(root)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(p); res.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream" }).end(body); }
  catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise(r => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2200, height: 1600 }, deviceScaleFactor: 1 });
const external = []; page.on("request", r => { if (!r.url().startsWith(base)) external.push(r.url()); });
const errors = []; page.on("pageerror", e => errors.push(String(e)));
let failures = 0;
const expected = { "hn:1429:42006500": [0.42, 0.65], "hn:1429:10001000": [0.1, 0.1], "hn:1429:90009000": [0.9, 0.9] };
for (const [w, zoom] of [[1002, 1], [501, 1], [2004, 1], [1002, 2]]) {
  await page.goto(`${base}/viewer/index.html?image=zone-schematic.svg&notes=../vw-core/fixtures/HandyNotes.synthetic.lua&map=1429&w=${w}`);
  await page.waitForFunction(() => document.querySelectorAll(".pin").length === 3);
  if (zoom !== 1) await page.evaluate(z => { document.getElementById("stage").style.transform = `scale(${z})`; document.getElementById("viewport").scrollLeft = 0; }, zoom);
  const img = await page.locator("#map-img").boundingBox();
  for (const [id, [x, y]] of Object.entries(expected)) {
    const b = await page.locator(`.pin[data-id="${id}"]`).boundingBox();
    const cx = b.x + b.width / 2 - img.x, cy = b.y + b.height / 2 - img.y;
    const ex = x * img.width, ey = y * img.height, err = Math.hypot(cx - ex, cy - ey);
    const ok = err <= 1.0; if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"} width=${w} zoom=${zoom} ${id} expected=(${ex.toFixed(1)},${ey.toFixed(1)}) actual=(${cx.toFixed(1)},${cy.toFixed(1)}) error=${err.toFixed(2)}px`);
  }
}
const otherMap = await (async () => { await page.goto(`${base}/viewer/index.html?image=zone-schematic.svg&notes=../vw-core/fixtures/HandyNotes.synthetic.lua&map=2521&w=1002`);
  await page.waitForFunction(() => document.getElementById("status").textContent.includes("map 2521")); return page.locator(".pin").count(); })();
console.log(`${otherMap === 1 ? "PASS" : "FAIL"} map filter: map 2521 shows ${otherMap} pin (expected 1)`); if (otherMap !== 1) failures++;
await page.goto(`${base}/viewer/index.html?image=zone-schematic.svg&notes=../vw-core/fixtures/HandyNotes.synthetic.lua&map=1429&w=1002`);
await page.waitForFunction(() => document.querySelectorAll(".pin").length === 3);
await page.locator("#viewport").screenshot({ path: path.join(root, "evidence/viewer-1429-synthetic.png") });
console.log(`${external.length === 0 ? "PASS" : "FAIL"} no requests outside the local server (${external.length})`); if (external.length) failures++;
console.log(`${errors.length === 0 ? "PASS" : "FAIL"} no page errors ${errors.join(" | ")}`); if (errors.length) failures++;
await browser.close(); server.close();
console.log(`SUMMARY failures=${failures}`); process.exit(failures ? 1 : 0);
