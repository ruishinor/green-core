import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AreaError, type Point } from "../apps/web/src/reference/area.ts";
import { acquireHistory, historyChoices } from "../apps/web/src/reference/history.ts";
import { checkImage } from "../apps/web/src/reference/request.ts";
import { acquireLandscape, landscapeChoices } from "../apps/web/src/reference/landscape.ts";
import { areaDates, imageLabel } from "../apps/web/src/reference/presentation.ts";

// Exercise the actual request boundary. Image decoding and pixel coverage are
// checked separately with a real canvas in a browser.
vi.mock("../apps/web/src/reference/request.ts", async importOriginal => ({
  ...await importOriginal<typeof import("../apps/web/src/reference/request.ts")>(),
  checkImage: vi.fn(),
}));

const trondheim: Point = [10.321258, 63.353546];
const lillestrom: Point = [11.0496, 59.9556];
const bergen: Point = [5.3221, 60.393];
const longyearbyen: Point = [15.6336, 78.2199];
const signal = new AbortController().signal;
const get = vi.fn<typeof fetch>();
const image = () => new Response("image", { headers: { "Content-Type": "image/png" } });
const request = (index: number) => new URL(String(get.mock.calls[index][0]));

beforeEach(() => {
  vi.stubGlobal("fetch", get.mockReset());
  vi.mocked(checkImage).mockReset().mockImplementation(async blob => ({ blob, gaps: false }));
});
afterEach(() => vi.unstubAllGlobals());

