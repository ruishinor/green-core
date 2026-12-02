import {expect,test} from "vitest";
import {dragPosition,crossedDragThreshold,insideCanvas} from "../apps/web/src/geometry-drag.ts";
test("preserves the grab offset and scales screen movement",()=>{
  expect(dragPosition([100,200],[102,201],[112,191],[1,1])).toEqual([110,190]);
  expect(dragPosition([100,200],[102,201],[112,191],[2,.5])).toEqual([120,195]);
  expect(dragPosition([100,200],[102,201],[102,201],[1,1])).toEqual([100,200]);
});
test("distinguishes small taps from movement in any direction",()=>{
  expect(crossedDragThreshold([0,0],[3,0])).toBe(false);
  expect(crossedDragThreshold([0,0],[4,0])).toBe(true);
  expect(crossedDragThreshold([0,0],[3,3])).toBe(true);
});
test("does not accept a release outside the canvas",()=>{
  const bounds={left:10,right:110,top:20,bottom:120};
  expect(insideCanvas([10,20],bounds)).toBe(true);
  expect(insideCanvas([110,120],bounds)).toBe(true);
  expect(insideCanvas([9,50],bounds)).toBe(false);
  expect(insideCanvas([50,121],bounds)).toBe(false);
});
