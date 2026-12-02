// @gc/sources — external awareness adapters (MET MetAlerts, NVE CAP, DSB shelters).
// Every adapter converts a provider payload into ExternalNotice records that keep
// provider semantics explicit (the area is PROVIDER-DEFINED, not an observed effect).
import { z } from "zod";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import booleanIntersects from "@turf/boolean-intersects";
import proj4 from "proj4";
import { Geometry } from "@gc/domain";

export type ExtentSemantics = "provider_defined_warning_area" | "administrative" | "observed" | "reported" | "inferred";

export interface ExternalNotice {
  provider: "met" | "nve";
  providerId: string;          // CAP identifier
  msgType: "Alert" | "Update" | "Cancel";
  references: string[];        // CAP identifiers for presentation/traceability
  status: string | null;        // Actual, Exercise, System, Test, Draft, or unknown
  scope: string | null;         // Public, Restricted, Private, or unknown
  sender: string | null;
  sent: string | null;
  referenceKeys: string[];      // full sender, identifier, sent triplets for CAP
  ingestion: "snapshot" | "cap_event";
  event: string;               // e.g. "wind", "flooding"
  title: string;
  level: 1 | 2 | 3 | 4 | null; // 2 yellow, 3 orange, 4 red (MET/NVE awareness_level)
  levelColour: string | null;
  severity: string | null;
  certainty: string | null;
  validFrom: string | null;
  validTo: string | null;
  municipalities: string[];
  geometry: Geometry;
  extentSemantics: ExtentSemantics;
  description: string;
  instruction: string;
  sourceUrl: string | null;
  retrievedAt: string;
  attribution: string;
}

// ---------- MET MetAlerts 2.0 GeoJSON ----------
const MetFeature = z.object({
  type: z.literal("Feature"),
  geometry: Geometry.refine((g) => g.type === "Polygon" || g.type === "MultiPolygon", "warning area must be polygonal"),
  properties: z.object({
    id: z.string(),
    status: z.string().optional(),
    scope: z.string().optional(),
    type: z.enum(["Alert", "Update", "Cancel"]),
    event: z.string(),
    title: z.string(),
    awareness_level: z.string(), // "2; yellow; Moderate"
    severity: z.string().optional(),
    certainty: z.string().optional(),
    municipality: z.array(z.string()).optional().default([]),
    description: z.string().optional().default(""),
    instruction: z.string().optional().default(""),
    web: z.string().optional(),
  }).passthrough(),
  when: z.object({ interval: z.tuple([z.string(), z.string()]) }).optional(),
});
const MetCollection = z.object({ type: z.literal("FeatureCollection"), features: z.array(z.unknown()) });

export function parseAwarenessLevel(s: string): { level: ExternalNotice["level"]; colour: string | null } {
  const [n, colour] = s.split(";").map((x) => x.trim());
  const level = Number(n);
  return { level: Number.isInteger(level) && level >= 1 && level <= 4 ? (level as 1 | 2 | 3 | 4) : null, colour: colour ? colour.toLowerCase() : null };
}

export interface ParseReport<T> { items: T[]; rejected: { index: number; error: string }[] }

/** Parses MET MetAlerts 2.0 current.json / all.json. Invalid features are reported, not thrown. */
export function parseMetAlerts(json: unknown, retrievedAt: string): ParseReport<ExternalNotice> {
  const fc = MetCollection.parse(json);
  const out: ParseReport<ExternalNotice> = { items: [], rejected: [] };
  fc.features.forEach((raw, index) => {
    const r = MetFeature.safeParse(raw);
    if (!r.success) { out.rejected.push({ index, error: r.error.message.slice(0, 300) }); return; }
    const f = r.data, p = f.properties;
    const { level, colour } = parseAwarenessLevel(p.awareness_level);
    out.items.push({
      provider: "met", providerId: p.id, msgType: p.type, references: [], referenceKeys: [],
      status: p.status ?? null, scope: p.scope ?? null, sender: null, sent: null, ingestion: "snapshot",
      event: p.event, title: p.title,
      level, levelColour: colour, severity: p.severity ?? null, certainty: p.certainty ?? null,
      validFrom: f.when?.interval[0] ?? null, validTo: f.when?.interval[1] ?? null,
      municipalities: p.municipality, geometry: f.geometry,
      extentSemantics: "provider_defined_warning_area",
      description: p.description, instruction: p.instruction, sourceUrl: p.web ?? null,
      retrievedAt, attribution: "Data from MET Norway (NLOD 2.0 / CC BY 4.0)",
    });
  });
  return out;
}

// ---------- CAP 1.2 XML (NVE flood/landslide; MET CAP) ----------
const xml = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true, parseTagValue: false, processEntities: false, isArray: (name) => ["info", "area", "polygon", "parameter", "geocode"].includes(name) });

