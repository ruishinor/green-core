import { afterEach, describe, expect, it, vi } from "vitest";
import { DOMParser } from "@xmldom/xmldom";
import type { FeatureCollection } from "geojson";
import { acquireParcels, addressData, inspectParcel, liveBuildingTiles, liveParcelTiles, parcelData, savedParcelAt } from "../apps/web/src/reference/parcels.ts";
import type { Point } from "../apps/web/src/reference/area.ts";

const center: Point = [15, 60];
const signal = new AbortController().signal;
const parcel = {
  type: "Feature",
  geometry: { type: "Polygon", coordinates: [[[15, 60], [15.001, 60], [15, 60.001], [15, 60]]] },
  properties: {
    objekttype: "Teig", kommunenummer: "0301", lokalid: 6_800_000_001, matrikkelnummertekst: "7/1,2",
    oppdateringsdato: "2025-01-02T12:01:00", nøyaktighetsklasseteig: "Gult",
    teigmedflerematrikkelenheter: true, meterFraPunkt: 0,
  },
};
const address = {
  adresseid: "123", adressenavn: "Testveg", nummer: 12, bokstav: "B", objtype: "Vegadresse",
  representasjonspunkt: { epsg: "EPSG:4326", lon: 15, lat: 60 }, bruksenhetsnummer: ["H0999"],
};
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
const parcels = (features: unknown[]) => json({ type: "FeatureCollection", features });
const xml = (body: string) => new Response(body, { headers: { "Content-Type": "text/xml; charset=UTF-8" } });
const wfs = (matched: string, body = "") =>
  xml(`<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:gml="http://www.opengis.net/gml/3.2"
    numberMatched="${matched}" numberReturned="0">${body}</wfs:FeatureCollection>`);
const building = `<wfs:member><app:Bygning xmlns:app="http://skjema.geonorge.no/SOSI/produktspesifikasjon/Matrikkelen-Bygningspunkt/20211101">
  <app:identBygning><app:IdentBygning><app:bygningId>22</app:bygningId></app:IdentBygning></app:identBygning>
  <app:representasjonspunkt><gml:Point srsName="urn:ogc:def:crs:EPSG::25833"><gml:pos>500000 6651411.19</gml:pos></gml:Point></app:representasjonspunkt>
  <app:bygningsnummer>45003</app:bygningsnummer><app:bygningsstatus>FA</app:bygningsstatus><app:bygningstype>111</app:bygningstype>
  <app:bruksenhet>ignored</app:bruksenhet>
</app:Bygning></wfs:member>`;
function line(kind: string, id: string) {
  return `<wfs:member><app:${kind} xmlns:app="http://skjema.geonorge.no/SOSI/produktspesifikasjon/Matrikkelen-Eiendomskart-Teig/20211101">
    <app:identTeiggrense><app:IdentTeiggrense><app:teiggrenseId>${id}</app:teiggrenseId></app:IdentTeiggrense></app:identTeiggrense>
    <app:grense><gml:LineString srsName="urn:ogc:def:crs:EPSG::25833"><gml:posList>500000 6651411.19 500010 6651411.19</gml:posList></gml:LineString></app:grense>
    <app:omtvistet>true</app:omtvistet><app:noyaktighetsklasse>IngenNøyaktighet</app:noyaktighetsklasse>
    <app:administrativGrense>Fylkesgrense</app:administrativGrense>
    <app:kvalitet><app:Posisjonskvalitet><app:målemetode>10</app:målemetode>
      <app:nøyaktighet>9999</app:nøyaktighet></app:Posisjonskvalitet></app:kvalitet>
    ${kind === "Hjelpelinje" ? "<app:hjelpelinjetype>Fiktiv</app:hjelpelinjetype>" : ""}
  </app:${kind}></wfs:member>`;
}

afterEach(() => vi.unstubAllGlobals());

