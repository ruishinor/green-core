import { AreaError, square, type ImageArea, type LandscapeKind, type Point } from "./area.ts";
import { checkImage, requestBlob } from "./request.ts";

const catalogue = "https://kartkatalog.geonorge.no/no/metadata/";
const polar = "https://geodata.npolar.no/arcgis/rest/services/Basisdata/NP_Satellitt_JanMayen_WMTS_25829/MapServer";
const mainland = "https://wms.geonorge.no/skwms1/wms.sentinel2";

export const landscapeWidth = 10240;
export const landscapes = {
  "sentinel-2018": { dates:["2018-06-30","2018-07-31"], url:catalogue+"e6f6bd82-7303-47c5-8f2a-bc8212cfa9cd" },
  "sentinel-2025": { dates:["2025-06-01","2025-08-31"], url:catalogue+"a4b61196-c2a3-4b19-834a-07aef20377f2" },
  "jan-mayen-2019": { dates:["2019-08-02"], url:polar },
};
export const isLandscape = (kind:string): kind is LandscapeKind => Object.hasOwn(landscapes,kind);

// The advertised WMS rectangle includes empty northern islands. Offer
// mainland composites separately from the polar institute's single scene.
export function landscapeChoices([lon,lat]:Point): LandscapeKind[] {
  if (lon >= 3 && lon <= 33 && lat >= 57 && lat <= 72) return ["sentinel-2025","sentinel-2018"];
  if (lon >= -9.3 && lon <= -7.7 && lat >= 70.7 && lat <= 71.3) return ["jan-mayen-2019"];
  return [];
}

export async function acquireLandscape(kind: LandscapeKind, center: Point, signal: AbortSignal): Promise<ImageArea> {
  if (!landscapeChoices(center).includes(kind)) throw new AreaError("outside");
  const size = 1024, { bounds,bbox } = square(center,landscapeWidth);
  const jan = kind === "jan-mayen-2019";
  const project = landscapes[kind];
  const url = jan ? polar+"/export?"+new URLSearchParams({
    f:"image", format:"png32", transparent:"true", bbox, bboxSR:"3857", imageSR:"3857", size:"1024,1024",
  }) : mainland+"?"+new URLSearchParams({
    SERVICE:"WMS", REQUEST:"GetMap", VERSION:"1.3.0", CRS:"EPSG:3857", LAYERS:project.dates[0].slice(0,4),
    STYLES:"", WIDTH:String(size), HEIGHT:String(size), BBOX:bbox, FORMAT:"image/png", TRANSPARENT:"TRUE",
  });
  const image = await checkImage(await requestBlob(url,signal,6*1024*1024),size,size);
  if (signal.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "network" : "cancelled");
  return {
    kind, center, bounds, medium:"satellite", width:size, height:size, pixelMetres:landscapeWidth/size,
    dates:project.dates, sourceMetres:jan ? undefined : 10, ...image,
  };
}
