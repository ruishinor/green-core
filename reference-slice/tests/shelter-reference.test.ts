import {describe,expect,it} from "vitest";
import {parseShelterReference,qualifiedShelterReference} from "../apps/web/src/shelter-reference.ts";
const synthetic={source:"synthetic-test",sourceDate:"2026-12-02",sha256:"a".repeat(64),rows:[{id:"synthetic-1",lon:11,lat:60,places:null},{id:"synthetic-2",lon:11.1,lat:60.1,places:0}]};
describe("independent shelter reference",()=>{
  it("starts without a qualified production snapshot and keeps unknown capacity distinct",()=>{
    expect(qualifiedShelterReference).toBeNull();
    expect(()=>parseShelterReference(synthetic)).toThrow();
    expect(parseShelterReference(synthetic,true).rows.map(row=>row.places)).toEqual([null,0]);
  });
  it("refuses malformed or duplicate identities, positions, dates and capacities",()=>{
    for(const bad of [{...synthetic,sourceDate:"2026-02-30"},{...synthetic,sha256:"bad"},{...synthetic,rows:[]},{...synthetic,rows:[synthetic.rows[0],synthetic.rows[0]]},{...synthetic,rows:[{...synthetic.rows[0],lat:91}]},{...synthetic,rows:[{...synthetic.rows[0],places:-1}]}]) expect(()=>parseShelterReference(bad,true)).toThrow();
  });
});
