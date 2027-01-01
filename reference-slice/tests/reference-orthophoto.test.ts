import { describe, expect, it } from "vitest";
import { checkStaticWebP, photoFile, photoHeader } from "../apps/web/src/reference/orthophoto.ts";
import { header, photoPack, pixels } from "./orthophoto-fixture.ts";
import { square, type Point } from "../apps/web/src/reference/area.ts";
import catalog from "../apps/web/src/reference-data/kvithamar.json";

describe("bounded orthophoto files", () => {
  it("distinguishes the flight, catalogue record and conversion dates and accepts a year alone", () => {
    expect(photoHeader(header)).toEqual(header);
    expect(photoHeader({...header, captured:"1910", metadataDate:null})).toMatchObject({captured:"1910"});
    expect(photoHeader({...header, captured:"2008–2012", metadataDate:null})).toMatchObject({captured:"2008–2012"});
    const current = catalog.sources["2024"], item = current.item;
    const center = catalog.center as Point;
    const provenance = { type:"oam", item, catalog:"https://api.openaerialmap.org/meta/"+item,
      uri:"https://oin-hotosm-temp.s3.us-east-1.amazonaws.com/"+current.path };
    const known = {...header, provenance, captured:current.captured, metadataDate:current.uploaded, sourceMetres:current.gsd,
      credit:current.provider+" / OpenAerialMap · CC-BY 4.0", center, bounds:square(center,catalog.metres).bounds};
    expect(photoHeader(known).provenance).toEqual(provenance);
    expect(() => photoHeader({...known, captured:"2025-09-26"})).toThrow();
    expect(() => photoHeader({...known, provenance:{...provenance, catalog:provenance.catalog+"0"}})).toThrow();
    expect(() => photoHeader({...known, provenance:{...provenance, uri:provenance.uri.replace(current.path, catalog.sources["2025"].path)}})).toThrow();
  });

  it("rejects incorrect extents, substituted provenance, invalid dates, paths and excessive resources", () => {
    for (const values of [
      {width:4096}, {crs:"EPSG:4326"}, {center:[10.321,63.35]}, {bounds:header.bounds.map(n=>n+0.01)},
      {captured:"2003-02-29"}, {captured:"0000"}, {captured:"2026-12-01"}, {metadataDate:"2030-05-05"},
      {captured:"0000-01-01"}, {captured:"2025–2024"}, {captured:"1910–1910"}, {captured:"2008–2027"},
      {provenance:{type:"local", filename:"private.tif"}}, {credit:"\n<image>"}, {credit:"a\nb"},
      {sourceMetres:-0.1}, {size:16*1024*1024+1}, {groundMetres:0}, {version:2}, {kind:"parcels"},
    ]) expect(() => photoHeader({...header, ...values})).toThrow();
  });

  it("checks coded size and rejects animation, extra chunks and truncation before decoding", () => {
    checkStaticWebP(pixels);
    for (const [offset, value] of [[0,"TIFF"],[8,"XXXX"],[12,"ANIM"],[23,"ZZZ"],[26,"0000"]] as const) {
      const copy = Buffer.from(pixels);
      copy.write(value,offset);
      expect(() => checkStaticWebP(copy)).toThrow();
    }
    expect(() => checkStaticWebP(pixels.subarray(0,-2))).toThrow();
    const extended = Buffer.concat([pixels,Buffer.from("EXIFxxxx")]);
    extended.writeUInt32LE(extended.length-8,4);
    expect(() => checkStaticWebP(extended)).toThrow();
  });

  it("rejects cancellation, wrong digest and short reads before a browser decoder is needed", async () => {
    const signal = new AbortController().signal;
    const pack = photoPack();
    await expect(photoFile(new Blob([pack]), AbortSignal.abort())).rejects.toMatchObject({ reason:"cancelled" });
    const changed = Buffer.from(pack);
    changed[changed.indexOf("2004-02-29")+9] = "8".charCodeAt(0);
    for (const buffer of [changed,pack.subarray(0,-1),photoPack({sha256:"2".repeat(64)}),Buffer.from("x".repeat(17000))])
      await expect(photoFile(new Blob([buffer]), signal)).rejects.toMatchObject({ reason:"file" });
  });
});
