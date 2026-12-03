import { describe, it, expect } from "vitest";
import { locationSearchUrl, parseLocationResults } from "../apps/web/src/location-search.ts";
describe("Kartverket lookup",()=>{
  it("encodes explicit Norwegian text and bounds pages at their provider-specific origins",()=>{
    const a=locationSearchUrl("address"," Øvreveg 14 & side=9 ");
    expect(a.origin+a.pathname).toBe("https://ws.geonorge.no/adresser/v1/sok");
    expect(a.searchParams.get("sok")).toBe("Øvreveg 14 & side=9");
    expect(a.searchParams.get("side")).toBe("0");
    expect(a.searchParams.get("treffPerSide")).toBe("10");
    expect(a.searchParams.get("utkoordsys")).toBe("4326");
    expect(locationSearchUrl("address","Øvreveg",true).searchParams.get("sok")).toBe("Øvreveg*");
    expect(locationSearchUrl("address","Øvreveg 14",true).searchParams.get("sok")).toBe("Øvreveg 14");
    expect(locationSearchUrl("place","Tromsø",true).searchParams.get("sok")).toBe("Tromsø");
    const p=locationSearchUrl("place","Tromsø");
    expect(p.origin+p.pathname).toBe("https://api.kartverket.no/stedsnavn/v1/navn");
    expect(p.searchParams.get("side")).toBe("1");
    expect(()=>locationSearchUrl("place"," ")).toThrow();
  });
  it("retains ambiguous names with distinct municipalities and ignores dwelling details",()=>{
    const p={skrivemåte:"Ås",representasjonspunkt:{koordsys:4326,øst:10,nord:60},kommuner:[{kommunenavn:"A"}]};
    const q={...p,representasjonspunkt:{koordsys:4326,øst:11,nord:61},kommuner:[{kommunenavn:"B"}]};
    expect(parseLocationResults("place",{navn:[p,q]}).results).toEqual([
      {title:"Ås",detail:"A",lon:10,lat:60,kind:"place"},
      {title:"Ås",detail:"B",lon:11,lat:61,kind:"place"}]);
    const a={adressetekst:"Testgata 1",poststed:"Teststed",bruksenhetsnummer:["H0101"],representasjonspunkt:{epsg:"EPSG:4326",lon:10,lat:60}};
    expect(parseLocationResults("address",{adresser:[a]}).results[0]).toEqual({title:"Testgata 1",detail:"Teststed",lon:10,lat:60,kind:"address"});
  });
  it("distinguishes empty, malformed, unsupported CRS and partial results",()=>{
    expect(parseLocationResults("place",{navn:[]})).toEqual({results:[],discarded:0});
    expect(()=>parseLocationResults("place",{})).toThrow();
    const p={skrivemåte:"Ås",representasjonspunkt:{koordsys:4326,øst:10,nord:60}};
    const bad={...p,representasjonspunkt:{koordsys:25833,øst:500000,nord:6600000}};
    expect(parseLocationResults("place",{navn:[p,bad]})).toMatchObject({discarded:1,results:[{title:"Ås"}]});
    expect(()=>parseLocationResults("place",{navn:[bad]})).toThrow();
    expect(()=>parseLocationResults("place",{navn:Array(11).fill(p)})).toThrow();
  });
});

describe("one search box (C-07)", () => {
  it("runs both services in parallel, puts addresses first, and keeps results when one service fails", async () => {
    const { searchBoth } = await import("../apps/web/src/location-search.ts");
    const seen: string[] = [];
    const original = globalThis.fetch;
    const reply = (json: unknown, ok = true) => new Response(ok ? JSON.stringify(json) : "x", { status: ok ? 200 : 503, headers: { "Content-Type": "application/json" } });
    try {
      globalThis.fetch = (async (input: URL) => {
        seen.push(`${input.hostname}:${input.searchParams.get("treffPerSide")}`);
        return input.hostname === "ws.geonorge.no"
          ? reply({ adresser: [{ adressetekst: "Storgata 1", postnummer: "2000", poststed: "Lillestrøm", representasjonspunkt: { epsg: "4326", lon: 11.05, lat: 59.95 } }] })
          : reply({ navn: [{ skrivemåte: "Storgata skole", navneobjekttype: "Skole", kommuner: [{ kommunenavn: "Lillestrøm" }], representasjonspunkt: { koordsys: 4326, øst: 11.06, nord: 59.96 } }] });
      }) as typeof fetch;
      const both = await searchBoth("Storga", new AbortController().signal, true);
      expect(both.results.map(r => `${r.kind}:${r.title}`)).toEqual(["address:Storgata 1", "place:Storgata skole"]);
      expect(both.failed).toEqual([]);
      expect(seen.sort()).toEqual(["api.kartverket.no:5", "ws.geonorge.no:5"]);
      globalThis.fetch = (async (input: URL) => input.hostname === "ws.geonorge.no" ? reply(null, false)
        : reply({ navn: [] })) as typeof fetch;
      expect(await searchBoth("Storga", new AbortController().signal)).toEqual({ results: [], discarded: 0, failed: ["address"] });
      globalThis.fetch = (async () => reply(null, false)) as typeof fetch;
      await expect(searchBoth("Storga", new AbortController().signal)).rejects.toThrow();
    } finally { globalThis.fetch = original; }
  });
  it("allows at most 20 searches a minute in a tab", async () => {
    const { takeSearchSlot, resetSearchSlots } = await import("../apps/web/src/location-search.ts");
    resetSearchSlots();
    for (let i = 0; i < 20; i++) expect(takeSearchSlot(1000 + i)).toBe(true);
    expect(takeSearchSlot(2000)).toBe(false);
    expect(takeSearchSlot(61_000)).toBe(true);
    resetSearchSlots();
  });
});
