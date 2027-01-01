// Public Wayback snapshots. This adapter has no Location Platform key and
// never falls back to a metered service. Release and capture dates differ.
import { AreaError, type ArchiveKind, type Bounds, type ImageArea, type Point } from "./area.ts";
import { canvasBlob, requestBlob } from "./request.ts";

export const editions = {
  "wayback-2026": {
    id: 12718, date: "2026-12-17", metadata: "2026_r12", item: "b98f2696e07a47f19695e3c57eded357",
    credit: "Esri, Vantor, Earthstar Geographics, and the GIS User Community",
  },
  "wayback-2020": {
    id: 23001, date: "2020-01-08", metadata: "2020_r01", item: "ee512c9977394b73b03f31dedea394ff",
    credit: "Esri, Vantor, Earthstar Geographics, CNES/Airbus DS, USDA FSA, USGS, Aerogrid, IGN, IGP, and the GIS User Community",
  },
  "wayback-2018": {
    id: 32337, date: "2018-05-16", metadata: "2018_r07", item: "2036ae13b70b4b9ea8f892e765297395",
    credit: "Esri, Vantor, Earthstar Geographics, CNES/Airbus DS, USDA FSA, USGS, Aerogrid, IGN, IGP, and the GIS User Community",
  },
  "wayback-2014": {
    id: 10, date: "2014-02-20", metadata: "2014_r01", item: "903f0abe9c3b452dafe1ca5b8dd858b9",
    credit: "Esri, Vantor, Earthstar Geographics, CNES/Airbus DS, USDA FSA, USGS, Aerogrid, IGN, IGP, and the GIS User Community",
  },
} as const;
export const isArchive = (kind: string): kind is ArchiveKind => Object.hasOwn(editions, kind);
export const archiveZoom = 17;
export const archiveTiles = (kind: ArchiveKind) =>
  "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/"
  + editions[kind].id + "/{z}/{y}/{x}";

export type Capture = Pick<ImageArea, "dates" | "partialDates" | "source" | "medium" | "sourceMetres" | "accuracyMetres">;
const label = (s: unknown) => typeof s === "string" && s.length <= 80 && !/[\u0000-\u001f<>]/.test(s) ? s.trim() : "";
const metres = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 10000 ? v : undefined;

// Multiple overlapping footprints are possible. Never pick an arbitrary first
// record or assign one sensor's accuracy to another sensor.
export function readCapture(json: unknown, kind: ArchiveKind): Capture {
  const result = json as { features?: { attributes?: Record<string, unknown> }[]; exceededTransferLimit?: boolean };
  const features = result?.features;
  if (!Array.isArray(features) || !features.length || features.length > 30) return { dates: [] };
  const dates = new Set<string>(), sources = new Set<string>();
  const truncated = result.exceededTransferLimit === true;
  // Track missing dates before deduplication. Two scenes can share a day.
  let missingDate = truncated;
  for (const feature of features) {
    const a = feature?.attributes;
    const t = a?.SRC_DATE2;
    if (typeof t === "number" && t > 0 && t < Date.parse(editions[kind].date) + 86400000) {
      dates.add(new Date(t).toISOString().slice(0, 10));
    } else missingDate = true;
    if (!a) continue;
    const source = [label(a.NICE_DESC), label(a.SRC_DESC)].filter(Boolean).join(" ");
    if (source) sources.add(source);
  }
  const only = !truncated && features.length === 1 && features[0]?.attributes;
  // Only classify known sensors. Other mosaics can mix airborne and orbital data.
  const sensors = features.map(f => label(f?.attributes?.SRC_DESC));
  const medium = truncated ? undefined : sensors.every(s => /^(WV0[1-4](_VNIR)?|GE01|QB02|LG0[12])$/.test(s)) ? "satellite"
    : sensors.every(s => s === "UC-G") ? "aerial" : undefined;
  return {
    dates: [...dates].sort(), medium,
    ...(dates.size > 0 && missingDate && { partialDates: true }),
    ...(sources.size && { source: [...sources].join(" / ") }),
    ...(only && { sourceMetres: metres(only.SAMP_RES), accuracyMetres: metres(only.SRC_ACC) }),
  };
}

