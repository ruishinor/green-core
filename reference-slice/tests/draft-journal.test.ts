import { describe, expect, it } from "vitest";
import { readDrafts, writeDraft, removeMatchingDraft } from "../apps/web/src/draft-journal.ts";
function store() {
  const data = new Map<string, string>();
  return { get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); } };
}
describe("local draft journal", () => {
  it("retains separate instances and newer edits when an older write is acknowledged", () => {
    const s = store();
    const first = writeDraft(s, "item:title", "a", "old");
    writeDraft(s, "item:title", "a", "new");
    const other = writeDraft(s, "item:title", "b", "other tab");
    writeDraft(s, "item:note", "a", "note");
    removeMatchingDraft(s, first);
    expect(readDrafts(s, "item:title").map(x => x.value)).toEqual(["new", "other tab"]);
    removeMatchingDraft(s, other);
    expect(readDrafts(s, "item:title").map(x => x.value)).toEqual(["new"]);
    expect(readDrafts(s, "item:note")[0]?.value).toBe("note");
  });
});

it("recovers valid entries beside unreadable records without deleting evidence", () => {
  const s = store();
  const broken = "gc-draft-v1:item:note:broken";
  const malformed = "gc-draft-v1:item:note:wrong-shape";
  s.setItem(broken, "{");
  s.setItem(malformed, '{"value":5,"revision":"x"}');
  const old = writeDraft(s, "item:note", "other", "older");
  writeDraft(s, "item:note", "other", "newer");
  writeDraft(s, "item:title", "a", "unrelated");
  removeMatchingDraft(s, old);
  let unreadable = 0;
  expect(readDrafts(s, "item:note", () => unreadable++).map(x => x.value)).toEqual(["newer"]);
  expect(unreadable).toBe(2);
  expect(s.getItem(broken)).toBe("{");
  expect(s.getItem(malformed)).toBe('{"value":5,"revision":"x"}');
  expect(() => readDrafts(s, "item:note")).toThrow();
});

it("continues past inaccessible entries and reports when the journal cannot be enumerated", () => {
  const s = store();
  const first = writeDraft(s, "item:note", "first", "first");
  const unreadable = writeDraft(s, "item:note", "bad", "inaccessible");
  writeDraft(s, "item:note", "last", "last");
  writeDraft(s, "item:title", "other", "unrelated");
  const partial = { ...s, get length() { return s.length; },
    getItem(key: string) {
      if (key === unreadable.key) throw new Error("synthetic read denial");
      return s.getItem(key);
    } };
  let failures = 0;
  expect(readDrafts(partial, "item:note", () => failures++).map(x => x.value)).toEqual(["first", "last"]);
  expect(failures).toBe(1);
  expect(s.getItem(unreadable.key)).toBe(unreadable.raw);
  expect(s.getItem(first.key)).toBe(first.raw);
  expect(() => readDrafts(partial, "item:note")).toThrow("synthetic read denial");
  const keyDenied = { ...s, get length() { return s.length; },
    key(i: number) { if (i === 1) throw new Error("synthetic key denial"); return s.key(i); } };
  failures = 0;
  expect(readDrafts(keyDenied, "item:note", () => failures++).map(x => x.value)).toEqual(["first", "last"]);
  expect(failures).toBe(1);
  const denied = { ...s, get length(): number { throw new Error("synthetic enumeration denial"); } };
  failures = 0;
  expect(readDrafts(denied, "item:note", () => failures++)).toEqual([]);
  expect(failures).toBe(1);
  expect(() => readDrafts(denied, "item:note")).toThrow("synthetic enumeration denial");
});
