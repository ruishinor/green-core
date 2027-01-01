// Serves dist/ locally, opens it twice in Chromium (second open = reload) and prints the result.
import { createRequire } from "node:module"; import http from "node:http"; import { readFile } from "node:fs/promises"; import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const dist = path.resolve("dist"); const types = { ".html": "text/html", ".js": "text/javascript" };
const server = http.createServer(async (q, r) => { const p = path.join(dist, new URL(q.url, "http://x").pathname.replace(/\/$/, "/index.html"));
  try { r.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream" }).end(await readFile(p)); } catch { r.writeHead(404).end(); } }).listen(0, "127.0.0.1");
await new Promise(r => server.once("listening", r)); const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch(); const ctx = await browser.newContext(); const page = await ctx.newPage();
const ext = []; page.on("request", q => { if (!q.url().startsWith(url)) ext.push(q.url()); });
let fail = 0; const read = async () => { await page.goto(url); await page.waitForFunction(() => !document.getElementById("out").textContent.startsWith("Running")); return page.textContent("#out"); };
const first = await read(); console.log("first load:", first);
const second = await read(); console.log("after reload:", second);
const a = JSON.parse(first.startsWith("ERROR") ? "{}" : first), b = JSON.parse(second.startsWith("ERROR") ? "{}" : second);
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
ok(a.items === 1 && a.placements === 1, "bundled Green Core write path created an item and a placement in the browser");
ok(b.items === 2 && b.placements === 2, "both survive a page reload (second run adds one more)");
ok(JSON.stringify(a.databases) === '["gc-vw-forever-v1"]', "only the isolated database exists; no civilian 'green-core' database");
ok(ext.length === 0, `no network requests outside the local server (${ext.length})`);
await browser.close(); server.close(); console.log(`SUMMARY failures=${fail}`); process.exit(fail ? 1 : 0);