describe("bounded Kartverket overlays", () => {
  it("inspects original polygons, holes and detached islands before the first tile has rendered", () => {
    const ring = (x:number, y:number, width:number) =>
      [[x,y],[x+width,y],[x+width,y+width],[x,y+width],[x,y]];
    const info = {kind:"parcel", sourceId:"123", municipality:"5001", number:"10/3", multiple:true, quality:"Gult"};
    const data: FeatureCollection = { type:"FeatureCollection", features:[
      {type:"Feature", properties:info, geometry:{type:"MultiPolygon",coordinates:[
        [ring(10,62,1),ring(10.25,62.25,0.5)], [ring(12,62,0.5)],
      ]}},
      {type:"Feature", properties:{kind:"address"}, geometry:{type:"Point",coordinates:[10.5,62.5]}},
    ]};
    expect(savedParcelAt(data,[10.125,62.5])).toEqual(info);
    expect(savedParcelAt(data,[10.5,62.5])).toBeNull();
    expect(savedParcelAt(data,[12.125,62.25])).toEqual(info);
    expect(savedParcelAt(data,[11.75,62.5])).toBeNull();
  });

  it("cannot resolve a shared edge or an overlap by display order", () => {
    const data:FeatureCollection = {type:"FeatureCollection",features:[10,11].map(x=>({
      type:"Feature", properties:{kind:"parcel",sourceId:String(x),municipality:"5001",number:x+"/1"},
      geometry:{type:"Polygon",coordinates:[[[x,62],[x+1,62],[x+1,63],[x,63],[x,62]]]},
    }))};
    expect(savedParcelAt(data,[11,62.5])).toBe("ambiguous");
    expect(savedParcelAt(data,[11,63])).toBe("ambiguous");
    expect(savedParcelAt(data,[11.000001,62.5])).toMatchObject({sourceId:"11"});
    expect(savedParcelAt(data,[10.999999,62.5])).toMatchObject({sourceId:"10"});
    data.features.reverse();
    expect(savedParcelAt(data,[11,62.5])).toBe("ambiguous");
    data.features.push({...data.features[0],properties:{kind:"parcel",sourceId:"33"}});
    expect(savedParcelAt(data,[11.5,62.5])).toBe("ambiguous");
  });

  it("keeps cadastral IDs separate from street labels, building numbers, measured lines and helpers after restart", async () => {
    vi.stubGlobal("DOMParser", DOMParser);
    const fetcher = vi.fn(async (href: string) => {
      const { pathname, searchParams: q } = new URL(href);
      if (pathname.endsWith("/omrader")) return parcels([
        parcel, { ...parcel, properties: { ...parcel.properties, bruksnummer: 2 } },
        { ...parcel, properties: { ...parcel.properties, objekttype: "Anleggsprojeksjonsflate" } },
      ]);
      if (pathname.endsWith("/punktsok")) return json({ metadata: { totaltAntallTreff: 2 }, adresser: [address,{
        adresseid:"124", objtype:"Matrikkeladresse", adressetekstutenadressetilleggsnavn:"7/1/3-2",
        representasjonspunkt:address.representasjonspunkt, stedfestingverifisert:false, bruksenhetsnummer:["H0999"],
      }] });
      const buildings = pathname.endsWith("-bygningspunkt");
      if (q.get("resultType") === "hits") return wfs(buildings ? "1" : "2");
      return wfs("unknown", buildings ? building : line("Eiendomsgrense", "1") + line("Hjelpelinje", "2"));
    });
    vi.stubGlobal("fetch", fetcher);
    const area = await acquireParcels(center, signal);
    expect(area).toMatchObject({ center, radius: 250, parcels: 1, buildings: 1, boundaries: 2, addresses: 2, cadastralAddresses:1 });
    for (const [href, opts] of fetcher.mock.calls as unknown as [string, RequestInit][]) {
      expect(new URL(href).origin).toMatch(/^https:\/\/(api\.kartverket\.no|wfs\.geonorge\.no)$/);
      expect(opts).toMatchObject({ credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", redirect: "error" });
    }
    expect(fetcher.mock.calls).toHaveLength(6);
    vi.stubGlobal("fetch", vi.fn(() => { throw Error("offline"); }));
    const data = await parcelData(structuredClone(area));
    expect(data.features.map(f => f.properties)).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "parcel", sourceId: "6800000001", number: "7/1,2", municipality: "0301", quality: "Gult", updated: "2025-01-02", multiple: true }),
      expect.objectContaining({ kind: "address", house: "12B", street: "Testveg" }),
      expect.objectContaining({kind:"cadastralAddress",label:"7/1/3-2",sourceId:"124",positionVerified:false}),
      expect.objectContaining({ kind: "building", number: "45003", sourceId: "22", status: "FA", buildingType: "111" }),
      expect.objectContaining({ kind: "boundary", quality: "IngenNøyaktighet", disputed: true, administrative:"Fylkesgrense" }),
      expect.objectContaining({ kind: "helper", helperType: "Fiktiv" }),
    ]));
    expect(await area.blob.text()).not.toMatch(/bruksenhet|H0999|ignored/);
    await expect(parcelData({ ...area, addresses: 0 })).rejects.toMatchObject({ reason: "corrupt" });
    await expect(parcelData({ ...area, cadastralAddresses: 0 })).rejects.toMatchObject({ reason: "corrupt" });
    await expect(parcelData({ ...area, center: [NaN, 60] })).rejects.toMatchObject({ reason: "corrupt" });
    await expect(parcelData({ ...area, bounds: [0, 0, 1, 1] })).rejects.toMatchObject({ reason: "corrupt" });
    await expect(parcelData({ ...area, blob: new Blob(["{}"]) })).rejects.toMatchObject({ reason: "corrupt" });
  });

  it("keeps measured cross-track quality in cm, drops the unknown sentinel and refuses records from a different area", async () => {
    vi.stubGlobal("DOMParser", DOMParser);
    let lines = line("Eiendomsgrense", "1").replace("9999", "13")
      .replace("IngenNøyaktighet", "MiddelsNøyaktigeOgTransformerteMålinger") + line("Hjelpelinje", "2");
    vi.stubGlobal("fetch", vi.fn(async (href: string) => {
      const { pathname, searchParams: params } = new URL(href);
      if (pathname.endsWith("/omrader")) return parcels([parcel]);
      if (pathname.endsWith("/punktsok")) return json({ metadata: { totaltAntallTreff: 2 }, adresser: [address, address] });
      if (params.get("resultType") === "hits") return wfs(pathname.endsWith("-bygningspunkt") ? "0" : "2");
      return wfs("unknown", lines);
    }));
    const area = await acquireParcels(center, signal);
    expect(area).toMatchObject({ buildings: 0, boundaries: 2, addresses: null });
    const { features } = await parcelData(area);
    expect(features[1].properties).toMatchObject({ accuracyCm: 13, method: "10" });
    expect(features[2].properties).not.toMatchObject({ accuracyCm: 9999 });
    lines = lines.replaceAll("6651411.19", "6654411.19");
    expect(await acquireParcels(center, signal)).toMatchObject({ boundaries: null });
  });

  it("stops on abort during optional requests and rejects unsupported CRS and oversized payloads", async () => {
    const controller = new AbortController();
    const get = vi.fn(async () => {
      controller.abort();
      return new Response(null, { status: 503 });
    }).mockResolvedValueOnce(parcels([parcel]));
    vi.stubGlobal("fetch", get);
    await expect(acquireParcels(center, controller.signal)).rejects.toMatchObject({ reason: "cancelled" });
    get.mockResolvedValueOnce(parcels([{ ...parcel, geometry: { ...parcel.geometry, crs: "EPSG:25833" } }]));
    await expect(acquireParcels(center, signal)).rejects.toMatchObject({ reason: "invalid" });
    get.mockResolvedValueOnce(new Response(new Uint8Array(3 * 1024 * 1024 + 1)));
    await expect(acquireParcels(center, signal)).rejects.toMatchObject({ reason: "large" });
  });

  it("checks the raw API cap before deduplication, reduces the radius once and reports unavailable layers", async () => {
    const radii: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (href: string) => {
      const url = new URL(href);
      if (!url.pathname.endsWith("/omrader")) return new Response(null, { status: 503 });
      radii.push(url.searchParams.get("radius")!);
      return parcels(radii.length === 1 ? Array(500).fill(parcel) : [parcel]);
    }));
    const area = await acquireParcels(center, signal);
    expect(radii).toEqual(["250", "125"]);
    expect(area).toMatchObject({ radius: 125, parcels: 1, addresses: null, boundaries: null, buildings: null });
    expect((await parcelData(area)).features).toHaveLength(1);
    vi.stubGlobal("fetch", vi.fn(async () => parcels(Array(500).fill(parcel))));
    await expect(acquireParcels(center, signal)).rejects.toMatchObject({ reason: "dense" });
  });

  it("never accepts a short WFS collection, mismatched address page or wrong CRS as complete", async () => {
    vi.stubGlobal("DOMParser", DOMParser);
    vi.stubGlobal("fetch", vi.fn(async (href: string) => {
      const url = new URL(href);
      if (url.pathname.endsWith("/omrader")) return parcels([parcel]);
      if (url.pathname.endsWith("/punktsok")) return json({ metadata: { totaltAntallTreff: 2 }, adresser: [address] });
      if (url.searchParams.get("resultType") === "hits") return wfs("2");
      return wfs("unknown", url.pathname.endsWith("-bygningspunkt") ? building : line("Eiendomsgrense", "1") + line("Hjelpelinje", "2").replace("::25833", "::4326"));
    }));
    expect(await acquireParcels(center, signal)).toMatchObject({ parcels: 1, addresses: null, boundaries: null, buildings: null });
    await expect(addressData(center, 250, signal)).rejects.toBeDefined();
  });

  it("refuses unusable geography and malformed, cancelled or interrupted acquisition", async () => {
    const get = vi.fn();
    vi.stubGlobal("fetch", get);
    await expect(acquireParcels([NaN, 60], signal)).rejects.toMatchObject({ reason: "outside" });
    await expect(acquireParcels(center, AbortSignal.abort())).rejects.toMatchObject({ reason: "cancelled" });
    expect(get).not.toHaveBeenCalled();
    get.mockResolvedValueOnce(parcels([]));
    await expect(acquireParcels(center, signal)).rejects.toMatchObject({ reason: "empty" });
    get.mockResolvedValueOnce(parcels([parcel, { ...parcel, geometry: { type: "Polygon", coordinates: [[[0, 0]]] } }]));
    await expect(acquireParcels(center, signal)).rejects.toMatchObject({ reason: "invalid" });
    get.mockResolvedValueOnce(new Response("{}", { status: 206 }));
    await expect(acquireParcels(center, signal)).rejects.toMatchObject({ reason: "network" });
  });

  it("queries only the tapped parcel, keeps updates and flags, and distinguishes no hit from service errors", async () => {
    const response = `GetFeatureInfo results:
Layer 'teig'
  Feature 123:
    objtype = 'Teig'
    teigid = '6800000001'
    kommunenummer = '0301'
    matrikkelnummertekst = '7/1,2'
    oppdateringsdato = '2025-01-02 10:15:00+01'
    noyaktighetsklasseteig = 'Rødt'
    arealmerknadtekst = 'Omtvistet'
    teigmedflerematrikkelenheter = 'true'
    tvist = 'false'`;
    const get = vi.fn().mockResolvedValueOnce(new Response(response))
      .mockResolvedValueOnce(new Response("GetFeatureInfo results:\n\n  Search returned no results.\n"))
      .mockResolvedValueOnce(xml("<ServiceException/>"));
    vi.stubGlobal("fetch", get);
    expect(await inspectParcel(center, signal)).toMatchObject({
      sourceId: "6800000001", municipality: "0301", number: "7/1,2", updated: "2025-01-02",
      quality: "Rødt", note: "Omtvistet", multiple: true, disputed: false,
    });
    expect(await inspectParcel(center, signal)).toBeNull();
    await expect(inspectParcel(center, signal)).rejects.toMatchObject({ reason: "invalid" });
    const params = new URL(get.mock.calls[0][0]).searchParams;
    expect(params.get("QUERY_LAYERS")).toBe("teig");
    expect(params.get("CRS")).toBe("EPSG:3857");
    expect(liveParcelTiles).toContain("eiendomsgrense,hjelpelinje,teig");
    expect(liveBuildingTiles).toContain("LAYERS=bygningsnummer");
    for (const url of [liveParcelTiles, liveBuildingTiles]) expect(url).toContain("{bbox-epsg-3857}");
  });
});
