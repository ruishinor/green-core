import { ActionButton } from "./ui/ActionButton.tsx";
import {useState,useRef} from "react";
import {Button} from "react-aria-components";
import {t} from "./i18n.ts";
// Shown inside Settings. The rename form opens in place: a popover inside the
// Settings popover would close Settings and lose the form.
export function WorkspaceName({name,disabled,onSave}:{name:string;disabled:boolean;onSave:(value:string)=>Promise<void>}){
 const [draft,setDraft]=useState(name),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[editing,setEditing]=useState(false);
 const lock=useRef(false);
 return <div className="ws-name workspace-name">
 {!editing&&<><strong title={name||t.workspacePersonal}>{name||t.workspacePersonal}</strong>
 <Button className="workspace-rename" isDisabled={disabled} aria-label={t.renameWorkspace} onPress={()=>{setDraft(name);setFailed(false);setEditing(true);}}>
 <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5 4 4M4 20l4-1L20 7l-4-4L4 15z"/></svg></Button></>}
 {editing&&<form className="workspace-name-dialog" aria-label={t.renameWorkspace} onKeyDown={e=>{if(e.key==="Escape"&&!busy){e.stopPropagation();setEditing(false);}}} onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setFailed(false);try{await onSave(draft);setEditing(false);}catch{setFailed(true);}finally{lock.current=false;setBusy(false);}}}>
 <label>{t.workspaceName}<input autoFocus maxLength={80} value={draft} placeholder={t.workspacePersonal} disabled={busy} onChange={e=>setDraft(e.target.value)}/></label>
 {failed&&<p role="alert">{t.actionFailed}</p>}
 <div className="row-buttons"><ActionButton icon="save" label={t.save} type="submit" className="primary" isDisabled={busy}/><Button isDisabled={busy} onPress={()=>setEditing(false)}>{t.cancel}</Button></div></form>}</div>;
}
