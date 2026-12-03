import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { searchLocations, type SearchKind, type SearchResult } from "./location-search.ts";
import { t } from "./i18n.ts";
import { parsePointCoordinates, type CoordinatePair } from "./point-coordinates.ts";

function SearchPanel({ online, onSelect, onCoordinate, pick }: { online:boolean; onSelect:(result:SearchResult)=>void; onCoordinate:(point:CoordinatePair)=>void; pick:boolean }) {
  const [kind,setKind]=useState<SearchKind>("address");
  const [query,setQuery]=useState("");
  const [results,setResults]=useState<SearchResult[]>([]);
  const [state,setState]=useState<"idle"|"busy"|"done"|"failed">("idle");
  const [discarded,setDiscarded]=useState(0);
  const current=useRef<AbortController|null>(null);
  const scheduled=useRef<number|undefined>(undefined);
  const [latitude,setLatitude]=useState("");
  const [longitude,setLongitude]=useState("");
  const [coordinateError,setCoordinateError]=useState(false);
  const cancel=useCallback(()=>{
    window.clearTimeout(scheduled.current);scheduled.current=undefined;
    current.current?.abort();current.current=null;
  },[]);
  const reset=()=>{cancel();setResults([]);setDiscarded(0);setState("idle");};
  const submit=useCallback(async(suggestion=false)=>{
    window.clearTimeout(scheduled.current);scheduled.current=undefined;
    if(!online || query.trim().length<(suggestion?3:2) || query.length>100) return;
    current.current?.abort();
    const controller=new AbortController();current.current=controller;
    setResults([]);setDiscarded(0);setState("busy");
    const timer=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await searchLocations(kind,query,controller.signal,suggestion);
      if(current.current!==controller) return;
      setResults(response.results);setDiscarded(response.discarded);setState("done");
    } catch { if(current.current===controller) setState("failed"); }
    finally { clearTimeout(timer); if(current.current===controller) current.current=null; }
  },[kind,query,online]);
  useEffect(()=>{
    if(!online){setResults([]);setDiscarded(0);setState("idle");}
    else if(query.trim().length>=3) scheduled.current=window.setTimeout(()=>{void submit(true);},650);
    return cancel;
  },[online,query,submit,cancel]);
  return <>
    <p>{pick?t.locationPickDisclosure:t.locationSearchDisclosure}</p>
    <form className="location-search-form" onSubmit={e=>{e.preventDefault();void submit();}}>
      <label>{t.locationSearchKind}<select aria-label={t.locationSearchKind} value={kind} disabled={!online} onChange={e=>{reset();setKind(e.target.value as SearchKind);}}>
        <option value="address">{t.address}</option><option value="place">{t.placeName}</option>
      </select></label>
      <label>{t.locationQuery}<input type="search" value={query} disabled={!online} maxLength={100} autoComplete="off" onChange={e=>{reset();setQuery(e.target.value);}}/></label>
      <button className="primary" type="submit" disabled={!online||state==="busy"||query.trim().length<2}>{t.search}</button>
    </form>
    {!online && <p>{t.searchOffline}</p>}
    {state==="busy" && <p role="status">{t.searching}</p>}
    {state==="failed" && <p role="alert">{t.locationSearchFailed}</p>}
    {state==="done" && results.length===0 && <p role="status">{t.locationNoResults}</p>}
    {discarded>0 && <p role="status">{t.locationDiscarded}</p>}
    {results.length>0 && <><ul className="location-results">{results.map((result,i)=>
      <li key={i}><Button className="row" aria-label={pick?t.pickSearchResult(result.title,result.detail):t.showSearchResult(result.title,result.detail)} onPress={()=>onSelect(result)}>
        <span className="row-title"><strong>{result.title}</strong><span className="row-kind">{result.detail}</span></span>
      </Button></li>)}</ul></>}
    {!pick&&<details className="coordinate-search"><summary>{t.locationCoordinatesOption}</summary>
      <form className="location-search-form" onSubmit={e=>{e.preventDefault();const point=parsePointCoordinates(latitude,longitude);if(!point||Math.abs(point[1])>85.051129){setCoordinateError(true);return;}onCoordinate(point);}}>
        <label>{t.latitude}<input inputMode="decimal" value={latitude} onChange={e=>{setLatitude(e.target.value);setCoordinateError(false);}}/></label>
        <label>{t.longitude}<input inputMode="decimal" value={longitude} onChange={e=>{setLongitude(e.target.value);setCoordinateError(false);}}/></label>
        {coordinateError&&<p role="alert">{t.locationCoordinateInvalid}</p>}
        <button type="submit" className="primary">{pick?t.chooseLocation:t.showOnMap}</button>
      </form>
    </details>}
    <a href="https://www.kartverket.no/" target="_blank" rel="noopener noreferrer">© Kartverket</a>
  </>;
}

export function LocationSearch({online,disabled,onSelect,onCoordinate,pick=false}:{online:boolean;disabled?:boolean;onSelect:(result:SearchResult)=>void;onCoordinate:(point:CoordinatePair)=>void;pick?:boolean}) {
  return <DialogTrigger>
    <Button className={pick?"location-pick-button":"map-search-button"} aria-label={t.locationSearch} isDisabled={disabled}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
      {pick&&<span>{t.locationSearch}</span>}
    </Button>
    <Popover placement="bottom start" className="location-popover">
      <Dialog className="details location-search" aria-label={t.locationSearch}>{({close})=>
        <SearchPanel online={online} pick={pick} onSelect={result=>{onSelect(result);close();}} onCoordinate={point=>{onCoordinate(point);close();}}/>
      }</Dialog>
    </Popover>
  </DialogTrigger>;
}
