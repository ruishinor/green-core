import { Geometry } from "@gc/domain";
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import type { Feature, FeatureCollection, LineString, MultiPolygon, Point as GeoPoint, Polygon } from "geojson";
import proj4 from "proj4";
import { AreaError, square, type Bounds, type ParcelArea, type ParcelInfo, type Point } from "./area.ts";
import { requestBlob } from "./request.ts";

const WMS = "https://wms.geonorge.no/skwms1/wms.matrikkelkart";
const WFS = "https://wfs.geonorge.no/skwms1/wfs.matrikkelen-";
const API = "https://api.kartverket.no/";
const tiles = (layers: string) =>
  WMS + "?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=" + layers +
  "&STYLES=&CRS=EPSG:3857&FORMAT=image/png&TRANSPARENT=TRUE&WIDTH=512&HEIGHT=512&BBOX={bbox-epsg-3857}";

// The detailed service styles registered boundaries by quality and draws
// helper lines separately. Building IDs are not street address labels.
export const liveParcelTiles = tiles("eiendomsgrense,hjelpelinje,teig");
export const liveLineTiles = tiles("eiendomsgrense,hjelpelinje");
export const liveBuildingTiles = tiles("bygningsnummer");

// Only the verified, open file. Query its original coordinates even while
// the map worker is preparing tiles. A shared edge or an overlap cannot
// establish which parcel the user intended.
export function savedParcelAt(data: FeatureCollection, point: Point): ParcelInfo | "ambiguous" | null {
  let hit: ParcelInfo | null = null;
  for (const { properties, geometry } of data.features) {
    if (properties?.kind !== "parcel" || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) continue;
    if (!booleanPointInPolygon(point, geometry)) continue;
    if (hit) return "ambiguous";
    hit = properties as ParcelInfo;
  }
  return hit;
}

type Address = { sourceId: string; updated?: string; positionVerified?: boolean } & (
  { kind: "address"; street: string; house: string } | { kind: "cadastralAddress"; label: string }
);
type Identity = { sourceId: string; uuid?: string; updated?: string };
type Building = Identity & { kind: "building"; number: string; status?: string; buildingType?: string; positionVerified?: boolean };
type Boundary = Identity & {
  kind: "boundary" | "helper"; quality?: string; disputed?: boolean; helperType?: string;
  accuracyCm?: number; method?: string; administrative?: string;
};
type Properties = ({ kind: "parcel" } & ParcelInfo) | Building | Address | Boundary;
type Shape = Polygon | MultiPolygon | LineString | GeoPoint;
type Reference = Feature<Shape, Properties>;
type Row = Record<string, unknown>;
const MIB = 1024 * 1024, MAX_AREA = 5 * MIB, MAX_ROWS = 2500;
const url = (base: string, params: Record<string, string>) => base + "?" + new URLSearchParams(params);

function invalid(): never { throw new AreaError("invalid"); }
function record(v: unknown): Row {
  return v && typeof v === "object" && !Array.isArray(v) ? v as Row : invalid();
}
function text(v: unknown): string {
  return typeof v === "string" && v.trim() && v.length <= 256 && !/[\u0000-\u001f\u007f]/.test(v) ? v.trim() : invalid();
}
function optional(v: unknown) { return v == null || v === "" ? undefined : text(v); }
function flag(v: unknown) { return v == null ? undefined : typeof v === "boolean" ? v : invalid(); }
function digits(v: unknown) {
  const value = typeof v === "number" && Number.isSafeInteger(v) ? String(v) : text(v);
  return /^\d{1,20}$/.test(value) ? value : invalid();
}
// Matrikkelen – Eiendomskart – Teig (20211101), pp. 35, 54.
// Estimated cross-track deviation for this line. 9999 means unknown.
function accuracyCm(v: unknown) {
  if (v == null) return;
  const n = Number(digits(v));
  if (!Number.isSafeInteger(n)) invalid();
  return n === 9999 ? undefined : n;
}
function day(value: unknown) {
  const raw = optional(value);
  if (!raw) return;
  const d = raw.slice(0, 10);
  if (!/^\d{4}-\d\d-\d\d(?:$|[ T])/.test(raw) || !Number.isFinite(Date.parse(d)) ||
      new Date(d).toISOString().slice(0, 10) !== d) invalid();
  return d;
}
function identity(p: Row): Identity {
  const uuid = optional(p.uuid);
  if (uuid && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) invalid();
  return { sourceId: digits(p.sourceId), uuid, updated: day(p.updated) };
}
function info(p: Row): ParcelInfo {
  const municipality = digits(p.municipality);
  if (municipality.length !== 4) invalid();
  return {
    ...identity(p), municipality, number: text(p.number), quality: optional(p.quality),
    disputed: flag(p.disputed), multiple: flag(p.multiple), note: optional(p.note),
  };
}

