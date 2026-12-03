import {useState,useRef} from "react";
import {Button,DialogTrigger,Popover,Dialog} from "react-aria-components";
import {t} from "./i18n.ts";
export function WorkspaceName({name,disabled,onSave}:{name:string;disabled:boolean;onSave:(value:string)=>Promise<void>}){
 const [draft,setDraft]=useState(name),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const lock=useRef(false);
 return <div className="ws-name workspace-name"><strong title={name||t.workspacePersonal}>{name||t.workspacePersonal}</strong>
 <DialogTrigger><Button className="workspace-rename" isDisabled={disabled} aria-label={t.renameWorkspace} onPress={()=>{setDraft(name);setFailed(false);}}>
 <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5 4 4M4 20l4-1L20 7l-4-4L4 15z"/></svg></Button>
 <Popover placement="bottom start" isNonModal={false} isKeyboardDismissDisabled={busy} shouldCloseOnInteractOutside={()=>!lock.current}><Dialog className="details workspace-name-dialog" aria-label={t.renameWorkspace}>{({close})=><form onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setFailed(false);try{await onSave(draft);close();}catch{setFailed(true);}finally{lock.current=false;setBusy(false);}}}>
 <label>{t.workspaceName}<input autoFocus maxLength={80} value={draft} placeholder={t.workspacePersonal} disabled={busy} onChange={e=>setDraft(e.target.value)}/></label>
 {failed&&<p role="alert">{t.actionFailed}</p>}
 <div className="row-buttons"><button type="submit" className="primary" disabled={busy}>{t.save}</button><Button isDisabled={busy} onPress={close}>{t.cancel}</Button></div></form>}</Dialog></Popover></DialogTrigger></div>;
}
