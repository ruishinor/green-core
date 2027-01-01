import { expect, it } from "vitest";
import { flightChoices, flights, type FlightKind } from "../apps/web/src/reference/flight-catalogue.ts";
import { flightWindow, tileImage } from "../apps/web/src/reference/flights.ts";
import { recent } from "../apps/web/src/reference/acquire.ts";
import { imageLabel, areaDates } from "../apps/web/src/reference/presentation.ts";
import type { Point } from "../apps/web/src/reference/area.ts";

it("uses row then column on each municipal UTM grid, with one covered centre and a bounded mosaic", () => {
  const sites: [FlightKind,Point,string][] = [
    ["lillestrom-hans",[11.088859,59.998033],"18/43851/132599"],
    ["oygarden-1962",[5.124,60.358],"18/43267/128269"],
    ["bodo-june",[14.3842,67.2833],"16/18695/35119"],
    ["sarpsborg-2017",[11.11217,59.2834],"16/29202/30948"],
    ["olderdalen-2025",[20.534,69.60178],"16/15528/37972"],
  ];
  for (const [kind,pt,expected] of sites) {
    const box = flightWindow(kind,pt);
    expect(box.middle.url).toBe(flights[kind].service+"/MapServer/tile/"+expected);
    const cells = [box.middle,...box.cells];
    expect(cells.length).toBeLessThanOrEqual(16);
    expect(new Set(cells.map(c=>c.url)).size).toBe(cells.length);
    expect(Math.floor(box.cx/256)*256).toBe(box.middle.x);
    expect(Math.floor(box.cy/256)*256).toBe(box.middle.y);
    expect(box.u+box.side).toBeLessThanOrEqual(box.cols*256);
    expect(box.v+box.side).toBeLessThanOrEqual(box.rows*256);
  }
  expect(flightChoices([5.124,60.358])).toEqual(["oygarden-2026","oygarden-2023","oygarden-1962"]);
  expect(flightChoices([14.3842,67.2833])).toEqual(["bodo-june","bodo-may"]);
  expect(flightChoices([10.321258,63.353546])).toEqual([]);
  expect(()=>flightWindow("lillestrom-hans",[15,60])).toThrow("outside");
  expect(flightWindow("bodo-may",[14.3842,67.2833]).bounds)
    .toEqual(flightWindow("bodo-june",[14.3842,67.2833]).bounds);
});

it("accepts image signatures in octet streams and rejects nominal images containing error documents", async () => {
  const sample = (h:number[]) => new Blob([new Uint8Array(h)], {type:"application/octet-stream"});
  expect((await tileImage(sample([255,216,255]))).type).toBe("image/jpeg");
  expect((await tileImage(sample([137,80,78,71,13,10,26,10]))).type).toBe("image/png");
  await expect(tileImage(new Blob(["<html>"], {type:"image/jpeg"}))).rejects.toThrow("invalid");
});

it("does not present multi-flight ranges as individual exposures or add present-day labels to old photos", () => {
  const hans = flights["lillestrom-hans"].dates, may = flights["bodo-may"].dates;
  expect(areaDates("lillestrom-hans",hans,"nb")).toBe("16.08.2023 / 18.08.2023 / 22.08.2023 / 23.08.2023");
  expect(areaDates("bodo-may",may,"nb")).toBe("11.05.2025 – 22.05.2025");
  expect(imageLabel("bodo-may",may,"en")).toBe("Aerial · May 2025");
  expect(imageLabel("lillestrom-hans",hans,"nb")).toMatch(/aug.*2023/);
  expect(imageLabel("olderdalen-2025",flights["olderdalen-2025"].dates,"en")).toBe("Aerial · Aug 2025");
  expect(recent("lillestrom-hans")).toBe(false);
  expect(recent("oygarden-1962")).toBe(false);
  expect(recent("bodo-may")).toBe(false);
  expect(recent("oygarden-2026")).toBe(true);
  expect(recent("bodo-june")).toBe(true);
});
