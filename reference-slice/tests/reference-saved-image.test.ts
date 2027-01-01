import {describe,expect,it} from "vitest";
import {savedHeader,checkCanvasPNG} from "../apps/web/src/reference/saved-image.ts";
import {archiveWindow,editions} from "../apps/web/src/reference/archive.ts";
import {flights} from "../apps/web/src/reference/flight-catalogue.ts";
import {square,type Point} from "../apps/web/src/reference/area.ts";

const center:Point = [11.088859,59.998033];
const source = editions["wayback-2018"];
const photo = {
  version:2,kind:"wayback-2018",item:source.item,credit:source.credit,
  crs:"EPSG:3857",center,bounds:archiveWindow(center,18).bounds,side:768,
  archiveZoom:18,dates:["2011-08-12"],downloadedAt:"2027-01-01T12:00:00Z",
  medium:"aerial",source:"Example UC-G",accuracyMetres:3,sourceMetres:0.3,
  size:1234,sha256:"a".repeat(64),
};
describe("a single portable image",()=>{
  it("binds the archive item and native scale, checks dates and excludes extra fields",()=>{
    expect(savedHeader(photo)).toEqual(photo);
    for (const changes of [{center:[1,49]}, {kind:"wayback-2026"}, {side:1536}, {archiveZoom:17},
      {bounds:[10,50,12,70]}, {item:"a".repeat(32)}, {credit:"Different"}, {urls:["https://invalid.invalid"]},
      {dates:["2019-01-01"]}, {dates:["2011-02-29"]}, {dates:["2012-01-01","2010-01-01"]},
      {dates:["2011-01-01","2012-01-01"]}, {dates:["0000-01-01"]},
      {size:4*1024*1024}, {downloadedAt:"2010-01-01T00:00:00Z"}]) {
      expect(()=>savedHeader({...photo,...changes})).toThrow();
    }
  });
  it("binds historic maps to their original grids, year and kind of sheet",()=>{
    const map={
      version:2,kind:"n5",item:"n5raster_foerstegang",credit:"© Kartverket",crs:"EPSG:3857",
      center,bounds:square(center,768).bounds,side:1536,dates:["1975"],sheet:"BP044-5-2",
      downloadedAt:photo.downloadedAt,size:4123456,sha256:photo.sha256,
    };
    expect(savedHeader(map)).toEqual(map);
    expect(savedHeader({...map,dates:[],sheet:undefined}).dates).toHaveLength(0);
    const early={...map,kind:"m711",item:"georefererte",bounds:square(center,4096).bounds,
      side:1024,dates:["1953"],sheet:"M711 #15838"};
    expect(savedHeader(early)).toEqual(early);
    for (const changes of [{medium:"aerial"},{side:1024},{dates:["1975","1977"]},{sheet:"M711 #123"},
      {dates:["1975-05-01"]},{bounds:early.bounds},{credit:"another"},{size:11*1024*1024}])
      expect(()=>savedHeader({...map,...changes})).toThrow();
    for (const changes of [{dates:[]},{dates:["1951"]},{dates:["2028"]},{sheet:"M711 #0"},
      {sheet:undefined},{side:768},{item:map.item},{sheet:"M711 #9999999999999999"}])
      expect(()=>savedHeader({...early,...changes})).toThrow();
  });
  it("keeps the whole municipal flight series and its grid",()=>{
    const project=flights["lillestrom-hans"];
    const local = { ...photo,kind:"lillestrom-hans",item:project.item,credit:project.credit,
      side:400,bounds:square(center,120).bounds,dates:project.dates,archiveZoom:undefined,
      source:undefined,accuracyMetres:undefined,sourceMetres:"sourceMetres" in project ? project.sourceMetres : undefined };
    expect(savedHeader(local).dates).toHaveLength(4);
    expect(()=>savedHeader({...local,dates:local.dates.slice(0,1)})).toThrow();
    expect(()=>savedHeader({...local,side:640})).toThrow();
    expect(()=>savedHeader({...local,downloadedAt:"2023-08-15T15:00:00Z"})).toThrow();
    const away:Point=[10.32,63.35];
    expect(()=>savedHeader({...local,center:away,bounds:square(away,120).bounds})).toThrow();
  });
  it("checks the canvas envelope before any native bitmap decode",()=>{
    // Deliberately only the structure. The browser tests decode real PNGs.
    const bytes = new Uint8Array(58), view = new DataView(bytes.buffer);
    bytes.set([137,80,78,71,13,10,26,10]);
    const chunk = (at:number,tag:string,size:number)=>{
      view.setUint32(at,size);bytes.set(new TextEncoder().encode(tag),at+4);
    };
    chunk(8,"IHDR",13);
    view.setUint32(16,768);view.setUint32(20,768);bytes[24]=8;bytes[25]=6;
    chunk(33,"IDAT",1);chunk(46,"IEND",0);
    expect(()=>checkCanvasPNG(bytes,768)).not.toThrow();
    // WebKit canvas PNGs carry a four-channel sBIT chunk before IDAT.
    const bits = [0,0,0,4,115,66,73,84,8,8,8,8,0,0,0,0];
    const insert = (chunk:number[],at=33) => new Uint8Array([...bytes.subarray(0,at),...chunk,...bytes.subarray(at)]);
    expect(()=>checkCanvasPNG(insert(bits),768)).not.toThrow();
    expect(()=>checkCanvasPNG(insert([...bits,...bits]),768)).toThrow();
    expect(()=>checkCanvasPNG(insert(bits,46),768)).toThrow();
    expect(()=>checkCanvasPNG(insert(bits.with(8,9)),768)).toThrow();
    expect(()=>checkCanvasPNG(insert(bits.with(9,0)),768)).toThrow();
    expect(()=>checkCanvasPNG(bytes,640)).toThrow();
    expect(()=>checkCanvasPNG(bytes.subarray(0,55),768)).toThrow();
    expect(()=>checkCanvasPNG(new Uint8Array([...bytes,0]),768)).toThrow();
    chunk(33,"acTL",1);
    expect(()=>checkCanvasPNG(bytes,768)).toThrow();
  });
});
