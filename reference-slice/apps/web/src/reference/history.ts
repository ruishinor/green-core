import { AreaError, square, type Bounds, type HistoryKind, type ImageArea, type Point } from "./area.ts";
import { checkImage, requestBlob } from "./request.ts";
import { acquireOslo, osloChoices, type OsloKind } from "./oslo.ts";
import { flightChoices, isFlight, type FlightKind } from "./flight-catalogue.ts";
import { acquireFlight } from "./flights.ts";

type PhotoKind = Exclude<HistoryKind, "n5" | "m711" | OsloKind | FlightKind>;
type Photo = { kind: PhotoKind; date: string; grid?: number; extent: Bounds; also?: Bounds } & (
  { layer: string } | { endpoint: string }
);
const BERGEN: Bounds = [5.11289, 60.17328, 5.71145, 60.54549];
const LONGYEARBYEN: Bounds = [15.58, 78.20, 15.68, 78.231];
// The 2024 survey also covers Barentsburg. Keep a separate, small
// envelope around the tested window. Do not infer the intervening coast.
const BARENTSBURG: Bounds = [14.204, 78.062, 14.23, 78.0685];
const bergenImage = (year: number) =>
  `https://kart.bergen.kommune.no/image/rest/services/Ortofoto/Ortofoto${year}/ImageServer/exportImage`;
const polarImage = (series: string) =>
  `https://geodata.npolar.no/arcgis/rest/services/Basisdata/NP_Ortofoto_Svalbard_${series}WMTS_25833/MapServer/export`;

// Municipal catalogue dates and source-grid spacing. The 1973 WCS coverage
// has 20 cm cells, despite the 12.5 cm label in the Trondheim map viewer.
// Bergen 2022 combines several flights. No individual exposure date is implied.
const PHOTOS: Photo[] = [
  { kind: "trd-2026", layer: "Raster:orto_mof_2026", date: "2026-05-05", grid: 0.1, extent: [9.97020, 63.19516, 10.81546, 63.49935] },
  { kind: "trd-1999", layer: "Raster:ortofoto1999", date: "1999-06-25", grid: 0.125, extent: [10.27682, 63.29954, 10.63698, 63.46463] },
  { kind: "trd-1973", layer: "Raster:ortofoto1973", date: "1973-07-07", grid: 0.2, extent: [10.19749, 63.31154, 10.52211, 63.41688] },
  { kind: "bergen-2022", endpoint: bergenImage(2022), date: "2022", grid: 0.08, extent: BERGEN },
  { kind: "bergen-1951", endpoint: bergenImage(1951), date: "1951", grid: 0.3, extent: BERGEN },
  // Keep the existing stored IDs for the two TopoSvalbard mosaics.
  // Both services still list the same old raster names under the mosaics.
  { kind: "lyr-recent", endpoint: polarImage(""), date: "2024", extent: LONGYEARBYEN, also: BARENTSBURG },
  { kind: "lyr-archive", endpoint: polarImage("Historisk_2008_2012_"), date: "2008–2012", extent: LONGYEARBYEN, also: BARENTSBURG },
];

function inside([lon, lat]: Point, [w, s, e, n]: Bounds) {
  return Number.isFinite(lon) && Number.isFinite(lat) && lon >= w && lon <= e && lat >= s && lat <= n;
}

/** Catalogue envelopes are only a filter. Check real pixels before saving. */
export function historyChoices(center: Point): HistoryKind[] {
  const choices: HistoryKind[] = PHOTOS.filter(p => inside(center, p.extent) || (p.also && inside(center, p.also))).map(p => p.kind);
  choices.push(...osloChoices(center), ...flightChoices(center));
  if (inside(center, [3, 57, 33, 72])) choices.push("n5", "m711");
  return choices;
}

const N5 = "https://wms.geonorge.no/skwms1/wms.n5raster2";
const M711 = "https://wms.geonorge.no/skwms1/wms.historiskekart";
const ARCHIVE = "https://ws.geonorge.no/historiske-kart/v3/publiserte-kart/";
const mib = 1024 * 1024;
const url = (base: string, params: Record<string, string>) => base + "?" + new URLSearchParams(params);

function checkAbort(signal: AbortSignal) {
  if (signal.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "network" : "cancelled");
}

function wms(bbox: string, size: number, layer: string) {
  return {
    SERVICE: "WMS", REQUEST: "GetMap", VERSION: "1.1.1", SRS: "EPSG:3857", BBOX: bbox,
    WIDTH: String(size), HEIGHT: String(size), LAYERS: layer, STYLES: "", FORMAT: "image/png", TRANSPARENT: "TRUE",
  };
}

async function photoArea(photo: Photo, center: Point, signal: AbortSignal): Promise<ImageArea> {
  const size = 2048;
  const { bbox, bounds } = square(center, 768);
  // GeoServer chooses JPEG only when there are no holes in the coverage.
  const source = "layer" in photo
    ? url("https://kart.trondheim.kommune.no/geoserver/wms", {
        ...wms(bbox, size, photo.layer), FORMAT: "image/vnd.jpeg-png",
      })
    : url(photo.endpoint, {
        bbox, imageSR: "3857", bboxSR: "3857", size: `${size},${size}`, format: "png32", transparent: "true", f: "image",
      });
  const image = await checkImage(await requestBlob(source, signal, 20 * mib), size, size);
  checkAbort(signal);
  return {
    kind: photo.kind, center, bounds, width: size, height: size, dates: [photo.date],
    sourceMetres: photo.grid, pixelMetres: 768 / size, ...image,
  };
}

