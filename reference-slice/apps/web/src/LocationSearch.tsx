import { useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { searchLocations, type SearchKind, type SearchResult } from "./location-search.ts";
import { t } from "./i18n.ts";

function SearchPanel({ online, onSelect }: { online:boolean; onSelect:(result:SearchResult)=>void }) {
  const [kind,setKind]=useState<SearchKind>("place");
  const [query,setQuery]=useState("");
  const [results,setResults]=useState<SearchResult[]>([]);
  const [state,setState]=useState<"idle"|"busy"|"done"|"failed">("idle");
  const [discarded,setDiscarded]=useState(0);
  const current=useRef<AbortController|null>(null);
  const reset=()=>{ current.current?.abort(); current.current=null; setResults([]);setDiscarded(0);setState("idle"); };
  useEffect(()=>()=>{current.current?.abort();current.current=null;},[]);
  useEffect(()=>{ if(!online){ current.current?.abort(); current.current=null; setResults([]);setState("idle"); } },[online]);
  const submit=async()=>{
    if(!online || query.trim().length<2 || query.length>100) return;
    current.current?.abort();
    const controller=new AbortController();current.current=controller;
    setResults([]);setDiscarded(0);setState("busy");
    const timer=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await searchLocations(kind,query,controller.signal);
      if(current.current!==controller) return;
      setResults(response.results);setDiscarded(response.discarded);setState("done");
    } catch { if(current.current===controller) setState("failed"); }
    finally { clearTimeout(timer); if(current.current===controller) current.current=null; }
  };
  return <>
    <p>{t.locationSearchDisclosure}</p>
    <form className="location-search-form" onSubmit={e=>{e.preventDefault();void submit();}}>
      <label>{t.locationSearchKind}<select aria-label={t.locationSearchKind} value={kind} onChange={e=>{reset();setKind(e.target.value as SearchKind);}}>
        <option value="place">{t.placeName}</option><option value="address">{t.address}</option>
      </select></label>
      <label>{t.locationQuery}<input type="search" value={query} maxLength={100} autoComplete="off" onChange={e=>{reset();setQuery(e.target.value);}}/></label>
      <button className="primary" type="submit" disabled={!online||state==="busy"||query.trim().length<2}>{t.search}</button>
    </form>
    {!online && <p>{t.searchOffline}</p>}
    {state==="busy" && <p role="status">{t.searching}</p>}
    {state==="failed" && <p role="alert">{t.locationSearchFailed}</p>}
    {state==="done" && results.length===0 && <p role="status">{t.locationNoResults}</p>}
    {discarded>0 && <p role="status">{t.locationDiscarded}</p>}
    {results.length>0 && <><p>{t.locationFirstResults}</p><ul className="location-results">{results.map((result,i)=>
      <li key={i}><Button className="row" aria-label={t.showSearchResult(result.title,result.detail)} onPress={()=>onSelect(result)}>
        <span className="row-title"><strong>{result.title}</strong><span className="row-kind">{result.detail}</span></span>
      </Button></li>)}</ul></>}
    <a href="https://www.kartverket.no/" target="_blank" rel="noopener noreferrer">© Kartverket</a>
  </>;
}

export function LocationSearch({online,onSelect}:{online:boolean;onSelect:(result:SearchResult)=>void}) {
  return <DialogTrigger>
    <Button className="map-search-button" aria-label={t.locationSearch} isDisabled={!online}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
    </Button>
    <Popover placement="bottom start" className="location-popover">
      <Dialog className="details location-search" aria-label={t.locationSearch}>{({close})=>
        <SearchPanel online={online} onSelect={result=>{onSelect(result);close();}}/>
      }</Dialog>
    </Popover>
  </DialogTrigger>;
}