export async function captureAt(kind: ArchiveKind, center: Point, mapZoom: number, signal: AbortSignal): Promise<Capture> {
  // MapLibre's camera uses 512 px tiles, the archive 256 px. Each metadata
  // sublayer describes a particular source scale, including overzooming.
  const z = Math.min(archiveZoom, Math.round(mapZoom + 1));
  if (z < 10) return { dates: [] };
  return tileCapture(kind,center,z,signal);
}

// The live background stops at z17. A saved close-up can request the
// next native tile level, whose capture, resolution and source may differ.
export async function tileCapture(kind: ArchiveKind, [x,y]: Point, z: number, signal: AbortSignal): Promise<Capture> {
  if (!Number.isInteger(z) || z < 10 || z > 18) return { dates: [] };
  const params = new URLSearchParams({
    f: "json", where: "1=1", outFields: "SRC_DATE2,NICE_DESC,SRC_DESC,SAMP_RES,SRC_ACC",
    geometry: JSON.stringify({ spatialReference: { wkid: 4326 }, x, y }),
    returnGeometry: "false", geometryType: "esriGeometryPoint", spatialRel: "esriSpatialRelIntersects",
  });
  const url = "https://metadata.maptiles.arcgis.com/arcgis/rest/services/World_Imagery_Metadata_"
    + editions[kind].metadata + "/MapServer/" + (23 - z) + "/query?" + params;
  const data = await requestBlob(url, signal, 128 * 1024);
  return readCapture(JSON.parse(await data.text()), kind);
}

export function tilePoint([lon, lat]: Point, z: number): Point {
  const scale = 2 ** z;
  return [(lon + 180) / 360 * scale, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * scale];
}

// A centred 768-pixel crop at native tile scale. Use exact integer pixel
// edges for both canvas and georeferencing. At most 4×4 small JPEGs.
export function archiveWindow(center: Point, level: 17 | 18 = archiveZoom) {
  const size = 768, world = 256 * 2 ** level;
  const [x, y] = tilePoint(center, level);
  const left = Math.round(x * 256 - size / 2), top = Math.round(y * 256 - size / 2);
  const lon = (u: number) => u / world * 360 - 180;
  const lat = (v: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / world))) * 180 / Math.PI;
  const bounds: Bounds = [lon(left), lat(top + size), lon(left + size), lat(top)];
  const pixelMetres = 2 * Math.PI * 6378137 / world * Math.cos(center[1] * Math.PI / 180);
  return { left, top, size, bounds, pixelMetres };
}

// Check the visible portion of every 256 px tile. Even a clipped tile can
// account for almost a ninth of the crop. A solid edge might be sea or
// missing coverage, so flag it. A blank crop or full blank tile fails.
export function archiveGaps(pixels: Uint32Array, left: number, top: number, size: number) {
  if (pixels.every(pixel => pixel === pixels[0])) throw new AreaError("empty");
  let gaps = false;
  for (let y = -(top % 256); y < size; y += 256) for (let x = -(left % 256); x < size; x += 256) {
    const x0 = Math.max(0, x), x1 = Math.min(size, x + 256);
    const y0 = Math.max(0, y), y1 = Math.min(size, y + 256);
    const sample = pixels[y0 * size + x0];
    let flat = true;
    for (let i = y0; flat && i < y1; i++)
      flat = pixels.subarray(i * size + x0, i * size + x1).every(value => value === sample);
    if (flat && x1 - x0 === 256 && y1 - y0 === 256) throw new AreaError("empty");
    if (flat && (x1-x0)*(y1-y0) >= 64) gaps = true;
  }
  return gaps;
}

