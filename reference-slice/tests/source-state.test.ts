import { describe, expect, it } from "vitest";
import { assessSourceState, type SourceReadback } from "@gc/sources";

const now = new Date("2026-12-02T12:00:00Z");
const success = "2026-12-02T11:50:00Z";
const base: SourceReadback = { lastAttempt: { at: success, outcome: "complete" },
  lastCompleteAt: success, now, maxAgeMs: 20 * 60_000, offline: false };

describe("external source readback", () => {
  it("does not infer current information without a qualified complete response", () => {
    expect(assessSourceState({ ...base, lastAttempt: null, lastCompleteAt: null })).toEqual({
      retrieval: "not_checked", freshness: "unknown", lastCompleteAt: null, presentation: "unknown",
    });
    expect(assessSourceState({ ...base, lastAttempt: null })).toMatchObject({
      retrieval: "unknown", presentation: "last_known", lastCompleteAt: success,
    });
    expect(assessSourceState(base)).toEqual({
      retrieval: "complete", freshness: "fresh", lastCompleteAt: success, presentation: "current",
    });
  });

  it("retains the last complete retrieval date on failed and incomplete responses", () => {
    for (const [outcome, retrieval] of [["failed", "unavailable"], ["incomplete", "incomplete"]] as const) {
      const attempt = { at: "2026-12-02T11:55:00Z", outcome };
      expect(assessSourceState({ ...base, lastAttempt: attempt })).toEqual({
        retrieval, freshness: "fresh", lastCompleteAt: success, presentation: "last_known",
      });
      expect(assessSourceState({ ...base, lastAttempt: attempt, lastCompleteAt: null })).toEqual({
        retrieval, freshness: "unknown", lastCompleteAt: null, presentation: "unknown",
      });
    }
  });

  it("marks exact expiry and offline cached information explicitly", () => {
    expect(assessSourceState({ ...base, maxAgeMs: 10 * 60_000 })).toMatchObject({
      freshness: "stale", presentation: "last_known",
    });
    expect(assessSourceState({ ...base, offline: true })).toMatchObject({
      retrieval: "complete", freshness: "fresh", presentation: "last_known",
    });
  });

  it("fails closed for invalid time, future clock, impossible chronology and bad thresholds", () => {
    for (const patch of [
      { now: new Date("invalid") },
      { now: new Date("2026-12-02T11:00:00Z") },
      { lastCompleteAt: "2026-12-02" },
      { lastAttempt: { at: "2026-12-02T11:49:00Z", outcome: "failed" } },
      { lastAttempt: { at: "2026-12-02T11:59:00Z", outcome: "complete" } },
      { lastAttempt: { at: "2026-12-02T12:01:00Z", outcome: "incomplete" } },
      { lastCompleteAt: null },
      { maxAgeMs: 0 },
      { maxAgeMs: Infinity },
    ] satisfies Partial<SourceReadback>[]) {
      expect(assessSourceState({ ...base, ...patch }).retrieval).toBe("unknown");
      expect(assessSourceState({ ...base, ...patch }).presentation).not.toBe("current");
    }
  });
});
