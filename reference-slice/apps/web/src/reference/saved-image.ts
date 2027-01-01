import { z } from "zod";
import { archiveKinds, AreaError, eligibleCenter, square, type ImageArea } from "./area.ts";
import { archiveQuality, archiveWindow, editions, isArchive } from "./archive.ts";
import { flightChoices, flightKinds, flights, isFlight, type Flight } from "./flight-catalogue.ts";
import { hasCentreDetail } from "./projected-grid.ts";
import { checkImage } from "./request.ts";
import type { OpenArea } from "./store.ts";

const sampling = z.number().positive().max(10000).optional();
const id = z.string().regex(/^[a-f0-9]{32}$/);
const schema = z.strictObject({
  version:z.literal(2), kind:z.enum([...archiveKinds,...flightKinds]), item:id, credit:z.string().max(512),
  crs:z.literal("EPSG:3857"), center:z.tuple([z.number(),z.number()]),
  bounds:z.tuple([z.number(),z.number(),z.number(),z.number()]),
  side:z.int().min(400).max(768), archiveZoom:z.union([z.literal(17),z.literal(18)]).optional(),
  dates:z.array(z.string().max(10)).max(30), downloadedAt:z.iso.datetime(),
  source:z.string().max(5000).regex(/^[^<>\p{C}]+$/u).optional(), medium:z.enum(["satellite","aerial"]).optional(),
  sourceMetres:sampling, accuracyMetres:sampling,
  size:z.int().positive().max(3*1024*1024), sha256:z.string().regex(/^[a-f0-9]{64}$/),
});
type Header = z.infer<typeof schema>;
function check(value:unknown): asserts value { if (!value) throw new AreaError("file"); }

// This is a single existing image in its original grid. No tile URLs,
// account, overlay, scene markup or workspace data travels with it.
export function savedHeader(raw:unknown) {
  const h = schema.parse(raw);
  const { kind, center, dates } = h;
  let bounds;
  if (isArchive(kind)) {
    const entry = editions[kind];
    check(h.archiveZoom && entry.item === h.item && entry.credit === h.credit);
    check(eligibleCenter(center));
    const window = archiveWindow(center,h.archiveZoom);
    bounds = window.bounds;
    check(h.side === window.size && entry.date <= h.downloadedAt.slice(0,10));
    check(dates.every((day,i)=>z.iso.date().safeParse(day).success && day>="1970-01-01" &&
      day<=entry.date && (!i || dates[i-1]<day)));
    check(dates.length<=1 || (!h.sourceMetres && !h.accuracyMetres));
  } else {
    const project:Flight = flights[kind];
    check(flightChoices(center).includes(kind) && project.item === h.item && project.credit === h.credit);
    check(h.archiveZoom === undefined && h.medium === "aerial" && !h.source && !h.accuracyMetres &&
      h.sourceMetres === project.sourceMetres && h.side === (project.width === 120 ? 400 : 640));
    check(project.dates.length === dates.length && dates.every((day,i)=>day === project.dates[i] && day<=h.downloadedAt.slice(0,10)));
    bounds = square(center,project.width).bounds;
  }
  check(bounds.every((v,i)=>Math.abs(v-h.bounds[i])<1e-8));
  return h;
}

// The two readers handle only the app's bounded, static canvas encodings.
// Bound the decoder input dimensions before decoding, reject animations,
// unexpected chunks, trailing data and compressed text or profiles.
export function checkCanvasPNG(bytes:Uint8Array,side:number) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  check(bytes.length >= 57 && view.getUint32(0)===0x89504e47 && view.getUint32(4)===0x0d0a1a0a);
  check(view.getUint32(8)===13 && view.getUint32(16)===side && view.getUint32(20)===side &&
    bytes[24]===8 && (bytes[25]===2 || bytes[25]===6) && !bytes[26] && !bytes[27] && !bytes[28]);
  let image = false, hasPrecision = false;
  for (let i=8; i+12<=bytes.length;) {
    const size = view.getUint32(i), tag = String.fromCharCode(...bytes.subarray(i+4,i+8));
    const next = i+12+size;
    check(next <= bytes.length);
    if (i===8) check(tag==="IHDR");
    else if (tag==="sBIT") {
      // WebKit writes one significant-bit count per channel. These are
      // 8-bit RGB/RGBA files. The chunk must precede the image data.
      check(!image && !hasPrecision && size===(bytes[25]===6 ? 4 : 3));
      check(bytes.subarray(i+8,i+8+size).every(bits=>bits>=1 && bits<=8));
      hasPrecision = true;
    }
    else if (tag==="IDAT") image ||= size>0;
    else if (tag==="IEND") { check(image && !size && next===bytes.length); return; }
    else check(["sRGB","gAMA","pHYs","cHRM"].includes(tag) && size<=32);
    i = next;
  }
  throw new AreaError("file");
}

export async function decodeSaved(h:Header, headerHash:string, bytes:Uint8Array<ArrayBuffer>, signal:AbortSignal): Promise<ImageArea> {
  const {side,kind,center,archiveZoom} = h;
  checkCanvasPNG(bytes,side);
  let quality:{gaps:boolean;weakDetail:boolean} | undefined;
  const image = await checkImage(new Blob([bytes],{type:"image/png"}),side,side,"image",ctx=>{
    if (archiveZoom) quality = archiveQuality(ctx.getImageData(0,0,side,side).data,center,archiveZoom);
    else check(hasCentreDetail(ctx.getImageData(side/2-8,side/2-8,16,16).data));
  });
  signal.throwIfAborted();
  check(!archiveZoom || !image.gaps);
  return {
    ...image, ...quality, headerHash, kind, center, bounds:h.bounds, width:side,height:side,
    pixelMetres:isFlight(kind) ? flights[kind].width/side : archiveWindow(center,archiveZoom).pixelMetres,
    medium:h.medium, dates:h.dates, downloadedAt:h.downloadedAt, archiveZoom,
    source:h.source, sourceMetres:h.sourceMetres, accuracyMetres:h.accuracyMetres,
  };
}

export async function savedImageFile({area,manifest}:OpenArea) {
  const {kind,center,bounds,blob} = area;
  check(area.kind !== "parcels" && (isArchive(kind) || isFlight(kind)) && blob.type==="image/png");
  const {item,credit} = isArchive(kind) ? editions[kind] : flights[kind];
  const bytes = new Uint8Array(await blob.arrayBuffer());
  checkCanvasPNG(bytes,area.width);
  const hash = await crypto.subtle.digest("SHA-256",bytes);
  const header = savedHeader({
    version:2,kind,item,credit,crs:"EPSG:3857",center,bounds,side:area.width,
    archiveZoom:isArchive(kind) ? area.archiveZoom ?? 17 : undefined,
    dates:area.dates, downloadedAt:area.downloadedAt ?? manifest.savedAt, medium:area.medium,
    source:area.source,sourceMetres:area.sourceMetres,accuracyMetres:area.accuracyMetres,
    size:bytes.length,sha256:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join(""),
  });
  const raw = new TextEncoder().encode(JSON.stringify(header));
  check(raw.length <= 16384);
  return new Blob([raw,"\n",await crypto.subtle.digest("SHA-256",raw),blob],{type:"application/octet-stream"});
}
