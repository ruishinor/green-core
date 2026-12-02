import { describe, expect, it, vi } from "vitest";
import { nearbyAddressUrl, parseNearbyAddresses, lookupNearbyAddresses } from "../apps/web/src/nearby-address.ts";

const row = (distance: number) => ({ adressetekst: "Testgata 1", kommunenavn: "Testkommune", meterDistanseTilPunkt: distance, bruksenhetsnummer: ["H0101"] });
describe("bounded stored-point lookup", () => {
  it("uses a fixed endpoint, explicit axis order, radius, CRS and field selection", () => {
    const url = nearbyAddressUrl(11.1, 59.9);
    expect(url.origin + url.pathname).toBe("https://ws.geonorge.no/adresser/v1/punktsok");
    expect(Object.fromEntries(url.searchParams)).toEqual({lon:"11.1",lat:"59.9",radius:"100",koordsys:"4326",utkoordsys:"4326",treffPerSide:"5",side:"0",filtrer:"adresser.adressetekst,adresser.kommunenavn,adresser.meterDistanseTilPunkt"});
    expect(() => nearbyAddressUrl(NaN, 60)).toThrow();
    expect(() => nearbyAddressUrl(11, 91)).toThrow();
  });
  it("retains only address, municipality and bounded provider distance", () => {
    expect(parseNearbyAddresses({adresser:[row(55),row(3)]})).toEqual([{address:"Testgata 1",municipality:"Testkommune",distance:3},{address:"Testgata 1",municipality:"Testkommune",distance:55}]);
    expect(parseNearbyAddresses({adresser:[]})).toEqual([]);
    for (const input of [null, {}, {adresser:Array.from({length:6},()=>row(1))}, {adresser:[row(-1)]}, {adresser:[row(101)]}, {adresser:[{...row(1),meterDistanseTilPunkt:"1"}]}, {adresser:[{...row(1),kommunenavn:""}]}]) expect(()=>parseNearbyAddresses(input)).toThrow();
  });
  it("limits and validates transport without storing a provider response", async () => {
    const signal = new AbortController().signal;
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({adresser:[row(3)]}), {headers:{"content-type":"application/json"}}));
    vi.stubGlobal("fetch", fetchMock);
    try {
      expect(await lookupNearbyAddresses(11,60,signal)).toHaveLength(1);
      expect(fetchMock.mock.calls[0][1]).toMatchObject({signal,credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
      fetchMock.mockResolvedValueOnce(new Response("x".repeat(65537), {headers:{"content-type":"application/json"}}));
      await expect(lookupNearbyAddresses(11,60,signal)).rejects.toThrow("too large");
      fetchMock.mockResolvedValueOnce(new Response("{}",{status:503,headers:{"content-type":"application/json"}}));
      await expect(lookupNearbyAddresses(11,60,signal)).rejects.toThrow();
    } finally { vi.unstubAllGlobals(); }
  });
});
