import {useEffect,useRef,useState} from "react";
import {liveQuery} from "dexie";
import {PreparednessDB,readPreparedness,savePreparedness,removePreparedness,type PreparednessRecord} from "./preparedness.ts";
import type {WorkspaceMode} from "./workspace-mode.ts";
import {t} from "./i18n.ts";
import {HelpHint} from "./HelpHint.tsx";
import {CopyContent} from "./CopyContent.tsx";
import {LocationSearch} from "./LocationSearch.tsx";

export function PreparednessPanel({mode,online,onBusy,canFocus,onFocus,libraryMode=false,libraryQuery=""}:{mode:WorkspaceMode;online:boolean;libraryMode?:boolean;libraryQuery?:string;onBusy?:(busy:boolean)=>void;canFocus:boolean;onFocus:(place:Extract<PreparednessRecord,{kind:"place"}>)=>void}){
 const [db]=useState(()=>new PreparednessDB(mode));
 const [records,setRecords]=useState<PreparednessRecord[]>([]),[ready,setReady]=useState(false);
 const [kind,setKind]=useState<"place"|"contact">("place"),[editing,setEditing]=useState<PreparednessRecord>();
 const [label,setLabel]=useState(""),[longitude,setLon]=useState(""),[latitude,setLat]=useState(""),[method,setMethod]=useState("");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[failed,setFailed]=useState(false),[removeId,setRemoveId]=useState<string>();
 const [placeText,setPlaceText]=useState("");
 const [coordsOpen,setCoordsOpen]=useState(false);
 const lock=useRef(false);
 const labelInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{const sub=liveQuery(()=>readPreparedness(db)).subscribe({next:rows=>{setRecords(rows);setReady(true);},error:()=>{setReady(false);setFailed(true);setMessage(t.preparednessFailed);}});
 return()=>{sub.unsubscribe();db.close();};},[db]);
 function reset(){setCoordsOpen(false);setPlaceText("");setEditing(undefined);setLabel("");setLon("");setLat("");setMethod("");setRemoveId(undefined);}
 function edit(row:PreparednessRecord){setCoordsOpen(false);setPlaceText("");setEditing(row);setKind(row.kind);setLabel(row.label);setRemoveId(undefined);if(row.kind==="place"){setLon(String(row.longitude));setLat(String(row.latitude));setMethod("");}else{setMethod(row.method);setLon("");setLat("");}if(libraryMode)labelInput.current?.focus();}
 async function save(){
  if(lock.current||!ready)return;lock.current=true;onBusy?.(true);setBusy(true);setFailed(false);setMessage("");
  try{
   if(kind==="place"&&(!longitude.trim()||!latitude.trim()))throw Error("Missing coordinates");
   await savePreparedness(db,kind==="place"?{kind,label,longitude:Number(longitude.replace(",",".")),latitude:Number(latitude.replace(",","."))}:{kind,label,method},editing);
   reset();setMessage(t.preparednessSaved);
  }catch{setFailed(true);setMessage(t.preparednessFailed);}
  finally{lock.current=false;onBusy?.(false);setBusy(false);}
 }
 async function remove(row:PreparednessRecord){
  if(lock.current||removeId!==row.id)return;lock.current=true;onBusy?.(true);setBusy(true);setMessage("");setFailed(false);
  try{await removePreparedness(db,row);if(editing?.id===row.id)reset();setRemoveId(undefined);setMessage(t.preparednessDeleted);}
  catch{setFailed(true);setMessage(t.preparednessFailed);}
  finally{lock.current=false;onBusy?.(false);setBusy(false);}
 }
 return <details className="preparedness-panel" open={libraryMode||undefined}><summary>{t.preparedness}</summary>
  <p>{mode==="exercise"?t.preparednessExercise:t.preparednessPrivate}</p>
  <HelpHint label={t.preparedness} text={t.preparednessBackupDisclosure}/>
  <fieldset disabled={!ready||busy}><legend>{editing?t.preparednessEdit:t.preparednessAdd}</legend>
   <label>{t.preparednessType}<select disabled={!!editing} value={kind} onChange={e=>{reset();setKind(e.target.value as "place"|"contact");}}><option value="place">{t.preparednessPlace}</option><option value="contact">{t.preparednessContact}</option></select></label>
   <label>{t.preparednessLabel}<input ref={labelInput} maxLength={100} value={label} onChange={e=>setLabel(e.target.value)}/></label>
   {kind==="place"?<>
     {mode!=="exercise"&&<LocationSearch online={online} disabled={busy||!ready} pick onSelect={result=>{setLon(String(result.lon));setLat(String(result.lat));setPlaceText([result.title,result.detail].filter(Boolean).join(" · "));}} onCoordinate={point=>{setLon(String(point[0]));setLat(String(point[1]));setPlaceText("");}}/>}
     {longitude.trim()&&latitude.trim()&&<p className="location-chosen" role="status">{placeText||t.locationChosen}</p>}
     <details className="preparedness-coordinates" open={coordsOpen} onToggle={e=>setCoordsOpen(e.currentTarget.open)}><summary>{t.locationCoordinatesOption}</summary>
       <label>{t.preparednessLongitude}<input inputMode="decimal" value={longitude} onChange={e=>{setPlaceText("");setLon(e.target.value);}}/></label>
       <label>{t.preparednessLatitude}<input inputMode="decimal" value={latitude} onChange={e=>{setPlaceText("");setLat(e.target.value);}}/></label>
     </details>
   </>:<label>{t.preparednessMethod}<input maxLength={160} value={method} onChange={e=>setMethod(e.target.value)}/></label>}
   <button onClick={()=>void save()}>{t.save}</button>{editing&&<button onClick={reset}>{t.cancel}</button>}
  </fieldset>
  <ul>{records.filter(row=>!libraryQuery.trim()||`${row.label} ${row.kind==="contact"?row.method:""}`.toLocaleLowerCase().includes(libraryQuery.trim().toLocaleLowerCase())).map(row=><li key={row.id}><div className="copy-row">{libraryMode?<button type="button" className="row" disabled={busy} onClick={()=>edit(row)}>{row.label}</button>:<strong>{row.label}</strong>}{row.kind==="contact"&&<CopyContent value={[row.label,row.method].filter(Boolean).join("\n")} label={t.contactDetails}/>}</div><div className="copy-row"><p>{row.kind==="place"?t.preparednessPlace:t.preparednessContact+(row.method?": "+row.method:"")}</p>{row.kind==="contact"&&<CopyContent value={row.method} label={t.contactMethod}/>}</div>
   <div className="row-buttons">{row.kind==="place"&&<button disabled={!canFocus||busy||!!editing||!!label||!!longitude||!!latitude||!!method||!!removeId} onClick={()=>onFocus(row)}>{t.showOnMap}</button>}<button disabled={busy} onClick={()=>edit(row)}>{t.edit}</button><button disabled={busy} onClick={()=>setRemoveId(row.id)}>{t.delete}</button>
   {removeId===row.id&&<><button className="danger" disabled={busy} onClick={()=>void remove(row)}>{t.preparednessConfirmDelete}</button><button disabled={busy} onClick={()=>setRemoveId(undefined)}>{t.cancel}</button></>}</div></li>)}</ul>
  {message&&<p role={failed?"alert":"status"}>{message}</p>}
 </details>;
}
