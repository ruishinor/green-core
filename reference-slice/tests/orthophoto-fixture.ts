import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { square, type Point } from "../apps/web/src/reference/area.ts";

// Synthetic WebP, no photographic data. Pillow 11.1, RGB 2048 × 2048,
// left #206541, right #c4cdda, quality 85, method 5. Gzip cuts 7926 bytes
// to 398. WebKit does not need a WebP encoder to exercise its decoder.
export const pixels = gunzipSync(Buffer.from(
  "H4sIAAAAAAAC/wvydHN7J8fAEO7qFBAWYKHwCMg26GSey6jFwMHAYReoMcVdebGSooIHQwEXZ2bew/JE+eYD1Qza5ovWCaQIXA3K3naxoFmhbdXk2G3dLZIspiGz3hpOd/vYOf/nheTJ1+//t+Ipqvr9/7ljn398/Z8Xhidfv/8/l83Stvb/5wXH1fuv3XY9xNMktcq37JYeqnFhkmkP2Rx5Q9V254pzGHFkrTS9nbHDcYJzqOc6nHpAThBfFkmMMohLt8QonFBcteR67qKHrC+n5RGhDNNJVamziVGG4aS4maMeHPXgqAdHPTjqwVEPjnpw1IOjHhz14KgHRz046sFRD456cNSDox4c9eCoB0c9OOrBUQ+OenDUg6MeHPXgkPRg5AGGf//36/133ph87f//h1H/987/453oYLr/6yP7r3n/c0TnvyjTkbXv/VOX3nzwwYcKGzl+dvIZ2SGcjIcNrrxhYGDPCGBgKGllYBB/6MDA+iOAgbFOhIEhflRghAswMAAAmFn9jfYeAAA=", "base64",
));
export const center: Point = [10.32,63.35];
export const header = {
  version:1, kind:"orthophoto", crs:"EPSG:3857", width:2048, height:2048, gaps:false,
  center, bounds:square(center,320).bounds, groundMetres:320, sourceMetres:0.12,
  provenance:{type:"local"}, credit:"Testfly", captured:"2004-02-29",
  metadataDate:"2009-04-01", generatedAt:"2026-11-02T10:00:00.000Z",
  size:pixels.length, sha256:createHash("sha256").update(pixels).digest("hex"),
};
export function photoPack(overrides: Record<string,unknown> = {}) {
  const line = JSON.stringify({...header,...overrides});
  return Buffer.concat([Buffer.from(line+"\n"), createHash("sha256").update(line).digest(), pixels]);
}
