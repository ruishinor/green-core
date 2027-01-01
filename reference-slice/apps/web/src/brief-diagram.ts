import { Geometry as GeometrySchema, type Geometry, type Item } from "@gc/domain";

// Render only committed geometry: no tiles, remote fonts, user-controlled SVG
// attributes or claims about current terrain. Bound the output before rendering.
type Position = [number, number, ...number[]];
type Shape = { index: number; geometry: Geometry; positions: Position[] };
type Bounds = [number, number, number, number];
export type BriefDiagram = { svg: string; bounds: Bounds } | { reason: "crowded"; bounds: Bounds } | { reason: "empty" | "unsupported" };
const width = 640, height = 360;

function positions(g: Geometry): Position[] {
  if (g.type === "Point") return [g.coordinates];
  if (g.type === "LineString") return g.coordinates;
  if (g.type === "Polygon") return g.coordinates.flat();
  return g.coordinates.flat(2);
}

// Move only the printed number, never the location. Try short leaders in a
// stable order, keeping each label inside the frame and clear of all anchors.
const directions = [
  [-1,-1], [0,-1], [1,-1], [-1,0], [1,0], [-1,1], [0,1], [1,1],
  [-1,-2], [0,-2], [1,-2], [-2,-1], [2,-1], [-2,0], [2,0], [-2,1], [2,1], [-1,2], [0,2], [1,2],
] as const;
function placeNumbers(anchors: { index: number; point: [number, number] }[], otherVertices: [number, number][]) {
  const halfHeight = 10, gap = 3;
  const boxes: { x: number; y: number; halfWidth: number; midX: number; midY: number }[] = [];
  const leaders: string[] = [], labels: string[] = [];
  for (const { index, point: [px, py] } of anchors) {
    // Reserve eight SVG units per digit and room for the typeface's ascenders.
    const halfWidth = Math.max(10, 4 + String(index).length * 4);
    // In a cluster try a tighter or wider spacing before giving up.
    const candidates = [1, 0.75, 1.25].flatMap(distance => directions.map(([dx, dy]) => ({
      x: Math.round(px + dx * distance * (2 * halfWidth + gap)),
      y: Math.round(py + dy * distance * (2 * halfHeight + gap)),
    }))).filter(({ x, y }) =>
      x - halfWidth >= gap && x + halfWidth <= width - gap &&
      y - halfHeight >= gap && y + halfHeight <= height - gap &&
      !boxes.some(b => Math.abs(x - b.x) < halfWidth + b.halfWidth + gap && Math.abs(y - b.y) < 2 * halfHeight + gap) &&
      // Leave a visible connection from the label back to its location.
      !boxes.some(b => Math.abs((x + px) / 2 - b.x) < b.halfWidth && Math.abs((y + py) / 2 - b.y) < halfHeight) &&
      !boxes.some(b => Math.abs(x - b.midX) < halfWidth && Math.abs(y - b.midY) < halfHeight) &&
      !anchors.some(({ point: [ax, ay] }) => Math.abs(x - ax) < halfWidth + 6 && Math.abs(y - ay) < halfHeight + 6)
    );
    // Prefer leaving bends and polygon corners visible. A detailed path may
    // have a vertex in every candidate, so this is a preference only.
    const spot = candidates.find(({ x, y }) => !otherVertices.some(([vx, vy]) =>
      Math.abs(x - vx) < halfWidth + gap && Math.abs(y - vy) < halfHeight + gap)) ?? candidates[0];
    if (!spot) return null;
    const { x, y } = spot;
    boxes.push({ x, y, halfWidth, midX: (x + px) / 2, midY: (y + py) / 2 });
    leaders.push(`<line x1="${px}" y1="${py}" x2="${x}" y2="${y}" stroke="#475569" stroke-dasharray="2 2"/>`);
    labels.push(`<rect x="${x - halfWidth}" y="${y - halfHeight}" width="${2 * halfWidth}" height="${2 * halfHeight}" rx="3" fill="#fff" stroke="#475569"/>` +
      `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="12" font-weight="600" fill="#111827">${index}</text>`);
  }
  return leaders.join("") + labels.join("");
}

const drawOrder = ({ geometry }: Shape) => geometry.type === "Point" ? 2 : geometry.type === "LineString" ? 1 : 0;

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
  const pad = 36;
  const dx = (east - west) * cos, dy = north - south;
  const scale = Math.min((width - pad * 2) / Math.max(dx, 0.00001), (height - pad * 2) / Math.max(dy, 0.00001));
  const centerLon = (east + west) / 2, centerLat = (north + south) / 2;
  const project = ([lon, lat]: Position): [number, number] => [
    Number((width / 2 + (lon - centerLon) * cos * scale).toFixed(2)),
    Number((height / 2 - (lat - centerLat) * scale).toFixed(2))
  ];
  const path = (points: Position[], closed = false) => points.map((p, i) => (i ? "L" : "M") + project(p).join(" ")).join(" ") + (closed ? " Z" : "");
  const area = (rings: Position[][]) => '<path d="' + rings.map(ring => path(ring, true)).join(" ") + '" fill="#dbeafe" fill-rule="evenodd" stroke="#164e63" stroke-width="2"/>';
  const bounds: Bounds = [west, south, east, north];
  const labels = placeNumbers(
    shapes.map(shape => ({ index: shape.index, point: project(shape.positions[0]!) })),
    shapes.flatMap(shape => shape.positions.slice(1).map(project))
  );
  // A dense sketch must not suppress a separately verified cached basemap.
  if (!labels) return { reason: "crowded", bounds };
  const objects = shapes.sort((a, b) => drawOrder(a) - drawOrder(b)).map(({ geometry: g }) => {
    if (g.type === "Point") {
      const [x, y] = project(g.coordinates);
      return '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#164e63" stroke="#fff" stroke-width="1.5"/>';
    }
    if (g.type === "LineString") return '<path d="' + path(g.coordinates) + '" fill="none" stroke="#164e63" stroke-width="3"/>';
    if (g.type === "Polygon") return area(g.coordinates);
    return g.coordinates.map(area).join("");
  });
  return { bounds,
    svg: `<svg class="brief-diagram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" aria-hidden="true"><rect width="${width}" height="${height}" fill="#fff" stroke="#64748b"/>` + objects.join("") + labels + '</svg>' };
}
