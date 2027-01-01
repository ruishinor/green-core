import { expect, test } from "vitest";
import type {FeatureCollection} from "geojson";
import { areaSearch } from "../apps/web/src/reference/area-search.ts";
import { municipalFile } from "../apps/web/src/reference/municipal.ts";
import { fixture } from "./municipal-fixture.ts";

test("separate address forms, verified counts and opt-in building IDs survive local import", async () => {
  const read = (buffer:Uint8Array) => municipalFile(new Blob([Uint8Array.from(buffer)]),new AbortController().signal);
  const sample = fixture(true);
  const {data,area} = await read(sample.pack());
  expect(area).toMatchObject({addresses:2,cadastralAddresses:1});
  const search = areaSearch(data,false)!;
  expect(search("99/9-2")).toMatchObject([{kind:"cadastralAddress",sourceId:"7",lon:10.3205,lat:63.35025,positionVerified:false}]);
  expect(search("M 99/9-2")).toEqual(search("99/9-2"));
  expect(search("99/9")).toHaveLength(0);
  expect(search("pro 19 b")).toMatchObject([{kind:"address",sourceId:"4",title:"Prøveveien 19B"}]);
  expect(search("888888")).toHaveLength(0);
  expect(areaSearch(data,true)!("888888")).toMatchObject([{kind:"building",sourceId:"5",positionVerified:false}]);
  await expect(read(sample.pack({counts:fixture().header.counts}))).rejects.toMatchObject({reason:"file"});
  const invalid = fixture(true);
  Object.assign(invalid.data.features.at(-1)!.properties,{label:"Testveg 12"});
  await expect(read(invalid.pack())).rejects.toMatchObject({reason:"file"});
});

test("import and search retain confirmed, unconfirmed and legacy street positions", async () => {
  for (const flag of [undefined,false,true,"false"]) {
    const sample = fixture();
    if (flag !== undefined) Object.assign(sample.data.features[3].properties,{positionVerified:flag});
    const read = municipalFile(new Blob([Uint8Array.from(sample.pack())]),new AbortController().signal);
    if (typeof flag === "string") {
      await expect(read).rejects.toMatchObject({reason:"file"});
      continue;
    }
    const {data} = await read;
    const found = areaSearch(data,false)!("pro 19 b");
    expect(found).toHaveLength(1);
    expect(found[0].positionVerified).toBe(flag);
  }
});

test("local search keeps numeric endings exact and returns bounded results without changing feature order", () => {
  const houses = ["190","19C","19B","19",...Array.from({length:18},(_,i)=>String(i+1))];
  const data: FeatureCollection = {type:"FeatureCollection",features:houses.map(house => ({
    type:"Feature",geometry:{type:"Point",coordinates:[10,60]},properties:{kind:"address",street:"Åsvegen",house},
  }))};
  const search = areaSearch(data,false)!;
  expect(search("Åsvegen 19").map(e=>e.title)).toEqual(["Åsvegen 19","Åsvegen 19B","Åsvegen 19C"]);
  expect(search("Asveg 19c").map(e=>e.title)).toEqual(["Åsvegen 19C"]);
  expect(search("ås")).toHaveLength(10);
  expect(search(" ")).toHaveLength(0);
  expect(data.features.map(f=>f.properties?.house)).toEqual(houses);
  expect(areaSearch(undefined,false)).toBeUndefined();
});

test("numbered streets and Sámi names remain searchable with a plain keyboard", () => {
  const addresses = [["Vei 605","11"],["Vei 605","110"],["Vei 605","11B"],["Vei 6050","11"],
    ["Vei 11","605"],["Sávkadasmáđii","7"]];
  const data: FeatureCollection = {type:"FeatureCollection",features:addresses.map(([street,house])=>({
    type:"Feature",geometry:{type:"Point",coordinates:[15.63,78.22]},properties:{kind:"address",street,house},
  }))};
  const lookup = areaSearch(data,false)!;
  const titles = (q:string) => lookup(q).map(entry => entry.title);
  expect(titles("Vei 605 11")).toEqual(["Vei 605 11","Vei 605 11B"]);
  expect(titles("Vei 605 11 b")).toEqual(["Vei 605 11B"]);
  expect(titles("Vei 605")).toContain("Vei 605 110");
  expect(titles("Vei 605")).not.toContain("Vei 6050 11");
  expect(titles("Savkadasmadii 7")).toEqual(["Sávkadasmáđii 7"]);
});
