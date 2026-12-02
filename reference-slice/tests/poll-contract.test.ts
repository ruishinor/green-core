import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseMetAlerts } from "@gc/sources";
import { nextPollDelay, retryAfterDelay } from "../packages/sources/src/poll-policy.ts";
import { checkSnapshot } from "../packages/sources/src/snapshot-guard.ts";

const policy = { minimumMs: 1000, normalMs: 5000, maxBackoffMs: 40000 };
describe("source polling policy (no network)", () => {
  it("uses qualified limits, increases failures and resets after complete retrieval", () => {
    expect(nextPollDelay(policy, "complete", 0)).toBe(5000);
    expect(nextPollDelay(policy, "failed", 1)).toBe(5000);
    expect(nextPollDelay(policy, "incomplete", 2)).toBe(10000);
    expect(nextPollDelay(policy, "contract_drift", 3)).toBe(20000);
    expect(nextPollDelay(policy, "failed", 1000)).toBe(40000);
    expect(nextPollDelay(policy, "not_modified", 0)).toBe(5000);
  });
  it("does not shorten a provider retry floor or accept inconsistent policy", () => {
    expect(nextPollDelay(policy, "failed", 9, 120000)).toBe(120000);
    expect(nextPollDelay(policy, "complete", 0, 9000)).toBe(9000);
    expect(nextPollDelay(policy, "failed", 0)).toBeNull();
    expect(nextPollDelay(policy, "complete", 1)).toBeNull();
    expect(nextPollDelay({ ...policy, minimumMs: 9000 }, "complete", 0)).toBeNull();
    expect(nextPollDelay({ ...policy, normalMs: NaN }, "failed", 1)).toBeNull();
    expect(nextPollDelay(policy, "failed", -1)).toBeNull();
    expect(nextPollDelay(policy, "failed", 1, -1)).toBeNull();
  });
  it("parses standard retry floors without accepting arbitrary date or numeric text", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(retryAfterDelay("120", now)).toBe(120000);
    expect(retryAfterDelay(new Date(now + 60000).toUTCString(), now)).toBe(60000);
    expect(retryAfterDelay(new Date(now - 1000).toUTCString(), now)).toBe(0);
    for (const value of ["1.5", "-1", "2026-12-02", "9007199254740992", "garbage"])
      expect(retryAfterDelay(value, now)).toBeNull();
  });
});
const retained = JSON.parse(readFileSync(new URL("./fixtures/metalerts_current.json", import.meta.url), "utf8"));
const inspect = (payload: unknown, verified = false) => checkSnapshot(payload,
  value => parseMetAlerts(value, "2026-12-01T18:00:00+01:00"), n => n.providerId, verified);
describe("snapshot contract signals", () => {
  it("never treats a parseable empty response as verified coverage by itself", () => {
    const empty = { type: "FeatureCollection", features: [] };
    expect(inspect(empty)).toEqual({ outcome: "incomplete", reason: "coverage_unverified" });
    expect(inspect(empty, true)).toEqual({ outcome: "complete", items: [] });
    expect(inspect(retained)).toEqual({ outcome: "incomplete", reason: "coverage_unverified" });
  });
  it("signals changed envelopes and rejected records without exposing partially decoded items", () => {
    expect(inspect({ ...retained, type: "ChangedCollection" }, true)).toEqual({ outcome: "contract_drift", reason: "decode_failed" });
    expect(inspect({ ...retained, features: [...retained.features, { type: "Feature", properties: {}, geometry: null }] }, true))
      .toEqual({ outcome: "contract_drift", reason: "rejected_records" });
  });
  it("rejects duplicate identities instead of silently overwriting a notice", () => {
    expect(inspect({ type: "FeatureCollection", features: [retained.features[0], retained.features[0]] }, true))
      .toEqual({ outcome: "contract_drift", reason: "identity_invalid" });
  });
});
