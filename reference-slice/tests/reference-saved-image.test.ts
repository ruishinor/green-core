import "fake-indexeddb/auto";
import {afterEach,describe,expect,it,vi} from "vitest";
import {savedImageFile,savedHeader,checkCanvasPNG} from "../apps/web/src/reference/saved-image.ts";
import {photoFile} from "../apps/web/src/reference/orthophoto.ts";
import {saveArea,listAreas,openArea,removeArea} from "../apps/web/src/reference/store.ts";
import * as requests from "../apps/web/src/reference/request.ts";
import {areaDates,imageLabel} from "../apps/web/src/reference/presentation.ts";
import {acquireArchive,captureAt,archiveWindow,editions} from "../apps/web/src/reference/archive.ts";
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
function canvasEnvelope() {
  // Deliberately only the structure. The browser tests decode real PNGs.
  const bytes = new Uint8Array(58), view = new DataView(bytes.buffer);
  bytes.set([137,80,78,71,13,10,26,10]);
  const chunk = (at:number,tag:string,size:number)=>{
    view.setUint32(at,size);bytes.set(new TextEncoder().encode(tag),at+4);
  };
  chunk(8,"IHDR",13);
  view.setUint32(16,768);view.setUint32(20,768);bytes[24]=8;bytes[25]=6;
  chunk(33,"IDAT",1);chunk(46,"IEND",0);
  return {bytes,chunk};
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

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
  it("retains mixed capture dates from the live lookup through a download and a verified file round trip",async () => {
    // Stand in for the provider and native canvas. Exercise the archive logic,
    // device storage, both file digests and the real header reader and writer.
    const kind = "wayback-2018", signal = new AbortController().signal;
    vi.stubGlobal("fetch",() => { throw new Error("Unexpected request"); });
    const metadata = new Blob([JSON.stringify({features:[
      {attributes:{SRC_DATE2:Date.parse("2011-08-12"),SRC_DESC:"UC-G"}},
      {attributes:{SRC_DESC:"UC-G"}},
    ]})]);
    const tile = new Blob([new Uint8Array([255,216,255])],{type:"image/jpeg"});
    const image = new Blob([canvasEnvelope().bytes],{type:"image/png"});
    vi.spyOn(requests,"requestBlob").mockImplementation(async (_,__,___,source) => source === "archive" ? tile : metadata);
    vi.spyOn(requests,"canvasBlob").mockResolvedValue(image);
    vi.spyOn(requests,"checkImage").mockImplementation(async blob => ({blob,gaps:false}));
    vi.stubGlobal("createImageBitmap",async () => ({width:256,height:256,close(){}}));
    const pixels = new Uint8ClampedArray(768*768*4);
    for (let i=0;i<pixels.length;i+=8) pixels[i]=255;
    const ctx = {drawImage(){},getImageData:() => ({data:pixels})};
    vi.stubGlobal("document",{createElement:() => ({getContext:() => ctx})});

    const live = await captureAt(kind,center,17,signal);
    expect(imageLabel(kind,live.dates,"en",live.medium,live.partialDates)).toBe("Aerial · 2011-08-12 / date unknown");
    const area = await acquireArchive(kind,center,signal,18);
    const expected = {dates:["2011-08-12"],partialDates:true};
    expect(area).toMatchObject(expected);
    const saved = await saveArea({area},"Synthetic",signal);
    try {
      const [row] = await listAreas();
      expect(row).toMatchObject(expected);
      if ("damaged" in row) throw new Error("Unexpected damaged entry");
      expect(areaDates(row.kind,row.dates,"nb",row.partialDates)).toBe("12.08.2011 / ukjent dato");
      const opened = await openArea(row.id);
      expect(opened.area).toMatchObject(expected);
      const file = await savedImageFile(opened);
      const restored = await photoFile(file,signal);
      expect(restored).toMatchObject({...expected,medium:"aerial",archiveZoom:18});
      expect(restored.sourceMetres).toBeUndefined();
      expect(restored.accuracyMetres).toBeUndefined();
    } finally { await removeArea(saved.manifest.id); }
  });
  it("accepts older headers as recorded and rejects inconsistent partial dates",()=>{
    const overlap = {...photo,sourceMetres:undefined,accuracyMetres:undefined,partialDates:true};
    expect(savedHeader(overlap)).toEqual(overlap);
    expect(savedHeader({...photo,dates:[]})).toMatchObject({dates:[]});
    expect(savedHeader(photo)).not.toHaveProperty("partialDates");
    for (const changes of [{partialDates:false},{partialDates:"true"},{dates:[]},{sourceMetres:1},{accuracyMetres:2}])
      expect(()=>savedHeader({...overlap,...changes})).toThrow();
  });
  it("never fills missing capture dates or sources when sharing an older saved area",async () => {
    vi.spyOn(requests,"checkImage").mockImplementation(async blob => ({blob,gaps:false}));
    const signal = new AbortController().signal;
    const {bounds,size,pixelMetres} = archiveWindow(center);
    const saved = await saveArea({area:{
      kind:"wayback-2018",center,bounds,width:size,height:size,pixelMetres,gaps:false,
      dates:[],blob:new Blob([canvasEnvelope().bytes],{type:"image/png"}),
    }},"Legacy",signal);
    try {
      const file = await savedImageFile(await openArea(saved.manifest.id));
      const header = JSON.parse((await file.text()).split("\n",1)[0]);
      for (const key of ["source","medium","partialDates"]) expect(header).not.toHaveProperty(key);
      const restored = await photoFile(file,signal);
      expect(restored.source).toBeUndefined();
      expect(imageLabel(restored.kind,restored.dates,"en",restored.medium,restored.partialDates)).toBe("Image · date unknown");
    } finally { await removeArea(saved.manifest.id); }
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
    for (const changes of [{partialDates:true},{medium:"aerial"},{side:1024},{dates:["1975","1977"]},{sheet:"M711 #123"},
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
    expect(()=>savedHeader({...local,partialDates:true})).toThrow();
    expect(()=>savedHeader({...local,dates:local.dates.slice(0,1)})).toThrow();
    expect(()=>savedHeader({...local,side:640})).toThrow();
    expect(()=>savedHeader({...local,downloadedAt:"2023-08-15T15:00:00Z"})).toThrow();
    const away:Point=[10.32,63.35];
    expect(()=>savedHeader({...local,center:away,bounds:square(away,120).bounds})).toThrow();
  });
  it("checks the canvas envelope before any native bitmap decode",()=>{
    const {bytes,chunk} = canvasEnvelope();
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
