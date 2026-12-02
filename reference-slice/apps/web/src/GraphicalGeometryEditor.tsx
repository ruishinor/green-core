import {useEffect,useRef,useState} from "react";
import type {Geometry} from "@gc/domain";
import type {MapCore} from "./map-core.ts";
import {positions,parseCoordinates,type Pair,type EditableShape} from "./coordinate-geometry.ts";
import {t} from "./i18n.ts";

export function GraphicalGeometryEditor({core,geometry,onClose,onCommit}:{core:MapCore;geometry:Geometry;onClose:()=>void;onCommit:(next:Geometry)=>Promise<void>}){
  const type=geometry.type as EditableShape;
  const [points,setPoints]=useState<Pair[]>(()=>positions(geometry)!.map(p=>[...p] as Pair));
  const [active,setActive]=useState(0),[insert,setInsert]=useState(false);
  const [history,setHistory]=useState<Pair[][]>([]);
  const [error,setError]=useState<"invalid"|"save"|null>(null);
  const [busy,setBusy]=useState(false),[dragging,setDragging]=useState(false);
  const panel=useRef<HTMLElement>(null);
  const body=useRef<HTMLDivElement>(null);
  const draggingRef=useRef(false);
  const restoreFocus=useRef(false);
  const lock=useRef(false);
  const initial=useRef(geometry);
  const focus=useRef<HTMLSelectElement>(null);
  useEffect(()=>{if(panel.current)core.focusGeometryForEdit(initial.current,panel.current);focus.current?.focus({preventScroll:true});return()=>core.clearGeometryEdit();},[core]);
  useEffect(()=>{
    if(!dragging && restoreFocus.current){
      restoreFocus.current=false;
      if(document.activeElement===document.body) focus.current?.focus({preventScroll:true});
    }
  },[dragging]);
  useEffect(()=>{ if(error && body.current) body.current.scrollTop=0; },[error]);
  const parse=(next:Pair[])=>parseCoordinates(type,next.map(p=>p.join(" ")).join("\n"));
  function change(next:Pair[],index:number){
    try{parse(next);}
    catch{setError("invalid");return;}
    if (next.length === points.length && next.every((p,i) => p[0] === points[i][0] && p[1] === points[i][1])) { setError(null); setInsert(false); return; }
    setHistory(xs=>[...xs.slice(-49),points]);setPoints(next);setActive(index);setError(null);setInsert(false);
  }
  useEffect(()=>{
    core.showGeometryEdit(points,type==="Polygon",active,(point,vertex)=>{
      if(lock.current||draggingRef.current)return;
      if (!insert && vertex !== null && vertex >= 0 && vertex < points.length) { setActive(vertex); setError(null); return; }
      const next=points.slice();
      const index=insert?active+1:active;
      if(insert)next.splice(index,0,point);else next[index]=point;
      change(next,index);
    },{
      enabled: !insert && !busy,
      select: index => { if(!lock.current){setActive(index);setInsert(false);setError(null);} },
      move: (index,point) => { if(!lock.current){const next=points.slice();next[index]=point;change(next,index);} },
      dragging: value => {
        if(value) restoreFocus.current=!!panel.current?.contains(document.activeElement);
        draggingRef.current=value;setDragging(value);
      }
    });
  });
  async function save(){
    if(lock.current||draggingRef.current)return;
    let next:Geometry;
    try{next=parse(points);}catch{setError("invalid");return;}
    lock.current=true;setBusy(true);setError(null);
    try{await onCommit(next);onClose();}
    catch{setError("save");}
    finally{lock.current=false;setBusy(false);}
  }
  const minimum=type==="Polygon"?3:type==="LineString"?2:1;
  const locked=busy||dragging;
  return <section ref={panel} className="drawbar geometry-edit" role="region" aria-label={t.editGeometry} onKeyDown={e => { if (e.key === "Escape" && !lock.current) { e.preventDefault(); onClose(); } }}>
    <div ref={body} className="geometry-edit-body">
    {error&&<p role="alert">{error==="invalid"?t.geometryInvalid:t.geometrySaveFailed}</p>}
    <p>{type === "Point" ? t.geometryPointInstructions : t.geometryInstructions}</p>
    <p role="status">{dragging ? t.geometryDragging : `${t.vertexCount(points.length)} · ${t.vertex} ${active + 1}`}</p>
    <label>{t.vertex} <select ref={focus} aria-label={t.vertex} value={active} disabled={locked} onChange={e=>{setActive(Number(e.target.value));setInsert(false);}}>
      {points.map((_,i)=><option key={i} value={i}>{i+1}</option>)}
    </select></label>
    <div className="row-buttons">
      {type!=="Point"&&<>
      <button aria-pressed={!insert} disabled={locked} onClick={()=>setInsert(false)}>{t.moveVertex}</button>
      <button aria-pressed={insert} disabled={locked||points.length>=200} onClick={()=>setInsert(true)}>{t.insertVertex}</button>
      <button disabled={locked||points.length<=minimum} onClick={()=>change(points.filter((_,i)=>i!==active),Math.min(active,points.length-2))}>{t.removeVertex}</button>
      </>}
      <button disabled={locked||!history.length} onClick={()=>{const previous=history[history.length-1];setHistory(history.slice(0,-1));setPoints(previous);setActive(Math.min(active,previous.length-1));setInsert(false);setError(null);}}>{t.undoGeometry}</button>
    </div>
    </div>
    <div className="row-buttons geometry-edit-actions">
      <button className="primary" disabled={locked} onClick={()=>void save()}>{busy?t.saving:t.geometrySave}</button>
      <button disabled={locked} onClick={onClose}>{t.geometryCancel}</button>
    </div>
  </section>;
}
