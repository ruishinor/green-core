import { square, type Bounds, type Point } from "./area.ts";

// A local approximation tested only on the small, fixed municipal crops.
// Raw input and output both use top-left image coordinates, y down.
export function projectedGrid(center: Point, metres: number, utm: { forward(point: Point): number[] }) {
  const { bbox, bounds } = square(center, metres);
  const [w, s, e, n] = bbox.split(",").map(Number);
  const x = (w + e) / 2, y = (s + n) / 2;
  const [cx, cy] = utm.forward([x, y]);
  const right = utm.forward([e, y]), left = utm.forward([w, y]);
  const high = utm.forward([x, n]), low = utm.forward([x, s]);
  const a = right[0] - left[0], b = left[1] - right[1];
  const c = low[0] - high[0], d = high[1] - low[1];
  // Enclose every rotated corner, with a metre of padding for sampling.
  const side = Math.max(Math.abs(a) + Math.abs(c), Math.abs(b) + Math.abs(d)) + 2;
  const half = side / 2;
  const source: Bounds = [cx - half, cy - half, cx + half, cy + half];
  const matrix = [a / side, b / side, c / side, d / side, 0, 0];
  return { bounds, source, matrix };
}

// Some services can return opaque, slightly noisy filler inside their grids.
// A few valid pixels elsewhere in the window do not date the requested point.
export function hasCentreDetail(data: Uint8ClampedArray) {
  let usable = 0;
  for (let i = 0; i < data.length; i += 4) {
    const sum = data[i] + data[i+1] + data[i+2];
    if (data[i+3] >= 128 && sum >= 30 && sum <= 720) usable++;
  }
  return usable >= 16;
}
