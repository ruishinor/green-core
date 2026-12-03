import { describe, it, expect } from "vitest";
import { keyBetween, keysAfter, validKey } from "../apps/web/src/sort-key.ts";
import { compareItems } from "../apps/web/src/ordering.ts";
import { ItemFields } from "@gc/domain";

// WP-C3 / D-05: manual order keys stay valid, ordered and short enough under heavy reordering.
describe("sort keys", () => {
  it("always returns a valid key strictly between its neighbours", () => {
    let seed = 7; const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const keys = keysAfter(null, 5);
    for (let n = 0; n < 3000; n++) {
      keys.sort();
      const i = Math.floor(rand() * (keys.length + 1));
      const a = i > 0 ? keys[i - 1]! : null, b = i < keys.length ? keys[i]! : null;
      const k = keyBetween(a, b);
      expect(validKey(k)).toBe(true);
      if (a !== null) expect(a < k).toBe(true);
      if (b !== null) expect(k < b).toBe(true);
      keys.push(k);
    }
    expect(new Set(keys).size).toBe(keys.length);
    expect(Math.max(...keys.map(k => k.length))).toBeLessThanOrEqual(64);
    expect(keys.every(k => ItemFields.shape.sortKey.safeParse(k).success)).toBe(true);
  });
  it("supports repeated moves to the top and between the same neighbours", () => {
    let top = "1";
    for (let n = 0; n < 50; n++) { const k = keyBetween(null, top); expect(k < top).toBe(true); top = k; }
    let lo = "V", hi = "W";
    for (let n = 0; n < 50; n++) { const k = keyBetween(lo, hi); expect(lo < k && k < hi).toBe(true); hi = k; }
  });
  it("rejects keys out of order", () => {
    expect(() => keyBetween("b", "a")).toThrow();
    expect(() => keyBetween("a0", null)).toThrow();
  });
  it("manual order wins over creation time; unkeyed items follow keyed ones", () => {
    const rows = [
      { id: "a", createdAt: "2026-12-01T00:00:00.000Z", sortKey: "k" },
      { id: "b", createdAt: "2026-12-02T00:00:00.000Z", sortKey: "V" },
      { id: "c", createdAt: "2026-11-30T00:00:00.000Z" },
    ];
    expect([...rows].sort(compareItems).map(r => r.id)).toEqual(["b", "a", "c"]);
  });
});
