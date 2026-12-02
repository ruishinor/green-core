import { describe, expect, it } from "vitest";
import { createSourceCache } from "../packages/sources/src/source-cache.ts";
import { createSourceSession, type SourceResponse } from "../packages/sources/src/source-session.ts";
import type { SnapshotCheck } from "../packages/sources/src/snapshot-guard.ts";

type Entry = { id: string; value: string };
const validate = (input: unknown): Entry[] => {
  if (!Array.isArray(input) || input.some(x => !x || typeof x.id !== "string" || typeof x.value !== "string"))
    throw new Error("invalid exercise record");
  if (new Set(input.map(x => x.id)).size !== input.length) throw new Error("duplicate");
  return input.map(x => ({ id: x.id, value: x.value }));
};
const decode = (input: unknown): SnapshotCheck<Entry> => {
  try { return { outcome: "complete", items: validate(input) }; }
  catch { return { outcome: "contract_drift", reason: "decode_failed" }; }
};
const policy = { scope: "exercise/profile/v1/national", contractVersion: "1", retentionMs: 60000, maxBytes: 4096 };
const sessionPolicy = { scope: policy.scope, minimumMs: 1000, normalMs: 5000, maxBackoffMs: 40000, timeoutMs: 1000, maxAgeMs: 20000 };
const initial = [{ id: "one", value: "exercise" }];
const start = Date.parse("2026-12-02T12:00:00Z");
function storage() {
  const rows = new Map<string,string>();
  let rejectWrites = false;
  return { rows, reject: () => { rejectWrites = true; },
    getItem: (key: string) => rows.get(key) ?? null,
    setItem: (key: string, value: string) => { if (rejectWrites) throw new Error("quota"); rows.set(key, value); },
    removeItem: (key: string) => { rows.delete(key); } };
}
describe("persistent source cache boundary", () => {
  it("restores dated last-known information, revalidates only matching cache and expires by original retrieval", async () => {
    const port = storage();
    let time = start;
    const clock = () => new Date(time);
    const cache = createSourceCache(policy, port, validate);
    const first = createSourceSession(sessionPolicy, async () => ({ status: 200, body: initial, etag: '"a"' }), decode, clock, cache);
    expect((await first.poll()).outcome).toBe("complete");
    expect(first.readback(false).cacheStorage).toBe("retained");
    time += 5000;
    const restored = createSourceSession(sessionPolicy, async request => {
      expect(request.ifNoneMatch).toBe('"a"'); return { status: 304, etag: '"a"' };
    }, decode, clock, createSourceCache(policy, port, validate));
    expect(restored.readback(false)).toMatchObject({ retrieval: "unknown", presentation: "last_known", items: initial,
      retrievedAt: new Date(start).toISOString(), cacheStorage: "retained" });
    expect(restored.readback(true).presentation).toBe("last_known");
    expect((await restored.poll()).outcome).toBe("not_modified");
    expect(restored.readback(false).presentation).toBe("current");
    time = start + 60000;
    expect(restored.readback(true)).toMatchObject({ presentation: "unknown", items: [], cacheStorage: "expired" });
    expect(port.rows.size).toBe(0);
  });
  it("preserves the prior complete cache after failed write or malformed provider result", async () => {
    const port = storage(), clock = () => new Date(start);
    const cache = createSourceCache(policy, port, validate);
    const replies: SourceResponse[] = [{ status: 200, body: initial }, { status: 200, body: [null] },
      { status: 200, body: [{ id: "two", value: "new" }] }];
    const session = createSourceSession(sessionPolicy, async () => replies.shift()!, decode, clock, cache);
    await session.poll(); const before = [...port.rows];
    expect((await session.poll()).outcome).toBe("contract_drift");
    expect([...port.rows]).toEqual(before);
    port.reject();
    expect((await session.poll()).outcome).toBe("complete");
    expect(session.readback(false).cacheStorage).toBe("unavailable");
    expect([...port.rows]).toEqual(before);
    expect(cache.load(clock()).snapshot?.items).toEqual(initial);
  });
  it("isolates scopes and contract versions and refuses invalid or oversized stored records", () => {
    const port = storage(), now = new Date(start);
    const a = createSourceCache(policy, port, validate);
    const snap = { items: initial, retrievedAt: now.toISOString(), checkedAt: now.toISOString(), etag: null };
    expect(a.save(snap, now)).toBe("retained");
    expect(createSourceCache({ ...policy, scope: "other/profile" }, port, validate).load(now).status).toBe("empty");
    expect(createSourceCache({ ...policy, contractVersion: "2" }, port, validate).load(now).status).toBe("invalid");
    expect(createSourceCache({ ...policy, maxBytes: 10 }, port, validate).load(now).status).toBe("invalid");
    const key = [...port.rows.keys()][0];
    const parsed = JSON.parse(port.rows.get(key)!);
    for (const changed of [{ ...parsed, scope: "other" }, { ...parsed, items: [null] },
      { ...parsed, checkedAt: new Date(start + 1).toISOString() }, { ...parsed, etag: "bad" }]) {
      port.rows.set(key, JSON.stringify(changed));
      expect(a.load(now)).toEqual({ status: "invalid", snapshot: null });
    }
    expect(a.clear()).toBe(true); expect(a.load(now).status).toBe("empty");
    expect(() => createSourceSession({ ...sessionPolicy, scope: "other" }, async () => ({ status: 500 }), decode, () => now, a)).toThrow();
  });
});
