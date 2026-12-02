import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { inspectHeader, measureOfflinePackage } from "../scripts/measure-offline-package.mjs";

describe("regional PMTiles measurement", () => {
  it("measures the actual assembled fixture, not an estimated size", async () => {
    const path = fileURLToPath(new URL("../apps/web/public/basemap/lillestrom.pmtiles", import.meta.url));
    const measurement = await measureOfflinePackage(path);
    expect(measurement).toMatchObject({
      format:"PMTiles v3", bytes:4623647,
      sha256:"c4f4d55433b1724321277a9d2c42c7910b112d6eea3674ead1e0d12a85274ac9",
      bounds:[10.98,59.93,11.1199999,59.99], minZoom:0, maxZoom:15,
      tileType:1, addressedTiles:"268", tileEntries:"267", tileContents:"267",
    });
    console.log("Measured offline fixture:", JSON.stringify(measurement));
  });
  it("refuses truncated, overlapping and out-of-range header declarations", () => {
    const header = Buffer.alloc(127);
    header.write("PMTiles"); header[7]=3; header[100]=0; header[101]=15;
    header.writeBigUInt64LE(127n,8); header.writeBigUInt64LE(8n,16);
    header.writeBigUInt64LE(135n,56); header.writeBigUInt64LE(8n,64);
    expect(inspectHeader(header,143)).toMatchObject({ minZoom:0,maxZoom:15 });
    expect(()=>inspectHeader(header,126)).toThrow(/PMTiles/);
    expect(()=>inspectHeader(header,140)).toThrow(/outside file/);
    const overlapping=Buffer.from(header);overlapping.writeBigUInt64LE(130n,56);
    expect(()=>inspectHeader(overlapping,143)).toThrow(/Overlapping/);
    const invalid=Buffer.from(header);invalid[100]=16;
    expect(()=>inspectHeader(invalid,143)).toThrow(/bounds or zoom/);
  });
});
