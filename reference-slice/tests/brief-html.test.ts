import { describe, it, expect } from "vitest";
import { newItemFields, type Item } from "@gc/domain";
import { toBriefHtml } from "../apps/web/src/brief-export.ts";
import { getLanguage, setLanguage } from "../apps/web/src/i18n.ts";
const stamp = "2026-12-02T10:00:00.000Z";
const record: Item = {
  ...newItemFields("task", null), id: "00000000-0000-4000-8000-000000000002",
  workspaceId: "00000000-0000-4000-8000-000000000001", version: 0, deleted: false,
  createdBy: "local-user", createdAt: stamp, updatedBy: "local-user", updatedAt: stamp,
  title: "Møteplass & adkomst", note: '</pre><img src="https://example.invalid/x"><script>alert(1)</script>'
};
describe("printable committed brief", () => {
  it("escapes authored markup, retains Unicode and excludes deleted records", () => {
    const html = toBriefHtml([record, {...record, deleted: true, title: "HIDDEN-TOMBSTONE"}], stamp);
    expect(html).toContain("Møteplass &amp; adkomst");
    expect(html).toContain("&lt;/pre&gt;&lt;img");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("HIDDEN-TOMBSTONE");
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("@media print");
  });
  it("uses the selected language", () => {
    const before = getLanguage();
    try {
      setLanguage("en");
      const html = toBriefHtml([], stamp);
      expect(html).toContain('<html lang="en">');
      expect(html).toContain("Green Core – local brief");
      expect(html).toContain("0 items");
    } finally { setLanguage(before); }
  });
});
