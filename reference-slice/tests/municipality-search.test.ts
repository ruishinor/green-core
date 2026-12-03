import { describe, it, expect } from "vitest";
import { foldName, searchMunicipalities, municipalityLabel, type MunicipalityRow } from "../apps/web/src/municipality-search.ts";

const rows: MunicipalityRow[] = [
  { id: "3419", number: "3419", name: "Våler", county: "Innlandet" },
  { id: "3114", number: "3114", name: "Våler", county: "Østfold" },
  { id: "5612", number: "5612", name: "Kautokeino", officialName: "Guovdageaidnu", county: "Finnmark" },
  { id: "5610", number: "5610", name: "Karasjok", officialName: "Kárášjohka", county: "Finnmark" },
  { id: "3205", number: "3205", name: "Lillestrøm", county: "Akershus" },
];
describe("municipality search (WP-F2)", () => {
  it("folds case, accents and Sámi letters", () => {
    expect(foldName("Kárášjohka")).toBe("karasjohka");
    expect(foldName("LILLESTRØM")).toBe("lillestrom");
  });
  it("matches Norwegian and official names, numbers and counties; starts-with first", () => {
    expect(searchMunicipalities(rows, "guovda").map(r => r.id)).toEqual(["5612"]);
    expect(searchMunicipalities(rows, "karas").map(r => r.id)).toEqual(["5610"]);
    expect(searchMunicipalities(rows, "lillestrom").map(r => r.id)).toEqual(["3205"]);
    expect(searchMunicipalities(rows, "5612").map(r => r.id)).toEqual(["5612"]);
    expect(searchMunicipalities(rows, "finnm").map(r => r.id)).toEqual(["5610", "5612"]);
    expect(searchMunicipalities(rows, "  ")).toEqual([]);
    expect(searchMunicipalities(rows, "a", 2)).toHaveLength(2);
  });
  it("labels differing official names and tells duplicates apart by county", () => {
    expect(municipalityLabel(rows[2]!, rows)).toBe("Kautokeino – Guovdageaidnu (Finnmark)");
    expect(rows.filter(r => r.name === "Våler").map(r => municipalityLabel(r, rows))).toEqual(["Våler (Innlandet)", "Våler (Østfold)"]);
    expect(municipalityLabel(rows[4]!, rows)).toBe("Lillestrøm");
  });
});
