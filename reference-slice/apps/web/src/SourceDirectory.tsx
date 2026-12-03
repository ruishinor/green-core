import { useState } from "react";
import type { ItemFields } from "@gc/domain";
import { t } from "./i18n.ts";
import {HelpHint} from "./HelpHint.tsx";
import { manualSourceNote, type ManualSource } from "./manual-source-note.ts";

import municipalities from "./reference-data/municipal-sources.json";
// Locally bundled reviewed destinations. The catalogue can grow independently of the UI.
const normalize=(value:string)=>value.trim().toLocaleLowerCase("nb-NO").normalize("NFD").replace(/\p{M}/gu,"").replace(/ø/g,"o");
type DirectoryEntry = ManualSource & { id: string };
function SourceLink({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
export function SourceDirectory({ busy, onRecord }: { busy: boolean; onRecord: (fields: ItemFields) => Promise<void> }) {
  const [selected,setSelected]=useState("");
  const [query,setQuery]=useState("");
  const municipality=municipalities.find(row=>row.id===selected);
  const matches=normalize(query)?municipalities.filter(row=>normalize(row.name).includes(normalize(query))).slice(0,20):[];
  const [sourceId, setSourceId] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [message, setMessage] = useState<"saved" | "failed" | null>(null);
  const primary: DirectoryEntry[] = [
    { id: "met", author: "Meteorologisk institutt", href: "https://www.met.no/vaer-og-klima/ekstremvaervarsler-og-andre-farevarsler", label: t.metSource },
    { id: "nve", author: "Norges vassdrags- og energidirektorat", href: "https://www.varsom.no/flom-og-jordskred/varsling/", label: t.nveSource },
    { id: "road", author: "Statens vegvesen", href: "https://www.vegvesen.no/trafikk", label: t.roadSource },
    { id: "transit", author: "Entur", href: "https://entur.no/", label: t.transitSource },
  ];
  const services: DirectoryEntry[] = [
    { id: "power", author: "Norges vassdrags- og energidirektorat", href: "https://www.nve.no/reguleringsmyndigheten/kunde/stroemnettet/dette-har-du-rett-paa-ved-et-stroembrudd/", label: t.powerSource },
    { id: "telenor", author: "Telenor", href: "https://www.telenor.no/driftsmeldinger/", label: t.telenorSource },
    { id: "telia", author: "Telia", href: "https://www.telia.no/hjelp/", label: t.teliaSource },
    { id: "ice", author: "ice", href: "https://www.ice.no/driftsmeldinger/", label: t.iceSource },
  ];
  const local: DirectoryEntry[] = municipality ? [
    { id: selected + "-site", author: municipality.name + " kommune", href: municipality.website, label: municipality.name },
    { id: selected + "-water", author: municipality.name + " kommune", href: municipality.water, label: t.waterSource },
  ] : [];
  const options = [...primary, ...services, ...local.map(entry => ({ ...entry, label: entry.id.endsWith("-water") ? municipality!.name + " – " + entry.label : entry.label }))];
  const source = options.find(entry => entry.id === sourceId);
  const save = async () => {
    if (busy || !source || !title.trim() || !summary.trim()) return;
    setMessage(null);
    try {
      await onRecord(manualSourceNote(source, title, summary, t.sourceRecordProvenance));
      setTitle(""); setSummary(""); setMessage("saved");
    } catch { setMessage("failed"); }
  };
  return <>
    {primary.map(entry => <SourceLink key={entry.id} href={entry.href}>{entry.label}</SourceLink>)}
    <details>
      <summary>{t.serviceSources}</summary>
      {services.map(entry => <SourceLink key={entry.id} href={entry.href}>{entry.label}</SourceLink>)}
    </details>
    <details>
      <summary>{t.municipalitySources}</summary>
      <HelpHint label={t.municipalitySources} text={t.municipalityDirectoryDisclosure}>
        <label htmlFor="source-municipality">{t.chooseMunicipality}</label>
      </HelpHint>
      <input type="search" className="source-municipality-search" id="source-municipality" value={query} disabled={busy} autoComplete="off" maxLength={100} onChange={e=>{setQuery(e.target.value);setSelected("");}}/>
      {!municipality&&matches.length>0&&<ul className="municipality-results">{matches.map(row=><li key={row.id}><button type="button" disabled={busy} onClick={()=>{setSelected(row.id);setQuery(row.name);}}>{row.name}</button></li>)}</ul>}
      {local.map(entry => <SourceLink key={entry.id} href={entry.href}>{entry.label}</SourceLink>)}
    </details>
    <details className="source-record">
      <summary>{t.sourceRecord}</summary>
      <form onSubmit={e => { e.preventDefault(); void save(); }}>
        <label htmlFor="record-source">{t.sourceRecordChoose}</label>
        <select id="record-source" value={source?.id ?? ""} disabled={busy} required onChange={e => { setSourceId(e.target.value); setMessage(null); }}>
          <option value="">{t.sourceRecordChoose}</option>
          {options.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </select>
        <label htmlFor="record-source-title">{t.title}</label>
        <input id="record-source-title" maxLength={200} value={title} disabled={busy} required onChange={e => { setTitle(e.target.value); setMessage(null); }}/>
        <label htmlFor="record-source-summary">{t.sourceRecordSummary}</label>
        <textarea id="record-source-summary" rows={4} maxLength={4000} value={summary} disabled={busy} required onChange={e => { setSummary(e.target.value); setMessage(null); }}/>
        <button type="submit" disabled={busy || !source || !title.trim() || !summary.trim()}>{t.sourceRecordSave}</button>
      </form>
      {busy ? <p role="status">{t.saving}</p> : message && <p role={message === "failed" ? "alert" : "status"}>{message === "saved" ? t.sourceRecordSaved : t.sourceRecordFailed}</p>}
    </details>
  </>;
}
