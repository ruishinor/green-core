import { useEffect, useRef, useState } from "react";
import type { ItemFields } from "@gc/domain";
import { t } from "./i18n.ts";
import {HelpHint} from "./HelpHint.tsx";
import { manualSourceNote, type ManualSource } from "./manual-source-note.ts";

import municipalities from "./reference-data/municipal-sources.json";
import { searchMunicipalities, municipalityLabel, readLastMunicipality, rememberMunicipality } from "./municipality-search.ts";
import { SearchCombobox } from "./ui/SearchCombobox.tsx";
// Locally bundled reviewed destinations. The nationwide catalogue (WP-F1) uses the same search when it is generated.
type DirectoryEntry = ManualSource & { id: string };
function SourceLink({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
export function SourceDirectory({ busy, onRecord, notesFrom, onShowInList }: { busy: boolean; onRecord: (fields: ItemFields) => Promise<void>;
  /** WP-F3: how many saved notes point to this source address. */ notesFrom?: (href: string) => number; onShowInList?: () => void }) {
  // The last chosen municipality is a local preference (WP-F2), never shared.
  const [selected,setSelected]=useState(()=>{const last=readLastMunicipality();return municipalities.some(row=>row.id===last)?last:"";});
  const [query,setQuery]=useState(()=>municipalities.find(row=>row.id===selected)?.name??"");
  const municipality=municipalities.find(row=>row.id===selected);
  const matches=municipality?[]:searchMunicipalities(municipalities,query);
  const [sourceId, setSourceId] = useState("");
  const [title, setTitle] = useState("");
  const titleInput = useRef<HTMLInputElement>(null);
  // The field is disabled while the save is pending; focus it once it is enabled again.
  const focusTitle = useRef(false);
  useEffect(() => { if (!busy && focusTitle.current) { focusTitle.current = false; titleInput.current?.focus(); } });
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
      // WP-F3 / N-4: a repeatable form stays open, keeps the source, clears and focuses Title.
      setTitle(""); setSummary(""); setMessage("saved"); focusTitle.current = true;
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
      <SearchCombobox inputId="source-municipality" label={t.chooseMunicipality} listLabel={t.municipalitySuggestions} query={query} disabled={busy}
        labelSlot={<HelpHint label={t.municipalitySources} text={t.municipalityDirectoryDisclosure}><label htmlFor="source-municipality">{t.chooseMunicipality}</label></HelpHint>}
        onQuery={text=>{setQuery(text);setSelected("");}}
        options={matches.map(row=>({id:row.id,label:municipalityLabel(row,municipalities)}))}
        onChoose={id=>{const row=municipalities.find(r=>r.id===id);if(!row)return;setSelected(id);setQuery(row.name);rememberMunicipality(id);}}/>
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
        <input ref={titleInput} id="record-source-title" maxLength={200} value={title} disabled={busy} required onChange={e => { setTitle(e.target.value); setMessage(null); }}/>
        <label htmlFor="record-source-summary">{t.sourceRecordSummary}</label>
        <textarea id="record-source-summary" rows={4} maxLength={4000} value={summary} disabled={busy} required onChange={e => { setSummary(e.target.value); setMessage(null); }}/>
        <button type="submit" disabled={busy || !source || !title.trim() || !summary.trim()}>{t.sourceRecordSave}</button>
      </form>
      {busy ? <p role="status">{t.saving}</p> : message && <p role={message === "failed" ? "alert" : "status"}>{message === "saved" ? t.sourceRecordSaved : t.sourceRecordFailed}</p>}
      {source && notesFrom && notesFrom(source.href) > 0 && <p className="source-note-count">{t.notesFromSource(notesFrom(source.href))}
        {onShowInList && <> <button type="button" className="link-button" disabled={busy} onClick={onShowInList}>{t.showInList}</button></>}</p>}
    </details>
  </>;
}
