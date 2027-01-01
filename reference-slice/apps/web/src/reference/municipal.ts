import type { FeatureCollection, Geometry } from "geojson";
import { z } from "zod";
import { readFileParts } from "./local-file.ts";
import { administrativeCodes, AreaError, type Bounds, type ParcelArea, type Point } from "./area.ts";
import type { Streets } from "./streets.ts";

// Counterpart to scripts/parcel_pack.py. Never follow a link from a file or
// turn imported features into authored records. Preserve the original bytes
// with the manifest, but give MapLibre only normalized, checked features.
const headerBytes = 24 * 1024, mib = 1024 * 1024;
const text = z.string().min(1).max(256).regex(/^[^\u0000-\u001f\u007f]+$/).refine(s => !!s.trim());
const digits = z.string().regex(/^\d{1,20}$/);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const date = z.iso.date();
const source = z.object({
  name: text, filename: text, size: z.int().positive().max(128*mib), sha256: digest, url: z.string().max(512),
  catalogId: text, epsg: z.int(), published: z.iso.datetime({ offset: true }), downloaded: z.iso.datetime({ offset: true }),
});
const basis = source.extend({ extractionDates: z.array(date).max(366) });
const count = z.int().min(0).max(40000);
const header = z.object({
  version: z.literal(1), kind: z.literal("parcel"), format: z.literal("geojson-gzip"),
  filename: z.literal("parcels.geojson.gz"), municipality: z.string().regex(/^\d{4}$/).refine(v => v !== "0000"),
  bounds: z.tuple([z.number(),z.number(),z.number(),z.number()]), center: z.tuple([z.number(),z.number()]),
  credit: text, licence: text, gdal: text, size: z.int().positive().max(10*mib),
  sha256: digest, uncompressedSize: z.int().positive().max(18*mib),
  counts: z.strictObject({ parcel:count, building:count, address:count, cadastralAddress:count.default(0),
    road:count, boundary:count, helper:count }),
  unavailable: z.array(z.literal("roads")).max(1),
  sources: z.strictObject({ parcels:basis, addresses:basis, buildings:basis,
    roads:source.extend({ collectionDates:z.array(date).max(366) }).optional() }),
});
const inputs = {
  parcels: ["MatrikkelenEiendomskartTeig", "74340c24-1c8a-4454-b813-bfe498e80f16"],
  addresses: ["MatrikkelenAdresse", "f7df7a18-b30f-4745-bd64-d0863812350c"],
  buildings: ["MatrikkelenBygning", "24d7e9d1-87f6-45a0-b38e-3447f8d7f9a1"],
  roads: ["NVDB-VegnettPluss", "97e6a869-8dd4-4379-bf39-f7d7dbf94863"],
};
type Header = z.infer<typeof header>;
const base = {
  uuid: z.string().regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i),
  sourceId: digits, updated: date, extracted: date,
};
const edge = {
  ...base, quality:text.optional(), disputed:z.boolean(), method:text.optional(),
  administrative:z.enum(administrativeCodes).optional(),
  accuracyCm:z.int().min(0).max(2147483647).refine(v => v !== 9999).optional(),
};
const properties = z.discriminatedUnion("kind", [
  z.object({ ...base, kind:z.literal("parcel"), municipality:digits, number:text,
    quality:text.optional(), note:text.optional(), multiple:z.boolean(), disputed:z.boolean() }),
  z.object({ ...edge, kind:z.literal("boundary") }),
  z.object({ ...edge, kind:z.literal("helper"), helperType:text }),
  z.object({ ...base, kind:z.literal("building"), number:digits, buildingType:digits, status:text, positionVerified:z.boolean() }),
  z.object({ ...base, kind:z.literal("address"), street:text, house:text.regex(/^\d+\p{L}?$/u),
    positionVerified:z.boolean().optional() }),
  z.object({ ...base, kind:z.literal("cadastralAddress"), label:text.regex(/^\d+\/\d+(?:\/\d+)?(?:-\d+)?$/),
    positionVerified:z.boolean().optional() }),
  z.object({ ...base, kind:z.literal("road"), sourceId:z.string().regex(/^\d{1,20}_\d{1,20}$/),
    updated:date.optional(), roadType:text, street:text.optional() }),
]);
type Kind = z.infer<typeof properties>["kind"];

function check(test: unknown): asserts test { if (!test) throw new AreaError("file"); }
function checkHeader(h: Header) {
  const [w,s,e,n] = h.bounds, [x,y] = h.center;
  check(3 <= w && w < x && x < e && e <= 36 && 57 <= s && s < y && y < n && n <= 81.5 &&
    Math.max(n-s, (e-w)*Math.cos(s*Math.PI/180))*111320 <= 3100 &&
    Math.abs(x-(w+e)/2) < 1e-8 && Math.abs(y-(s+n)/2) < 1e-8);
  // Boundary and helper counts can both be zero inside a large parcel.
  // Still require the declared counts to match the entire decoded file.
  check(h.counts.parcel && Object.values(h.counts).reduce((a,b) => a+b,0) <= 40000);
  check(h.sources.roads ? !h.unavailable.length : h.municipality === "2100" && h.unavailable.length && h.counts.road === 0);
  for (const key of Object.keys(inputs) as (keyof typeof inputs)[]) {
    const row = h.sources[key];
    if (!row) continue;
    const [dataset, id] = inputs[key];
    const [group, format] = key === "roads" ? ["Samferdsel","GML"] : ["Basisdata","FGDB"];
    const name = [group,h.municipality,row.name,row.epsg,dataset,format].join("_") + ".zip";
    check(row.catalogId === id && /^[A-Za-z0-9_-]+$/.test(row.name) && row.filename === name &&
      (key === "roads" ? row.epsg === 5973 : [25832,25833,25835].includes(row.epsg)) &&
      row.url === "https://nedlasting.geonorge.no/geonorge/" + [group,dataset,format,name].join("/"));
  }
}

