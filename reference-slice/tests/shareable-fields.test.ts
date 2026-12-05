// What may leave the personal workspace when an item is deliberately shared with a group.
import { describe, expect, it } from "vitest";
import { FIELD_NAMES, ItemFields, PERSONAL_PLANNING_FIELDS, SHAREABLE_FIELDS, newItemFields, shareableFields } from "@gc/domain";

describe("shareable fields", () => {
  it("cover every field exactly once: shareable or personal-only, never both", () => {
    const all = [...SHAREABLE_FIELDS, ...PERSONAL_PLANNING_FIELDS].sort();
    expect(all).toEqual([...FIELD_NAMES].sort());
  });
  it("copy what a group can hold and leave personal planning behind, without sharing objects", () => {
    const own = { ...newItemFields("task", { type: "Point", coordinates: [11.05, 59.95] }), title: "Hent vann", note: "To kanner",
      priority: "high" as const, dueAt: "2026-12-06T10:00:00+01:00", locationLabel: "Hytta", sortKey: "a0", referenceName: "Mitt sted" };
    const copy = shareableFields(own);
    for (const k of PERSONAL_PLANNING_FIELDS) expect(Object.hasOwn(copy, k)).toBe(false);
    expect(ItemFields.parse(copy)).toMatchObject({ kind: "task", title: "Hent vann", note: "To kanner" });
    (copy.geometry as { coordinates: number[] }).coordinates[0] = 0;
    expect((own.geometry as { coordinates: number[] }).coordinates[0]).toBe(11.05);
  });
});