function check(center: Point, signal?: AbortSignal) {
  if (signal?.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "network" : "cancelled");
  const [lon, lat] = center;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || !(lon >= 3 && lon <= 36 && lat >= 57 && lat <= 81.5))
    throw new AreaError("outside");
}
async function json(blob: Blob): Promise<Row> {
  if (!/^application\/(?:geo\+)?json\b/.test(blob.type)) invalid();
  try { return record(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await blob.arrayBuffer()))); }
  catch { return invalid(); }
}

/** A fixed, close-in query even when tapped on a zoomed-out map.
 * Use an odd image dimension so the query pixel is centred on the tap. */
export async function inspectParcel(point: Point, signal: AbortSignal): Promise<ParcelInfo | null> {
  check(point, signal);
  const { bbox } = square(point, 320 * Math.cos(point[1] * Math.PI / 180));
  const query = url(WMS, {
    SERVICE: "WMS", VERSION: "1.3.0", REQUEST: "GetFeatureInfo", CRS: "EPSG:3857", BBOX: bbox,
    WIDTH: "513", HEIGHT: "513", LAYERS: "teig", QUERY_LAYERS: "teig", STYLES: "", FORMAT: "image/png",
    I: "256", J: "256", INFO_FORMAT: "text/plain", FEATURE_COUNT: "1",
  });
  const result = await requestBlob(query, signal, 32768);
  if (!/^text\/plain\b/.test(result.type)) invalid();
  const body = await result.text();
  check(point, signal);
  if (/^GetFeatureInfo results:\s*Search returned no results\.\s*$/.test(body)) return null;
  if (!body.includes("Layer 'teig'") || body.match(/^\s*Feature \d+:/gm)?.length !== 1) invalid();
  const p = Object.fromEntries(Array.from(body.matchAll(/^[ \t]+(\w+) = '([^'\r\n]*)'\s*$/gm), m => [m[1], m[2]]));
  if (p.objtype !== "Teig") invalid();
  const bool = (v: string) => !v ? undefined : v === "true" ? true : v === "false" ? false : invalid();
  return info({
    sourceId: p.teigid, uuid: p.uuidteig, municipality: p.kommunenummer, number: p.matrikkelnummertekst,
    updated: p.oppdateringsdato, quality: p.noyaktighetsklasseteig, note: p.arealmerknadtekst,
    disputed: bool(p.tvist), multiple: bool(p.teigmedflerematrikkelenheter),
  });
}

// Preserve complete source polygons and holes. Clipping parcel polygons to a
// rectangle would draw false boundary lines. Bound bytes, positions and count.
function shape(value: unknown, bounds: Bounds): Shape {
  if (record(value).crs) invalid();
  const parsed = Geometry.safeParse(value);
  if (!parsed.success) invalid();
  const g = parsed.data;
  const points = g.type === "Point" ? [g.coordinates] : g.type === "LineString" ? g.coordinates :
    g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
  if (points.length > 100000) throw new AreaError("large");
  let w = 180, s = 90, e = -180, n = -90;
  for (const pt of points) {
    const [x, y] = pt;
    if (pt.length !== 2 || x < 0 || x > 40 || y < 55 || y > 82) invalid();
    w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y);
  }
  if (w > bounds[2] || e < bounds[0] || s > bounds[3] || n < bounds[1]) invalid();
  return g;
}

