import { Map as MlMap, addProtocol, removeProtocol, type LayerSpecification, type StyleSpecification } from "maplibre-gl";
import { FileSource, PMTiles, TileType } from "pmtiles";
import { PERSONAL_WORKSPACE_ID, type Item } from "@gc/domain";
import type { FeatureCollection } from "geojson";
import { regionCacheName, trustedOfflineRegion, type OfflineRegion } from "./region-catalog.ts";
import { verifiedPackBytes } from "./offline-pack.ts";
import { partIdentity, partUrl, rangeFromParts, type PartedPack } from "./parted-pack.ts";
import { basemapStyle } from "./map-core.ts";
import { buildBriefDiagram } from "./brief-diagram.ts";
import { BRIEF_MAP_WIDTH, BRIEF_MAP_HEIGHT, insideBriefCoverage, snapshotCoversRecords, validBriefPng, type BriefMapSnapshot, type SnapshotBounds } from "./brief-map-contract.ts";
import { workspaceDbName } from "./workspace-mode.ts";

const scheme = "gcbrief";
const tilePrefix = scheme + "://local/";
let rendering = false;

// Reads a parted package from the parts the page verified when it cached
// them. Every part must be present with its expected length.
async function partedSource(cache:Cache,key:string,pack:PartedPack){
  const blobs:Blob[]=[];
  for(let i=0;i<pack.parts.length;i++){
    const part=await cache.match(partUrl(pack,i,location.origin));
    const blob=part&&part.status===200?await part.blob():null;
    if(!blob||blob.size!==partIdentity(pack,i).size)return null;
    blobs.push(blob);
  }
  return {getKey:()=>key,getBytes:async(offset:number,length:number)=>{
    const res=await rangeFromParts(`bytes=${offset}-${offset+length-1}`,pack,async i=>blobs[i]??null);
    if(res.status!==206)throw Error("Package range unavailable");
    return {data:await res.arrayBuffer()};
  }};
}

