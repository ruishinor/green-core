import { useEffect, useRef, useState } from "react";
import type { Geometry } from "@gc/domain";
import { coordinateText, parseCoordinates, type EditableShape } from "./coordinate-geometry.ts";
import { t } from "./i18n.ts";

export function CoordinateDialog({geometry,onClose,onCommit}:{geometry?:Geometry,onClose:()=>void,onCommit:(shape:Geometry)=>Promise<void>}) {
  const dialog=useRef<HTMLDialogElement>(null), lock=useRef(false);
  const [type,setType]=useState<Exclude<EditableShape,"Point">>(geometry?.type==="Polygon"?"Polygon":"LineString");
  const [text,setText]=useState(()=>geometry?coordinateText(geometry)??"":"");
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  useEffect(()=>{dialog.current?.showModal();},[]);
  async function save(){
    if(lock.current)return;
    let shape:Geometry;
    try{shape=parseCoordinates(type,text);}catch{setError(t.shapeCoordinateInvalid);return;}
    lock.current=true;setBusy(true);setError("");
    try{await onCommit(shape);dialog.current?.close();onClose();}
    catch{setError(t.shapeCoordinateSaveFailed);}
    finally{lock.current=false;setBusy(false);}
  }
  function close(){if(!lock.current){dialog.current?.close();onClose();}}
  return <dialog ref={dialog} className="archive-dialog" aria-labelledby="coordinate-title"
    onCancel={e=>{e.preventDefault();close();}}>
    <h2 id="coordinate-title">{geometry?t.shapeCoordinateEdit:t.shapeCoordinateCreate}</h2>
    {!geometry&&<label>{t.filterKind}<select value={type} disabled={busy} onChange={e=>{setType(e.target.value as Exclude<EditableShape,"Point">);setError("");}}>
      <option value="LineString">{t.line}</option><option value="Polygon">{t.area}</option>
    </select></label>}
    <p id="coordinate-help">{t.shapeCoordinateHelp}</p>
    <label>{t.shapeCoordinatePairs}<textarea aria-describedby="coordinate-help" rows={6} maxLength={16000} value={text} disabled={busy}
      style={{width:"100%",boxSizing:"border-box",font:"inherit",background:"var(--bg)",color:"var(--fg)"}}
      onChange={e=>{setText(e.target.value);setError("");}} /></label>
    {error&&<p role="alert">{error}</p>}
    <button className="primary" disabled={busy} onClick={()=>void save()}>{busy?t.saving:t.shapeCoordinateSave}</button>
    <button disabled={busy} onClick={close}>{t.cancel}</button>
  </dialog>;
}
