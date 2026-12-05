// GC-ADR-003: one host-neutral header policy for the static web app.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { headersFor, sourcePattern, type HeaderRule } from "../apps/web/src/hosting-headers.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const policy = read("../apps/web/hosting-headers.json") as { rules: HeaderRule[] };
const vercel = read("../apps/web/vercel.json");

describe("static hosting header policy", () => {
  it("is carried unchanged into vercel.json, which keeps Git deployments disabled", () => {
    expect(vercel.headers).toEqual(policy.rules.map(({ source, headers }) => ({ source, headers })));
    expect(vercel.git).toEqual({ deploymentEnabled: false });
  });
  it("matches Vercel-style sources literally except for (.*)", () => {
    expect(sourcePattern("/sw.js").test("/sw.js")).toBe(true);
    expect(sourcePattern("/sw.js").test("/swxjs")).toBe(false);
    expect(sourcePattern("/assets/(.*)").test("/assets/index-abc.js")).toBe(true);
    expect(sourcePattern("/assets/(.*)").test("/basemap/a.pmtiles")).toBe(false);
  });
  it("protects every path and keeps update-critical files revalidated", () => {
    for (const path of ["/", "/index.html", "/sw.js", "/assets/index-abc.js", "/basemap/lillestrom.pmtiles"]) {
      const h = headersFor(policy.rules, path);
      expect(h["X-Content-Type-Options"]).toBe("nosniff");
      expect(h["X-Frame-Options"]).toBe("DENY");
      expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    }
    for (const path of ["/", "/index.html", "/sw.js", "/manifest.webmanifest"])
      expect(headersFor(policy.rules, path)["Cache-Control"]).toBe("no-cache");
    expect(headersFor(policy.rules, "/assets/index-abc.js")["Cache-Control"]).toContain("immutable");
    // Offline packs are fetched with HTTP Range; the policy leaves their caching to the host.
    expect(headersFor(policy.rules, "/basemap/lillestrom.pmtiles")["Cache-Control"]).toBeUndefined();
  });
  it("does not switch off browser features the app uses", () => {
    const permissions = headersFor(policy.rules, "/")["Permissions-Policy"];
    // Deliberate copy buttons use the clipboard; "Din posisjon" in directions asks for location on this site only.
    expect(permissions).not.toMatch(/clipboard/);
    expect(permissions).toContain("geolocation=(self)");
    // A script-src or connect-src here would block map, search and source requests.
    expect(headersFor(policy.rules, "/")["Content-Security-Policy"]).not.toMatch(/default-src|script-src|connect-src/);
  });
  it("prints equivalent rules for Netlify/Cloudflare Pages and nginx", () => {
    const script = new URL("../scripts/hosting-headers.mjs", import.meta.url).pathname;
    const netlify = execFileSync(process.execPath, [script, "netlify"], { encoding: "utf8" });
    expect(netlify).toContain("/*\n  X-Content-Type-Options: nosniff");
    expect(netlify).toContain("/assets/*\n  Cache-Control: public, max-age=31536000, immutable");
    const nginx = execFileSync(process.execPath, [script, "nginx"], { encoding: "utf8" });
    expect(nginx).toContain("location = /sw.js {");
    const caddy = execFileSync(process.execPath, [script, "caddy"], { encoding: "utf8" });
    expect(caddy).toContain('  header X-Content-Type-Options "nosniff"');
    expect(caddy).toMatch(/@gc\d+ path \/assets\/\*\n  header @gc\d+ Cache-Control "public, max-age=31536000, immutable"/);
    expect(nginx).toContain("location ^~ /assets/ {");
    // nginx drops inherited add_header lines in a location that sets its own.
    const sw = nginx.slice(nginx.indexOf("location = /sw.js {"));
    expect(sw.slice(0, sw.indexOf("}"))).toContain("X-Frame-Options");
  });
});
