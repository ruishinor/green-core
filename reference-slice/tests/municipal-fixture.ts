import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

// A deliberately tiny, synthetic package. No captured addresses, parcels,
// municipal archives, service requests or native GDAL dependency in CI.
export function fixture(includeCadastral = false, municipality = "5001") {
  const stamp = "2026-01-15T00:00:00Z", extracted = stamp.slice(0,10);
  const core = { updated:"2025-05-05", extracted, uuid:"11111111-0000-0000-0000-123456789abc" };
  const center = [10.32,63.35], bounds = [10.31,63.345,10.33,63.355];
  const ring = [[10.319,63.349],[10.321,63.349],[10.321,63.351],[10.319,63.351],[10.319,63.349]];
  const feature = (type: string, coordinates: unknown, properties: Record<string, unknown>) => ({
    type:"Feature", geometry:{type, coordinates}, properties:{...core,...properties},
  });
  const data = { type:"FeatureCollection", bbox:bounds, features:[
    feature("MultiPolygon", [[ring]], {kind:"parcel",sourceId:"9999",municipality,number:"99/9",multiple:true,disputed:false,quality:"Gult"}),
    feature("MultiLineString", [ring.slice(0,3)], {kind:"boundary",sourceId:"2",disputed:true,accuracyCm:40,method:"10"}),
    feature("LineString", ring.slice(3), {kind:"helper",sourceId:"3",disputed:false,helperType:"Vannkant"}),
    feature("Point", center, {kind:"address",sourceId:"4",house:"19B",street:"Prøveveien"}),
    feature("Point", center, {kind:"building",sourceId:"5",number:"888888",buildingType:"111",positionVerified:false,status:"RA"}),
    feature("LineString", ring.slice(1,3), {kind:"road",sourceId:"6_4",roadType:"gagate",street:"Prøvetorget"}),
    ...(includeCadastral ? [feature("Point", [10.3205,63.35025], {
      kind:"cadastralAddress",sourceId:"7",label:"99/9-2",positionVerified:false,
    })] : []),
  ] };
  function source(dataset: string, catalogId: string, road = false) {
    const epsg = road ? 5973 : 25832, group = road ? "Samferdsel" : "Basisdata", format = road ? "GML" : "FGDB";
    const filename = [group,municipality,"Test",epsg,dataset,format].join("_") + ".zip";
    return {name:"Test", filename, size:1234, sha256:"1".repeat(64), epsg, catalogId, published:stamp, downloaded:stamp,
      url:"https://nedlasting.geonorge.no/geonorge/" + [group,dataset,format,filename].join("/"),
      ...(road ? {collectionDates:[extracted]} : {extractionDates:[extracted]})};
  }
  const header = { version:1, kind:"parcel", format:"geojson-gzip", filename:"parcels.geojson.gz", municipality,
    center,bounds,counts:{ parcel:1,building:1,address:1,road:1,boundary:1,helper:1,
      ...(includeCadastral && {cadastralAddress:1}) },
    credit:"Test",licence:"Test",gdal:"test",unavailable:[],sources:{
      parcels:source("MatrikkelenEiendomskartTeig","74340c24-1c8a-4454-b813-bfe498e80f16"),
      addresses:source("MatrikkelenAdresse","f7df7a18-b30f-4745-bd64-d0863812350c"),
      buildings:source("MatrikkelenBygning","24d7e9d1-87f6-45a0-b38e-3447f8d7f9a1"),
      roads:source("NVDB-VegnettPluss","97e6a869-8dd4-4379-bf39-f7d7dbf94863",true),
    }};
  function pack(override: Record<string, unknown> = {}) {
    const raw = Buffer.from(JSON.stringify(data));
    const body = gzipSync(raw);
    const line = JSON.stringify({...header, sha256:createHash("sha256").update(body).digest("hex"),
      size:body.length, uncompressedSize:raw.length, ...override});
    return Buffer.concat([Buffer.from(line+"\n"), createHash("sha256").update(line).digest(), body]);
  }
  return {header, data, pack};
}
