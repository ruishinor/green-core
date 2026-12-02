import { useState } from "react";
import type { ItemFields } from "@gc/domain";
import { t } from "./i18n.ts";
import {HelpHint} from "./HelpHint.tsx";
import { manualSourceNote, type ManualSource } from "./manual-source-note.ts";

// Reviewed destinations only. Selection is transient; no workspace transmission.
const municipalities = {
  lillestrom: { name: "Lillestrøm", website: "https://www.lillestrom.kommune.no/", water: "https://www.lillestrom.kommune.no/vann-og-avlop/" },
  oslo: { name: "Oslo", website: "https://www.oslo.kommune.no/", water: "https://www.oslo.kommune.no/vann-og-avlop/" },
  bergen: { name: "Bergen", website: "https://www.bergen.kommune.no/", water: "https://www.bergen.kommune.no/hvaskjer/tema/meldinger-fra-vaktsentralen" },
} as const;
type Municipality = keyof typeof municipalities;
type DirectoryEntry = ManualSource & { id: string };
function SourceLink({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
export function SourceDirectory({ busy, onRecord }: { busy: boolean; onRecord: (fields: ItemFields) => Promise<void> }) {
  const [selected, setSelected] = useState<Municipality | "">("");
  const municipality = selected ? municipalities[selected] : null;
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
    <HelpHint label={t.officialSources} text={t.sourcesNotFetched+" "+t.sourceLinkDisclosure}/>
    {primary.map(entry => <SourceLink key={entry.id} href={entry.href}>{entry.label}</SourceLink>)}
    <details>
      <summary>{t.serviceSources}</summary>
      {services.map(entry => <SourceLink key={entry.id} href={entry.href}>{entry.label}</SourceLink>)}
    </details>
    <details>
      <summary>{t.municipalitySources}</summary>
      <HelpHint label={t.municipalitySources} text={t.municipalityDirectoryDisclosure}/>
      <label htmlFor="source-municipality">{t.chooseMunicipality}</label>
      <select id="source-municipality" value={selected} disabled={busy} onChange={e => {
        const next = e.target.value;
        setSelected(Object.prototype.hasOwnProperty.call(municipalities, next) ? next as Municipality : "");
      }}>
        <option value="">{t.noMunicipality}</option>
        {Object.entries(municipalities).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
      </select>
      {local.map(entry => <SourceLink key={entry.id} href={entry.href}>{entry.label}</SourceLink>)}
    </details>
    <details className="source-record">
      <summary>{t.sourceRecord}</summary>
      <HelpHint label={t.sourceRecord} text={t.sourceRecordDisclosure}/>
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
