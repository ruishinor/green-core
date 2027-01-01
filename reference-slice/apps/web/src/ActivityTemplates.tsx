import {useRef,useState} from "react";
import {Button} from "react-aria-components";
import {t} from "./i18n.ts";
import {HelpHint} from "./HelpHint.tsx";
import {templateTasks,type TemplateId} from "./activity-templates.ts";
import type {LocalItem} from "./local-db.ts";

export function ActivityTemplates({onApply,disabled}:{onApply:(id:TemplateId,indices:number[])=>Promise<{added:LocalItem[];skipped:number}>;disabled:boolean}){
 const [id,setId]=useState<TemplateId>("cleanup");
 const [indices,setIndices]=useState<number[]>(()=>templateTasks("cleanup").map((_,i)=>i));
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 const [message,setMessage]=useState("");
 const [failed,setFailed]=useState(false);
 async function apply(){
   if(lock.current||disabled||!indices.length)return;
   lock.current=true;setBusy(true);setFailed(false);setMessage("");
   try{const result=await onApply(id,indices);setMessage(t.templateResult(result.added.length,result.skipped));}
   catch{setFailed(true);setMessage(t.templateFailed);}
   finally{lock.current=false;setBusy(false);}
 }
 return <details className="activity-templates">
   <summary>{t.templates}</summary>
   <HelpHint label={t.templates} text={t.templateDisclosure}>
   <label>{t.templateChoice}<select aria-label={t.templateChoice} disabled={busy||disabled} value={id} onChange={e=>{
      const next=e.target.value as TemplateId;setId(next);setIndices(templateTasks(next).map((_,i)=>i));setMessage("");
   }}>{(Object.keys(t.activityTemplates) as TemplateId[]).map(key=><option key={key} value={key}>{t.activityTemplates[key].title}</option>)}</select></label>
   </HelpHint>
   <fieldset disabled={busy||disabled}><legend>{t.templateSelection}</legend>
     {templateTasks(id).map((title,i)=><label key={i}><input type="checkbox" checked={indices.includes(i)} onChange={e=>{
       const checked=e.target.checked;setIndices(old=>checked?[...old,i].sort((a,b)=>a-b):old.filter(n=>n!==i));setMessage("");
     }}/>{title}</label>)}
   </fieldset>
   <Button isDisabled={busy||disabled||!indices.length} onPress={()=>void apply()}>{t.addTemplateTasks}</Button>
   {message&&<p role={failed?"alert":"status"}>{message}</p>}
 </details>;
}