async function parcels(center: Point, radius: number, signal: AbortSignal): Promise<Reference[]> {
  const query = url(API + "eiendom/v1/punkt/omrader", {
    ost: String(center[0]), nord: String(center[1]), koordsys: "4326", utkoordsys: "4326",
    radius: String(radius), maksTreff: "500",
  });
  const body = await json(await requestBlob(query, signal, 3 * MIB));
  if (body.type !== "FeatureCollection" || body.crs || !Array.isArray(body.features)) invalid();
  // No pagination or truncation marker. A full page is never proof of coverage.
  if (body.features.length >= 500) throw new AreaError("dense");
  const result = new Map<string, Reference>();
  const { bounds } = square(center, 2 * radius + 10);
  for (const raw of body.features) {
    const f = record(raw), p = record(f.properties);
    if (f.type !== "Feature" || f.crs) invalid();
    if (p.objekttype === "Anleggsprojeksjonsflate") continue; // separate construction footprint
    if (p.objekttype !== "Teig" || typeof p.meterFraPunkt !== "number" ||
        !(p.meterFraPunkt >= 0 && p.meterFraPunkt <= radius + 1)) invalid();
    const geometry = shape(f.geometry, bounds);
    if (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon") invalid();
    const details = info({
      sourceId: p.lokalid, municipality: p.kommunenummer, number: p.matrikkelnummertekst,
      updated: p.oppdateringsdato, quality: p.nøyaktighetsklasseteig, multiple: p.teigmedflerematrikkelenheter,
    });
    const feature: Reference = { type: "Feature", geometry, properties: { kind: "parcel", ...details } };
    // Multiple units can refer to the same teig. Preserve its combined identifier.
    const prior = result.get(details.sourceId);
    if (prior && JSON.stringify(prior) !== JSON.stringify(feature)) invalid();
    result.set(details.sourceId, feature);
  }
  if (!result.size) throw new AreaError("empty");
  return [...result.values()];
}

function cadastralLabel(value: unknown) {
  const label = text(value);
  if (!/^\d+\/\d+(?:\/\d+)?(?:-\d+)?$/.test(label)) invalid();
  return label;
}

export async function addressData(center: Point, radius: number, signal: AbortSignal): Promise<FeatureCollection<GeoPoint, Address>> {
  check(center, signal);
  if (!Number.isInteger(radius) || radius < 1 || radius > 500) invalid();
  const query = url(API + "adresser/v1/punktsok", {
    lon: String(center[0]), lat: String(center[1]), radius: String(radius), koordsys: "4326", utkoordsys: "4326",
    treffPerSide: "1000", side: "0", filtrer: "metadata.totaltAntallTreff,adresser.objtype,adresser.adressenavn," +
      "adresser.nummer,adresser.bokstav,adresser.representasjonspunkt,adresser.adresseid,adresser.oppdateringsdato," +
      "adresser.adressetekstutenadressetilleggsnavn,adresser.stedfestingverifisert",
  });
  const body = await json(await requestBlob(query, signal, MIB / 2));
  if (!Array.isArray(body.adresser) || body.adresser.length > 1000 ||
      record(body.metadata).totaltAntallTreff !== body.adresser.length) invalid();
  const features: Feature<GeoPoint, Address>[] = [];
  const ids = new Set<string>();
  const { bounds } = square(center, 2 * radius + 10);
  for (const raw of body.adresser) {
    const p = record(raw);
    const point = record(p.representasjonspunkt);
    if (point.epsg !== "EPSG:4326") invalid();
    const geometry = shape({ type: "Point", coordinates: [point.lon, point.lat] }, bounds);
    if (geometry.type !== "Point") invalid();
    const sourceId = digits(p.adresseid);
    if (ids.has(sourceId)) invalid();
    ids.add(sourceId);
    const positionVerified = flag(p.stedfestingverifisert);
    if (p.objtype === "Matrikkeladresse") {
      features.push({ type:"Feature", geometry, properties:{
        kind:"cadastralAddress", label:cadastralLabel(p.adressetekstutenadressetilleggsnavn),
        sourceId, positionVerified, updated:day(p.oppdateringsdato),
      }});
      continue;
    }
    if (p.objtype !== "Vegadresse") invalid();
    const house = digits(p.nummer) + (optional(p.bokstav) ?? "");
    if (!/^\d+\p{L}?$/u.test(house)) invalid();
    features.push({ type: "Feature", geometry, properties: {
      kind: "address", street: text(p.adressenavn), house, sourceId, positionVerified, updated: day(p.oppdateringsdato),
    } });
  }
  check(center, signal);
  return { type: "FeatureCollection", features };
}

// The cadastral WFS supplies individual lines with source quality, which the
// area API does not. Query a separate WFS layer for official building numbers.
const WFS_NS = "http://www.opengis.net/wfs/2.0", GML = "http://www.opengis.net/gml/3.2";
const CRS = "urn:ogc:def:crs:EPSG::25833";
const utm = proj4("EPSG:4326", "+proj=utm +zone=33 +ellps=GRS80 +units=m +no_defs +type=crs");

async function collection(query: string, signal: AbortSignal, limit: number): Promise<Element> {
  const blob = await requestBlob(query, signal, limit);
  if (!/^(?:text\/xml|application\/(?:xml|gml\+xml))\b/.test(blob.type)) invalid();
  const raw = await blob.text();
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(raw)) invalid();
  const doc = new DOMParser().parseFromString(raw, "application/xml");
  const root = doc.documentElement;
  if (root.namespaceURI !== WFS_NS || root.localName !== "FeatureCollection" ||
      root.getAttribute("next") || root.getAttribute("previous") || doc.getElementsByTagNameNS("*", "parsererror").length) invalid();
  return root;
}

