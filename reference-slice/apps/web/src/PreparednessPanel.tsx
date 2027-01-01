import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { ActionButton } from "./ui/ActionButton.tsx";
import { contactActions } from "./contact-actions.ts";
import {useEffect,useRef,useState} from "react";
import {liveQuery} from "dexie";
import {PreparednessDB,readPreparedness,savePreparedness,removePreparedness,setTemplateEligible,type PreparednessRecord,type PlaceAddress} from "./preparedness.ts";
import type {WorkspaceMode} from "./workspace-mode.ts";
import {t} from "./i18n.ts";
import {HelpHint} from "./HelpHint.tsx";
import {CopyContent} from "./CopyContent.tsx";
import {LocationSearch} from "./LocationSearch.tsx";

export function PreparednessPanel({mode,online,onBusy,canFocus,onFocus,libraryMode=false,libraryQuery=""}:{mode:WorkspaceMode;online:boolean;libraryMode?:boolean;libraryQuery?:string;onBusy?:(busy:boolean)=>void;canFocus:boolean;onFocus:(place:Extract<PreparednessRecord,{kind:"place"}>)=>void}){
 const [db]=useState(()=>new PreparednessDB(mode));
 const [records,setRecords]=useState<PreparednessRecord[]>([]),[ready,setReady]=useState(false);
 const [kind,setKind]=useState<"place"|"contact">("place"),[editing,setEditing]=useState<PreparednessRecord>();
 const [label,setLabel]=useState(""),[note,setNote]=useState(""),[longitude,setLon]=useState(""),[latitude,setLat]=useState(""),[method,setMethod]=useState("");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[failed,setFailed]=useState(false),[removeId,setRemoveId]=useState<string>();
 const [placeText,setPlaceText]=useState("");
 const [address,setAddress]=useState<PlaceAddress>();
 const [coordsOpen,setCoordsOpen]=useState(false);
 const lock=useRef(false);
 const editor=useRef<HTMLDialogElement>(null);
 const discard=useRef<HTMLDialogElement>(null);
 const [formOpen,setFormOpen]=useState(false);
 const changed = editing
   ? label!==editing.label || note!==(editing.note??"") || (editing.kind==="contact"
      ? method!==editing.method
      : longitude!==String(editing.longitude) || latitude!==String(editing.latitude) || address!==editing.address)
   : !!(label||note||longitude||latitude||method);
 function openForm(){setMessage("");setFailed(false);setFormOpen(true);}
 function closeForm(){editor.current?.close();setFormOpen(false);reset();}
 function requestClose(){
  if(lock.current)return;
  if(changed)discard.current?.showModal();
  else closeForm();
 }
 const backdrop=useBackdropClose(requestClose);
 useEffect(()=>{if(formOpen&&!editor.current?.open)editor.current?.showModal();},[formOpen]);
 useEffect(()=>{const sub=liveQuery(()=>readPreparedness(db)).subscribe({next:rows=>{setRecords(rows);setReady(true);},error:()=>{setReady(false);setFailed(true);setMessage(t.preparednessFailed);}});
 return()=>{sub.unsubscribe();db.close();};},[db]);
 function reset(){setCoordsOpen(false);setPlaceText("");setAddress(undefined);setEditing(undefined);setLabel("");setNote("");setLon("");setLat("");setMethod("");setRemoveId(undefined);}
 function edit(row:PreparednessRecord){setCoordsOpen(false);setPlaceText(row.kind==="place"?row.address?.label??"":"");setAddress(row.kind==="place"?row.address:undefined);setEditing(row);setKind(row.kind);setLabel(row.label);setNote(row.note??"");setRemoveId(undefined);if(row.kind==="place"){setLon(String(row.longitude));setLat(String(row.latitude));setMethod("");}else{setMethod(row.method);setLon("");setLat("");}openForm();}
 async function save(){
  if(lock.current||!ready)return;lock.current=true;onBusy?.(true);setBusy(true);setFailed(false);setMessage("");
  try{
   if(kind==="place"&&(!longitude.trim()||!latitude.trim()))throw Error("Missing coordinates");
   const extra=note.trim()?{note:note.trim()}:{};
   await savePreparedness(db,kind==="place"?{kind,label,longitude:Number(longitude.replace(",",".")),latitude:Number(latitude.replace(",",".")),...(address?{address}:{}),...extra}:{kind,label,method,...extra},editing);
   closeForm();setMessage(t.preparednessSaved);
  }catch{setFailed(true);setMessage(t.preparednessFailed);}
  finally{lock.current=false;onBusy?.(false);setBusy(false);}
 }
 // Show the choice at once; the stored value replaces it when the write is read back.
 const [override,setOverride]=useState<Record<string,boolean>>({});
 useEffect(()=>setOverride(o=>Object.fromEntries(Object.entries(o).filter(([id,on])=>records.find(r=>r.id===id)?.templateEligible!==on&&records.some(r=>r.id===id)))),[records]);
 const isEligible=(row:PreparednessRecord)=>override[row.id]??!!row.templateEligible;
 async function eligible(ids:string[],on:boolean){
  if(lock.current||!ids.length)return;lock.current=true;setBusy(true);setFailed(false);setMessage("");
  setOverride(o=>({...o,...Object.fromEntries(ids.map(id=>[id,on]))}));
  try{await setTemplateEligible(db,ids,on);}
  catch{setOverride(o=>Object.fromEntries(Object.entries(o).filter(([id])=>!ids.includes(id))));setFailed(true);setMessage(t.preparednessFailed);}
  finally{lock.current=false;setBusy(false);}
 }
 async function remove(row:PreparednessRecord){
  if(lock.current||removeId!==row.id)return;lock.current=true;onBusy?.(true);setBusy(true);setMessage("");setFailed(false);
  try{await removePreparedness(db,row);if(editing?.id===row.id)reset();setRemoveId(undefined);setMessage(t.preparednessDeleted);}
  catch{setFailed(true);setMessage(t.preparednessFailed);}
  finally{lock.current=false;onBusy?.(false);setBusy(false);}
 }
 // G2 (handbook Part 5B): in Resources this is the private group, a labelled section, not a disclosure.
 const Wrap=libraryMode?"section":"details";
 return <Wrap className={libraryMode?"preparedness-panel private-group":"preparedness-panel"} aria-labelledby={libraryMode?"private-group-title":undefined}>
  {libraryMode?<div className="section-head"><HelpHint label={t.privateGroup} text={`${t.privateGroupHelp} ${t.preparednessBackupDisclosure}`}><h3 id="private-group-title" className="private-group-title"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>{t.privateGroup}</h3></HelpHint></div>:<summary>{t.preparedness}</summary>}
  {!libraryMode&&<HelpHint label={t.preparedness} text={t.preparednessBackupDisclosure}/>}
  <button type="button" className="add-private" disabled={!ready||busy} onClick={()=>{reset();setKind("place");openForm();}}>{t.preparednessAdd}</button>
  <dialog className="save-dialog private-editor" ref={editor} aria-labelledby="private-editor-title" {...backdrop}
    onCancel={e=>{if(e.target===e.currentTarget){e.preventDefault();requestClose();}}}>
   <DialogHead id="private-editor-title" title={editing?t.preparednessEdit:t.preparednessAdd} onClose={requestClose} isDisabled={busy}>
     <ActionButton icon="save" className="primary" label={t.save} isDisabled={!ready||busy} onPress={()=>void save()}/>
   </DialogHead>
   <p className="section-lead">{mode==="exercise"?t.preparednessExercise:t.preparednessPrivate}</p>
   {formOpen&&<fieldset disabled={!ready||busy} aria-labelledby="private-editor-title">
   <label>{t.preparednessType}<select aria-label={t.preparednessType} disabled={!!editing} value={kind} onChange={e=>setKind(e.target.value as "place"|"contact")}><option value="place">{t.preparednessPlace}</option><option value="contact">{t.preparednessContact}</option></select></label>
   <label>{t.preparednessLabel}<input maxLength={100} value={label} onChange={e=>setLabel(e.target.value)}/></label>
   {kind==="place"?<>
     <div className="private-position">
     {mode!=="exercise"&&<LocationSearch online={online} disabled={busy||!ready} pick onSelect={result=>{setLon(String(result.lon));setLat(String(result.lat));const text=[result.title,result.detail].filter(Boolean).join(" · ");setPlaceText(text);setAddress({label:text.slice(0,200),method:result.kind});}} onCoordinate={point=>{setLon(String(point[0]));setLat(String(point[1]));setPlaceText("");setAddress(undefined);}}/>}
     <details className="preparedness-coordinates" open={coordsOpen} onToggle={e=>setCoordsOpen(e.currentTarget.open)}><summary>{t.locationCoordinatesOption}</summary>
       <label>{t.preparednessLatitude}<input inputMode="decimal" value={latitude} onChange={e=>{setPlaceText("");setAddress(undefined);setLat(e.target.value);}}/></label>
       <label>{t.preparednessLongitude}<input inputMode="decimal" value={longitude} onChange={e=>{setPlaceText("");setAddress(undefined);setLon(e.target.value);}}/></label>
     </details>
     </div>
     {!coordsOpen&&longitude.trim()&&latitude.trim()&&<p className="location-chosen" role="status">{placeText||t.locationChosen}</p>}
   </>:<label>{t.preparednessMethod}<input maxLength={160} value={method} onChange={e=>setMethod(e.target.value)}/></label>}
   <label>{t.preparednessNote}<textarea rows={2} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label>
   </fieldset>}
   {formOpen&&message&&failed&&<p role="alert">{message}</p>}
   <dialog ref={discard} className="save-dialog gc-confirm" role="alertdialog" aria-labelledby="private-discard-question">
    <h2 id="private-discard-question">{t.discardQuestion}</h2>
    <div className="row-buttons"><button type="button" onClick={()=>discard.current?.close()}>{t.keepEditing}</button>
     <button type="button" className="danger" onClick={()=>{discard.current?.close();setMessage("");closeForm();}}>{t.discardChanges}</button>
    </div>
   </dialog>
  </dialog>
  <ul>{records.filter(row=>!libraryQuery.trim()||`${row.label} ${row.kind==="contact"?row.method:""} ${row.note??""}`.toLocaleLowerCase().includes(libraryQuery.trim().toLocaleLowerCase())).map(row=><li key={row.id}><div className="copy-row">{libraryMode?<button type="button" className="row" disabled={busy} onClick={()=>edit(row)}>{row.label}</button>:<strong>{row.label}</strong>}{row.kind==="contact"&&<CopyContent value={[row.label,row.method].filter(Boolean).join("\n")} label={t.contactDetails}/>}</div><div className="copy-row"><p>{row.kind==="place"?t.preparednessPlace+(row.address?": "+row.address.label:""):t.preparednessContact+(row.method?": "+row.method:"")}</p>{row.kind==="contact"&&<CopyContent value={row.method} label={t.contactMethod}/>}</div>{row.kind==="contact"&&<ContactLinks method={row.method} name={row.label}/>}{row.note&&<p className="row-note">{row.note}</p>}
   <div className="row-buttons">{row.kind==="place"&&<ActionButton icon="show" label={t.showOnMap} isDisabled={!canFocus||busy||!!editing||!!label||!!longitude||!!latitude||!!method||!!removeId} onPress={()=>onFocus(row)}/>}<button disabled={busy} onClick={()=>edit(row)}>{t.edit}</button><button disabled={busy} onClick={()=>setRemoveId(row.id)}>{t.delete}</button>
   {removeId===row.id&&<><button className="danger" disabled={busy} onClick={()=>void remove(row)}>{t.preparednessConfirmDelete}</button><button disabled={busy} onClick={()=>setRemoveId(undefined)}>{t.cancel}</button></>}</div></li>)}</ul>
  {libraryMode&&mode==="personal"&&records.length>0&&<details className="template-eligibility"><summary>{t.templateUseInTemplates}</summary>
   <div className="row-buttons"><HelpHint label={t.templateUseInTemplates} text={t.templateUseHelp}/><button type="button" disabled={busy||records.every(isEligible)} onClick={()=>void eligible(records.filter(r=>!isEligible(r)).map(r=>r.id),true)}>{t.selectAll}</button>
    <button type="button" disabled={busy||!records.some(isEligible)} onClick={()=>void eligible(records.filter(isEligible).map(r=>r.id),false)}>{t.deselectAll}</button></div>
   <fieldset disabled={busy}><legend className="visually-hidden">{t.templateUseInTemplates}</legend>
    {records.map(row=><label key={row.id} className="template-check"><input type="checkbox" checked={isEligible(row)} onChange={e=>void eligible([row.id],e.currentTarget.checked)}/>{row.label} <span className="row-kind">{row.kind==="place"?t.preparednessPlace:t.preparednessContact}</span></label>)}
   </fieldset>
  </details>}
  {!formOpen&&message&&<p role={failed?"alert":"status"}>{message}</p>}
 </Wrap>;
}

function ContactLinks({method,name}:{method:string;name:string}){
  const actions=contactActions(method);
  if(!actions.length)return null;
  return <p className="contact-actions">{actions.map(a=><a key={a.kind} href={a.href} aria-label={`${t.contactActions[a.kind]} ${name}`}>{t.contactActions[a.kind]}</a>)}</p>;
}