// Independent, bounded map for an explicit personal export. Never copy a
// rendered live canvas: its selections/drafts/filters may not match the brief.
// Tile reads come only from the verified cache blob, not fetch or cache repair.
export async function renderBriefMap(items: Item[], dbName: string, regionId:OfflineRegion["id"]): Promise<BriefMapSnapshot> {
  if (dbName !== workspaceDbName("personal") || items.some(i => i.workspaceId !== PERSONAL_WORKSPACE_ID) || rendering)
    return { reason: "render" };
  const diagram = buildBriefDiagram(items);
  if (!("bounds" in diagram)) return { reason: diagram.reason === "empty" ? "empty" : "outside" };
  const region=trustedOfflineRegion(regionId);
  if (!region) return {reason:"missing"};
  if (!insideBriefCoverage(diagram.bounds,region.bounds)) return { reason: "outside" };
  rendering = true;
  let map: MlMap | undefined;
  let host: HTMLDivElement | undefined;
  let protocolRegistered = false;
  let timer: number | undefined;
  try {
    const cacheName=regionCacheName(region);
    if (!("caches" in self) || !(await caches.keys()).includes(cacheName)) return { reason: "missing" };
    const cache=await caches.open(cacheName);
    let archive:PMTiles;
    if(region.parts){
      const source=await partedSource(cache,region.id,region.parts);
      if(!source)return {reason:"missing"};
      archive=new PMTiles(source);
    }else{
      const cached = await cache.match(new URL(region.path, location.origin).href);
      const bytes=cached?await verifiedPackBytes(cached,region):null;
      if(!bytes)return {reason:"missing"};
      archive = new PMTiles(new FileSource(new File([bytes], region.id+".pmtiles")));
    }
    const header = await archive.getHeader();
    const raster=region.kind === "overview-webp";
    if (header.tileType !== (raster ? TileType.Webp : TileType.Mvt)) return { reason: "missing" };
    if (header.minZoom !== (raster?3:0) || header.maxZoom !== region.maxZoom) return { reason: "missing" };
    let loadedTiles=0;
    addProtocol(scheme, async (request, controller) => {
      const match = /^gcbrief:\/\/local\/(\d+)\/(\d+)\/(\d+)$/.exec(request.url);
      if (!match) throw Error("Unexpected print tile URL");
      const [z,x,y] = match.slice(1).map(Number) as [number,number,number];
      if (z > region.maxZoom || x >= 2**z || y >= 2**z || controller.signal.aborted) throw Error("Invalid print tile");
      const tile = await archive.getZxy(z,x,y,controller.signal);
      if (!tile) throw Error("Print tile unavailable");
      loadedTiles++;
      return {data: tile.data};
    });
    protocolRegistered = true;
    const features: FeatureCollection = {type:"FeatureCollection",features:items.filter(i=>!i.deleted).flatMap((item,index)=>item.geometry
      ? [{type:"Feature" as const,geometry:item.geometry,properties:{number:String(index+1)}}] : [])};
    const baseLayers:LayerSpecification[]=raster?[{id:"brief-raster",type:"raster",source:"protomaps",paint:{"raster-fade-duration":0}}]:basemapStyle(region.path).layers;
    const authored: LayerSpecification[] = [
      {id:"brief-fill",type:"fill",source:"brief-items",filter:["==",["geometry-type"],"Polygon"],paint:{"fill-color":"#1d4ed8","fill-opacity":0.20}},
      {id:"brief-outline",type:"line",source:"brief-items",filter:["!=",["geometry-type"],"Point"],paint:{"line-color":"#1e3a8a","line-width":3}},
      {id:"brief-point",type:"circle",source:"brief-items",filter:["==",["geometry-type"],"Point"],paint:{"circle-color":"#1e3a8a","circle-radius":6,"circle-stroke-color":"#fff","circle-stroke-width":2}},
      {id:"brief-numbers",type:"symbol",source:"brief-items",layout:{"text-field":["get","number"],"text-font":["sans-serif"],"text-size":14,"text-offset":[0,1.1]},paint:{"text-color":"#172554","text-halo-color":"#fff","text-halo-width":2}},
    ];
    // Only explicit local sources/layers; never inherit glyph or sprite URLs.
    const style: StyleSpecification = {version:8,sources:{
      protomaps:raster?{type:"raster",tileSize:256,tiles:[tilePrefix+"{z}/{x}/{y}"],minzoom:3,maxzoom:region.maxZoom,bounds:[...region.bounds]}:{type:"vector",tiles:[tilePrefix+"{z}/{x}/{y}"],minzoom:0,maxzoom:region.maxZoom,bounds:[...region.bounds]},
      "brief-items":{type:"geojson",data:features},
    },layers:[...baseLayers,...authored]};
    const [w,s,e,n] = diagram.bounds;
    const cx = (w+e)/2, cy = (s+n)/2;
    const lonHalf = Math.max((e-w)/2,0.0005), latHalf = Math.max((n-s)/2,0.0005);
    host=document.createElement("div");
    host.setAttribute("aria-hidden","true"); host.inert=true;
    Object.assign(host.style,{position:"fixed",left:"-10000px",top:"0",width:BRIEF_MAP_WIDTH+"px",height:BRIEF_MAP_HEIGHT+"px",overflow:"hidden",pointerEvents:"none"});
    document.body.append(host);
    const current = new MlMap({container:host,style,interactive:false,attributionControl:false,
      bounds:[[cx-lonHalf,cy-latHalf],[cx+lonHalf,cy+latHalf]],fitBoundsOptions:{padding:32,maxZoom:region.maxZoom,duration:0},
      maxZoom:region.maxZoom,bearing:0,pitch:0,pixelRatio:1,trackResize:false,renderWorldCopies:false,fadeDuration:0,
      canvasContextAttributes:{preserveDrawingBuffer:true},
      transformRequest: url => {if(!url.startsWith(tilePrefix))throw Error("Unexpected print resource");return {url};}});
    map=current;
    await new Promise<void>((resolve,reject)=>{
      timer=window.setTimeout(()=>reject(Error("Print map timed out")),10_000);
      current.once("error",()=>reject(Error("Print map error")));
      current.once("idle",()=>resolve());
    });
    const bounds=current.getBounds();
    const viewport: SnapshotBounds=[bounds.getWest(),bounds.getSouth(),bounds.getEast(),bounds.getNorth()];
    if (!snapshotCoversRecords(viewport, diagram.bounds,region.bounds))
      return {reason:"outside"};
    if (!current.areTilesLoaded() || (raster?loadedTiles===0||!current.isSourceLoaded("protomaps"):!current.queryRenderedFeatures().some(feature=>feature.source==="protomaps")))
      return {reason:"render"};
    const image=current.getCanvas().toDataURL("image/png");
    return validBriefPng(image)?{image,bounds:viewport,regionId:region.id}:{reason:"render"};
  } catch {
    return {reason:"render"};
  } finally {
    if(timer!==undefined)window.clearTimeout(timer);
    try{map?.remove();}catch{/* cleanup remains mandatory */}
    host?.remove();
    if(protocolRegistered)removeProtocol(scheme);
    rendering=false;
  }
}
