import {test,expect} from "vitest";
import {localBasemapLayers,basemapPaintChanges} from "../apps/web/src/basemap-palette.ts";
test("pinned Protomaps light/dark palettes differ only in existing layer paint",()=>{
 const light=localBasemapLayers(false),dark=localBasemapLayers(true);
 const plan=basemapPaintChanges(light,dark);
 expect(plan.length).toBeGreaterThan(0);
 expect(plan.every(change=>light.some(layer=>layer.id===change.id))).toBe(true);
 expect(basemapPaintChanges(dark,light)).toEqual(plan.map(change=>({...change,previous:change.next,next:change.previous})));
 expect(basemapPaintChanges(light,light)).toEqual([]);
 expect(()=>basemapPaintChanges(light,dark.slice(1))).toThrow();
});
