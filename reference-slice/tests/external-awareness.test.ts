import { afterEach, describe, expect, it, vi } from "vitest";
import { createSourceCache } from "../packages/sources/src/source-cache.ts";
import { createSourceScheduler } from "../packages/sources/src/source-scheduler.ts";
import { createSourceSession, type SourceResponse } from "../packages/sources/src/source-session.ts";
import { checkSnapshot } from "../packages/sources/src/snapshot-guard.ts";

afterEach(() => vi.useRealTimers());
const scope = "exercise/versioned-profile/national";
const start = Date.parse("2026-12-02T12:00:00Z");
type Entry = { id: string };
const validate = (raw: unknown): Entry[] => {
  if (!Array.isArray(raw) || raw.some(x => !x || typeof x.id !== "string") ||
    new Set(raw.map(x => x.id)).size !== raw.length) throw new Error("invalid exercise record");
  return raw.map(x => ({ id: x.id }));
};
const decode = (raw: unknown) => checkSnapshot(raw, input => ({ items: validate(input), rejected: [] }), item => item.id, true);
const sessionPolicy = { scope, minimumMs: 1000, normalMs: 5000, maxBackoffMs: 40000, timeoutMs: 1000, maxAgeMs: 20000 };
const cachePolicy = { scope, contractVersion: "1", retentionMs: 600000, maxBytes: 4096 };

describe("integrated external-awareness reference acceptance", () => {
  it("keeps a previous snapshot through scheduled drift and throttling, then restores it offline and revalidates", async () => {
    vi.useFakeTimers(); vi.setSystemTime(start);
    const rows = new Map<string, string>();
    const storage = { getItem: (key: string) => rows.get(key) ?? null,
      setItem: (key: string, value: string) => { rows.set(key, value); },
      removeItem: (key: string) => { rows.delete(key); } };
    const clock = () => new Date();
    const responses: SourceResponse[] = [
      { status: 200, body: [{ id: "exercise-1" }], etag: '"v1"' },
      { status: 200, body: { unexpected: true } },
      { status: 429, retryAfter: "120" },
      { status: 304, etag: '"v1"' },
    ];
    const seen: (string | null)[] = [];
    const transport = vi.fn(async (request: { ifNoneMatch: string | null }) => {
      seen.push(request.ifNoneMatch); return responses.shift()!;
    });
    const session = createSourceSession(sessionPolicy, transport, decode, clock,
      createSourceCache(cachePolicy, storage, validate));
    const scheduler = createSourceScheduler(session.poll, sessionPolicy.minimumMs, Date.now);
    try {
      scheduler.start(); await vi.advanceTimersByTimeAsync(1000);
      const retrievedAt = new Date(start + 1000).toISOString();
      expect(session.readback(false)).toMatchObject({ presentation: "current", retrievedAt,
        items: [{ id: "exercise-1" }], cacheStorage: "retained" });
      const original = [...rows];
      await vi.advanceTimersByTimeAsync(5000);
      expect(scheduler.status().lastOutcome).toBe("contract_drift");
      const drift = { at: new Date(start + 6000).toISOString(), reason: "decode_failed" };
      expect(session.readback(false)).toMatchObject({ presentation: "last_known", retrievedAt, lastDrift: drift });
      expect([...rows]).toEqual(original);
      await vi.advanceTimersByTimeAsync(5000);
      expect(scheduler.status().lastOutcome).toBe("failed");
      expect(scheduler.status().nextDue).toBe(start + 131000);
      expect(session.readback(false).retrieval).toBe("unavailable");
      expect([...rows]).toEqual(original);
      await vi.advanceTimersByTimeAsync(119999);
      expect(transport).toHaveBeenCalledTimes(3);
      expect(session.readback(true)).toMatchObject({ freshness: "stale", presentation: "last_known", retrievedAt });
      await vi.advanceTimersByTimeAsync(1);
      expect(transport).toHaveBeenCalledTimes(4);
      expect(session.readback(false)).toMatchObject({ presentation: "current", retrievedAt, lastDrift: drift });
      expect(seen).toEqual([null, '"v1"', '"v1"', '"v1"']);
    } finally { scheduler.stop(); }
    const restored = createSourceSession(sessionPolicy, async () => ({ status: 500 }), decode, clock,
      createSourceCache(cachePolicy, storage, validate));
    expect(restored.readback(true)).toMatchObject({ retrieval: "unknown", presentation: "last_known",
      retrievedAt: new Date(start + 1000).toISOString(), lastCompleteAt: new Date(start + 131000).toISOString(),
      items: [{ id: "exercise-1" }], lastAttemptAt: null, lastDrift: null });
    expect(restored.readback(false).presentation).toBe("last_known");
    await restored.poll();
    expect(restored.readback(false).presentation).toBe("last_known");
  });
});