/** CAP polygons are "lat,lon lat,lon ..." (WGS84, lat first). GeoJSON needs [lon, lat]. */
export function capPolygonToRing(s: string): [number, number][] {
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  const ring = s.trim().split(/\s+/).map((pair) => {
    const parts = pair.split(",");
    if (parts.length !== 2 || parts.some(part => !decimal.test(part))) throw new Error("invalid CAP coordinate");
    const [lat, lon] = parts.map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      throw new Error("invalid CAP coordinate");
    return [lon, lat] as [number, number];
  });
  if (new Set(ring.map(p => JSON.stringify(p))).size < 3) throw new Error("CAP polygon needs three distinct vertices");
  const first = ring[0], last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]);
  return ring;
}

export function parseCap(xmlText: string, provider: "met" | "nve", retrievedAt: string, preferLang = "no"): ExternalNotice {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xmlText) || XMLValidator.validate(xmlText) !== true)
    throw new Error("invalid CAP XML");
  const doc = xml.parse(xmlText);
  const a = doc.alert;
  if (!a || typeof a !== "object" || Array.isArray(a)) throw new Error("not a CAP alert document");
  const identity = z.object({
    identifier: z.string().min(1).regex(/^[^,\s]+$/),
    sender: z.string().min(1).regex(/^[^,\s]+$/),
    sent: z.iso.datetime({ offset: true }),
    msgType: z.enum(["Alert", "Update", "Cancel"]),
    status: z.enum(["Actual", "Exercise", "System", "Test", "Draft"]),
    scope: z.enum(["Public", "Restricted", "Private"]),
  }).parse(a);
  const infos: any[] = a.info ?? [];
  const info = infos.find((i) => String(i.language ?? "").startsWith(preferLang)) ?? infos[0];
  if (!info) throw new Error("CAP alert has no info block");
  const params = Object.fromEntries((info.parameter ?? []).map((p: any) => [p.valueName, String(p.value)]));
  const polys: [number, number][][][] = [];
  for (const area of info.area ?? []) for (const poly of area.polygon ?? []) polys.push([capPolygonToRing(String(poly))]);
  if (polys.length === 0) throw new Error("CAP alert has no polygon (geocode-only areas need a lookup table)");
  const geometry = Geometry.parse(polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys });
  const { level, colour } = parseAwarenessLevel(params["awareness_level"] ?? "");
  // CAP <references>: space-separated "sender,identifier,sent" triplets.
  const referenceKeys = String(a.references ?? "").trim().split(/\s+/).filter(Boolean);
  const references = referenceKeys.map((t) => {
    const parts = t.split(",");
    if (parts.length !== 3 || !parts[0] || !parts[1] || !z.iso.datetime({ offset: true }).safeParse(parts[2]).success)
      throw new Error("invalid CAP reference identity");
    return parts[1];
  });
  if (identity.msgType !== "Alert" && !references.length) throw new Error("CAP update/cancel has no reference");
  return {
    provider, providerId: identity.identifier, msgType: identity.msgType, references, referenceKeys,
    status: identity.status, scope: identity.scope,
    sender: identity.sender, sent: identity.sent, ingestion: "cap_event",
    event: String(info.event ?? ""), title: String(info.headline ?? info.event ?? ""),
    level, levelColour: colour, severity: info.severity ?? null, certainty: info.certainty ?? null,
    validFrom: info.onset ?? info.effective ?? (a.sent == null ? null : String(a.sent)), validTo: info.expires ?? null,
    municipalities: [], geometry, extentSemantics: "provider_defined_warning_area",
    description: String(info.description ?? ""), instruction: String(info.instruction ?? ""),
    sourceUrl: info.web ?? null, retrievedAt,
    attribution: provider === "nve" ? "Data from NVE / varsom.no (NLOD)" : "Data from MET Norway (NLOD 2.0 / CC BY 4.0)",
  };
}

/**
 * Applies Alert/Update/Cancel semantics to a set of notices.
 * Update replaces the referenced notices; Cancel removes them and is itself not shown as active.
 */
export function reconcileNotices(notices: ExternalNotice[]): Map<string, ExternalNotice> {
  // This function takes a complete retained CAP event set, not a sequence of MET snapshots.
  // Keep tombstones in that retained set; without them, late-arriving alerts can resurrect.
  const namespace = (n: ExternalNotice) => JSON.stringify([n.provider, n.status, n.scope]);
  const active = new Map<string, ExternalNotice>();
  const suppressed = new Set<string>();
  for (const n of notices) {
    if (n.ingestion !== "cap_event") throw new Error("MET snapshots require a separate replacement contract");
    if (!n.sender || !n.sent || !n.status || !n.scope) throw new Error("incomplete CAP identity");
    if (n.msgType === "Update" || n.msgType === "Cancel") {
      for (const ref of n.referenceKeys) suppressed.add(JSON.stringify([namespace(n), ref]));
    }
  }
  for (const n of notices) {
    const key = JSON.stringify([namespace(n), `${n.sender},${n.providerId},${n.sent}`]);
    if (n.msgType !== "Cancel" && !suppressed.has(key)) active.set(key, n);
  }
  return active;
}

