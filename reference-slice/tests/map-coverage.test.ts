import { describe, it, expect } from "vitest";
import { coverageFor, FIXTURE_REGION, NORWAY_REGION } from "../apps/web/src/region-catalog.ts";

// WP-E1/E2: the overview stays underneath; the pill reports less detail instead of clamping zoom.
describe("offline map coverage", () => {
  const bergen: [number, number] = [5.3221, 60.393], lillestrom: [number, number] = [11.05, 59.955];
  it("is detail inside the detailed package at any zoom", () => {
    expect(coverageFor(FIXTURE_REGION, false, ...lillestrom, 16)).toBe("detail");
    expect(coverageFor(FIXTURE_REGION, true, ...lillestrom, 16)).toBe("detail");
  });
  it("outside the package: none without the overview, detail up to z12 and overview-only beyond with it", () => {
    expect(coverageFor(FIXTURE_REGION, false, ...bergen, 8)).toBe("none");
    expect(coverageFor(FIXTURE_REGION, true, ...bergen, NORWAY_REGION.maxZoom + 3)).toBe("detail");
    expect(coverageFor(FIXTURE_REGION, true, ...bergen, NORWAY_REGION.maxZoom + 3.5)).toBe("overview-only");
    expect(coverageFor(FIXTURE_REGION, true, 0, 50, 5)).toBe("none");
  });
});
