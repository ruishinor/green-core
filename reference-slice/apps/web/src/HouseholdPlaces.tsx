import { ActionButton } from "./ui/ActionButton.tsx";
import {useRef,useState} from "react";
import {Button} from "react-aria-components";
import type {LocalItem} from "./local-db.ts";
import {householdPlaceRows} from "./household-places.ts";
import {t} from "./i18n.ts";
export function HouseholdPlaces({items,disabled,canFocus,onLink,onFocus}:{items:readonly LocalItem[];disabled:boolean;canFocus:boolean;onLink:(task:string,expected:string|null,target:string|null)=>Promise<void>;onFocus:(item:LocalItem)=>void}){
 const {tasks,points}=householdPlaceRows(items);
 const lock=useRef(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState<"saved"|"failed"|null>(null);
 async function choose(task:LocalItem,target:string|null){
  if(lock.current||disabled)return;
  lock.current=true;setBusy(true);setMessage(null);
  try{await onLink(task.id,task.relatedItemId??null,target);setMessage("saved");}
  catch{setMessage("failed");}
  finally{lock.current=false;setBusy(false);}
 }
 return <details>
  <summary>{t.householdPlaces}</summary>
  {!!tasks.length&&<p>{t.householdPlacesDisclosure} {t.householdContactDisclosure}</p>}
  {!tasks.length&&<p>{t.householdPlaceEmpty}</p>}
  {tasks.map(({task,point})=><div className="household-place" key={task.id}>
   <label>{t.householdPlaceLabel(task.title||t.untitled("task"))}
    <select aria-label={t.householdPlaceLabel(task.title||t.untitled("task"))} value={task.relatedItemId??""} disabled={busy||disabled} onChange={event=>void choose(task,event.target.value||null)}>
     <option value="">{t.householdPlaceNone}</option>
     {task.relatedItemId&&!point&&<option value={task.relatedItemId}>{t.householdPlaceUnavailable}</option>}
     {points.map(row=><option key={row.id} value={row.id}>{row.title||t.untitled(row.kind)}</option>)}
    </select>
   </label>
   {point&&canFocus&&<ActionButton icon="show" label={t.showOnMap} isDisabled={busy||disabled} onPress={()=>onFocus(point)}/>}
  </div>)}
  {message&&<p role={message==="failed"?"alert":"status"}>{message==="failed"?t.householdPlaceFailed:t.householdPlaceSaved}</p>}
 </details>;
}
