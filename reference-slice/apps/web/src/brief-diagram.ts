import { Geometry as GeometrySchema, type Geometry, type Item } from "@gc/domain";

// Render only committed geometry: no tiles, remote fonts, user-controlled SVG
// attributes or claims about current terrain. Bound the output before rendering.
type Position = [number, number, ...number[]];
type Shape = { index: number; geometry: Geometry; positions: Position[] };
export type BriefDiagram = { svg: string; bounds: [number, number, number, number] } | { reason: "empty" | "unsupported" };

function positions(g: Geometry): Position[] {
  if (g.type === "Point") return [g.coordinates];
  if (g.type === "LineString") return g.coordinates;
  if (g.type === "Polygon") return g.coordinates.flat();
  return g.coordinates.flat(2);
}

export function buildBriefDiagram(items: Item[]): BriefDiagram {
  const live = items.filter(item => !item.deleted);
  if (live.length > 500) return { reason: "unsupported" };
  const shapes: Shape[] = [];
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity, count = 0;
  for (const [i, item] of live.entries()) {
    if (!item.geometry) continue;
    const result = GeometrySchema.safeParse(item.geometry);
    if (!result.success) return { reason: "unsupported" };
    const geometry = result.data;
    const points = positions(geometry);
    count += points.length;
    if (count > 10000) return { reason: "unsupported" };
    for (const [lon, lat] of points) {
      west = Math.min(west, lon); south = Math.min(south, lat);
      east = Math.max(east, lon); north = Math.max(north, lat);
    }
    shapes.push({ index: i + 1, geometry, positions: points });
  }
  if (!shapes.length) return { reason: "empty" };
  // Do not produce a misleading wraparound/polar or very wide overview.
  if (east - west > 30 || north - south > 20 || north >= 85 || south <= -85) return { reason: "unsupported" };
  const cos = Math.cos((north + south) / 2 * Math.PI / 180);
  const width = 640, height = 360, pad = 36;
  const dx = (east - west) * cos, dy = north - south;
  const scale = Math.min((width - pad * 2) / Math.max(dx, 0.00001), (height - pad * 2) / Math.max(dy, 0.00001));
  const centerLon = (east + west) / 2, centerLat = (north + south) / 2;
  const project = ([lon, lat]: Position): [number, number] => [
    Number((width / 2 + (lon - centerLon) * cos * scale).toFixed(2)),
    Number((height / 2 - (lat - centerLat) * scale).toFixed(2))
  ];
  const path = (points: Position[], closed = false) => points.map((p, i) => (i ? "L" : "M") + project(p).join(" ")).join(" ") + (closed ? " Z" : "");
  const area = (rings: Position[][]) => '<path d="' + rings.map(ring => path(ring, true)).join(" ") + '" fill="#dbeafe" fill-rule="evenodd" stroke="#164e63" stroke-width="2"/>';
  const objects = shapes.map(({ geometry: g }) => {
    if (g.type === "Point") {
      const [x, y] = project(g.coordinates);
      return '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#164e63" stroke="#fff" stroke-width="1.5"/>';
    }
    if (g.type === "LineString") return '<path d="' + path(g.coordinates) + '" fill="none" stroke="#164e63" stroke-width="3"/>';
    if (g.type === "Polygon") return area(g.coordinates);
    return g.coordinates.map(area).join("");
  });
  const labels = shapes.map(shape => {
    const [x, y] = project(shape.positions[0]!);
    return '<text x="' + (x + 7) + '" y="' + (y - 7) + '" fill="#111827" font-size="12" stroke="#fff" stroke-width="2" paint-order="stroke">' + shape.index + '</text>';
  });
  return { bounds: [west, south, east, north],
    svg: '<svg class="brief-diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" aria-hidden="true"><rect width="640" height="360" fill="#fff" stroke="#64748b"/>' + objects.join("") + labels.join("") + '</svg>' };
}
