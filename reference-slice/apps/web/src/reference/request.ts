import { AreaError } from "./area.ts";

// The public archive redirects unchanged tiles to a different edition at
// the same origin. A cross-origin redirect or changed grid coordinate is not
// a tile for this package. Other providers must respond directly.
export function archiveDestination(requested: string, delivered: string) {
  const pattern = /^https:\/\/wayback\.maptiles\.arcgis\.com\/arcgis\/rest\/services\/world_imagery\/wmts\/1\.0\.0\/default028mm\/mapserver\/tile\/\d+\/(\d+\/\d+\/\d+)$/i;
  const key = pattern.exec(requested)?.[1];
  return !!key && key === pattern.exec(delivered)?.[1];
}


export async function requestBlob(url: string, signal: AbortSignal, maxBytes: number, source?: "archive" | { query: object }): Promise<Blob> {
  try {
    const archive = source === "archive";
    if (archive && !archiveDestination(url, url)) throw new AreaError("invalid");
    const response = await fetch(url, {
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: archive ? "follow" : "error", signal,
      ...(typeof source === "object" && {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(source.query),
      }),
    });
    if (response.status !== 200 || !response.body || archive && !archiveDestination(url, response.url)) {
      await response.body?.cancel();
      throw new AreaError("network");
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let n = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > maxBytes) {
        await reader.cancel();
        throw new AreaError("large");
      }
      chunks.push(value);
    }
    if (!n) throw new AreaError("empty");
    return new Blob(chunks, { type: response.headers.get("Content-Type") ?? "" });
  } catch (e) {
    if (e instanceof AreaError) throw e;
    throw new AreaError(signal.aborted && signal.reason?.name !== "TimeoutError" ? "cancelled" : "network");
  }
}

export function canvasBlob(canvas: HTMLCanvasElement, mime = "image/png"): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new AreaError("capacity")), mime, 0.95,
  ));
}

/** A 200 WMS response may still be an exception, empty coverage or transparent
 * cartography. Preserve holes in photography. On scanned maps the transparent
 * pixels can be paper, so never let the modern background show through. */
export async function checkImage(blob: Blob, width: number, height: number, mode: "image" | "paper" | "orthophoto" = "image",
  inspect?: (ctx:CanvasRenderingContext2D) => void) {
  const local = mode === "orthophoto", paper = mode === "paper";
  if (local ? blob.type !== "image/webp" : !/^image\/(png|jpeg)\b/.test(blob.type)) throw new AreaError("invalid");
  const image = await createImageBitmap(blob).catch(() => { throw new AreaError("invalid"); });
  const canvas = document.createElement("canvas");
  try {
    if (image.width !== width || image.height !== height) throw new AreaError("invalid");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new AreaError("capacity");
    ctx.drawImage(image, 0, 0);
    let sample = -1, varied = false, gaps = false, opaque = 0;
    for (let y = 0; y < height; y += 128) {
      const rgba = ctx.getImageData(0, y, width, Math.min(128, height - y)).data;
      for (let i = 0; i < rgba.length; i += 4) {
        if (rgba[i+3] < 255) gaps = true;
        if (!rgba[i+3] || (local && rgba[i+3] < 255)) continue;
        if (local) opaque++;
        const rgb = (rgba[i] << 16) | (rgba[i+1] << 8) | rgba[i+2];
        if (sample === -1) sample = rgb;
        if (rgb !== sample) varied = true;
      }
    }
    if (sample === -1 || (!varied && !(paper && gaps))) throw new AreaError("empty");
    // Never show a date over an uncovered photo centre.
    if (local && opaque < width*height/2) throw new AreaError("empty");
    if (!paper && gaps && ctx.getImageData(width/2,height/2,1,1).data[3] < (local ? 255 : 128))
      throw new AreaError("empty");
    inspect?.(ctx);
    if (!paper || !gaps) return { blob, gaps };
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    return { blob: await canvasBlob(canvas), gaps: false };
  } finally {
    image.close();
    canvas.width = canvas.height = 0;
  }
}
