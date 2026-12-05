// A small drawing of one or two map shapes in the same frame, and a short description of a shape in
// words. Used where the full map would be out of reach (the share preview, choosing between two
// versions of a place). The drawing is decorative; the words carry the information.
import type { Geometry } from "@gc/domain";
import { pointReadback } from "./location-readback.ts";

type Pair = [number, number];
function rings(g: Geometry): Pair[][] {
  switch (g.type) {
    case "Point": return [[g.coordinates.slice(0, 2) as Pair]];
    case "LineString": return [g.coordinates.map(p => p.slice(0, 2) as Pair)];
    case "Polygon": return g.coordinates.map(r => r.map(p => p.slice(0, 2) as Pair));
    case "MultiPolygon": return g.coordinates.flat().map(r => r.map(p => p.slice(0, 2) as Pair));
  }
}

export interface ThumbShape { geometry: Geometry; tone: "own" | "group" | "plain"; strong?: boolean }

/** Both shapes are projected into one frame, so a moved point or a changed line shows where it moved. */
export function GeometryThumb({ shapes, size = 72, label }: { shapes: readonly ThumbShape[]; size?: number; label?: string }) {
  const all = shapes.flatMap(s => rings(s.geometry).flat());
  if (!all.length) return null;
  const lat0 = all.reduce((n, p) => n + p[1], 0) / all.length, k = Math.cos(lat0 * Math.PI / 180) || 1;
  const xs = all.map(p => p[0] * k), ys = all.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 0.001, pad = 10, inner = size - 2 * pad;
  const at = ([x, y]: Pair): Pair => [pad + ((x * k - (minX + maxX) / 2) / span) * inner + inner / 2, pad + (((minY + maxY) / 2 - y) / span) * inner + inner / 2];
  return <svg className="geometry-thumb" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role={label ? "img" : undefined}
    aria-label={label} aria-hidden={label ? undefined : true}>
    <rect x="0.5" y="0.5" width={size - 1} height={size - 1} rx="8" className="geometry-thumb-bg"/>
    {shapes.map((s, i) => {
      const cls = `geometry-thumb-shape tone-${s.tone}${s.strong === false ? " is-faint" : ""}`;
      if (s.geometry.type === "Point") { const [x, y] = at(s.geometry.coordinates.slice(0, 2) as Pair); return <circle key={i} className={cls} cx={x} cy={y} r={s.strong === false ? 4 : 5.5}/>; }
      return rings(s.geometry).map((r, j) => <path key={`${i}-${j}`} className={cls}
        d={r.map((p, n) => `${n ? "L" : "M"}${at(p).map(v => v.toFixed(1)).join(" ")}`).join("") + (s.geometry.type === "LineString" ? "" : "Z")}
        fill={s.geometry.type === "LineString" ? "none" : undefined}/>);
    })}
  </svg>;
}

const R = 6_371_008.8, rad = (d: number) => d * Math.PI / 180;
export function metres(a: Pair, b: Pair): number {
  const dLat = rad(b[1] - a[1]), dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function ringArea(r: Pair[]): number {
  let s = 0;
  for (let i = 0; i < r.length - 1; i++) s += rad(r[i + 1]![0] - r[i]![0]) * (2 + Math.sin(rad(r[i]![1])) + Math.sin(rad(r[i + 1]![1])));
  return Math.abs(s * R * R / 2);
}
const fmt = (n: number, lang: "nb" | "en", digits = 0) => n.toLocaleString(lang === "en" ? "en-GB" : "nb-NO", { maximumFractionDigits: digits });
export function distanceText(m: number, lang: "nb" | "en"): string {
  return m >= 1000 ? `${fmt(m / 1000, lang, 1)} km` : `${fmt(m, lang)} m`;
}

/** "59.9556, 11.0496", "3 punkter · 1,2 km" or "0,4 km²": what a shape is, in words. */
export function geometryText(g: Geometry | null, lang: "nb" | "en"): string | null {
  if (!g) return null;
  if (g.type === "Point") return pointReadback(g);
  if (g.type === "LineString") {
    const pts = g.coordinates.map(p => p.slice(0, 2) as Pair);
    let m = 0; for (let i = 1; i < pts.length; i++) m += metres(pts[i - 1]!, pts[i]!);
    return `${pts.length} ${lang === "en" ? "points" : "punkter"} · ${distanceText(m, lang)}`;
  }
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  const a = polys.reduce((n, p) => n + ringArea(p[0]!.map(q => q.slice(0, 2) as Pair)) - p.slice(1).reduce((h, r) => h + ringArea(r.map(q => q.slice(0, 2) as Pair)), 0), 0);
  return a >= 100_000 ? `${fmt(a / 1_000_000, lang, 2)} km²` : `${fmt(a, lang)} m²`;
}