describe("fixed-window historical references", () => {
  it("keeps national satellite composites on one footprint with honest periods and no road requests", async () => {
    get.mockImplementation(async () => image());
    const early = await acquireLandscape("sentinel-2018",lillestrom,signal);
    const late = await acquireLandscape("sentinel-2025",lillestrom,signal);
    expect(early).toMatchObject({medium:"satellite",pixelMetres:10,width:1024,dates:["2018-06-30","2018-07-31"]});
    expect(late).toMatchObject({bounds:early.bounds,dates:["2025-06-01","2025-08-31"]});
    expect(imageLabel(early.kind,early.dates,"nb",early.medium)).toBe("Satellitt · sommer 2018");
    expect(areaDates(late.kind,late.dates,"en")).toBe("2025-06-01 – 2025-08-31");
    expect(request(0).searchParams.get("BBOX")).toBe(request(1).searchParams.get("BBOX"));
    expect(request(1).searchParams.get("LAYERS")).toBe("2025");
    expect(request(1).searchParams.get("CRS")).toBe("EPSG:3857");
    expect(request(1).pathname).toBe("/skwms1/wms.sentinel2");
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("keeps the independent Jan Mayen raster out of the mainland and Svalbard catalogues", async () => {
    const island:Point = [-8.72,70.92];
    expect(landscapeChoices(island)).toEqual(["jan-mayen-2019"]);
    expect(landscapeChoices(longyearbyen)).toEqual([]);
    await expect(acquireLandscape("sentinel-2025",island,signal)).rejects.toThrow("outside");
    await expect(acquireLandscape("jan-mayen-2019",trondheim,signal)).rejects.toThrow("outside");
    expect(get).not.toHaveBeenCalled();
    get.mockImplementation(async () => image());
    const area = await acquireLandscape("jan-mayen-2019",island,signal);
    expect(area).toMatchObject({medium:"satellite",pixelMetres:10,dates:["2019-08-02"]});
    expect(area.sourceMetres).toBeUndefined();
    expect(request(0).hostname).toBe("geodata.npolar.no");
    expect(request(0).searchParams.get("imageSR")).toBe("3857");
  });

  it("offers only local photo series, in date order, and rejects invalid locations before sending", async () => {
    expect(historyChoices(trondheim)).toEqual(["trd-2026", "trd-1999", "trd-1973", "n5", "m711"]);
    expect(historyChoices([10.4, 63.43])).toEqual(["trd-2026", "trd-1999", "n5", "m711"]);
    expect(historyChoices(bergen)).toEqual(["bergen-2022", "bergen-1951", "n5", "m711"]);
    expect(historyChoices(longyearbyen)).toEqual(["lyr-recent", "lyr-archive"]);
    expect(historyChoices([14.2172,78.0654])).toEqual(["lyr-recent","lyr-archive"]);
    expect(historyChoices([14.7,78.12])).toEqual([]);
    expect(historyChoices([15.2, 78.22])).toEqual([]);
    expect(historyChoices(lillestrom)).toEqual(["lillestrom-hans", "n5", "m711"]);
    expect(historyChoices([NaN, 60])).toEqual([]);
    await expect(acquireHistory("trd-1973", lillestrom, signal)).rejects.toMatchObject({ reason: "outside" });
    await expect(acquireHistory("n5", [60, 11], signal)).rejects.toMatchObject({ reason: "outside" });
    expect(get).not.toHaveBeenCalled();
  });

  it("keeps Trondheim dates, grid spacing and gaps distinct on exactly the same projected window", async () => {
    get.mockImplementation(async () => image());
    vi.mocked(checkImage).mockImplementationOnce(async blob => ({ blob, gaps: true }));
    const early = await acquireHistory("trd-1973", trondheim, signal);
    const recent = await acquireHistory("trd-2026", trondheim, signal);
    expect(early).toMatchObject({ dates: ["1973-07-07"], sourceMetres: 0.2, pixelMetres: 0.375, gaps: true });
    expect(recent).toMatchObject({ dates: ["2026-05-05"], sourceMetres: 0.1, gaps: false, bounds: early.bounds });
    const params = request(0).searchParams;
    expect(request(0).origin).toBe("https://kart.trondheim.kommune.no");
    expect(params.get("LAYERS")).toBe("Raster:ortofoto1973");
    expect(request(1).searchParams.get("LAYERS")).toBe("Raster:orto_mof_2026");
    expect(params.get("STYLES")).toBe("");
    expect(params.get("SRS")).toBe("EPSG:3857");
    expect(params.get("BBOX")!.split(",").map(v => Math.round(Number(v)))).toEqual([1148101, 9186615, 1149813, 9188327]);
    expect(request(1).searchParams.get("BBOX")).toBe(params.get("BBOX"));
    expect(get.mock.calls[0][1]).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal });
  });

  it("asks Bergen for a transparent map projection and records year precision only", async () => {
    get.mockResolvedValueOnce(image());
    const result = await acquireHistory("bergen-2022", bergen, signal);
    expect(result).toMatchObject({ dates: ["2022"], sourceMetres: 0.08, width: 2048, height: 2048 });
    expect(request(0).pathname).toContain("/Ortofoto2022/ImageServer/exportImage");
    expect(Object.fromEntries(request(0).searchParams)).toMatchObject({
      size: "2048,2048", format: "png32", transparent: "true", bboxSR: "3857", imageSR: "3857",
    });
  });

  it("uses separate Longyearbyen mosaics with the catalogued period, without inferring a grid from layer names", async () => {
    get.mockImplementation(async () => image());
    const earlier = await acquireHistory("lyr-archive", longyearbyen, signal);
    const newer = await acquireHistory("lyr-recent", longyearbyen, signal);
    expect(earlier).toMatchObject({ dates: ["2008–2012"], pixelMetres: 0.375 });
    expect(newer).toMatchObject({ dates: ["2024"], bounds: earlier.bounds });
    expect(newer.sourceMetres).toBeUndefined();
    expect(request(0).hostname).toBe("geodata.npolar.no");
    expect(request(0).pathname).toContain("/NP_Ortofoto_Svalbard_Historisk_2008_2012_WMTS_25833/MapServer/export");
    expect(request(1).pathname).toContain("/NP_Ortofoto_Svalbard_WMTS_25833/MapServer/export");
    expect(request(1).searchParams.get("bbox")).toBe(request(0).searchParams.get("bbox"));
    expect(request(1).searchParams.get("imageSR")).toBe("3857");
  });

  it("checks for ink on transparent paper and queries the map year at the center", async () => {
    get.mockResolvedValueOnce(image()).mockResolvedValueOnce(new Response(
      "GetFeatureInfo results:\n\nLayer 'n5raster_foerstegang_metadata'\n  Feature 71:\n    AJOURAAR = '1975'\n    KARTID = 'CQ046-5-4'\n",
    ));
    const result = await acquireHistory("n5", lillestrom, signal);
    expect(result).toMatchObject({ dates: ["1975"], sheet: "CQ046-5-4", pixelMetres: 0.5 });
    expect(checkImage).toHaveBeenCalledWith(expect.any(Blob), 1536, 1536, "paper");
    expect(request(0).searchParams.get("LAYERS")).toBe("n5raster_foerstegang");
    expect(Object.fromEntries(request(1).searchParams)).toMatchObject({
      REQUEST: "GetFeatureInfo", QUERY_LAYERS: "n5raster_foerstegang_metadata", X: "768", Y: "768",
      BBOX: request(0).searchParams.get("BBOX"),
    });
  });

  it.each([
    "Search returned no results.",
    "Layer 'n5raster_foerstegang_metadata'\nFeature 10:\nAJOURAAR = '1964'\nKARTID = 'CK125-5-4'\nFeature 11:\nAJOURAAR = '1971'",
  ])(
    "does not invent dates from absent or ambiguous sheet metadata: %s", async response => {
      get.mockResolvedValueOnce(image()).mockResolvedValueOnce(new Response(response));
      const result = await acquireHistory("n5", trondheim, signal);
      expect(result.dates).toEqual([]);
      expect(result.sheet).toBeUndefined();
    },
  );

  it("retains a usable N5 map without a date when the sheet lookup fails, except on cancellation", async () => {
    get.mockResolvedValueOnce(image()).mockResolvedValueOnce(new Response("busy", { status: 503 }));
    expect((await acquireHistory("n5", trondheim, signal)).dates).toEqual([]);
    const controller = new AbortController();
    get.mockResolvedValueOnce(image()).mockImplementationOnce(async () => {
      controller.abort();
      throw controller.signal.reason;
    });
    await expect(acquireHistory("n5", trondheim, controller.signal)).rejects.toMatchObject({ reason: "cancelled" });
  });

  it("never saves a blank sheet or treats cancellation as an unknown date", async () => {
    get.mockResolvedValueOnce(image());
    vi.mocked(checkImage).mockRejectedValueOnce(new AreaError("empty"));
    await expect(acquireHistory("n5", trondheim, signal)).rejects.toMatchObject({ reason: "empty" });
    expect(get).toHaveBeenCalledTimes(1);
    const controller = new AbortController();
    controller.abort();
    await expect(acquireHistory("n5", trondheim, controller.signal)).rejects.toMatchObject({ reason: "cancelled" });
    expect(get).toHaveBeenCalledTimes(1);
  });

  const entry = (id: number, aarstall: number) => ({
    id, aarstall, georefererbar: true, serieid: { id: 46 }, kartvisning_url: "https://example.invalid",
  });

  it("uses an older registered M711 sheet, trying overlapping candidates only when coverage is empty", async () => {
    get.mockResolvedValueOnce(Response.json({ results: [
      { ...entry(30, 1950), georefererbar: false }, entry(40, 1973), entry(20, 1952),
    ] })).mockResolvedValueOnce(image()).mockResolvedValueOnce(image());
    vi.mocked(checkImage).mockRejectedValueOnce(new AreaError("empty"));
    const result = await acquireHistory("m711", [8.3211, 60.219], signal);
    expect(result).toMatchObject({ dates: ["1973"], pixelMetres: 4, width: 1024 });
    expect(result.sheet).toContain("40");
    expect(request(0).hostname).toBe("ws.geonorge.no");
    expect(request(0).searchParams.get("serieid_in")).toBe("46");
    expect(request(1).hostname).toBe("wms.geonorge.no");
    expect(request(1).searchParams.get("id")).toBe("20");
    expect(request(2).searchParams.get("id")).toBe("40");
  });

  it("rejects invalid archive IDs and stops on the first rate limit", async () => {
    get.mockResolvedValueOnce(Response.json({ results: [{ ...entry(1, 1952), id: "1&layers=other" }] }));
    await expect(acquireHistory("m711", trondheim, signal)).rejects.toMatchObject({ reason: "empty" });
    expect(get).toHaveBeenCalledTimes(1);
    get.mockResolvedValueOnce(Response.json({ results: [entry(32, 1952), entry(33, 1960)] }))
      .mockResolvedValueOnce(new Response("busy", { status: 429 }));
    await expect(acquireHistory("m711", trondheim, signal)).rejects.toMatchObject({ reason: "network" });
    expect(get).toHaveBeenCalledTimes(3);
  });
});
