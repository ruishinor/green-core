import { describe, expect, it } from "vitest";
import { arcgisKey, esriImageryTiles, esriLabelTiles } from "../apps/web/src/map-sources.ts";

describe("Esri satellite source (GC-SRC-011)", () => {
  it("is offered only with a well-formed key", () => {
    expect(arcgisKey({})).toBeNull();
    expect(arcgisKey({ VITE_ARCGIS_API_KEY: "  " })).toBeNull();
    expect(arcgisKey({ VITE_ARCGIS_API_KEY: "AAPT85fOqywZsicJupSmVSCGrs-x_y.z" })).toBe("AAPT85fOqywZsicJupSmVSCGrs-x_y.z");
    expect(arcgisKey({ VITE_ARCGIS_API_KEY: "abc&token=evil" })).toBeNull();
  });
  it("uses the fixed World Imagery and imagery-label tile endpoints", () => {
    expect(esriImageryTiles("k1")).toBe("https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=k1");
    expect(esriLabelTiles("k1")).toBe("https://static-map-tiles-api.arcgis.com/arcgis/rest/services/static-basemap-tiles-service/v1/arcgis/imagery/labels/static/tile/{z}/{y}/{x}?token=k1");
  });
});
