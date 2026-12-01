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
