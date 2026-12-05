import { Geometry, PERSONAL_WORKSPACE_ID, type Geometry as Shape } from "@gc/domain";
import type { GreenCoreDB } from "./local-db.ts";
import { patchItem } from "./repo.ts";

export type EditableShape = "Point" | "LineString" | "Polygon";
export type Pair = [number, number];
const MAX = 200;
const equal = (a: Pair,b: Pair) => a[0] === b[0] && a[1] === b[1];
const pair = (v: number[]): v is Pair => v.length === 2;
const numeric = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;
export function positions(g: Shape): Pair[] | null {
  const values = g.type === "Point" ? [g.coordinates] : g.type === "LineString" ? g.coordinates :
    g.type === "Polygon" && g.coordinates.length === 1 ? g.coordinates[0].slice(0,-1) : null;
  return values && values.length <= MAX && values.every(pair) ? values : null;
}
/** Only a valid, unchanged, supported shape may enter graphical editing. */
export function graphicalGeometrySupported(g: Shape): boolean {
  if (g.type === "MultiPolygon") return false;
  const text = coordinateText(g);
  if (text === null) return false;
  try { return JSON.stringify(parseCoordinates(g.type, text)) === JSON.stringify(g); }
  catch { return false; }
}
export function coordinateText(g: Shape): string | null {
  return positions(g)?.map(p=>p.join(" ")).join("\n") ?? null;
}
const cross = (a:Pair,b:Pair,c:Pair) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on = (a:Pair,b:Pair,c:Pair) => cross(a,b,c)===0 && c[0]>=Math.min(a[0],b[0])&&c[0]<=Math.max(a[0],b[0])&&c[1]>=Math.min(a[1],b[1])&&c[1]<=Math.max(a[1],b[1]);
function intersects(a:Pair,b:Pair,c:Pair,d:Pair) {
  const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
  return (Math.sign(x)*Math.sign(y)<0&&Math.sign(z)*Math.sign(w)<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
export function parseCoordinates(type:EditableShape,text:string): Shape {
  if(text.length>16000) throw new Error("coordinate limit");
  const rows=text.trim().split(/\r?\n/).map(s=>s.trim().split(/\s+/));
  if(rows.length>MAX || rows.some(p=>p.length!==2||p.some(n=>!numeric.test(n)))) throw new Error("invalid coordinates");
  const points=rows.map(p=>p.map(n=>Number(n.replace(",","."))) as Pair);
  if(points.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)) throw new Error("coordinate range");
  if(type==="Point") {
    if(points.length!==1) throw new Error("one position required");
    return Geometry.parse({type,coordinates:points[0]});
  }
  if(points.length<(type==="Polygon"?3:2)||points.some((p,j)=>j>0&&equal(p,points[j-1]))) throw new Error("invalid vertices");
  if(type==="LineString") return Geometry.parse({type,coordinates:points});
  // Bounded local, simple planar ring only. Do not silently reinterpret an
  // antimeridian-crossing polygon, duplicate vertex or adjacent backtrack.
  if(Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))>=180 ||
    points.some((p,j)=>points.slice(0,j).some(q=>equal(p,q)))) throw new Error("unsupported ring");
  const n=points.length;
  let area=0;
  const origin=points[0];
  for(let j=0;j<n;j++){
    const p=points[j],q=points[(j+1)%n],previous=points[(j+n-1)%n];
    area+=cross(origin,p,q);
    if(cross(previous,p,q)===0 && (previous[0]-p[0])*(q[0]-p[0])+(previous[1]-p[1])*(q[1]-p[1])>0) throw new Error("backtracking ring");
    for(let k=j+2;k<n;k++) {
      if(j===0&&k===n-1) continue;
      if(intersects(p,q,points[k],points[(k+1)%n])) throw new Error("self-intersecting ring");
    }
  }
  if(area===0) throw new Error("empty ring");
  return Geometry.parse({type,coordinates:[[...points,points[0]]]});
}

/** Compare and commit within the same write transaction; unrelated fields
 * are merged by patchItem. No stale geometry or deleted/shared item writes. */
export async function replacePersonalGeometry(db:GreenCoreDB,id:string,expected:Shape,next:Shape,scope:{workspaceId:string;actor:string}={workspaceId:PERSONAL_WORKSPACE_ID,actor:"local-user"}) {
  if(expected.type!==next.type || coordinateText(expected)===null || coordinateText(next)===null || next.type==="MultiPolygon") throw new Error("unsupported geometry edit");
  const validated=parseCoordinates(next.type,coordinateText(next)!);
  return db.transaction("rw",db.items,db.outbox,db.meta,async()=>{
    const row=await db.items.get(id);
    if(!row||row.deleted||row.workspaceId!==scope.workspaceId||JSON.stringify(row.geometry)!==JSON.stringify(expected))
      throw new Error("geometry no longer current");
    if (JSON.stringify(row.geometry) === JSON.stringify(validated)) return row;
    return patchItem(db,id,scope.actor,{geometry:validated});
  });
}
