import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { searchBoth, takeSearchSlot, type SearchResult } from "./location-search.ts";
import { t } from "./i18n.ts";
import { parsePointCoordinates, type CoordinatePair } from "./point-coordinates.ts";

// C-07 search (handbook Part 6, D-06): one combobox searches addresses and place names together.
// Suggestions start at 3 characters after a 300 ms pause; only the latest request may render.
/** Shared suggestion state for every place field: 3 characters, 300 ms pause, latest request wins. */
export function useLocationSuggestions(online:boolean, localQuery?: (value:string) => boolean){
  const [query,setQuery]=useState("");
  const remote = online && !localQuery?.(query);
  const [results,setResults]=useState<SearchResult[]>([]);
  const [state,setState]=useState<"idle"|"busy"|"done"|"failed"|"limited">("idle");
  const [partial,setPartial]=useState(false);
  const [discarded,setDiscarded]=useState(0);
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(-1);
  const current=useRef<AbortController|null>(null);
  const scheduled=useRef<number|undefined>(undefined);
  const cancel=useCallback(()=>{
    window.clearTimeout(scheduled.current);scheduled.current=undefined;
    current.current?.abort();current.current=null;
  },[]);
  const reset=useCallback(()=>{cancel();setResults([]);setDiscarded(0);setPartial(false);setState("idle");setActive(-1);},[cancel]);
  const submit=useCallback(async(suggestion=false)=>{
    window.clearTimeout(scheduled.current);scheduled.current=undefined;
    if(!remote || query.trim().length<(suggestion?3:2) || query.length>100) return;
    if(!takeSearchSlot()){setState("limited");return;}
    current.current?.abort();
    const controller=new AbortController();current.current=controller;
    setResults([]);setDiscarded(0);setPartial(false);setState("busy");setActive(-1);
    const timer=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await searchBoth(query,controller.signal,suggestion);
      if(current.current!==controller) return;
      setResults(response.results);setDiscarded(response.discarded);setPartial(response.failed.length>0);setState("done");setOpen(true);
    } catch { if(current.current===controller) setState("failed"); }
    finally { clearTimeout(timer); if(current.current===controller) current.current=null; }
  },[query,remote]);
  useEffect(()=>{
    if(!remote){cancel();setResults([]);setDiscarded(0);setState("idle");}
    else if(query.trim().length>=3) scheduled.current=window.setTimeout(()=>{void submit(true);},300);
    return cancel;
  },[remote,query,submit,cancel]);
  return {query,setQuery,results,state,partial,discarded,open,setOpen,active,setActive,reset,submit};
}