// Some served JPEGs are extremely soft even when the metadata describes
// sub-metre imagery. Measure adjacent greyscale differences in the single
// centre tile. Water, fields and snow can give the same result, so this
// is a display hint only. Never reject or change source metadata here.
export function lowContrast(data: Uint8ClampedArray, stride = 256) {
  let sum = 0;
  const above = new Uint8Array(256);
  for (let y=0; y<256; y++) {
    let previous = 0;
    for (let x=0; x<256; x++) {
      const i = 4 * (y*stride+x);
      const value = Math.round((299*data[i]+587*data[i+1]+114*data[i+2])/1000);
      if (x) sum += (value-previous)**2;
      if (y) sum += (value-above[x])**2;
      above[x] = previous = value;
    }
  }
  return sum < 2.5**2 * 256 * 255;
}

export function archiveQuality(pixels:Uint8ClampedArray, center:Point, level:17|18) {
  const { left,top,size } = archiveWindow(center,level);
  const [cx,cy] = tilePoint(center,level).map(Math.floor);
  const gaps = archiveGaps(new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.length/4),left,top,size);
  const start = (cy*256-top)*size + cx*256-left;
  return { gaps, weakDetail:lowContrast(pixels.subarray(start*4),size) };
}

export async function acquireArchive(kind: ArchiveKind, center: Point, signal: AbortSignal, level: 17 | 18 = archiveZoom): Promise<ImageArea> {
  const { left, top, size, bounds, pixelMetres } = archiveWindow(center, level);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AreaError("capacity");
  const template = archiveTiles(kind).replace("{z}", String(level));
  // Start metadata alongside the crop. A stalled point query must not
  // consume the 90 s save window. Limit both attempts together, leave
  // room for streets and storage, and stop the query if a tile fails.
  const stop = new AbortController();
  const deadline = AbortSignal.any([signal, stop.signal, AbortSignal.timeout(60_000)]);
  const lookup = (): Promise<Capture> => tileCapture(kind, center, level,
    AbortSignal.any([deadline, AbortSignal.timeout(30_000)])).catch(() => ({ dates: [] }));
  const fetchTile = async (col: number, row: number) => {
    const url = template.replace("{x}", String(col)).replace("{y}", String(row));
    const tile = await requestBlob(url, signal, 512 * 1024, "archive");
    const header = new Uint8Array(await tile.slice(0,3).arrayBuffer());
    if (!/^image\/jpeg(?:\s*;|$)/i.test(tile.type) || header[0] !== 255 || header[1] !== 216 || header[2] !== 255)
      throw new AreaError("invalid");
    const image = await createImageBitmap(tile).catch(() => { throw new AreaError("invalid"); });
    try {
      if (image.width !== 256 || image.height !== 256) throw new AreaError("invalid");
      ctx!.drawImage(image, col * 256 - left, row * 256 - top);
    } finally { image.close(); }
  };
  try {
    const slots: [number,number][] = [];
    // A missing z18 centre is common. Spend a single request on that
    // failure and let the user decide whether to save a wider crop.
    const [cx,cy] = tilePoint(center,level).map(Math.floor);
    if (level === 18) await fetchTile(cx,cy);
    const initial = lookup();
    for (let row = Math.floor(top / 256); row * 256 < top + size; row++) {
      for (let col = Math.floor(left / 256); col * 256 < left + size; col++) {
        if (level !== 18 || col !== cx || row !== cy) slots.push([col, row]);
      }
    }
    for (let i = 0; i < slots.length; i += 2) {
      const result = await Promise.allSettled(slots.slice(i, i + 2).map(([x, y]) => fetchTile(x,y)));
      for (const item of result) if (item.status === "rejected") throw item.reason;
    }
    const pixels = ctx.getImageData(0, 0, size, size).data;
    const {gaps, weakDetail} = archiveQuality(pixels,center,level);
    const first = await initial;
    const capture = first.dates.length || deadline.aborted ? first : await lookup();
    return {
      kind, center, bounds, width: size, height: size, pixelMetres, gaps, weakDetail, archiveZoom:level,
      ...capture, blob: await canvasBlob(canvas),
    };
  } catch (error) {
    if (level === 18 && error instanceof AreaError &&
        (error.reason === "network" || error.reason === "invalid" || error.reason === "empty")) throw new AreaError("detail");
    throw error;
  } finally { stop.abort(); canvas.width = canvas.height = 0; }
}
