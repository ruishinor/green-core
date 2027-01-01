import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import type { FeatureCollection, Position } from "geojson";
import { AreaError, type Area, type Bounds, type Point, type ImageArea } from "./area.ts";
import { tilePoint } from "./archive.ts";
import { addressData } from "./parcels.ts";
import { requestBlob } from "./request.ts";

export const planet = "https://tiles.openfreemap.org/planet";
export type Streets = {
  data: FeatureCollection;
  nvdb?: boolean;
  roadBuild: string | null;
  addresses: number | null;
};

export async function roadTemplate(signal: AbortSignal) {
  const data = await requestBlob(planet, signal, 512 * 1024);
  const { tiles, maxzoom } = JSON.parse(await data.text());
  const template = tiles?.[0];
  const build = typeof template === "string" && /^https:\/\/tiles\.openfreemap\.org\/planet\/(\d{8}_\d{6}_pt)\/\{z\}\/\{x\}\/\{y\}\.pbf$/.exec(template);
  if (!build || maxzoom !== 14) throw new AreaError("invalid");
  return { template: template as string, build: build[1] };
}

// Clip line segments to both the requested window and the tile core. This
// keeps roads out of adjacent areas and removes overlapping MVT buffers.
export function clipRoad(line: Position[], [west, south, east, north]: Bounds): Point[][] {
  const parts: Point[][] = [];
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i - 1], dx = line[i][0] - x, dy = line[i][1] - y;
    let lo = 0, hi = 1;
    for (const [origin, step, min, max] of [[x, dx, west, east], [y, dy, south, north]]) {
      if (step === 0) {
        if (origin < min || origin > max) hi = -1;
      } else {
        const a = (min - origin) / step, b = (max - origin) / step;
        lo = Math.max(lo, Math.min(a, b));
        hi = Math.min(hi, Math.max(a, b));
      }
    }
    if (!(lo < hi)) continue;
    const last = parts.at(-1)?.at(-1);
    if (!last || lo > 0 || last[0] !== x || last[1] !== y) parts.push([[x + lo * dx, y + lo * dy]]);
    parts.at(-1)!.push(hi === 1 ? [line[i][0], line[i][1]] : [x + hi * dx, y + hi * dy]);
  }
  return parts;
}

// Only the roads and names in the small window. No POIs, private data,
// prefetch queue, remote fonts, sprites or new hosted packages.
async function roads([w, s, e, n]: Bounds, signal: AbortSignal) {
  const z = 14, scale = 2 ** z;
  const [x0, y0] = tilePoint([w, n], z).map(Math.floor);
  const [x1, y1] = tilePoint([e, s], z).map(Math.floor);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > 9) throw new AreaError("large");
  const { template, build } = await roadTemplate(signal);
  const lon = (x: number) => x / scale * 360 - 180;
  const lat = (y: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI;
  const features: FeatureCollection["features"] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const url = template.replace("{z}", "14").replace("{x}", String(x)).replace("{y}", String(y));
    const bytes = await requestBlob(url, signal, 2 * 1024 * 1024);
    const tile = new VectorTile(new PbfReader(new Uint8Array(await bytes.arrayBuffer())));
    const bounds: Bounds = [Math.max(w, lon(x)), Math.max(s, lat(y+1)), Math.min(e, lon(x+1)), Math.min(n, lat(y))];
    for (const id of ["transportation", "transportation_name"]) {
      const layer = tile.layers[id];
      if (!layer) continue;
      for (let i = 0; i < layer.length; i++) {
        const feature = layer.feature(i);
        if (feature.type !== 2) continue;
        const geometry = feature.toGeoJSON(x, y, z).geometry;
        const lines = geometry.type === "LineString" ? [geometry.coordinates] : geometry.type === "MultiLineString" ? geometry.coordinates : [];
        const coordinates = lines.flatMap(line => clipRoad(line, bounds));
        if (!coordinates.length) continue;
        const { name, ref } = feature.properties;
        features.push({
          type: "Feature", geometry: { type: "MultiLineString", coordinates },
          properties: { kind: id, class: feature.properties.class, name: String(name || ref || "").slice(0, 128) },
        });
      }
    }
  }
  return { features, build };
}

// A single 250 m search leaves the corners of a 768 m orthophoto
// unaddressed. Use its half-diagonal or four overlapping circles, within
// the provider limit. Clip to the actual crop and deduplicate by address ID.
async function imageAddresses(area: ImageArea, signal: AbortSignal) {
  const [w, s, e, n] = area.bounds;
  const side = area.pixelMetres * area.width;
  const resolution = Math.ceil(side / Math.SQRT2) + 3;
  const points: Point[] = resolution <= 500 ? [area.center] :
    [0.25, 0.75].flatMap(u => [0.25, 0.75].map((v): Point => [w + u*(e-w), s + v*(n-s)]));
  const radius = points.length === 1 ? resolution : Math.ceil(resolution / 2) + 2;
  type Address = Awaited<ReturnType<typeof addressData>>["features"][number];
  const addresses = new Map<string, Address>();
  for (const point of points) {
    const data = await addressData(point, radius, signal);
    for (const feature of data.features) {
      const [x,y] = feature.geometry.coordinates;
      if (x >= w && x <= e && y >= s && y <= n) addresses.set(feature.properties.sourceId, feature);
    }
  }
  return [...addresses.values()];
}

export async function acquireStreets(area: Area, signal: AbortSignal): Promise<Streets> {
  const [road, points] = await Promise.all([
    roads(area.bounds, signal).catch(() => null),
    area.kind === "parcels" ? null : imageAddresses(area, signal).catch(() => null),
  ]);
  return {
    roadBuild: road?.build ?? null,
    addresses: area.kind === "parcels" ? area.addresses : points?.length ?? null,
    data: { type: "FeatureCollection", features: [...(road?.features ?? []), ...(points ?? [])] },
  };
}