async function supplemental(center: Point, radius: number, buildings: boolean, signal: AbortSignal): Promise<Reference[]> {
  const [x, y] = utm.forward(center);
  const bbox = [x - radius, y - radius, x + radius, y + radius].map(n => n.toFixed(3)).join(",") + "," + CRS;
  const query = url(WFS + (buildings ? "bygningspunkt" : "eiendomskart-teig"), {
    service: "WFS", version: "2.0.0", request: "GetFeature",
    typenames: buildings ? "app:Bygning" : "app:Eiendomsgrense,app:Hjelpelinje",
    srsName: CRS, count: String(MAX_ROWS), bbox,
  });
  // Geonorge reports unknown/0 even with real rows. Reconcile a separate
  // hits response against actual members before accepting this layer.
  const hits = await collection(query + "&resultType=hits", signal, 8192);
  const count = Number(digits(hits.getAttribute("numberMatched")));
  if (count >= MAX_ROWS) throw new AreaError("dense");
  if (!count) return [];
  const root = await collection(query, signal, 4 * MIB);
  const rows = root.getElementsByTagNameNS(WFS_NS, "member");
  if (rows.length !== count) invalid();
  const schema = "http://skjema.geonorge.no/SOSI/produktspesifikasjon/Matrikkelen-" +
    (buildings ? "Bygningspunkt" : "Eiendomskart-Teig") + "/20211101";
  const ids = new Set<string>();
  const features: Reference[] = [];
  // EPSG:25833 grid north and geographic north differ. Allow for rotation.
  const { bounds } = square(center, 3 * radius);
  for (const member of Array.from(rows)) {
    const row = member.children[0];
    if (!row || member.children.length !== 1 || row.namespaceURI !== schema ||
        !(buildings ? row.localName === "Bygning" : ["Eiendomsgrense", "Hjelpelinje"].includes(row.localName))) invalid();
    const field = (name: string) => row.getElementsByTagNameNS(schema, name)[0]?.textContent?.trim();
    const id = identity({
      sourceId: field(buildings ? "bygningId" : "teiggrenseId"),
      uuid: field(buildings ? "uuidBygning" : "uuidTeiggrense"), updated: field("oppdateringsdato"),
    });
    if (ids.has(id.sourceId)) invalid();
    ids.add(id.sourceId);
    const shapes = row.getElementsByTagNameNS(GML, buildings ? "Point" : "LineString");
    const source = shapes[0];
    if (shapes.length !== 1 || source.getAttribute("srsName") !== CRS) invalid();
    const numbers = textPositions(source, buildings);
    // Building points use the parcel search radius. Keep complete source
    // segments intersecting the projected square, including their endpoints.
    const points: Point[] = [];
    for (let i = 0; i < numbers.length; i += 2) {
      const [lon, lat] = utm.inverse([numbers[i], numbers[i + 1]]);
      if (!(lon >= 0 && lon <= 40 && lat >= 55 && lat <= 82)) invalid();
      points.push([+lon.toFixed(7), +lat.toFixed(7)]);
    }
    if (buildings) {
      if (Math.hypot(numbers[0] - x, numbers[1] - y) > radius) continue;
      const verified = field("stedfestingVerifisert");
      features.push({ type: "Feature", geometry: { type: "Point", coordinates: points[0] }, properties: {
        kind: "building", ...id, number: digits(field("bygningsnummer")), status: optional(field("bygningsstatus")),
        buildingType: optional(field("bygningstype")),
        positionVerified: verified === "true" ? true : verified === "false" ? false : undefined,
      } });
    } else {
      const disputed = field("omtvistet");
      if (disputed !== "true" && disputed !== "false") invalid();
      const helper = row.localName === "Hjelpelinje";
      const geometry = shape({ type: "LineString", coordinates: points }, bounds);
      features.push({ type: "Feature", geometry, properties: {
        kind: helper ? "helper" : "boundary", ...id, quality: optional(field("noyaktighetsklasse")),
        administrative: field("administrativGrense") === "IkkeAdmGrense" ? undefined : optional(field("administrativGrense")),
        accuracyCm: accuracyCm(field("nøyaktighet")), method: optional(field("målemetode")),
        helperType: helper ? text(field("hjelpelinjetype")) : undefined, disputed: disputed === "true",
      } });
    }
  }
  return features;
}

