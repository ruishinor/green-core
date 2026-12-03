import { describe, it, expect } from "vitest";
import { compareItems, sortItems, upsertSorted, isSorted } from "../apps/web/src/ordering.ts";
// GC-UX-302: lists must keep a stable order across reloads.
const row = (id: string, createdAt: string, sortKey?: string | null) => ({ id, createdAt, ...(sortKey !== undefined ? { sortKey } : {}) });
describe("stable item order", () => {
  it("orders by creation time, then id when creation times tie", () => {
    const a = row("b", "2026-12-03T10:00:00.000Z"), b = row("a", "2026-12-03T10:00:00.000Z"), c = row("c", "2026-12-03T09:00:00.000Z");
    expect(sortItems([a, b, c]).map(r => r.id)).toEqual(["c", "a", "b"]);
  });
  it("puts manually ordered rows first and treats missing or null sortKey alike", () => {
    const rows = [row("x", "2026-12-01T00:00:00.000Z"), row("y", "2026-12-02T00:00:00.000Z", "a1"), row("z", "2026-12-03T00:00:00.000Z", "a0"), row("w", "2026-11-01T00:00:00.000Z", null)];
    expect(sortItems(rows).map(r => r.id)).toEqual(["z", "y", "w", "x"]);
  });
  it("is independent of input order (the IndexedDB read order)", () => {
    const rows = Array.from({ length: 20 }, (_, i) => row(crypto.randomUUID(), `2026-12-03T10:00:${String(i % 7).padStart(2, "0")}.000Z`));
    const once = sortItems(rows).map(r => r.id);
    for (let n = 0; n < 5; n++) expect(sortItems([...rows].sort(() => Math.random() - .5)).map(r => r.id)).toEqual(once);
    expect(isSorted(sortItems(rows))).toBe(true);
  });
  it("inserts new rows in order and replaces rows with the same id without mutating input", () => {
    const base = [row("a", "2026-12-03T01:00:00.000Z"), row("c", "2026-12-03T03:00:00.000Z")];
    const next = upsertSorted(base, [row("b", "2026-12-03T02:00:00.000Z"), { ...row("c", "2026-12-03T03:00:00.000Z"), title: "changed" } as any]);
    expect(next.map(r => r.id)).toEqual(["a", "b", "c"]);
    expect((next[2] as any).title).toBe("changed");
    expect(base.map(r => r.id)).toEqual(["a", "c"]);
    expect(compareItems(base[0]!, base[0]!)).toBe(0);
  });
});
