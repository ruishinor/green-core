import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vitest";
import { square, withinRadius, type ImageArea, type Point } from "../apps/web/src/reference/area.ts";
import { archiveGaps, archiveTiles, archiveWindow, captureAt, tileCapture, readCapture, lowContrast } from "../apps/web/src/reference/archive.ts";
import { areaDates, byImageDate, imageLabel } from "../apps/web/src/reference/presentation.ts";
import { clipRoad, roadTemplate } from "../apps/web/src/reference/streets.ts";
import { archiveDestination, requestBlob } from "../apps/web/src/reference/request.ts";
import { saveArea, listAreas, openArea, removeArea, usedBytes } from "../apps/web/src/reference/store.ts";
import { interruptibleRead } from "../apps/web/src/reference/local-file.ts";
import { choices } from "../apps/web/src/reference/acquire.ts";
import { FIXTURE_REGION, NORWAY_REGION, trustedOfflineRegion } from "../apps/web/src/region-catalog.ts";

const center: Point = [10.321258, 63.353546];
const signal = new AbortController().signal;
afterEach(() => { vi.unstubAllGlobals(); });

describe("map windows and dates", () => {
  it("keeps personal areas ineligible for a published or printed PMTiles identity", () => {
    expect(trustedOfflineRegion(FIXTURE_REGION.id)?.kind).toBe("protomaps");
    expect(trustedOfflineRegion(NORWAY_REGION.id)).toMatchObject({ kind: "overview-webp", maxZoom: 9 });
    expect(trustedOfflineRegion("parcels" as never)).toBeUndefined();
  });
  it("offers national choices far from the two sample points and regional photography only inside its envelope", () => {
    for (const p of [[29.75, 70.07], [11.0, 59.95], [8.32, 60.22]] as Point[])
      expect(choices(p)).toEqual(["parcels", "wayback-2026", "wayback-2020", "wayback-2018", "wayback-2014", "n5", "m711", "sentinel-2025", "sentinel-2018"]);
    expect(choices([11.05, 59.95])).toEqual(["parcels", "wayback-2026", "wayback-2020", "wayback-2018", "wayback-2014", "lillestrom-hans", "n5", "m711", "sentinel-2025", "sentinel-2018"]);
    expect(choices(center)).toContain("trd-1973");
    expect(choices([5.32, 60.39])).toContain("bergen-1951");
    expect(choices([NaN, 65])).toEqual([]);
    expect(choices([0, 0])).toEqual([]);
  });
  it("locates the zoom-17 crop with subpixel rounding, including high latitudes", () => {
    for (const p of [center, [15.63, 78.22], [11.05, 59.95]] as Point[]) {
      const { bounds, pixelMetres, size, left, top } = archiveWindow(p);
      const ideal = square(p, pixelMetres * size).bounds;
      bounds.forEach((v, i) => expect(Math.abs(v - ideal[i])).toBeLessThan(360 / (256 * 2**17) / 2));
      expect([left, top].every(Number.isSafeInteger)).toBe(true);
    }
  });
  it("does not inspect parcels in uncovered corners of the square", () => {
    const [w,s] = square(center, 500).bounds;
    expect(withinRadius([w,s], center, 250)).toBe(false);
    const northBy = (metres:number):Point => [center[0],center[1] + metres*180/Math.PI/6378137];
    expect(withinRadius(northBy(250.024),center,250)).toBe(true);
    expect(withinRadius(northBy(251),center,250)).toBe(false);
    expect(withinRadius([(w+center[0])/2,(s+center[1])/2], center, 250)).toBe(true);
  });
  it("keeps the same close-up pixel budget and uses the next tile-level metadata, independent of the live cap", async () => {
    const station:Point = [11.0496,59.9556];
    const standard = archiveWindow(station), fine = archiveWindow(station,18);
    expect(fine.size).toBe(standard.size);
    expect(fine.pixelMetres).toBe(standard.pixelMetres/2);
    expect(fine.pixelMetres*fine.size).toBeCloseTo(229.62,1);
    expect([fine.left,fine.top].map(v => Math.floor(v/256))).toEqual([139116,76189]);
    const request = vi.fn(async (_: string) => new Response('{"features":[]}'));
    vi.stubGlobal("fetch",request);
    await tileCapture("wayback-2014",station,18,signal);
    await tileCapture("wayback-2014",station,19,signal);
    expect(request).toHaveBeenCalledTimes(1);
    expect(new URL(request.mock.calls[0][0]).pathname).toMatch(/2014_r01\/MapServer\/5\/query$/);
  });
  it("uses the January 2020 edition and matching metadata for a standard crop", async () => {
    expect(archiveTiles("wayback-2020")).toContain("/23001/{z}/{y}/{x}");
    const request = vi.fn(async (_: string) => new Response('{"features":[]}'));
    vi.stubGlobal("fetch",request);
    await tileCapture("wayback-2020",[8.94551,60.70142],17,signal);
    expect(request).toHaveBeenCalledTimes(1);
    expect(new URL(request.mock.calls[0][0]).pathname).toMatch(/2020_r01\/MapServer\/6\/query$/);
  });
  it("checks solid edge tiles as well as missing interior coverage", () => {
    const pixels = Uint32Array.from({ length: 768 * 768 }, (_,i) => i);
    expect(archiveGaps(pixels, 1, 0, 768)).toBe(false);
    for (let y = 0; y < 256; y++) pixels.fill(0, y*768, y*768+255);
    expect(archiveGaps(pixels, 1, 0, 768)).toBe(true);
    for (let y = 0; y < 256; y++) pixels.fill(0, y*768, y*768+511);
    expect(() => archiveGaps(pixels, 1, 0, 768)).toThrow("empty");
  });
  it("does not substitute the release date or a single spurious source at mosaic seams", () => {
    const entry = (day: string, provider: string) => ({
      attributes: { SRC_DATE2: Date.parse(day), SRC_ACC: 0, NICE_DESC: provider, SAMP_RES: 0.6 },
    });
    const a = entry("2011-02-12", "A"), b = entry("2013-04-05", "B");
    expect(readCapture({ features: [a, b] }, "wayback-2014")).toEqual({ dates: ["2011-02-12", "2013-04-05"], source: "A / B" });
    expect(readCapture({ features: [a] }, "wayback-2014").accuracyMetres).toBeUndefined();
    expect(readCapture({ features: [entry("2025-01-01", "X")] }, "wayback-2014").dates).toEqual([]);
    expect(readCapture({ error: {} }, "wayback-2026").dates).toEqual([]);
  });
  it("preserves known dates alongside undated overlaps without counting repeated days as missing", () => {
    const kind = "wayback-2018";
    const known = {attributes:{SRC_DATE2:Date.parse("2011-08-12"),SRC_DESC:"UC-G",SAMP_RES:0.6}};
    const second = {attributes:{SRC_DATE2:Date.parse("2010-05-01")}};
    for (const unknown of [{}, {attributes:{}}, {attributes:{SRC_DATE2:null}}, {attributes:{SRC_DATE2:Date.parse("2025-01-01")}}]) {
      const result = readCapture({features:[known,unknown]},kind);
      expect(result).toMatchObject({dates:["2011-08-12"],partialDates:true});
      expect(result.sourceMetres).toBeUndefined();
      expect(imageLabel(kind,result.dates,"nb",result.medium,result.partialDates)).toBe("Bilde · 12.08.2011 / ukjent dato");
      expect(areaDates(kind,result.dates,"en",result.partialDates)).toBe("2011-08-12 / date unknown");
    }
    expect(readCapture({features:[known,known]},kind)).toEqual({dates:["2011-08-12"],source:"UC-G",medium:"aerial"});
    expect(readCapture({features:[known,{},second,known]},kind)).toMatchObject({dates:["2010-05-01","2011-08-12"],partialDates:true});
    const unknown = readCapture({features:[{},{}]},kind);
    expect(unknown.dates).toEqual([]);
    expect(unknown.partialDates).toBeUndefined();
    expect(imageLabel(kind,unknown.dates,"nb")).toBe("Bilde · ukjent dato");
    const limited = readCapture({features:[known],exceededTransferLimit:true},kind);
    expect(limited).toMatchObject({dates:["2011-08-12"],partialDates:true});
    expect(limited.sourceMetres).toBeUndefined();
    expect(limited.medium).toBeUndefined();
  });
  it("classifies the two verified Legion codes without extrapolating to unknown sensors", () => {
    const capture = (codes:string[]) => readCapture({features:codes.map(SRC_DESC=>({
      attributes:{ SRC_DESC, SRC_DATE2: Date.parse("2025-05-16") },
    }))},"wayback-2026");
    expect(capture(["LG01","LG02"]).medium).toBe("satellite");
    expect(capture(["LG02","UC-G"]).medium).toBeUndefined();
    expect(capture(["LG00"]).medium).toBeUndefined();
  });
  it("orders overlapping scenes by first recorded date, even when editions reverse it", () => {
    const rows = [
      {name:"2018",dates:["2012-07-03"]}, {name:"unknown",dates:[]},
      {name:"2026",dates:["2010-07-23"]}, {name:"multi",dates:["2008","2015"]},
    ];
    expect(rows.sort(byImageDate).map(r=>r.name)).toEqual(["multi","2026","2018","unknown"]);
  });
  it("flags very smooth centre tiles even inside a busier crop", () => {
    const data = new Uint8ClampedArray(768*768*4);
    for (let y=0;y<768;y++) for (let x=0;x<768;x++) {
      const smooth = x>=128 && x<384 && y>=256 && y<512;
      const i = 4*(y*768+x);
      data[i] = data[i+1] = data[i+2] = smooth ? x-128 : (x+y)%2 * 230;
      data[i+3] = 255;
    }
    expect(lowContrast(data,768)).toBe(false);
    expect(lowContrast(data.subarray((256*768+128)*4),768)).toBe(true);
  });
  it("asks for the metadata of the scale actually displayed, with a maximum and no low-zoom query", async () => {
    const request = vi.fn(async (_: string) => new Response('{"features":[]}'));
    vi.stubGlobal("fetch", request);
    for (const z of [6, 13, 18]) await captureAt("wayback-2026", center, z, signal);
    expect(request.mock.calls.map(([url]) => new URL(url).pathname.split("/").at(-2))).toEqual(["9", "6"]);
  });
});

