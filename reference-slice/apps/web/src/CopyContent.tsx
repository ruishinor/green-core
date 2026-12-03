import {useEffect,useRef,useState} from "react";
import {t} from "./i18n.ts";
import {announce} from "./ui/announce.tsx";
export function CopyContent({value,label}:{value:string;label:string}){
 const latest=useRef(value);latest.current=value;
 const [state,setState]=useState<"idle"|"copied"|"failed">("idle");
 useEffect(()=>{setState("idle");},[value]);
 useEffect(()=>{if(state==="idle")return;const timer=window.setTimeout(()=>setState("idle"),2500);return()=>window.clearTimeout(timer);},[state]);
 if(!value.trim())return null;
 async function copy(){try{await navigator.clipboard.writeText(value);if(latest.current===value){setState("copied");announce(t.contentCopied);}}catch{if(latest.current===value){setState("failed");announce(t.contentCopyFailed,true);}}}
 return <span className="copy-content"><button type="button" className="copy-content-button" aria-label={t.copyField(label)} title={t.copyField(label)} onClick={()=>void copy()}>
 <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{state==="copied"?<path d="m5 12 4 4L19 6"/>:<><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>}</svg>
 </button>{/* Visible echo only; the persistent announcer speaks it (GC-UX-319). */}{state!=="idle"&&<span className="copy-feedback" aria-hidden="true">{state==="copied"?t.contentCopied:t.contentCopyFailed}</span>}</span>;
}
