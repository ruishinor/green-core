import {test,expect} from "vitest";
import { extractionArgs, regions } from "../scripts/acquire-regional-package.mjs";
test("acquisition accepts fixed public regions and pins source and zoom",()=>{
  expect(Object.keys(regions)).toEqual(["mainland-overview","svalbard-overview","jan-mayen-overview","bergen-detail"]);
  expect(extractionArgs("bergen-detail","/tmp/test.pmtiles")).toEqual(["extract","https://build.protomaps.com/20261130.pmtiles","/tmp/test.pmtiles","--bbox=5.25,60.34,5.42,60.45","--maxzoom=14","--download-threads=2","--overfetch=0"]);
  expect(()=>extractionArgs("https://example.invalid","/tmp/test.pmtiles")).toThrow();
  expect(()=>extractionArgs("constructor","/tmp/test.pmtiles")).toThrow();
});
