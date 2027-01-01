import proj4 from "proj4";
import { AreaError, type ImageArea, type Point } from "./area.ts";
import { flightChoices, flights, type Flight, type FlightKind } from "./flight-catalogue.ts";
import { hasCentreDetail, projectedGrid } from "./projected-grid.ts";
import { canvasBlob, checkImage, requestBlob } from "./request.ts";

const tile = 256;

// ArcGIS display caches are in local UTM grids. The order is level, row,
// column. Derive a small enclosing mosaic and inspect the centre tile first.
export function flightWindow(kind: FlightKind, center: Point) {
  if (!flightChoices(center).includes(kind)) throw new AreaError("outside");
  const { grid, service, width } = flights[kind];
  const crs = "+proj=utm +zone=" + grid.zone + " +ellps=GRS80 +units=m +no_defs +type=crs";
  const { bounds, source: [w,,e,n], matrix } = projectedGrid(center, width, proj4("EPSG:3857", crs));
  const x = (w-grid.x)/grid.step, y = (grid.y-n)/grid.step, side = (e-w)/grid.step;
  const c0 = Math.floor(x/tile), r0 = Math.floor(y/tile);
  const cols = Math.ceil((x+side)/tile) - c0, rows = Math.ceil((y+side)/tile) - r0;
  if (!(cols >= 1 && rows >= 1 && cols <= 4 && rows <= 4)) throw new AreaError("large");
  const u = x-c0*tile, v = y-r0*tile;
  const cx = Math.floor(u+side/2), cy = Math.floor(v+side/2);
  const cells = Array.from({ length: cols*rows }, (_,i) => {
    const col = i%cols, row = Math.floor(i/cols);
    const url = service + "/MapServer/tile/" + [grid.level, r0+row, c0+col].join("/");
    return { url, x: col*tile, y: row*tile };
  });
  const [middle] = cells.splice(Math.floor(cy/tile)*cols + Math.floor(cx/tile), 1);
  return { bounds, matrix, side, u, v, cx, cy, cols, rows, middle, cells };
}

// Some caches return opaque JPEG or transparent PNG as octet streams.
// Do not trust the extension, declared content type or HTTP success alone.
export async function tileImage(raw: Blob) {
  const h = new Uint8Array(await raw.slice(0,8).arrayBuffer());
  const mime = h[0] === 255 && h[1] === 216 && h[2] === 255 ? "image/jpeg"
    : [137,80,78,71,13,10,26,10].every((v,i) => h[i] === v) ? "image/png" : null;
  if (!mime) throw new AreaError("invalid");
  return raw.slice(0, raw.size, mime);
}

export async function acquireFlight(kind: FlightKind, center: Point, signal: AbortSignal): Promise<ImageArea> {
  const project: Flight = flights[kind];
  const box = flightWindow(kind, center);
  const size = project.width === 120 ? 400 : 640;
  const atlas = document.createElement("canvas"), result = document.createElement("canvas");
  atlas.width = box.cols*tile;
  atlas.height = box.rows*tile;
  result.width = result.height = size;
  try {
    const source = atlas.getContext("2d", { willReadFrequently:true });
    const ctx = result.getContext("2d", { willReadFrequently:true });
    if (!source || !ctx) throw new AreaError("capacity");
    const paint = async (cell: typeof box.middle) => {
      const raw = await requestBlob(cell.url, signal, 512*1024);
      const bitmap = await createImageBitmap(await tileImage(raw)).catch(() => { throw new AreaError("invalid"); });
      try {
        if (bitmap.width !== tile || bitmap.height !== tile) throw new AreaError("invalid");
        source.drawImage(bitmap, cell.x, cell.y);
      } finally { bitmap.close(); }
    };
    await paint(box.middle);
    if (!source.getImageData(box.cx, box.cy, 1, 1).data[3]) throw new AreaError("empty");
    // An interrupted request must never become a saved coverage gap. Finish
    // outstanding decodes before disposing the shared canvas on failure.
    for (let i = 0; i < box.cells.length; i += 3) {
      const group = await Promise.allSettled(box.cells.slice(i, i+3).map(paint));
      for (const item of group) if (item.status === "rejected") throw item.reason;
    }
    const inv = new DOMMatrix(box.matrix).inverse();
    ctx.translate(size/2,size/2);
    ctx.transform(inv.a,inv.b,inv.c,inv.d,0,0);
    ctx.drawImage(atlas, box.u,box.v,box.side,box.side, -size/2,-size/2,size,size);
    if (!hasCentreDetail(ctx.getImageData(size/2-8,size/2-8,16,16).data)) throw new AreaError("empty");
    const checked = await checkImage(await canvasBlob(result), size, size);
    if (signal.aborted) throw new AreaError(signal.reason?.name === "TimeoutError" ? "network" : "cancelled");
    return {
      kind, center, bounds:box.bounds, width:size, height:size, medium:"aerial",
      pixelMetres:project.width/size, sourceMetres:project.sourceMetres, dates:project.dates, ...checked,
    };
  } finally {
    atlas.width = atlas.height = result.width = result.height = 0;
  }
}
