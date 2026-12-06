// Import/export. GeoJSON exchanges visible item fields; it is NOT a workspace backup.
// Import does not restore identities, history, membership, outbox or conflicts.
// GPX and KML are lossy interchange formats: geometry + name + description only.
import { gpx as gpxToGeoJSON, kml as kmlToGeoJSON } from "@tmcw/togeojson";
import { Geometry, ItemFields, newItemFields, assertWaypointNames, type Item } from "@gc/domain";

export const EXPORT_FORMAT = "green-core/items@1";

export function toGeoJSON(items: Item[], meta: { workspaceName: string; exportedAt: string }) {
  return {
    type: "FeatureCollection" as const,
    greenCore: { format: EXPORT_FORMAT, workspaceName: meta.workspaceName, exportedAt: meta.exportedAt,
      attribution: "Contains user-created content. Basemap © OpenStreetMap contributors (not included)." },
    features: items.filter((i) => !i.deleted).map((i) => {
      // Manual order means nothing outside Green Core; exports are already in display order (D-05).
      // Where a personal copy came from stays on this device (A35): an export is passed on like a share.
      const { geometry, sortKey: _order, copiedFrom: _origin, ...rest } = i;
      return { type: "Feature" as const, id: i.id, geometry, properties: rest };
    }),
  };
}

export interface ImportReport { fields: ItemFields[]; skipped: { index: number; reason: string }[]; unresolvedLinks: { index: number; sourceItemId: string }[] }

/** Accepts our own export or arbitrary GeoJSON. Unknown properties are folded into the note, never dropped silently. */
export function fromGeoJSON(json: any): ImportReport {
  const rep: ImportReport = { fields: [], skipped: [], unresolvedLinks: [] };
  const feats = json?.type === "FeatureCollection" ? json.features : json?.type === "Feature" ? [json] : null;
  if (!Array.isArray(feats)) throw new Error("Not GeoJSON (expected Feature or FeatureCollection)");
  feats.forEach((f: any, index: number) => {
    const g = Geometry.safeParse(f?.geometry);
    if (f?.geometry != null && !g.success) { rep.skipped.push({ index, reason: `unsupported geometry ${f?.geometry?.type}` }); return; }
    const geom = g.success ? g.data : null;
    const kind = !geom ? "note" : geom.type === "Point" ? "point" : geom.type === "LineString" ? "line" : "area";
    const own = ItemFields.partial().safeParse(f.properties ?? {});
    if (json?.greenCore?.format === EXPORT_FORMAT && !own.success) {
      rep.skipped.push({ index, reason: "unsupported Green Core item fields" });
      return; // Never silently reinterpret a declared Green Core record as foreign data.
    }
    if (json?.greenCore?.format === EXPORT_FORMAT && own.success) {
      const { relatedItemId, prerequisiteTaskIds, priority, dueAt, sortKey: _order, copiedFrom: _origin, ...fields } = own.data;
      // Interchange does not restore record identities. Never bind an imported UUID
      // to a possibly unrelated item in the destination workspace.
      for(const id of [relatedItemId,...(prerequisiteTaskIds??[])])if(id)rep.unresolvedLinks.push({index,sourceItemId:id});
      const schedule=fields.kind==="task"?{...(priority!==undefined?{priority}:{}),...(dueAt!==undefined?{dueAt}:{})}:{};
      try {const parsed=ItemFields.parse({ ...newItemFields(kind, geom), ...fields, ...schedule, geometry: geom });assertWaypointNames(parsed);rep.fields.push(parsed);}
      catch {rep.skipped.push({index,reason:"invalid Green Core waypoint or item fields"});}
      return;
    }
    const p = f.properties ?? {};
    const title = String(p.title ?? p.name ?? p.navn ?? "").slice(0, 200);
    const extra = Object.entries(p).filter(([k]) => !["title", "name", "navn", "description"].includes(k));
    const note = [p.description ?? "", ...extra.map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)].filter(Boolean).join("\n").slice(0, 20000);
    rep.fields.push({ ...newItemFields(kind, geom), title, note, sourceType: "reported_by_other" });
  });
  return rep;
}

export function fromGPX(xmlText: string, parse: (s: string) => Document): ImportReport { return fromGeoJSON(gpxToGeoJSON(parse(xmlText))); }
export function fromKML(xmlText: string, parse: (s: string) => Document): ImportReport { return fromGeoJSON(kmlToGeoJSON(parse(xmlText))); }

// XML 1.0 cannot represent some Unicode code points even as character references.
const esc = (s: string) => {
  if (/[^\u0009\u000a\u000d\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(s))
    throw new Error("Text contains characters not supported by XML 1.0");
  return s.replace(/[<>&'"\r]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;", "\r": "&#13;" }[c]!));
};
const ll = (c: number[]) => `${c[0]},${c[1]}`;

export function toKML(items: Item[], name: string): string {
  const pm = items.filter((i) => !i.deleted && i.geometry).map((i) => {
    const g = i.geometry!;
    const geom = g.type === "Point" ? `<Point><coordinates>${ll(g.coordinates)}</coordinates></Point>`
      : g.type === "LineString" ? `<LineString><coordinates>${g.coordinates.map(ll).join(" ")}</coordinates></LineString>`
      : (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((poly) =>
          `<Polygon>${poly.map((ring, k) => `<${k ? "innerBoundaryIs" : "outerBoundaryIs"}><LinearRing><coordinates>${ring.map(ll).join(" ")}</coordinates></LinearRing></${k ? "innerBoundaryIs" : "outerBoundaryIs"}>`).join("")}</Polygon>`).join("");
    const wrapped = g.type === "MultiPolygon" ? `<MultiGeometry>${geom}</MultiGeometry>` : geom;
    return `<Placemark><name>${esc(i.title)}</name><description>${esc(i.note)}</description>${wrapped}</Placemark>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(name)}</name>\n${pm}\n</Document></kml>\n`;
}

export function toGPX(items: Item[], name: string): string {
  const pts = items.filter((i) => !i.deleted && i.geometry?.type === "Point").map((i) => {
    const [lon, lat] = (i.geometry as any).coordinates;
    return `<wpt lat="${lat}" lon="${lon}"><name>${esc(i.title)}</name><desc>${esc(i.note)}</desc></wpt>`;
  });
  const lines = items.filter((i) => !i.deleted && i.geometry?.type === "LineString").map((i) =>
    `<trk><name>${esc(i.title)}</name><desc>${esc(i.note)}</desc><trkseg>${(i.geometry as any).coordinates.map((c: number[]) => `<trkpt lat="${c[1]}" lon="${c[0]}"/>`).join("")}</trkseg></trk>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Green Core" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${esc(name)}</name></metadata>\n${[...pts, ...lines].join("\n")}\n</gpx>\n`;
}
