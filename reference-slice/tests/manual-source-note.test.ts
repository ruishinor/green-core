import { describe, expect, it } from "vitest";
import { manualSourceNote } from "../apps/web/src/manual-source-note.ts";
const source = { label: "Exercise source", href: "https://example.invalid/report" };
describe("manual source notes", () => {
  it("creates an unverified authored record without fabricated dates or extent", () => {
    expect(manualSourceNote(source, " Exercise ", " Summary ", "Publication/retrieval unknown")).toMatchObject({
      kind: "note", title: "Exercise", sourceType: "reported_by_other", verification: "unverified",
      geometry: null, observedAt: null, validUntil: null,
      note: "Exercise source\nhttps://example.invalid/report\nPublication/retrieval unknown\n\nSummary",
    });
  });
  it("formats an actual undated organization source without inventing a year", () => {
    expect(manualSourceNote({...source,author:"Example organization"},"Title","Summary","n.d.").note).toBe("Example organization. (n.d.). Exercise source.\nhttps://example.invalid/report\n\nSummary");
  });
  it("rejects blank content and non-HTTPS or query-bearing source references", () => {
    expect(() => manualSourceNote(source, " ", "Summary", "Unknown")).toThrow();
    expect(() => manualSourceNote(source, "Title", " ", "Unknown")).toThrow();
    for (const href of ["http://example.invalid", "https://user@example.invalid", "https://example.invalid?q=private", "javascript:alert(1)"])
      expect(() => manualSourceNote({ ...source, href }, "Title", "Summary", "Unknown")).toThrow();
  });
});