describe("bounded transport", () => {
  it("drops tile buffers and clips crossing roads without inventing links across gaps", () => {
    expect(clipRoad([[-1,1],[1,1],[3,1],[3,2],[1,2]], [0,0,2,2]))
      .toEqual([[[0,1],[1,1],[2,1]],[[2,2],[1,2]]]);
    expect(clipRoad([[6,7],[6,9]], [0,0,2,2])).toEqual([]);
  });
  it("allows a Wayback edition redirect only at exactly the requested coordinates", () => {
    const from = archiveTiles("wayback-2026").replace("{z}/{y}/{x}", "17/35486/69293");
    const to = from.toLowerCase().replace("/12718/", "/22252/");
    expect(archiveDestination(from, to)).toBe(true);
    expect(archiveDestination(from, to + "9")).toBe(false);
    expect(archiveDestination(from, to.replace("arcgis.com", "elsewhere.invalid"))).toBe(false);
    expect(archiveDestination(from, to + "?token=unexpected")).toBe(false);
  });
  it("will not open an arbitrary server in a changed TileJSON response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ maxzoom: 14, tiles: ["https://wrong.invalid/{x}"] }))));
    await expect(roadTemplate(signal)).rejects.toMatchObject({ reason: "invalid" });
  });
  it("fails on partial and over-budget input even without declared length", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("payload", { status: 206 }))
      .mockResolvedValueOnce(new Response("payload")));
    await expect(requestBlob("unused", signal, 6)).rejects.toMatchObject({ reason: "network" });
    await expect(requestBlob("unused", signal, 6)).rejects.toMatchObject({ reason: "large" });
  });
});