// First-edition economic maps are a mosaic. AJOURAAR is the map year at
// the requested point. A neighboring sheet can have a different year.
async function firstEdition(center: Point, signal: AbortSignal): Promise<ImageArea> {
  const sheetIndex = AbortSignal.any([signal,AbortSignal.timeout(60_000)]);
  const size = 1536;
  const { bbox, bounds } = square(center, 768);
  const params = wms(bbox, size, "n5raster_foerstegang");
  const image = await checkImage(await requestBlob(url(N5, params), signal, 8 * mib), size, size, "paper");
  checkAbort(signal);
  const metadata = params.LAYERS + "_metadata";
  const info = url(N5, {
    ...params, REQUEST: "GetFeatureInfo", LAYERS: metadata, QUERY_LAYERS: metadata, INFO_FORMAT: "text/plain",
    X: String(size / 2), Y: String(size / 2), FEATURE_COUNT: "8",
  });
  const area: ImageArea = { kind: "n5", center, bounds, width: size, height: size, dates: [], pixelMetres: 768 / size, ...image };
  // A usable map is still useful when the optional sheet index is unavailable.
  const data = await requestBlob(info, sheetIndex, 65536).catch(error => {
    if (error instanceof AreaError && error.reason !== "cancelled") return null;
    throw error;
  });
  const text = await data?.text();
  checkAbort(signal);
  if (text?.includes(`Layer '${metadata}'`) && text.match(/^\s*Feature \d+:/gm)?.length === 1) {
    const id = /^\s*KARTID\s*=\s*'([A-Z0-9_-]{3,25})'\s*$/m.exec(text)?.[1];
    const year = /^\s*AJOURAAR\s*=\s*'((?:19|20)\d\d)'\s*$/m.exec(text)?.[1];
    if (id) area.sheet = id;
    if (year && Number(year) <= new Date().getUTCFullYear()) area.dates = [year];
  }
  return area;
}

type Sheet = { id: number; aarstall: number };
async function archiveSheets([lon, lat]: Point, signal: AbortSignal): Promise<Sheet[]> {
  // Kartverket catalogue series 46 is Norge 1:50 000 (M711). The search
  // rectangle intersects candidate sheets. Their margins can be blank.
  const source = url(ARCHIVE, {
    limit: "50", serieid_in: "46", bbox: [lon - 0.0001, lat - 0.0001, lon + 0.0001, lat + 0.0001].join(","),
  });
  const body = await requestBlob(source, signal, 256 * 1024);
  let catalogue;
  try { catalogue = JSON.parse(await body.text()); }
  catch { throw new AreaError("invalid"); }
  if (!Array.isArray(catalogue?.results)) throw new AreaError("invalid");
  const sheets: Sheet[] = [];
  for (const entry of catalogue.results) {
    if (!entry || !Number.isSafeInteger(entry.id) || entry.id <= 0 || entry.georefererbar !== true ||
        entry.serieid?.id !== 46 || !Number.isInteger(entry.aarstall) ||
        entry.aarstall < 1952 || entry.aarstall > new Date().getUTCFullYear()) continue;
    // Never follow links from the index. Only the numeric ID goes to WMS.
    sheets.push({ id: entry.id, aarstall: entry.aarstall });
  }
  return sheets.sort((a, b) => a.aarstall - b.aarstall || a.id - b.id).slice(0, 3);
}

async function archiveArea(center: Point, signal: AbortSignal): Promise<ImageArea> {
  const size = 1024;
  const { bbox, bounds } = square(center, 4096);
  for (const sheet of await archiveSheets(center, signal)) {
    checkAbort(signal);
    const source = url(M711, {
      SERVICE: "WMS", REQUEST: "GetMap", VERSION: "1.3.0", CRS: "EPSG:3857", BBOX: bbox,
      WIDTH: String(size), HEIGHT: String(size), LAYERS: "georefererte", STYLES: "",
      FORMAT: "image/png", TRANSPARENT: "TRUE", id: String(sheet.id),
    });
    const body = await requestBlob(source, signal, 8 * mib);
    try {
      const image = await checkImage(body, size, size);
      checkAbort(signal);
      return {
        kind: "m711", center, bounds, width: size, height: size, pixelMetres: 4096 / size,
        dates: [String(sheet.aarstall)], sheet: `M711 #${sheet.id}`, ...image,
      };
    } catch (error) {
      if (!(error instanceof AreaError && error.reason === "empty")) throw error;
    }
  }
  throw new AreaError("empty");
}

export async function acquireHistory(kind: HistoryKind, center: Point, signal: AbortSignal): Promise<ImageArea> {
  checkAbort(signal);
  if (!historyChoices(center).includes(kind)) throw new AreaError("outside");
  if (kind === "n5") return firstEdition(center, signal);
  if (kind === "m711") return archiveArea(center, signal);
  if (kind === "oslo-1937" || kind === "oslo-latest") return acquireOslo(kind, center, signal);
  if (isFlight(kind)) return acquireFlight(kind, center, signal);
  return photoArea(PHOTOS.find(photo => photo.kind === kind)!, center, signal);
}
