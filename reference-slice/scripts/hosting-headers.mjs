// Print the web app's header policy for a static host other than Vercel.
// Usage: node scripts/hosting-headers.mjs netlify|nginx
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
} else {
  console.error("usage: node scripts/hosting-headers.mjs netlify|nginx");
  process.exit(2);
}
