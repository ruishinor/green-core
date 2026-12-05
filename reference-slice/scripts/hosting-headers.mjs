// Print the web app's header policy for a static host other than Vercel.
// Usage: node scripts/hosting-headers.mjs netlify|nginx|caddy
// The policy itself lives in apps/web/hosting-headers.json (GC-ADR-003).
import { readFileSync } from "node:fs";
const { rules } = JSON.parse(readFileSync(new URL("../apps/web/hosting-headers.json", import.meta.url), "utf8"));
const format = process.argv[2];
const glob = (source) => source.replaceAll("(.*)", "*");
if (format === "netlify") {
  // Netlify and Cloudflare Pages "_headers" file.
  for (const r of rules) {
    console.log(glob(r.source));
    for (const h of r.headers) console.log(`  ${h.key}: ${h.value}`);
  }
} else if (format === "nginx") {
  // nginx does not inherit add_header into a location that sets its own, so
  // each location repeats the base rule before its specific headers.
  const [base, ...specific] = rules;
  if (base.source !== "/(.*)") throw new Error("first rule must apply to every path");
  const line = (h) => `    add_header ${h.key} "${h.value.replaceAll('"', '\\"')}" always;`;
  for (const r of [{ source: "/", headers: [] }, ...specific]) {
    const loc = r.source === "/" ? "location / {" : r.source.endsWith("(.*)") ? `location ^~ ${r.source.slice(0, -4)} {` : `location = ${r.source} {`;
    console.log(loc);
    const merged = new Map(base.headers.map((h) => [h.key, h]));
    for (const h of r.headers) merged.set(h.key, h);
    for (const h of merged.values()) console.log(line(h));
    console.log("}");
  }
} else if (format === "caddy") {
  // A Caddy snippet: "import gc_headers" inside the site block. Later header directives for a
  // narrower path override the same header from the base rule.
  const q = (v) => `"${v.replaceAll('"', '\\"')}"`;
  console.log("(gc_headers) {");
  rules.forEach((r, i) => {
    const all = r.source === "/(.*)";
    const path = r.source.endsWith("(.*)") ? r.source.slice(0, -4) + "*" : r.source;
    if (!all) console.log(`  @gc${i} path ${path}`);
    for (const h of r.headers) console.log(`  header ${all ? "" : `@gc${i} `}${h.key} ${q(h.value)}`);
  });
  console.log("}");
} else {
  console.error("usage: node scripts/hosting-headers.mjs netlify|nginx|caddy");
  process.exit(2);
}
