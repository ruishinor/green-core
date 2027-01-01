import { addProtocol, removeProtocol } from "maplibre-gl";

let nextId = 0;

// Project the same tile edges MapLibre would substitute for a WMS request.
function mercatorTile(z: number, x: number, y: number) {
  const half = Math.PI * 6378137;
  const step = half * 2 / 2 ** z;
  return [x * step - half, half - (y + 1) * step, (x + 1) * step - half, half - y * step].join(",");
}

/** MapLibre treats HTTP 404 as a request for a parent tile and HTTP 204
 * as transparent success. Neither fires a map error. Preserve both behaviours,
 * but tell the viewer that detail is missing. No second request or tile cache.
 * Only call with a fixed, trusted background template from this build. */
export function watchRaster(template: string, missing: () => void) {
  const scheme = "gcraster" + (++nextId);
  let active = true;
  let notified = false;
  addProtocol(scheme, async ({ url }, { signal }) => {
    const coords = /^gcraster\d+:\/\/tiles\/(\d+)\/(\d+)\/(\d+)$/.exec(url);
    if (!coords || !active) throw new Error("Unknown map tile");
    const [,z,x,y] = coords;
    const tile = template.includes("{bbox-epsg-3857}")
      ? template.replace("{bbox-epsg-3857}", mercatorTile(+z, +x, +y))
      : template.replace("{z}", z).replace("{x}", x).replace("{y}", y);
    const response = await fetch(tile, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
    const data = response.status === 200 ? await response.arrayBuffer() : new ArrayBuffer(0);
    signal.throwIfAborted();
    if (!data.byteLength) {
      if (active && !notified) { notified = true; missing(); }
      // Retain the status so MapLibre can request the parent for a 404.
      if (!response.ok) throw Object.assign(new Error("Map tile unavailable"), { status: response.status });
    }
    return { data, cacheControl: response.headers.get("cache-control") ?? undefined,
      expires: response.headers.get("expires") ?? undefined };
  });
  return {
    tiles: [scheme + "://tiles/{z}/{x}/{y}"],
    dispose: () => { active = false; removeProtocol(scheme); },
  };
}