function textPositions(source: Element, single: boolean) {
  const tags = source.getElementsByTagNameNS(GML, single ? "pos" : "posList");
  if (tags.length !== 1 || !tags[0].textContent?.trim()) invalid();
  const coordinates = tags[0].textContent.trim().split(/\s+/).map(Number);
  if ((single ? coordinates.length !== 2 : coordinates.length < 4) ||
      coordinates.length % 2 || !coordinates.every(Number.isFinite)) invalid();
  return coordinates;
}

/** Never attach an incomplete optional layer. The UI distinguishes unavailable
 * (null) from a valid empty result (0). Cancellation discards the entire area. */
export async function acquireParcels(center: Point, signal: AbortSignal): Promise<ParcelArea> {
  check(center, signal);
  let radius = 250;
  const features = await parcels(center, radius, signal).catch(error => {
    if (!(error instanceof AreaError) || error.reason !== "dense") throw error;
    check(center, signal);
    radius = 125;
    return parcels(center, radius, signal);
  });
  check(center, signal);
  const count = features.length;
  const [addresses, buildings, boundaries] = await Promise.all([
    addressData(center, radius, signal).then(data => data.features).catch(() => null),
    supplemental(center, radius, true, signal).catch(() => null),
    supplemental(center, radius, false, signal).catch(() => null),
  ]);
  check(center, signal);
  for (const layer of [addresses, buildings, boundaries]) if (layer) features.push(...layer);
  const blob = new Blob([JSON.stringify({ type: "FeatureCollection", features })], { type: "application/geo+json" });
  if (blob.size > MAX_AREA) throw new AreaError("large");
  return {
    kind: "parcels", center, bounds: square(center, radius * 2).bounds, radius, blob,
    parcels: count, addresses: addresses?.length ?? null, buildings: buildings?.length ?? null,
    cadastralAddresses: addresses?.filter(f => f.properties.kind === "cadastralAddress").length,
    boundaries: boundaries?.length ?? null,
  };
}