// Validate every vertex in the advertised rectangle, including split lines
// and holes. Limit depth explicitly and fail on the first malformed position.
function shape(g: { type: string; coordinates: unknown }, kind: Kind, [w,s,e,n]: Bounds): Geometry {
  function point(p: unknown): asserts p is Point {
    check(Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) &&
      w <= p[0] && p[0] <= e && s <= p[1] && p[1] <= n);
  }
  function line(l: unknown) {
    check(Array.isArray(l) && l.length >= 2);
    for (const p of l) point(p);
  }
  function polygon(rings: unknown) {
    check(Array.isArray(rings) && rings.length);
    for (const ring of rings) {
      line(ring);
      check(ring.length >= 4 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]);
    }
  }
  const { type, coordinates } = g;
  check(Array.isArray(coordinates) && coordinates.length);
  if (kind === "parcel") {
    if (type === "Polygon") polygon(coordinates);
    else { check(type === "MultiPolygon"); for (const part of coordinates) polygon(part); }
  } else if (kind === "address" || kind === "cadastralAddress" || kind === "building") {
    check(type === "Point"); point(coordinates);
  } else if (type === "LineString") line(coordinates);
  else { check(type === "MultiLineString"); for (const part of coordinates) line(part); }
  return { type, coordinates } as Geometry;
}

const decoder = new TextDecoder("utf-8", { fatal:true });
async function inflate(bytes: Uint8Array<ArrayBuffer>, size: number, signal: AbortSignal) {
  if (typeof DecompressionStream !== "function") throw new AreaError("unsupported");
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"), { signal });
  const reader = stream.getReader(), data = new Uint8Array(size);
  let offset = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      check(value.length <= size - offset);
      data.set(value, offset);
      offset += value.length;
    }
  } finally { await reader.cancel().catch(() => {}); }
  check(offset === size);
  return JSON.parse(decoder.decode(data));
}

async function decode(blob: Blob, signal: AbortSignal) {
  const {header:h, headerHash, preamble, bytes} = await readFileParts(blob, headerBytes, 10*mib, raw => {
    const h = header.parse(raw);
    checkHeader(h);
    return h;
  }, signal);
  const file = await inflate(bytes,h.uncompressedSize,signal);
  check(file?.type === "FeatureCollection" && !file.crs && Array.isArray(file.bbox) && file.bbox.length === 4 &&
    h.bounds.every((n,i) => n === file.bbox[i]) && Array.isArray(file.features) && file.features.length <= 40000);
  const features: FeatureCollection["features"] = [], roads: FeatureCollection["features"] = [];
  const ids = new Set<string>(), remaining = { ...h.counts };
  const sources = h.sources;
  const dates = { parcel:sources.parcels.extractionDates, boundary:sources.parcels.extractionDates,
    helper:sources.parcels.extractionDates, address:sources.addresses.extractionDates,
    cadastralAddress:sources.addresses.extractionDates,
    building:sources.buildings.extractionDates, road:sources.roads?.collectionDates };
  for (const row of file.features) {
    if (ids.size % 1000 === 0) {
      await new Promise(resolve => setTimeout(resolve,0));
      signal.throwIfAborted();
    }
    check(row?.type === "Feature" && !row.crs && !row.geometry?.crs);
    const p = properties.parse(row.properties);
    const id = p.kind + ":" + p.sourceId;
    check(!ids.has(id) && dates[p.kind]?.includes(p.extracted) && --remaining[p.kind] >= 0);
    ids.add(id);
    const geometry = shape(row.geometry, p.kind, h.bounds);
    if (p.kind === "parcel") check(p.municipality === h.municipality);
    if (p.kind === "road") {
      if (["bilveg","kanalveg","rkj","rampe","gatetun","gagate"].includes(p.roadType)) {
        // Keep pedestrian street names, without drawing a motor road through a square.
        roads.push({ type:"Feature", geometry, properties:{ kind:"road", class:p.roadType === "gagate" ? "pedestrian" : "minor", name:p.street } });
      }
    } else features.push({ type:"Feature", geometry, properties:p });
  }
  check(Object.values(remaining).every(n => n === 0));
  const area: ParcelArea = {
    kind:"parcels", headerHash, bounds:h.bounds, center:h.center, radius:null,
    blob:new Blob([preamble,bytes], { type:"application/octet-stream" }),
    parcels:h.counts.parcel, buildings:h.counts.building, addresses:h.counts.address + h.counts.cadastralAddress,
    cadastralAddresses:h.counts.cadastralAddress,
    boundaries:h.counts.boundary + h.counts.helper,
    municipal:{ number:h.municipality, land:dates.parcel, addresses:dates.address, buildings:dates.building, roads:dates.road },
  };
  const streets: Streets = {
    data:{ type:"FeatureCollection", features:roads }, nvdb:true,
    roadBuild:dates.road?.join(" / ") || null, addresses:area.addresses,
  };
  const data: FeatureCollection = {type:"FeatureCollection",features};
  return { area, data, streets };
}

export async function municipalFile(blob: Blob, signal: AbortSignal) {
  try { return await decode(blob,signal); }
  catch (error) {
    if (signal.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "large" : "cancelled");
    if (error instanceof AreaError) throw error;
    throw new AreaError("file");
  }
}
