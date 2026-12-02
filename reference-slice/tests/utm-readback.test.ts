import { describe, expect, it } from "vitest";
import { northernUtmZone, pointUtmReadback, utmCopyValue } from "../apps/web/src/utm-readback.ts";

// Independent reference: pyproj 3.7.2 / PROJ 9.5.1,
// Transformer.from_crs(4326, 32600 + zone, always_xy=True).
const references = [
  [11.1234567, 59.9876543, 32, 618472.073, 6651937.612],
  [5, 60, 32, 276979.926, 6658157.202],
  [12, 60, 33, 332705.179, 6655205.484],
  [18, 70, 34, 385526.285, 7768690.109],
  [20, 70, 34, 461830.218, 7766186.151],
  [25, 70, 35, 423669.343, 7767125.171],
  [30, 70, 36, 385526.285, 7768690.109],
  [5, 78, 31, 546411.017, 8659161.997],
  [10, 78, 33, 384085.475, 8663320.201],
  [24, 78, 35, 430399.620, 8660152.344],
  [35, 78, 37, 407229.632, 8661538.516],
  [180, 60, 60, 667294.821, 6655205.484],
  [-180, 60, 1, 332705.179, 6655205.484],
  [9, 84, 32, 500000, 9328093.831],
  [9, 0, 32, 500000, 0],
] as const;

describe("WGS84 UTM readback", () => {
  it("matches independent projected references including Norwegian and Svalbard zone exceptions", () => {
    for (const [lon, lat, zone, east, north] of references) {
      const readback = pointUtmReadback({ type: "Point", coordinates: [lon, lat] });
      expect(readback?.zone).toBe(zone);
      expect(readback?.epsg).toBe(32600 + zone);
      expect(Math.abs(readback!.easting - east)).toBeLessThan(0.1);
      expect(Math.abs(readback!.northing - north)).toBeLessThan(0.1);
    }
  });
  it("labels axis order and datum when copied and refuses unsupported points", () => {
    const projected = pointUtmReadback({ type: "Point", coordinates: [11.1234567, 59.9876543] })!;
    expect(utmCopyValue(projected)).toBe("WGS84 UTM 32N (EPSG:32632): E 618472 m, N 6651938 m");
    for (const [lon, lat] of [[181, 60], [10, -1], [10, 85], [NaN, 60], [10, Infinity]]) {
      expect(northernUtmZone(lon, lat)).toBeNull();
      expect(pointUtmReadback({ type: "Point", coordinates: [lon, lat] })).toBeNull();
    }
    expect(pointUtmReadback(null)).toBeNull();
    expect(pointUtmReadback({ type: "LineString", coordinates: [[11, 59], [12, 60]] })).toBeNull();
  });
});
