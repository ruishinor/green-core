import { describe, expect, it } from "vitest";
import { storageEstimateSummary } from "../apps/web/src/storage-estimate.ts";

describe("origin storage estimate", () => {
  it("reports approximate usage and quota without claiming disk capacity", () => {
    expect(storageEstimateSummary({ usage: 12 * 1048576, quota: 100 * 1048576 })).toEqual({ usedMiB: 12, quotaMiB: 100 });
    expect(storageEstimateSummary({ usage: 1, quota: 1048576 })).toEqual({ usedMiB: 1, quotaMiB: 1 });
    expect(storageEstimateSummary({ usage: 0, quota: 1048576 })).toEqual({ usedMiB: 0, quotaMiB: 1 });
    expect(storageEstimateSummary({ usage: 2 * 1048576, quota: 1048576 })).toEqual({ usedMiB: 2, quotaMiB: 1 });
  });
  it("does not convert unavailable or invalid values to zero", () => {
    for (const estimate of [{}, { usage: 0 }, { quota: 1 }, { usage: -1, quota: 1 },
      { usage: 0, quota: 0 }, { usage: Infinity, quota: 1 }, { usage: 0, quota: NaN }]) {
      expect(storageEstimateSummary(estimate)).toBeNull();
    }
  });
});
