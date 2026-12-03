import {describe,expect,it} from "vitest";
import {parseShelterReference,qualifiedShelterReference} from "../apps/web/src/shelter-reference.ts";
const synthetic={source:"synthetic-test",sourceDate:"2026-12-02",sha256:"a".repeat(64),rows:[{id:"synthetic-1",lon:11,lat:60,places:null},{id:"synthetic-2",lon:11.1,lat:60.1,places:0}]};
describe("independent shelter reference",()=>{
  it("reads the dated DSB download and keeps unknown capacity distinct",()=>{
    expect(qualifiedShelterReference).toMatchObject({ source: "dsb-public-shelters-geonorge", sourceDate: "2026-12-03" });
    expect(qualifiedShelterReference.rows).toHaveLength(555);
    expect(qualifiedShelterReference.rows.find(row => row.roomNumber === "776")).toMatchObject({ places: 400, address: expect.stringContaining("Borre Idrettspark") });
    expect(()=>parseShelterReference(synthetic)).toThrow();
    expect(parseShelterReference(synthetic,true).rows.map(row=>row.places)).toEqual([null,0]);
  });
  it("refuses malformed address and duplicate room numbers in DSB snapshots", () => {
    const row = qualifiedShelterReference.rows[0];
    for (const rows of [[{ ...row, address: "" }], [row, { ...row, id: "other" }]]) {
      expect(() => parseShelterReference({ ...qualifiedShelterReference, rows })).toThrow();
    }
  });
  it("refuses malformed or duplicate identities, positions, dates and capacities",()=>{
    for(const bad of [{...synthetic,sourceDate:"2026-02-30"},{...synthetic,sha256:"bad"},{...synthetic,rows:[]},{...synthetic,rows:[synthetic.rows[0],synthetic.rows[0]]},{...synthetic,rows:[{...synthetic.rows[0],lat:91}]},{...synthetic,rows:[{...synthetic.rows[0],places:-1}]}]) expect(()=>parseShelterReference(bad,true)).toThrow();
  });
});
