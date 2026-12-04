import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseRange, partIdentity, partUrl, rangeFromParts, validParted, type PartedPack } from "../apps/web/src/parted-pack.ts";
import { splitPackage, checkCatalog } from "../scripts/county-catalog.mjs";
import { countyRegions, countyZoom, type CountyCatalog } from "../apps/web/src/region-catalog.ts";
import e2eCatalog from "../test-assets/basemap/county-e2e.json";

const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const bytes = Uint8Array.from({ length: 25 }, (_, i) => i);
const chunks = [bytes.slice(0, 10), bytes.slice(10, 20), bytes.slice(20)];
const pack: PartedPack = { size: 25, partSize: 10, parts: chunks.map(sha), partBase: "https://packages.example/abc" };
const read = (missing?: number) => async (i: number) => i === missing ? null : new Blob([chunks[i]!]);

describe("parted offline packages", () => {
  it("describes parts and their URLs from the trusted descriptor", () => {
    expect(validParted(pack)).toBe(true);
    expect(validParted({ ...pack, parts: pack.parts.slice(1) })).toBe(false);
    expect(validParted({ ...pack, parts: [...pack.parts.slice(1), "x"] })).toBe(false);
    expect(partIdentity(pack, 2)).toEqual({ size: 5, sha256: sha(chunks[2]!) });
    expect(() => partIdentity(pack, 3)).toThrow();
    expect(partUrl(pack, 1, "https://app.example")).toBe("https://packages.example/abc/001.part");
    expect(partUrl({ ...pack, partBase: "/e2e-county/abc/" }, 0, "https://app.example")).toBe("https://app.example/e2e-county/abc/000.part");
  });
  it("parses single byte ranges only", () => {
    expect(parseRange("bytes=0-9", 25)).toEqual({ start: 0, end: 9 });
    expect(parseRange("bytes=20-99", 25)).toEqual({ start: 20, end: 24 });
    expect(parseRange("bytes=-5", 25)).toEqual({ start: 20, end: 24 });
    expect(parseRange("bytes=5-", 25)).toEqual({ start: 5, end: 24 });
    expect(parseRange("bytes=25-30", 25)).toBe("unsatisfiable");
    expect(parseRange("bytes=0-1,4-5", 25)).toBeNull();
    expect(parseRange(null, 25)).toBeNull();
  });
  it("answers ranges inside, across and at the end of parts", async () => {
    for (const [a, b] of [[0, 9], [3, 7], [8, 22], [0, 24], [24, 24]] as const) {
      const res = await rangeFromParts(`bytes=${a}-${b}`, pack, read());
      expect(res.status).toBe(206);
      expect(res.headers.get("content-range")).toBe(`bytes ${a}-${b}/25`);
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes.slice(a, b + 1));
    }
  });
  it("reports a missing or wrong-length part and never invents bytes", async () => {
    expect((await rangeFromParts("bytes=8-12", pack, read(1))).status).toBe(503);
    expect((await rangeFromParts("bytes=0-3", pack, read(1))).status).toBe(206);
    expect((await rangeFromParts("bytes=0-3", pack, async () => new Blob([new Uint8Array(3)]))).status).toBe(503);
    expect((await rangeFromParts("bytes=30-40", pack, read())).status).toBe(416);
    expect((await rangeFromParts(null, pack, read())).status).toBe(400);
  });
});

describe("county catalog", () => {
  it("splits a package into digest-named parts that reassemble exactly", async () => {
    const dir = mkdtempSync(join(tmpdir(), "gc-split-"));
    try {
      const file = join(dir, "pack.pmtiles"), out = join(dir, "out");
      const data = Uint8Array.from({ length: 2500 }, (_, i) => (i * 7) % 251);
      writeFileSync(file, data);
      const { mkdirSync } = await import("node:fs"); mkdirSync(out);
      const split = await splitPackage(file, out, 1000);
      expect(split).toEqual({ size: 2500, sha256: sha(data), parts: [sha(data.slice(0, 1000)), sha(data.slice(1000, 2000)), sha(data.slice(2000))] });
      expect(readdirSync(join(out, split.sha256))).toEqual(["000.part", "001.part", "002.part"]);
      expect(sha(Buffer.concat([0, 1, 2].map(i => readFileSync(join(out, split.sha256, `00${i}.part`)))))).toBe(split.sha256);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it("turns the catalog into trusted county regions", () => {
    const [county] = countyRegions(checkCatalog(e2eCatalog) as CountyCatalog);
    expect(county).toMatchObject({ id: "county-testfylke", name: "Testfylke", path: "/basemap/county/testfylke.pmtiles", maxZoom: 15 });
    expect(county!.parts!.partBase).toBe(`/e2e-county/${e2eCatalog.counties[0]!.sha256}`);
    expect(county!.credit).toContain("OpenStreetMap");
    expect(() => countyRegions({ ...e2eCatalog, counties: [{ ...e2eCatalog.counties[0]!, parts: [] }] } as CountyCatalog)).toThrow();
    expect(() => checkCatalog({ ...e2eCatalog, partOrigin: "http://insecure.example" })).toThrow();
  });
  it("frames small and large counties at a sensible zoom", () => {
    expect(countyZoom([10.48, 59.8, 10.96, 60.14])).toBeGreaterThanOrEqual(9);
    expect(countyZoom([10.6, 62.2, 14.4, 65.5])).toBeLessThanOrEqual(8);
  });
});
