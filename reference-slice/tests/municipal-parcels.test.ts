import { describe, expect, test } from "vitest";
import { municipalFile } from "../apps/web/src/reference/municipal.ts";
import { fixture } from "./municipal-fixture.ts";

const read = (file: Uint8Array, signal = new AbortController().signal) =>
  municipalFile(new Blob([Uint8Array.from(file)]), signal);

describe("local parcel map files", () => {
  test("administrative codes on boundaries and guides retain their different source roles", async () => {
    const sample = fixture();
    Object.assign(sample.data.features[1].properties, {administrative:"Kommunegrense"});
    Object.assign(sample.data.features[2].properties, {administrative:"Fylkesgrense"});
    const {data} = await read(sample.pack());
    expect(data.features[1].properties).toMatchObject({kind:"boundary",administrative:"Kommunegrense",disputed:true});
    expect(data.features[2].properties).toMatchObject({kind:"helper",helperType:"Vannkant",administrative:"Fylkesgrense"});
    Object.assign(sample.data.features[1].properties, {administrative:"unsupported"});
    await expect(read(sample.pack())).rejects.toMatchObject({reason:"file"});
  });

  test("keeps the original bytes and the line quality, dates, addresses and building status", async () => {
    const file = fixture().pack();
    const {area, data, streets} = await read(file);
    expect(Buffer.from(await area.blob.arrayBuffer()).equals(file)).toBe(true);
    expect(area).toMatchObject({kind:"parcels",radius:null,parcels:1,boundaries:2,addresses:1,buildings:1,
      municipal:{number:"5001",addresses:["2026-01-15"]}});
    expect(data.features.map(f => f.properties?.kind)).toEqual(["parcel","boundary","helper","address","building"]);
    expect(data.features[1].properties).toMatchObject({accuracyCm:40,disputed:true,method:"10"});
    expect(data.features[3].properties).toMatchObject({street:"Prøveveien",house:"19B"});
    expect(data.features[4].properties).toMatchObject({number:"888888",positionVerified:false,status:"RA"});
    expect(streets.data.features[0].properties).toEqual({kind:"road",class:"pedestrian",name:"Prøvetorget"});
  });
  test("refuses partial, padded, damaged, mislabelled and oversized input", async () => {
    const {pack} = fixture();
    const valid = pack();
    const metadata = Buffer.from(valid);
    metadata[metadata.indexOf("2026-01-15")+9] = "6".charCodeAt(0);
    for (const bytes of [metadata, valid.subarray(0,-1), Buffer.concat([valid,Buffer.from("x")]), Buffer.alloc(25000),
      pack({sha256:"f".repeat(64)}),pack({kind:"imagery"}),pack({version:2}),pack({uncompressedSize:10}),
      pack({uncompressedSize:19*1024*1024}),pack({bounds:[0,0,30,80]}),pack({center:[10.3201,63.35]})])
      await expect(read(bytes)).rejects.toMatchObject({reason:"file"});
  });
  test("a complete interior clip can have guides or no lines, but must have a parcel",async()=>{
    const sample = fixture();
    sample.data.features.splice(1,1);
    sample.header.counts.boundary=0;
    const {data}=await read(sample.pack());
    expect(data.features[1].properties).toMatchObject({kind:"helper"});
    sample.data.features.splice(1,1);
    sample.header.counts.helper=0;
    expect((await read(sample.pack())).area).toMatchObject({boundaries:0,parcels:1});
    sample.data.features.splice(0,1);
    sample.header.counts.parcel=0;
    await expect(read(sample.pack())).rejects.toMatchObject({reason:"file"});
  });
  test.each([
    ["wrong source", ({header}) => { header.sources.parcels.url = "https://example.invalid/"; }],
    ["missing boundary", ({data}) => { data.features.splice(1,1); }],
    ["false count", ({header}) => { header.counts.building++; }],
    ["duplicate ID", ({data,header}) => { data.features.push(data.features[0]); header.counts.parcel++; }],
    ["wrong source date", ({data}) => { data.features[3].properties.extracted = "2025-01-02"; }],
    ["open polygon", ({data}) => { data.features[0].geometry.coordinates = [[[[10.319,63.349],[10.32,63.35],[10.32,63.351],[10.319,63.351]]]]; }],
    ["point outside", ({data}) => { data.features[3].geometry.coordinates = [10.5,63.35]; }],
    ["wrong geometry", ({data}) => { data.features[1].geometry.type = "Polygon"; }],
    ["other municipality", ({data}) => { Object.assign(data.features[0].properties,{ municipality:"3205" }); }],
  ] as [string,(f: ReturnType<typeof fixture>) => void][])("rejects %s even when the payload digest matches", async (_,change) => {
    const f = fixture();
    change(f);
    await expect(read(f.pack())).rejects.toMatchObject({reason:"file"});
  });
  test("honours cancellation", async () => {
    await expect(read(fixture().pack(),AbortSignal.abort())).rejects.toMatchObject({reason:"cancelled"});
  });
});