describe("device map library", () => {
  const area: ImageArea = {
    kind: "n5", center, bounds: square(center, 768).bounds, dates: ["1974"], width: 1, height: 1,
    pixelMetres: 0.5, gaps: false, blob: new Blob(["synthetic"], { type: "image/png" }),
  };
  it("publishes atomically and refuses a modified date even with intact image bytes", async () => {
    const { manifest } = await saveArea({ area }, "sample", signal);
    expect((await openArea(manifest.id)).area.center).toEqual(center);
    expect(await listAreas()).toMatchObject([{ name:"sample", dates:area.dates }]);
    const db = new Dexie("gc-personal-reference-areas");
    try {
      await db.open();
      await db.table("manifests").update(manifest.id, { dates: ["2025"] });
      await expect(openArea(manifest.id)).rejects.toMatchObject({ reason: "corrupt" });
      await removeArea(manifest.id);
      expect(await listAreas()).toEqual([]);
      expect(await db.table("payloads").count()).toBe(0);
    } finally { db.close(); }
  });
  it("distinguishes a file read timeout from user cancellation and oversized map areas", async () => {
    const timed = new AbortController();
    const read = interruptibleRead(() => new Promise(() => {}), timed.signal);
    timed.abort(new DOMException("Synthetic timeout", "TimeoutError"));
    await expect(read).rejects.toMatchObject({reason:"fileTimeout"});
    await expect(interruptibleRead(async () => 1, AbortSignal.abort())).rejects.toMatchObject({reason:"cancelled"});
  });
  it("keeps a prior package available through cancellation and exhausted quota", async () => {
    const { manifest } = await saveArea({ area }, "prior", signal);
    await expect(saveArea({ area }, "cancelled", AbortSignal.abort())).rejects.toMatchObject({ reason: "cancelled" });
    vi.stubGlobal("navigator", { storage: { estimate: async () => ({ quota: 40, usage: 39 }) } });
    await expect(saveArea({ area }, "new", signal)).rejects.toMatchObject({ reason: "capacity" });
    expect(await listAreas()).toEqual([manifest]);
    expect(await (await openArea(manifest.id)).area.blob.text()).toBe("synthetic");
    await removeArea(manifest.id);
  });
  it("retries verified file selections safely, including on a full device, and preserves revisions", async () => {
    const imported: ImageArea = { ...area, kind:"orthophoto", source:"Test", headerHash:"a".repeat(64),
      file:{provenance:{type:"local"}, generatedAt:"2026-01-01T00:00:00Z", metadataDate:null, sha256:"0".repeat(64)} };
    const save = () => saveArea({ area: imported }, "Sample", signal);
    const original = await save();
    const updated = await saveArea({ area:{ ...imported, headerHash:"b".repeat(64), dates:["1975"] } }, "Sample",signal);
    expect(updated.manifest.id).not.toBe(original.manifest.id);
    const db = new Dexie("gc-personal-reference-areas");
    try {
      vi.stubGlobal("navigator",{ storage:{ estimate:async () => ({ quota:1, usage:1 }) } });
      await expect(save()).resolves.toMatchObject({reused:true,manifest:original.manifest});
      expect(await listAreas()).toHaveLength(2);
      await db.open();
      await db.table("payloads").delete(original.manifest.id);
      await expect(save()).rejects.toMatchObject({reason:"capacity"});
      vi.unstubAllGlobals();
      await expect(save()).resolves.toMatchObject({manifest:{id:original.manifest.id}});
      expect((await openArea(original.manifest.id)).area).toMatchObject({dates:["1974"]});
      await db.table("manifests").delete(original.manifest.id);
      await expect(save()).resolves.toMatchObject({manifest:{id:original.manifest.id}});
      expect(await listAreas()).toHaveLength(2);
      expect(await db.table("payloads").count()).toBe(2);
      expect((await openArea(updated.manifest.id)).area).toMatchObject({dates:["1975"]});
    } finally {
      db.close();
      await removeArea(original.manifest.id);
      await removeArea(updated.manifest.id);
    }
  });
  it("stores portable bytes, rejects damaged bytes and still opens the same snapshot as a legacy Blob", async () => {
    const { manifest } = await saveArea({ area }, "portable", signal);
    const db = new Dexie("gc-personal-reference-areas");
    try {
      await db.open();
      const table = db.table("payloads");
      const row = await table.get(manifest.id);
      expect(row.area.blob).toBeUndefined();
      expect(row.bytes).toBeInstanceOf(ArrayBuffer);
      expect((await openArea(manifest.id)).area.blob.type).toBe("image/png");
      new Uint8Array(row.bytes)[0] ^= 1;
      await table.put(row, manifest.id);
      await expect(openArea(manifest.id)).rejects.toMatchObject({ reason: "corrupt" });
      await table.put({ area }, manifest.id);
      expect(await (await openArea(manifest.id)).area.blob.text()).toBe("synthetic");
    } finally { db.close(); await removeArea(manifest.id); }
  });
  it("keeps malformed index entries removable without rendering untrusted map details", async () => {
    const { manifest } = await saveArea({ area }, "sample", signal);
    const db = new Dexie("gc-personal-reference-areas");
    try {
      await db.open();
      await db.table("manifests").update(manifest.id, { savedAt: undefined, dates: null, center: ["nan", 0] });
      expect(await listAreas()).toEqual([{ id: manifest.id, damaged: true }]);
      expect(usedBytes(await listAreas())).toBe(24*1024*1024);
      await expect(openArea(manifest.id)).rejects.toMatchObject({ reason: "corrupt" });
      await removeArea(manifest.id);
      expect(await listAreas()).toEqual([]);
    } finally { db.close(); }
  });
});
