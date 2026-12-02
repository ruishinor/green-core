import { describe, expect, it } from "vitest";
import { createSourceSession, type SourceRequest, type SourceResponse } from "../packages/sources/src/source-session.ts";
import { checkSnapshot } from "../packages/sources/src/snapshot-guard.ts";

const policy = { scope: "exercise/profile/v1/national", minimumMs: 1000, normalMs: 5000,
  maxBackoffMs: 40000, timeoutMs: 1000, maxAgeMs: 60000 };
type Entry = { id: string; value: string };
const decode = (body: unknown) => checkSnapshot<Entry>(body, value => {
  if (!Array.isArray(value)) throw new Error("changed envelope");
  return { items: value.filter(x => typeof x?.id === "string" && typeof x?.value === "string"),
    rejected: value.flatMap((x, index) => typeof x?.id === "string" && typeof x?.value === "string" ? [] : [{ index, error: "invalid" }]) };
}, entry => entry.id, true); // explicit synthetic fixture scope, not a provider claim
const original = [{ id: "exercise-1", value: "synthetic" }];
describe("reference source session", () => {
  it("retains immutable last-known information through offline and malformed/failing refreshes", async () => {
    let time = Date.parse("2026-12-02T12:00:00Z");
    const replies: SourceResponse[] = [
      { status: 200, body: original, etag: '"v1"' },
      { status: 304, etag: '"v1"' },
      { status: 200, body: [{ id: "exercise-1", value: "changed" }, {}], etag: '"v2"' },
      { status: 429, retryAfter: "120" },
    ];
    const validators: (string | null)[] = [];
    const session = createSourceSession(policy, async request => {
      validators.push(request.ifNoneMatch); return replies.shift()!;
    }, decode, () => new Date(time));
    expect(session.readback(true).presentation).toBe("unknown");
    expect(await session.poll()).toEqual({ outcome: "complete", nextDelayMs: 5000 });
    const first = session.readback(false);
    expect(first.presentation).toBe("current");
    expect(first.items).toEqual(original);
    first.items[0].value = "edited copy";
    time += 5000;
    expect(await session.poll()).toEqual({ outcome: "not_modified", nextDelayMs: 5000 });
    expect(session.readback(true)).toMatchObject({
      presentation: "last_known", items: original, retrievedAt: "2026-12-02T12:00:00.000Z",
      lastCompleteAt: "2026-12-02T12:00:05.000Z",
    });
    time += 5000;
    expect(await session.poll()).toEqual({ outcome: "contract_drift", nextDelayMs: 5000 });
    expect(session.readback(false)).toMatchObject({ retrieval: "incomplete", presentation: "last_known", items: original });
    expect(await session.poll()).toEqual({ outcome: "failed", nextDelayMs: 120000 });
    expect(session.readback(false)).toMatchObject({ retrieval: "unavailable", presentation: "last_known", items: original });
    time += 60000;
    expect(session.readback(true)).toMatchObject({ freshness: "stale", presentation: "last_known", items: original });
    expect(validators).toEqual([null, '"v1"', '"v1"', '"v1"']);
  });
  it("rejects unsolicited and mismatching not-modified responses; complete empty is explicit", async () => {
    const replies: SourceResponse[] = [
      { status: 304 }, { status: 200, body: original, etag: '"v1"' },
      { status: 304, etag: '"wrong"' }, { status: 200, body: [], etag: '"v2"' },
    ];
    const session = createSourceSession(policy, async () => replies.shift()!, decode);
    expect((await session.poll()).outcome).toBe("failed");
    expect(session.readback(false).presentation).toBe("unknown");
    expect((await session.poll()).outcome).toBe("complete");
    expect((await session.poll()).outcome).toBe("failed");
    expect(session.readback(false)).toMatchObject({ items: original, presentation: "last_known" });
    expect((await session.poll()).outcome).toBe("complete");
    expect(session.readback(false)).toMatchObject({ items: [], presentation: "current" });
  });
  it("times out, aborts and refuses overlap until late transport settles", async () => {
    let finish: (response: SourceResponse) => void = () => {};
    let request: SourceRequest | undefined;
    let calls = 0;
    const session = createSourceSession({ ...policy, timeoutMs: 15 }, r => {
      request = r; calls++;
      return new Promise(resolve => { finish = resolve; });
    }, decode);
    const first = session.poll();
    expect(await session.poll()).toEqual({ outcome: "busy" });
    expect(await first).toEqual({ outcome: "failed", nextDelayMs: 5000 });
    expect(request?.signal.aborted).toBe(true);
    expect(await session.poll()).toEqual({ outcome: "busy" });
    finish({ status: 200, body: original, etag: '"late"' });
    // Drain promise assimilation and settlement callbacks before the next poll.
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(session.readback(false).presentation).toBe("unknown");
    const next = session.poll();
    await Promise.resolve();
    expect(calls).toBe(2);
    finish({ status: 200, body: original });
    expect((await next).outcome).toBe("complete");
  });
  it("rejects invalid policy rather than starting a request", () => {
    expect(() => createSourceSession({ ...policy, timeoutMs: 0 }, async () => ({ status: 500 }), decode)).toThrow();
  });
});
