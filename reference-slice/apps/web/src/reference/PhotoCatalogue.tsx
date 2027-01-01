import { useEffect, useRef, useState } from "react";
import type { Language } from "../i18n.ts";
import type { Point } from "./area.ts";
import { finerInYear, projectsAt, type Project } from "./projects.ts";
import { aerialViewer, dateText, wording } from "./presentation.ts";

type Props = { center: Point; language: Language };

function ProjectChoice({ center, language, projects, initial, alternative, label }: Props & {
  projects: Project[]; initial: Project; alternative?: Project; label: string;
}) {
  const say = wording(language);
  const [selected, setSelected] = useState(initial);
  const other = selected === initial ? alternative : selected === alternative ? initial : undefined;
  const grid = (size:number) => size.toLocaleString(language === "nb" ? "nb-NO" : "en-GB", { maximumSignificantDigits: 4 }) + " m/px";
  const types = {
    ortho: say("Ortofoto", "Orthophoto"), infrared: say("Infrarødt", "Infrared"),
    satellite: say("Satellitt", "Satellite"), rectified: say("Rektifisert foto", "Rectified photo"),
    temporary: say("Foreløpig ortofoto", "Provisional orthophoto"), other: say("Bilde", "Image"),
  };
  return <div className="ref-choice">
    <label>{label}
      <select value={selected.id} onChange={e => setSelected(projects.find(p => p.id === Number(e.target.value))!)}>
        {projects.map(p => <option key={p.id} value={p.id}>
          {p.date ? dateText(p.date, language) : "–"} · {p.name} · #{p.id}
        </option>)}
      </select>
    </label>
    <div aria-live="polite">{types[selected.type]} · {selected.date ? dateText(selected.date, language) : say("ukjent dato", "date unknown")}
      {selected.metres !== undefined && " · " + grid(selected.metres)}</div>
    <a className="ref-viewer" target="_blank" rel="noreferrer" href={aerialViewer(center, selected.id)}>
      {say("Åpne", "Open")} {selected.name} {say("i ny fane", "in new tab")}
    </a>
    {other?.date && other.metres !== undefined && <button type="button" onClick={() => setSelected(other)}>
      {say("Bytt til", "Switch to")} {grid(other.metres)} · {dateText(other.date, language)}
    </button>}
  </div>;
}

// Mounted with the centre as key. Do not carry results across places or
// fetch again on pan. Only an explicit search contacts the catalogue.
export function PhotoCatalogue({ center, language }: Props) {
  const say = wording(language);
  const lookup = useRef<AbortController | null>(null);
  const [result, setResult] = useState<Project[] | "loading" | "error">();
  useEffect(() => () => lookup.current?.abort(), []);
  const search = async () => {
    lookup.current?.abort();
    const controller = lookup.current = new AbortController();
    setResult("loading");
    try {
      const rows = await projectsAt(center, AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
      if (!controller.signal.aborted) setResult(rows);
    } catch { if (!controller.signal.aborted) setResult("error"); }
  };
  const projects = Array.isArray(result) ? result : [];
  const first = projects[0];
  const last = projects.findLast(p => p.type === "ortho" && p.date && p.date !== first.date);
  return <details className="ref-projects">
    <summary>{say("Finn flyfoto i Norge i bilder", "Find aerial photos in Norge i bilder")}</summary>
    {!projects.length && <>
      <p>{say("Søket sender kartmidten til Norge i bilder.", "Searching sends the map centre to Norge i bilder.")}</p>
      <button type="button" disabled={result === "loading"} onClick={search}>{say("Finn bilder her", "Find images here")}</button>
      <div role="status">{result === "loading" ? say("Søker …", "Searching…")
        : result === "error" ? say("Kunne ikke hente prosjektlisten. Prøv å åpne kartet direkte.", "Could not load projects. Try opening the map directly.")
        : result ? say("Fant ingen prosjekter her.", "No projects found here.") : null}</div>
    </>}
    {first && <>
      <p role="status">{projects.length} {say("prosjekter. Fotodatoen gjelder prosjektet. Enkelte bilder kan være tatt en annen dag.",
        "projects. Dates refer to projects. Individual photographs may be from a different day.")}</p>
      <ProjectChoice center={center} language={language} projects={projects} initial={first} alternative={finerInYear(projects,first)} label={say("Velg prosjekt", "Choose project")}/>
      {last && <ProjectChoice center={center} language={language} projects={projects} initial={last} label={say("Sammenlign med", "Compare with")}/>}
    </>}
    <a className="ref-viewer" target="_blank" rel="noreferrer" href={aerialViewer(center)}>
      {say("Åpne området i Norge i bilder", "Open this area in Norge i bilder")}
    </a>
  </details>;
}
