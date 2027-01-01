import { z } from "zod";
import kvithamar from "../reference-data/kvithamar.json";
import { AreaError, square, type ImageArea } from "./area.ts";
import { readFileParts } from "./local-file.ts";
import { checkImage } from "./request.ts";
import { savedHeader, decodeSaved } from "./saved-image.ts";

const width = 2048, maximum = 16 * 1024 * 1024;
const header = z.strictObject({
  version:z.literal(1), kind:z.literal("orthophoto"), crs:z.literal("EPSG:3857"),
  width:z.literal(width), height:z.literal(width), gaps:z.boolean(),
  center:z.tuple([z.number().gt(-180).lt(180),z.number().gt(-85).lt(85)]),
  bounds:z.tuple([z.number(),z.number(),z.number(),z.number()]),
  groundMetres:z.int().min(100).max(2048), sourceMetres:z.number().positive().nullable(),
  captured:z.union([z.iso.date().refine(d => !d.startsWith("0000")),z.string().regex(/^(?!0000)\d{4}(?:–\d{4})?$/)]),
  credit:z.string().trim().min(1).max(160).regex(/^[^<>\p{C}]+$/u),
  metadataDate:z.iso.date().nullable(), generatedAt:z.iso.datetime(),
  provenance:z.discriminatedUnion("type", [
    z.strictObject({ type:z.literal("local") }),
    z.strictObject({ type:z.literal("oam"), item:z.string().regex(/^[0-9a-f]{24}$/),
      uri:z.string().regex(/^https:\/\/oin-hotosm-temp\.s3\.us-east-1\.amazonaws\.com\/[0-9a-f]{24}\/0\/[0-9a-f]{24}\.tif$/),
      catalog:z.string().max(96) }),
  ]),
  size:z.int().positive().max(maximum), sha256:z.string().regex(/^[a-f0-9]{64}$/),
});
function check(test: unknown): asserts test { if (!test) throw new AreaError("file"); }

export function photoHeader(input: unknown) {
  const h = header.parse(input);
  const [w,s,e,n] = h.bounds;
  const expected = square(h.center, h.groundMetres).bounds;
  check(w > -180 && e < 180 && s > -85 && n < 85 && expected.every((v,i) => Math.abs(v-h.bounds[i]) < 1e-8));
  const [first,last] = h.captured.split("–");
  check(!last || first < last);
  check((last ?? first) <= h.generatedAt.slice(0,10) && (!h.metadataDate || h.metadataDate <= h.generatedAt.slice(0,10)));
  const origin = h.provenance;
  if (origin.type === "oam") {
    const record = Object.values(kvithamar.sources).find(r => r.item === origin.item);
    check(record && origin.catalog === "https://api.openaerialmap.org/meta/" + record.item &&
      origin.uri === "https://oin-hotosm-temp.s3.us-east-1.amazonaws.com/" + record.path &&
      h.captured === record.captured && h.metadataDate === record.uploaded && h.sourceMetres === record.gsd &&
      h.credit === record.provider + " / OpenAerialMap · CC-BY 4.0" &&
      h.groundMetres === kvithamar.metres && h.center.every((n,i) => n === kvithamar.center[i]));
  } else check(!/[\\/]/.test(h.credit));
  return h;
}

// Only accept the two static encodings produced by image_pack.py. Check the
// coded dimensions before handing bytes to a browser decoder. No animation,
// embedded metadata or trailing chunks. This is not a general WebP reader.
export function checkStaticWebP(bytes:Uint8Array) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const tag = (start:number) => String.fromCharCode(...bytes.subarray(start,start+4));
  check(bytes.length >= 30 && tag(0) === "RIFF" && view.getUint32(4,true) === bytes.length-8 && tag(8) === "WEBP");
  let pos = 12;
  function next(name:string) {
    check(pos+8 <= bytes.length && tag(pos) === name);
    const size = view.getUint32(pos+4,true), start = pos+8;
    pos = start + size + (size % 2);
    check(size > 0 && pos <= bytes.length);
    return {start, size};
  }
  if (tag(pos) === "VP8X") {
    const {start,size} = next("VP8X");
    check(size === 10 && view.getUint32(start,true) === 0x10);
    for (const offset of [start+4,start+7])
      check(view.getUint16(offset,true) === width-1 && bytes[offset+2] === 0);
    next("ALPH");
  }
  const { start, size } = next("VP8 ");
  check(pos === bytes.length && size >= 10 && (bytes[start] & 1) === 0 &&
    bytes[start+3] === 0x9d && bytes[start+4] === 1 && bytes[start+5] === 0x2a &&
    view.getUint16(start+6,true) === width && view.getUint16(start+8,true) === width);
}

export async function photoFile(file: Blob, signal: AbortSignal): Promise<ImageArea> {
  try {
    const {header:h, headerHash, bytes} = await readFileParts(file, 16384, maximum,
      raw => (raw as {version?:unknown} | null)?.version === 2 ? savedHeader(raw) : photoHeader(raw), signal);
    if (h.version===2) return await decodeSaved(h,headerHash,bytes,signal);
    checkStaticWebP(bytes);
    const image = await checkImage(new Blob([bytes],{type:"image/webp"}), width, width, "orthophoto");
    signal.throwIfAborted();
    check(image.gaps === h.gaps);
    return {
      ...image, kind:"orthophoto", headerHash, center:h.center, bounds:h.bounds, width, height:width,
      source:h.credit, medium:"aerial", dates:[h.captured], sourceMetres:h.sourceMetres ?? undefined,
      pixelMetres:h.groundMetres/width,
      file:{provenance:h.provenance, generatedAt:h.generatedAt, metadataDate:h.metadataDate, sha256:h.sha256},
    };
  } catch (error) {
    if (signal.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "large" : "cancelled");
    if (error instanceof AreaError && error.reason !== "invalid") throw error;
    throw new AreaError("file");
  }
}