function storedFeature(raw: unknown, bounds: Bounds): Reference {
  const row = record(raw), p = record(row.properties);
  if (row.type !== "Feature" || row.crs) invalid();
  const geometry = shape(row.geometry, bounds);
  let properties: Properties;
  if (p.kind === "parcel" && (geometry.type === "Polygon" || geometry.type === "MultiPolygon")) {
    properties = { kind: "parcel", ...info(p) };
  } else if (p.kind === "building" && geometry.type === "Point") {
    properties = { kind: "building", ...identity(p), number: digits(p.number),
      status: optional(p.status), buildingType: optional(p.buildingType), positionVerified:flag(p.positionVerified) };
  } else if (p.kind === "address" && geometry.type === "Point") {
    const house = text(p.house);
    if (!/^\d+\p{L}?$/u.test(house)) invalid();
    properties = { kind: "address", street: text(p.street), house, sourceId: digits(p.sourceId),
      positionVerified:flag(p.positionVerified), updated: day(p.updated) };
  } else if (p.kind === "cadastralAddress" && geometry.type === "Point") {
    properties = { kind:"cadastralAddress", label:cadastralLabel(p.label), sourceId:digits(p.sourceId),
      positionVerified:flag(p.positionVerified), updated:day(p.updated) };
  } else if ((p.kind === "boundary" || p.kind === "helper") && geometry.type === "LineString") {
    properties = { kind: p.kind, ...identity(p), quality: optional(p.quality), disputed: flag(p.disputed),
      accuracyCm: accuracyCm(p.accuracyCm), method: optional(p.method), administrative:optional(p.administrative),
      helperType: p.kind === "helper" ? text(p.helperType) : undefined };
  } else invalid();
  return { type: "Feature", geometry, properties };
}

export async function parcelData(area: ParcelArea): Promise<FeatureCollection<Shape, Properties>> {
  try {
    check(area.center);
    if (area.kind !== "parcels" || area.radius === null || area.blob.size > MAX_AREA || ![125, 250].includes(area.radius)) invalid();
    const expected = square(area.center, 2 * area.radius).bounds;
    if (area.bounds.length !== 4 || !expected.every((n, i) => Math.abs(n - area.bounds[i]) < 1e-7)) invalid();
    const data = await json(area.blob);
    if (data.type !== "FeatureCollection" || data.crs || !Array.isArray(data.features) ||
        data.features.length > 1500 + MAX_ROWS * 2) invalid();
    // EPSG:25833 grid north and geographic north differ. Include the rotated
    // query corners while rejecting unrelated or transposed coordinates.
    const { bounds } = square(area.center, 3 * area.radius);
    const features = data.features.map(raw => storedFeature(raw, bounds));
    const ids = new Set(features.map(f => f.properties.kind + ":" + f.properties.sourceId));
    const count = (kind: Properties["kind"]) => features.filter(f => f.properties.kind === kind).length;
    if (ids.size !== features.length || !(area.parcels > 0 && area.parcels < 500) || count("parcel") !== area.parcels ||
        count("cadastralAddress") !== (area.cadastralAddresses ?? 0) ||
        count("address") + count("cadastralAddress") !== (area.addresses ?? 0) || count("building") !== (area.buildings ?? 0) ||
        count("boundary") + count("helper") !== (area.boundaries ?? 0)) invalid();
    return { type: "FeatureCollection", features };
  } catch { throw new AreaError("corrupt"); }
}
