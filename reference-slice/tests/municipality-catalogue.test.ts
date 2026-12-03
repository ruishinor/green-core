import { describe, it, expect } from "vitest";
// @ts-expect-error plain ESM build script without type declarations
import { joinCatalogue, normaliseWebsite } from "../scripts/build-municipality-catalogue.mjs";

// WP-F1 with synthetic rows shaped like the documented responses (no live data in tests).
const fylker = [{ fylkesnummer: "34", fylkesnavn: "Innlandet" }, { fylkesnummer: "31", fylkesnavn: "Østfold" }, { fylkesnummer: "56", fylkesnavn: "Finnmark" }];
const kommuner = [
  { kommunenummer: "3419", kommunenavn: "Våler", kommunenavnNorsk: "Våler" },
  { kommunenummer: "3114", kommunenavn: "Våler", kommunenavnNorsk: "Våler" },
  { kommunenummer: "5612", kommunenavn: "Guovdageaidnu", kommunenavnNorsk: "Kautokeino" },
];
const enheter = [
  { organisasjonsnummer: "1", hjemmeside: "www.Vaaler-he.kommune.no/", forretningsadresse: { kommunenummer: "3419" } },
  { organisasjonsnummer: "2", forretningsadresse: { kommunenummer: "3114" } },
  { organisasjonsnummer: "3", hjemmeside: "https://www.kautokeino.kommune.no", forretningsadresse: { kommunenummer: "5612" } },
];

describe("municipality catalogue build (WP-F1)", () => {
  it("joins names, counties and registered websites without guessing missing ones", () => {
    const c = joinCatalogue({ kommuner, fylker, enheter, sourceDate: "2026-12-03",
      reviewed: [{ number: "3419", reviewed: [{ label: "Vann og avløp", url: "https://example.invalid/vann", reviewedAt: "2026-12-03" }] }] });
    expect(c.counts).toEqual({ municipalities: 3, withWebsite: 2 });
    expect(c.municipalities.map((r: { number: string }) => r.number)).toEqual(["3114", "3419", "5612"]);
    expect(c.municipalities[0]).toMatchObject({ name: "Våler", county: "Østfold", website: null });
    expect(c.municipalities[1]).toMatchObject({ county: "Innlandet", website: { url: "https://www.vaaler-he.kommune.no/", source: "brreg" } });
    expect(c.municipalities[1].reviewed).toHaveLength(1);
    expect(c.municipalities[2]).toMatchObject({ name: "Kautokeino", officialName: "Guovdageaidnu", county: "Finnmark" });
  });
  it("stops when the count moves by more than five without confirmation", () => {
    expect(() => joinCatalogue({ kommuner, fylker, enheter, previousCount: 357, sourceDate: "2026-12-03" })).toThrow(/count changed/);
    expect(joinCatalogue({ kommuner, fylker, enheter, previousCount: 357, allowCountChange: true, sourceDate: "2026-12-03" }).counts.municipalities).toBe(3);
  });
  it("normalises only real web addresses", () => {
    expect(normaliseWebsite("WWW.Oslo.Kommune.no//")).toBe("https://www.oslo.kommune.no/");
    expect(normaliseWebsite("http://bergen.kommune.no/hjem/")).toBe("https://bergen.kommune.no/hjem/");
    for (const bad of ["", "ikke oppgitt", "mailto:post@x.no", "ftp://x.no"]) expect(normaliseWebsite(bad)).toBeNull();
  });
});
