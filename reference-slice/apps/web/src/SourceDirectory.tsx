import { useState } from "react";
import { t } from "./i18n.ts";

// Public, reviewed destinations only. Selection is ephemeral and never sent
// to a provider. This is a small directory, not a municipal coverage dataset.
const municipalities = {
  lillestrom: { name: "Lillestrøm", website: "https://www.lillestrom.kommune.no/", water: "https://www.lillestrom.kommune.no/vann-og-avlop/" },
  oslo: { name: "Oslo", website: "https://www.oslo.kommune.no/", water: "https://www.oslo.kommune.no/vann-og-avlop/" },
  bergen: { name: "Bergen", website: "https://www.bergen.kommune.no/", water: "https://www.bergen.kommune.no/hvaskjer/tema/meldinger-fra-vaktsentralen" },
} as const;
type Municipality = keyof typeof municipalities;
function SourceLink({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
export function SourceDirectory() {
  const [selected, setSelected] = useState<Municipality | "">("");
  const municipality = selected ? municipalities[selected] : null;
  return <>
    <p>{t.sourcesNotFetched}</p>
    <p>{t.sourceLinkDisclosure}</p>
    <SourceLink href="https://www.met.no/vaer-og-klima/ekstremvaervarsler-og-andre-farevarsler">{t.metSource}</SourceLink>
    <SourceLink href="https://www.varsom.no/flom-og-jordskred/varsling/">{t.nveSource}</SourceLink>
    <SourceLink href="https://www.vegvesen.no/trafikk">{t.roadSource}</SourceLink>
    <SourceLink href="https://entur.no/">{t.transitSource}</SourceLink>
    <details>
      <summary>{t.serviceSources}</summary>
      <SourceLink href="https://www.nve.no/reguleringsmyndigheten/kunde/stroemnettet/dette-har-du-rett-paa-ved-et-stroembrudd/">{t.powerSource}</SourceLink>
      <SourceLink href="https://www.telenor.no/driftsmeldinger/">{t.telenorSource}</SourceLink>
      <SourceLink href="https://www.telia.no/hjelp/">{t.teliaSource}</SourceLink>
      <SourceLink href="https://www.ice.no/driftsmeldinger/">{t.iceSource}</SourceLink>
    </details>
    <details>
      <summary>{t.municipalitySources}</summary>
      <p>{t.municipalityDirectoryDisclosure}</p>
      <label htmlFor="source-municipality">{t.chooseMunicipality}</label>
      <select id="source-municipality" value={selected} onChange={e => {
        const next = e.target.value;
        setSelected(Object.prototype.hasOwnProperty.call(municipalities, next) ? next as Municipality : "");
      }}>
        <option value="">{t.noMunicipality}</option>
        {Object.entries(municipalities).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
      </select>
      {municipality && <>
        <SourceLink href={municipality.website}>{municipality.name}</SourceLink>
        <SourceLink href={municipality.water}>{t.waterSource}</SourceLink>
      </>}
    </details>
  </>;
}