export type NoticePhase = "cancelled" | "upcoming" | "in_effect" | "expired" | "unknown";
export function noticePhase(n: ExternalNotice, now: Date): NoticePhase {
  if (n.msgType === "Cancel") return "cancelled";
  const from = n.validFrom ? Date.parse(n.validFrom) : NaN;
  const to = n.validTo ? Date.parse(n.validTo) : NaN;
  if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isFinite(now.getTime()) || from >= to) return "unknown";
  if (now.getTime() < from) return "upcoming";
  if (now.getTime() >= to) return "expired";
  return "in_effect";
}

// Temporal state and disclosure are separate. Do not publish unknown/restricted/test status.
// MET snapshot scope is absent in the sample; qualify the provider's public-feed contract
// before using that feed in an ordinary live view. No user-facing integration is enabled.
export function isActive(n: ExternalNotice, now: Date): boolean {
  return n.status === "Actual" && n.scope === "Public" && noticePhase(n, now) === "in_effect";
}

/** "Does this warning area touch my area?" Answer is phrased as provider-area overlap, never as confirmed impact. */
export function relation(notice: ExternalNotice, mine: Geometry): "overlaps_warning_area" | "outside_warning_area" {
  return booleanIntersects(notice.geometry as any, mine as any) ? "overlaps_warning_area" : "outside_warning_area";
}

// ---------- DSB public shelters (WFS GML, EPSG:32633 per GetCapabilities) ----------
proj4.defs("EPSG:32633", "+proj=utm +zone=33 +datum=WGS84 +units=m +no_defs +type=crs");
export interface Shelter { id: string; places: number | null; address: string; lon: number; lat: number }
export interface ShelterPage {
  items: Shelter[];
  numberMatched: number | null;
  numberReturned: number;
  hasContinuation: boolean;
}

// This is the existing DSB MapServer layer_340 contract, not every WFS schema.
// A different service/CRS requires its own qualified adapter and identity mapping.
export function parseDsbShelterPage(gml: string): ShelterPage {
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(gml) || XMLValidator.validate(gml) !== true) {
    throw new Error("invalid shelter XML");
  }
  const doc = new XMLParser({
    ignoreAttributes: false, removeNSPrefix: true, parseTagValue: false,
    processEntities: false, isArray: (n) => n === "member" || n === "featureMember",
  }).parse(gml);
  const fc = doc.FeatureCollection;
  if (!fc || typeof fc !== "object" || !("@_numberReturned" in fc)) {
    throw new Error("not a shelter feature page");
  }
  const count = (value: unknown): number => {
    if (typeof value !== "string" || !/^\d+$/.test(value)) throw new Error("invalid shelter count");
    const n = Number(value);
    if (!Number.isSafeInteger(n)) throw new Error("invalid shelter count");
    return n;
  };
  const numberReturned = count(fc["@_numberReturned"]);
  const matched = fc["@_numberMatched"];
  const numberMatched = matched == null || matched === "unknown" ? null : count(matched);
  const members: any[] = fc.member ?? fc.featureMember ?? [];
  if (members.length !== numberReturned || (numberMatched !== null && numberMatched < numberReturned)) {
    throw new Error("inconsistent shelter page counts");
  }
  const seen = new Set<string>();
  const items = members.map((m) => {
    const f = m.layer_340;
    const point = f?.msGeometry?.Point;
    const srs = point?.["@_srsName"];
    if (srs !== "urn:ogc:def:crs:EPSG::32633" && srs !== "EPSG:32633") {
      throw new Error("unsupported or missing shelter CRS");
    }
    const value = point?.pos ?? point?.coordinates;
    if (typeof value !== "string" || !value.trim()) throw new Error("shelter without point geometry");
    const parts = value.trim().split(/[\s,]+/);
    const pos = parts.map(Number);
    if (parts.length !== 2 || pos.some((x) => !Number.isFinite(x))) throw new Error("invalid shelter point");
    const [lon, lat] = proj4("EPSG:32633", "EPSG:4326", [pos[0], pos[1]]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) {
      throw new Error("invalid projected shelter point");
    }
    const rawId = f.romnr ?? f["@_gml:id"] ?? f["@_id"];
    if (typeof rawId !== "string" || !rawId.trim() || seen.has(rawId.trim())) {
      throw new Error("missing or duplicate shelter identity");
    }
    const id = rawId.trim();
    seen.add(id);
    const rawPlaces = f.plasser;
    const places = rawPlaces == null || rawPlaces === "" ? null : count(rawPlaces);
    return { id, places, address: String(f.adresse ?? ""), lon, lat };
  });
  // These are query-page facts, not a national coverage or availability claim.
  // Never follow an arbitrary next URL from XML.
  return { items, numberMatched, numberReturned, hasContinuation: Boolean(fc["@_next"]) };
}

export function parseDsbShelters(gml: string): Shelter[] {
  return parseDsbShelterPage(gml).items;
}

export { assessSourceState, type SourceAttempt, type SourceReadback, type SourceState } from "./source-state.js";