export function SearchPanel({ online, onSelect, onCoordinate, pick }: { online:boolean; onSelect:(result:SearchResult)=>void; onCoordinate:(point:CoordinatePair)=>void; pick:boolean }) {
  const id=useId();
  const {query,setQuery,results,state,partial,discarded,open,setOpen,active,setActive,reset,submit}=useLocationSuggestions(online);
  const [latitude,setLatitude]=useState("");
  const [longitude,setLongitude]=useState("");
  const [coordinateError,setCoordinateError]=useState(false);
  const choose=(result:SearchResult)=>{setOpen(false);onSelect(result);};
  const kindLabel=(result:SearchResult)=>result.kind==="address"?t.address:t.placeName;
  const detailText=(result:SearchResult)=>[kindLabel(result),result.detail].filter(Boolean).join(" · ");
  const listOpen=open&&results.length>0;
  return <>
    <p>{pick?t.locationPickDisclosure:t.locationSearchDisclosure}</p>
    <div className="location-search-form">
      <label htmlFor={`${id}-input`}>{t.locationQuery}</label>
      <input id={`${id}-input`} type="search" role="combobox" aria-expanded={listOpen} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={listOpen&&active>=0?`${id}-option-${active}`:undefined} value={query} maxLength={100} autoComplete="off"
        onChange={e=>{reset();setOpen(true);setQuery(e.target.value);}}
        onKeyDown={e=>{
          if(e.key==="ArrowDown"&&results.length){e.preventDefault();setOpen(true);setActive(i=>Math.min(i+1,results.length-1));}
          else if(e.key==="ArrowUp"&&results.length){e.preventDefault();setActive(i=>Math.max(i-1,0));}
          else if(e.key==="Enter"){e.preventDefault();const row=listOpen&&active>=0?results[active]:undefined;if(row)choose(row);else void submit();}
          // Escape closes the list first, then clears the text, then leaves the dialog to close.
          else if(e.key==="Escape"&&(listOpen||query)){e.preventDefault();e.stopPropagation();if(listOpen)setOpen(false);else{reset();setQuery("");}}
        }}/>
      <ul id={`${id}-list`} role="listbox" aria-label={t.locationResultsLabel} className="location-results" hidden={!listOpen}>{results.map((result,i)=>
        <li key={i} id={`${id}-option-${i}`} role="option" aria-selected={i===active} className="row" data-active={i===active||undefined}
          aria-label={pick?t.pickSearchResult(result.title,detailText(result)):t.showSearchResult(result.title,detailText(result))}
          onMouseDown={e=>e.preventDefault()} onClick={()=>choose(result)}>
          <span className="row-title"><strong>{result.title}</strong><span className="row-kind">{detailText(result)}</span></span>
        </li>)}</ul>
    </div>
    <p role="status" className="location-search-status">{!online&&query.trim()?t.searchOffline:state==="busy"?t.searching:state==="limited"?t.locationRateLimited
      :state==="done"&&results.length===0?t.locationNoResults:state==="done"&&results.length?t.locationResultCount(results.length)+(partial?" "+t.locationPartial:"")+(discarded?" "+t.locationDiscarded:""):""}</p>
    {state==="failed" && <p role="alert">{t.locationSearchFailed}</p>}
    <details className="coordinate-search"><summary>{t.locationCoordinatesOption}</summary>
      <form className="location-search-form" onSubmit={e=>{e.preventDefault();e.stopPropagation();const point=parsePointCoordinates(latitude,longitude);if(!point||Math.abs(point[1])>85.051129){setCoordinateError(true);return;}onCoordinate(point);}}>
        <label>{t.latitude}<input inputMode="decimal" value={latitude} onChange={e=>{setLatitude(e.target.value);setCoordinateError(false);}}/></label>
        <label>{t.longitude}<input inputMode="decimal" value={longitude} onChange={e=>{setLongitude(e.target.value);setCoordinateError(false);}}/></label>
        {coordinateError&&<p role="alert">{t.locationCoordinateInvalid}</p>}
        <button type="submit" className="primary">{pick?t.chooseLocation:t.showOnMap}</button>
      </form>
    </details>
    <a href="https://www.kartverket.no/" target="_blank" rel="noopener noreferrer">© Kartverket</a>
  </>;
}

export function LocationSearch({online,disabled,onSelect,onCoordinate,pick=false}:{online:boolean;disabled?:boolean;onSelect:(result:SearchResult)=>void;onCoordinate:(point:CoordinatePair)=>void;pick?:boolean}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [open,setOpen]=useState(false);
  const id=useId();
  const close=()=>dialog.current?.close();
  const backdrop=useBackdropClose(close);
  useEffect(()=>{
    if(!open || !dialog.current || dialog.current.open)return;
    dialog.current.showModal();
    dialog.current.querySelector<HTMLInputElement>('[role="combobox"]')?.focus();
  },[open]);
  // A nested picker must live in the dialog stack, above its parent form.
  return <>
    <Button className={pick?"location-pick-button":"map-search-button"} data-tip={pick ? t.locationSearch : undefined} aria-label={t.locationSearch} isDisabled={disabled} onPress={()=>setOpen(true)}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
    </Button>
    <dialog className="save-dialog location-picker" ref={dialog} aria-labelledby={id} onClose={()=>setOpen(false)}
      onCancel={event=>{event.stopPropagation();}} {...backdrop}>
      <DialogHead id={id} title={t.locationSearch} onClose={close}/>
      {open&&<SearchPanel online={online} pick={pick} onSelect={result=>{onSelect(result);close();}} onCoordinate={point=>{onCoordinate(point);close();}}/>}
    </dialog>
  </>;
}
