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
