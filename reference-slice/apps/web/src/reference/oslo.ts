import proj4 from "proj4";
import { AreaError, type ImageArea, type Point } from "./area.ts";
import { hasCentreDetail, projectedGrid } from "./projected-grid.ts";
import { requestBlob, canvasBlob } from "./request.ts";

const size = 2048;
const metres = 768;
const utm = proj4("EPSG:3857", "+proj=utm +zone=32 +datum=WGS84 +units=m +no_defs +type=crs");
const photos = {
  "oslo-1937": {
    base: "https://od1.pbe.oslo.kommune.no/cgi-bin/wms?map=FLY_HIST",
    layer: "Flyfoto_1937", sourceMetres: 0.20, dates: ["1937"],
    envelope: [10.583018, 59.804012, 10.970778, 60.099812],
  },
  "oslo-latest": {
    base: "https://od2.pbe.oslo.kommune.no/cgi-bin/wms?map=FLYFOTO",
    layer: "Nyeste_flyfoto_hvit", sourceMetres: 0.08, dates: [],
    envelope: [10.468261, 59.787858, 10.973678, 60.149622],
  },
};
export type OsloKind = keyof typeof photos;

export function osloChoices([x,y]: Point) {
  return (["oslo-latest", "oslo-1937"] as const).filter(kind => {
    const [w,s,e,n] = photos[kind].envelope;
    return x >= w && x <= e && y >= s && y <= n;
  });
}

export const osloGrid = (center: Point) => projectedGrid(center, metres, utm);

// Treat 24 m cells with no midtones as possible gaps, including narrow swaths
// of blank coverage. Do not erase potentially genuine roofs or snow.
function coverage(ctx: CanvasRenderingContext2D) {
  if (!hasCentreDetail(ctx.getImageData(size/2-8,size/2-8,16,16).data)) throw new AreaError("empty");
  let gaps = false, useful = 0, low = 765, high = 0;
  for (let y = 0; y < size; y += 64) {
    const data = ctx.getImageData(0, y, size, 64).data;
    const cells = new Uint16Array(size / 64);
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) { gaps = true; continue; }
      const sum = data[i] + data[i + 1] + data[i + 2];
      if (sum < 30 || sum > 720) continue;
      low = Math.min(low, sum);
      high = Math.max(high, sum);
      cells[Math.floor(i / 4 % size / 64)]++;
      useful++;
    }
    if (cells.some(count => count < 16)) gaps = true;
  }
  if (useful < size * size / 500 || high - low < 15) throw new AreaError("empty");
  return gaps;
}

export async function acquireOslo(kind: OsloKind, center: Point, signal: AbortSignal): Promise<ImageArea> {
  const photo = photos[kind];
  if (!osloChoices(center).includes(kind)) throw new AreaError("outside");
  const { bounds, source, matrix } = osloGrid(center);
  const query = new URLSearchParams({
    SERVICE: "WMS", REQUEST: "GetMap", VERSION: "1.3.0", LAYERS: photo.layer, STYLES: "",
    CRS: "EPSG:32632", BBOX: source.join(","), WIDTH: String(size), HEIGHT: String(size),
    FORMAT: "image/vnd.jpeg-png", TRANSPARENT: "TRUE",
  });
  const raw = await requestBlob(photo.base + "&" + query, signal, 20 * 1024 * 1024);
  if (!/^image\/(png|jpeg)\b/.test(raw.type)) throw new AreaError("invalid");
  const bitmap = await createImageBitmap(raw).catch(() => { throw new AreaError("invalid"); });
  const canvas = document.createElement("canvas");
  let blob: Blob, gaps: boolean;
  try {
    if (bitmap.width !== size || bitmap.height !== size) throw new AreaError("invalid");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new AreaError("capacity");
    const inv = new DOMMatrix(matrix).inverse();
    ctx.translate(size / 2, size / 2);
    ctx.transform(inv.a, inv.b, inv.c, inv.d, 0, 0);
    ctx.drawImage(bitmap, -size / 2, -size / 2);
    gaps = coverage(ctx);
    blob = await canvasBlob(canvas, raw.type === "image/jpeg" ? "image/jpeg" : "image/png");
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
  if (signal.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "network" : "cancelled");
  return {
    kind, center, bounds, width: size, height: size, dates: photo.dates,
    sourceMetres: photo.sourceMetres, pixelMetres: metres / size, blob, gaps,
  };
}
