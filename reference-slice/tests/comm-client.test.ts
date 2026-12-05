// Pending communication commands in the browser (GC-COM-AUD-02, audit section 5 "submission").
import { describe, it, expect } from "vitest";
import { submit, retry, pendingFor, command, type Transport } from "../apps/web/src/comm-client.ts";
import type { CommCommand } from "@gc/domain";

class MemoryStorage implements Storage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, v); }
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const t0 = Date.parse("2026-12-04T18:00:00Z");
const help = (): CommCommand => command({ record: crypto.randomUUID(), action: "help", to: [{ id: "bo", gen: 1 }], text: "", location: null, context: null }, t0);

function transport(post: (cmd: CommCommand) => Response | Promise<Response>, receipt: (op: string) => Response = () => new Response(null, { status: 404 })) {
  const calls = { post: 0, receipt: 0 };
  const t: Transport = {
    post: async (_ws, cmd) => { calls.post++; return post(cmd); },
    receipt: async (_ws, op) => { calls.receipt++; return receipt(op); },
  };
  return { t, calls };
}

describe("pending communication commands", () => {
  it("keeps the command when the answer is valid JSON of an unknown shape", async () => {
    const s = new MemoryStorage(), cmd = help();
    const { t } = transport(() => json({ unexpected: true }));
    expect(await submit(s, "ada", "w", cmd, t, t0)).toEqual({ kind: "unknown" });
    expect(pendingFor(s, "ada", "w").map(p => p.cmd.op)).toEqual([cmd.op]);
  });
  it("keeps it on a network failure or an answer for another operation", async () => {
    const s = new MemoryStorage(), cmd = help();
    expect(await submit(s, "ada", "w", cmd, transport(() => { throw new TypeError("offline"); }).t, t0)).toEqual({ kind: "unknown" });
    const other = transport(() => json({ status: "accepted", op: crypto.randomUUID(), record: cmd.record, revision: 1, replay: false })).t;
    expect(await retry(s, "ada", "w", cmd.op, other, t0 + 1000)).toEqual({ kind: "unknown" });
    expect(pendingFor(s, "ada", "w")).toHaveLength(1);
  });
  it("retries with the same operation id and clears on the server's receipt", async () => {
    const s = new MemoryStorage(), cmd = help();
    const seen: string[] = [];
    const { t } = transport(c => { seen.push(c.op); return seen.length === 1 ? new Response("bad gateway", { status: 502 }) : json({ status: "accepted", op: c.op, record: c.record, revision: 1, replay: true }); });
    expect((await submit(s, "ada", "w", cmd, t, t0)).kind).toBe("unknown");
    const out = await retry(s, "ada", "w", cmd.op, t, t0 + 2000);
    expect(out).toMatchObject({ kind: "done", result: { status: "accepted", replay: true } });
    expect(seen).toEqual([cmd.op, cmd.op]);
    expect(pendingFor(s, "ada", "w")).toEqual([]);
  });
  it("clears on a refusal the server explains", async () => {
    const s = new MemoryStorage(), cmd = help();
    const out = await submit(s, "ada", "w", cmd, transport(c => json({ status: "rejected", op: c.op, code: "audience_changed" }, 409)).t, t0);
    expect(out).toMatchObject({ kind: "done", result: { code: "audience_changed" } });
    expect(pendingFor(s, "ada", "w")).toEqual([]);
  });
  it("never sends an expired help request again; it only asks whether the first attempt arrived", async () => {
    const s = new MemoryStorage(), cmd = help();
    const first = transport(() => { throw new TypeError("offline"); });
    await submit(s, "ada", "w", cmd, first.t, t0);
    const later = transport(() => json({}), () => new Response(null, { status: 404 }));
    expect(await retry(s, "ada", "w", cmd.op, later.t, cmd.validUntil + 1)).toEqual({ kind: "expired" });
    expect(later.calls).toEqual({ post: 0, receipt: 1 });
    expect(pendingFor(s, "ada", "w")).toHaveLength(1);
    const arrived = transport(() => json({}), op => json({ status: "accepted", op, record: cmd.record, revision: 1, replay: false }));
    expect(await retry(s, "ada", "w", cmd.op, arrived.t, cmd.validUntil + 2)).toMatchObject({ kind: "done" });
    expect(arrived.calls.post).toBe(0);
    expect(pendingFor(s, "ada", "w")).toEqual([]);
  });
  it("keeps each account's and group's pending commands apart", async () => {
    const s = new MemoryStorage(), cmd = help();
    await submit(s, "ada", "w", cmd, transport(() => json({ nope: 1 })).t, t0);
    expect(pendingFor(s, "bo", "w")).toEqual([]);
    expect(pendingFor(s, "ada", "other")).toEqual([]);
    expect(await retry(s, "bo", "w", cmd.op, transport(() => json({})).t, t0)).toEqual({ kind: "unknown" });
  });
  it("gives help the shortest validity", () => {
    const h = command({ record: crypto.randomUUID(), action: "help", to: [], text: "", location: null, context: null }, t0);
    const m = command({ record: crypto.randomUUID(), action: "message", to: [], text: "x", important: false }, t0);
    expect(h.validUntil - t0).toBe(10 * 60_000);
    expect(m.validUntil - t0).toBe(24 * 3600_000);
  });
});
