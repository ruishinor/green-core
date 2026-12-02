import type {FeatureCollection,Geometry} from "geojson";
import type {Item} from "@gc/domain";
import {PERSONAL_WORKSPACE_ID} from "@gc/domain";
import type {PreparednessRecord} from "./preparedness.ts";
import type {MapCore} from "./map-core.ts";

export type PreviewData=FeatureCollection<Geometry,{kind:"place"|"exercise"}>;
export function preparednessFeatures(records:readonly PreparednessRecord[],exerciseItems:readonly Item[]=[]):PreviewData {
 // No labels, contact methods, original identifiers, notes or record objects
 // enter the renderer. Geometry is only a read-only projection.
 return {type:"FeatureCollection",features:[
  ...records.flatMap(row=>row.kind==="place"?[{type:"Feature" as const,geometry:{type:"Point" as const,coordinates:[row.longitude,row.latitude]},properties:{kind:"place" as const}}]:[]),
  ...exerciseItems.filter(row=>row.workspaceId===PERSONAL_WORKSPACE_ID&&!row.deleted&&row.geometry).map(row=>({type:"Feature" as const,geometry:row.geometry as Geometry,properties:{kind:"exercise" as const}})),
 ]};
}
export function renderPreparednessPreview(core:MapCore,id:"gc-private-places"|"gc-exercise-preview",data:PreviewData){
 const map=core.map;
 const src=map.getSource(id) as import("maplibre-gl").GeoJSONSource|undefined;
 if(src){src.setData(data);return;}
 map.addSource(id,{type:"geojson",data});
 const exercise=id==="gc-exercise-preview",colour=exercise?"#7c3aed":"#0369a1";
 // Noninteractive separate sources, with distinct outline and point shape.
 map.addLayer({id:id+"-fill",type:"fill",source:id,filter:["==",["geometry-type"],"Polygon"],paint:{"fill-color":colour,"fill-opacity":0.10}});
 map.addLayer({id:id+"-line",type:"line",source:id,filter:["!=",["geometry-type"],"Point"],paint:{"line-color":colour,"line-width":3,"line-dasharray":[2,2]}});
 map.addLayer({id:id+"-point",type:"circle",source:id,filter:["==",["geometry-type"],"Point"],paint:{"circle-radius":12,"circle-color":colour,"circle-opacity":0.15,"circle-stroke-color":colour,"circle-stroke-width":3}});
}
