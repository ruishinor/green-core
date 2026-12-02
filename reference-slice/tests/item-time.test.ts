import { describe, it, expect } from "vitest";
import { utcMinuteField, parseUtcMinute } from "../apps/web/src/item-time.ts";
describe("explicit UTC time editor", () => {
  it("preserves instant and minute precision without local timezone interpretation", () => {
    expect(utcMinuteField("2026-12-02T12:15:42+01:00")).toBe("2026-12-02T11:15");
    expect(parseUtcMinute("2026-12-02T11:15")).toBe("2026-12-02T11:15:00.000Z");
    expect(parseUtcMinute("2024-02-29T00:00")).toBe("2024-02-29T00:00:00.000Z");
    expect(utcMinuteField(null)).toBe("");
    expect(parseUtcMinute("")).toBeNull();
  });
  it("rejects invalid or normalized dates and offset-bearing input", () => {
    for (const input of ["2026-02-29T12:00","2026-04-31T12:00","2026-12-02T24:00","2026-12-02T11:15Z","2026-12-02T11","0000-01-01T00:00"]) expect(() => parseUtcMinute(input)).toThrow();
  });
});
