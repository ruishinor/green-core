import { describe, it, expect } from "vitest";
import { pointReadback } from "../apps/web/src/location-readback.ts";

describe("stored point readback", () => {
  it("reorders WGS84 GeoJSON without rounding or extra precision", () => {
    expect(pointReadback({ type: "Point", coordinates: [11.1234567, 59.9876543] })).toBe("59.9876543, 11.1234567");
    expect(pointReadback({ type: "Point", coordinates: [-20, 0] })).toBe("0, -20");
    expect(pointReadback({ type: "Point", coordinates: [0, -90] })).toBe("-90, 0");
  });
  it("does not invent a point for absent or extended geometry", () => {
    expect(pointReadback(null)).toBeNull();
    expect(pointReadback({ type: "LineString", coordinates: [[11, 59], [12, 60]] })).toBeNull();
    expect(pointReadback({ type: "Polygon", coordinates: [[[11, 59], [12, 59], [12, 60], [11, 59]]] })).toBeNull();
  });
  it("rejects non-finite and out-of-range coordinates", () => {
    expect(pointReadback({ type: "Point", coordinates: [181, 0] })).toBeNull();
    expect(pointReadback({ type: "Point", coordinates: [0, -91] })).toBeNull();
    expect(pointReadback({ type: "Point", coordinates: [NaN, 0] })).toBeNull();
  });
});
