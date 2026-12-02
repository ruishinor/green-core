import {useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {t} from "./i18n.ts";

/** Optional help, never the only location of an essential warning or action. */
export function HelpHint({label,text,children}:{label:string;text:string;children?:ReactNode}){
 const id=useId(),anchor=useRef<HTMLButtonElement>(null),bubble=useRef<HTMLSpanElement>(null);
 const [open,setOpen]=useState(false),pinned=useRef(false),focused=useRef(false),timer=useRef<number|undefined>(undefined);
 function clear(){if(timer.current!==undefined){window.clearTimeout(timer.current);timer.current=undefined;}}
 function show(){clear();setOpen(true);}
 function close(){clear();pinned.current=false;setOpen(false);}
 function leave(){clear();if(!pinned.current&&!focused.current)timer.current=window.setTimeout(()=>setOpen(false),160);}
 useEffect(()=>()=>{if(timer.current!==undefined)window.clearTimeout(timer.current);},[]);
 useEffect(()=>{
  if(!open)return;
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!anchor.current?.contains(e.target)&&!bubble.current?.contains(e.target))close();};
  const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}};
  document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",escape,true);
  return()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape,true);};
 },[open]);
 useLayoutEffect(()=>{
  if(!open)return;
  const place=()=>{
   const a=anchor.current?.getBoundingClientRect(),b=bubble.current;if(!a||!b)return;
   const v=window.visualViewport,x=v?.offsetLeft??0,y=v?.offsetTop??0,w=v?.width??innerWidth,h=v?.height??innerHeight;
   b.style.maxWidth=Math.max(0,Math.min(304,w-16))+"px";
   b.style.maxHeight=Math.max(0,h-16)+"px";
   const size=b.getBoundingClientRect();
   b.style.left=Math.max(x+8,Math.min(a.right-size.width,x+w-size.width-8))+"px";
   b.style.top=(a.bottom+size.height+8<=y+h?a.bottom+4:Math.max(y+8,a.top-size.height-4))+"px";
   b.style.visibility="visible";
  };
  place();window.addEventListener("resize",place);window.addEventListener("scroll",place,true);
  window.visualViewport?.addEventListener("resize",place);window.visualViewport?.addEventListener("scroll",place);
  return()=>{window.removeEventListener("resize",place);window.removeEventListener("scroll",place,true);window.visualViewport?.removeEventListener("resize",place);window.visualViewport?.removeEventListener("scroll",place);};
 },[open,text]);
 const host=anchor.current?.closest("dialog, .react-aria-Popover")??document.body;
 return <div className={children?"help-line":"help-line help-alone"}>{children}
  <button type="button" ref={anchor} className="help-trigger" aria-label={t.helpAbout(label)} aria-expanded={open} aria-describedby={open?id:undefined}
   onPointerEnter={e=>{if(e.pointerType==="mouse")show();}} onPointerLeave={leave}
   onFocus={()=>{focused.current=true;show();}} onBlur={()=>{focused.current=false;close();}}
   onClick={()=>{if(pinned.current)close();else{pinned.current=true;show();}}}><span aria-hidden="true">i</span></button>
  {open&&createPortal(<span ref={bubble} id={id} role="tooltip" className="help-bubble" onPointerEnter={clear} onPointerLeave={leave}>{text}</span>,host)}
 </div>;
}
