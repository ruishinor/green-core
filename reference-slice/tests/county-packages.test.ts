import { describe, expect, it } from "vitest";
import { countyNumber, countySlug, geometryBounds, latestBuild, packageBounds } from "../scripts/measure-county-packages.mjs";

describe("county package measurement helpers", () => {
  it("derives bounds from nested GeoJSON coordinates", () => {
    expect(geometryBounds({ type: "MultiPolygon", coordinates: [[[[10, 60], [11, 60], [11, 61], [10, 60]]], [[[9.5, 59.5], [9.6, 59.5], [9.6, 59.6], [9.5, 59.5]]]] }))
      .toEqual([9.5, 59.5, 11, 61]);
    expect(() => geometryBounds({ type: "Point" })).toThrow();
  });
  it("pads and rounds outward and refuses boxes outside mainland Norway", () => {
    expect(packageBounds([10.1234, 59.8765, 11.0001, 60.5])).toEqual([10.113, 59.866, 11.011, 60.51]);
    expect(() => packageBounds([-5, 59, 1, 60])).toThrow(/outside/);
    expect(() => packageBounds([10, 78, 20, 80])).toThrow(/outside/);
  });
  it("makes stable ASCII ids from Norwegian and Sámi county names", () => {
    expect(countySlug("Møre og Romsdal")).toBe("more-og-romsdal");
    expect(countySlug("Trøndelag - Trööndelage")).toBe("trondelag");
    expect(countySlug("Troms - Romsa - Tromssa")).toBe("troms");
    expect(countySlug("Østfold")).toBe("ostfold");
  });
  it("accepts only two-digit county numbers", () => {
    expect(countyNumber("03")).toBe("03");
    expect(() => countyNumber("3")).toThrow();
  });
  it("picks the newest listed daily build", () => {
    expect(latestBuild([{ key: "20261201.pmtiles" }, { key: "20261203.pmtiles" }, { key: "20261202.pmtiles" }])).toBe("20261203");
    expect(() => latestBuild([])).toThrow();
  });
});
