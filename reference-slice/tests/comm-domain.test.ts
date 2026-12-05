import { describe, it, expect } from "vitest";
import { zonedInstants, zonedLabel, parseZoned, ANSWERS, allowedAnswers, isDoneAnswer, CommCommand, type Prompt } from "@gc/domain";
import { canonical } from "../apps/server/src/comm.ts";

describe("local time in a named zone", () => {
  it("has no instant in the spring gap and two in the autumn overlap (Oslo)", () => {
    expect(zonedInstants("2027-03-28T02:30", "Europe/Oslo")).toEqual([]);
    const two = zonedInstants("2027-10-31T02:30", "Europe/Oslo");
    expect(two).toHaveLength(2);
    expect(two[1] - two[0]).toBe(3600_000);
    expect(two.map(t => zonedLabel(t, "Europe/Oslo"))).toEqual(["2027-10-31T02:30+02:00", "2027-10-31T02:30+01:00"]);
    expect(zonedInstants("2026-12-04T18:00", "Europe/Oslo")).toEqual([Date.parse("2026-12-04T17:00:00Z")]);
  });
  it("accepts a wall time only with the offset that zone really had", () => {
    expect(parseZoned({ at: "2026-12-04T18:00+01:00", zone: "Europe/Oslo" })).toBe(Date.parse("2026-12-04T17:00:00Z"));
    expect(parseZoned({ at: "2026-12-04T18:00+02:00", zone: "Europe/Oslo" })).toBeNull();
    expect(parseZoned({ at: "2027-03-28T02:30+01:00", zone: "Europe/Oslo" })).toBeNull();
    expect(parseZoned({ at: "2026-12-04T18:00+01:00", zone: "Not/AZone" })).toBeNull();
  });
});

describe("question and answer contract", () => {
  it("offers each question's own main answer, and only done answers complete it", () => {
    for (const [prompt, a] of Object.entries(ANSWERS) as [Prompt, typeof ANSWERS[Prompt]][]) {
      expect(allowedAnswers(prompt)[0]).toBe(a.primary);
      for (const d of a.done) expect(allowedAnswers(prompt)).toContain(d);
      expect(isDoneAnswer(prompt, "delayed")).toBe(false);
      expect(isDoneAnswer(prompt, "need_help")).toBe(false);
    }
    expect(allowedAnswers("need_help")).not.toContain("ok");
    expect(allowedAnswers("ok")).not.toContain("arrived");
  });
  it("refuses unknown fields and control characters", () => {
    const base = { op: crypto.randomUUID(), record: crypto.randomUUID(), validUntil: 1, action: "message", to: [{ id: "a", gen: 1 }], important: false };
    expect(CommCommand.safeParse({ ...base, text: "Hei" }).success).toBe(true);
    expect(CommCommand.safeParse({ ...base, text: "Hei", extra: 1 }).success).toBe(false);
    expect(CommCommand.safeParse({ ...base, text: "Hei‮" }).success).toBe(false);
    expect(CommCommand.safeParse({ ...base, text: "   " }).success).toBe(false);
  });
  it("digests commands independently of key order", () => {
    expect(canonical({ b: 1, a: [{ y: 2, x: 1 }] })).toBe(canonical({ a: [{ x: 1, y: 2 }], b: 1 }));
  });
});
