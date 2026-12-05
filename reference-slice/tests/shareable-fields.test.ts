// What may leave the personal workspace when an item is deliberately shared with a group.
import { describe, expect, it } from "vitest";
import { FIELD_NAMES, GROUP_PLANNING_FIELDS, ItemFields, PERSONAL_ONLY_FIELDS, PERSONAL_PLANNING_FIELDS, SHAREABLE_FIELDS, newItemFields, shareableFields, sharedCopyFields } from "@gc/domain";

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

describe("shared copy fields (GC-ADR-005 A20)", () => {
  const route = { ...newItemFields("line", { type: "LineString", coordinates: [[11, 59.9], [11.1, 59.95], [11.2, 60]] }), title: "Rute",
    waypointNames: [{ position: [11.1, 59.95], name: "Brua" }], referenceName: "Min", sortKey: "a1" };
  const task = { ...newItemFields("task", null), title: "Ta med kart", note: "Privat notat", priority: "high" as const,
    dueAt: "2027-01-10T08:00:00.000Z", relatedItemId: "11111111-1111-4111-8111-111111111111",
    prerequisiteTaskIds: ["22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"] };
  it("planning fields are either group fields or personal-only, never both", () => {
    expect([...GROUP_PLANNING_FIELDS, ...PERSONAL_ONLY_FIELDS].sort()).toEqual([...PERSONAL_PLANNING_FIELDS].sort());
  });
  it("carries kept planning values and never the personal reference or order", () => {
    const copy = sharedCopyFields(route);
    expect(copy.waypointNames).toEqual([{ position: [11.1, 59.95], name: "Brua" }]);
    for (const k of PERSONAL_ONLY_FIELDS) expect(Object.hasOwn(copy, k)).toBe(false);
    expect(sharedCopyFields(task).priority).toBe("high");
  });
  it("leaves out what the person excluded", () => {
    const copy = sharedCopyFields(task, { exclude: ["note", "dueAt"] });
    expect(copy.note).toBe("");
    expect(Object.hasOwn(copy, "dueAt")).toBe(false);
    expect(copy.priority).toBe("high");
  });
  it("translates links to copies shared together and drops the rest", () => {
    const map = new Map([["22222222-2222-4222-8222-222222222222", "44444444-4444-4444-8444-444444444444"]]);
    const copy = sharedCopyFields(task, { copyId: id => map.get(id) });
    expect(copy.prerequisiteTaskIds).toEqual(["44444444-4444-4444-8444-444444444444"]);
    expect(Object.hasOwn(copy, "relatedItemId")).toBe(false);
    expect(Object.hasOwn(sharedCopyFields(task), "prerequisiteTaskIds")).toBe(false);
  });
});
