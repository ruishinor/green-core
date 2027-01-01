import { useEffect, useId, useRef, useState } from "react";
import { DialogHead, useBackdropClose } from "../ui/CloseButton.tsx";
import { ActionButton } from "../ui/ActionButton.tsx";
import { FileChoice } from "../ui/FileChoice.tsx";
import { HelpHint } from "../HelpHint.tsx";
import { t, type Language } from "../i18n.ts";
import { foldName } from "../municipality-search.ts";
import { choices } from "./acquire.ts";
import { archiveWindow, editions, isArchive } from "./archive.ts";
import type { AreaKind } from "./area.ts";
import { inside, type ReferenceMap } from "./use-reference.ts";
import { areaDates, byImageDate, dateText, failureMessage, imageLabel, layerName, wording } from "./presentation.ts";
import { flights, isFlight } from "./flight-catalogue.ts";
import { isLandscape, landscapes, landscapeWidth } from "./landscape.ts";
import { PhotoCatalogue } from "./PhotoCatalogue.tsx";
import { libraryBytes, usedBytes, type Manifest, type OpenArea } from "./store.ts";
import { savedImageFile } from "./saved-image.ts";
import "./reference.css";

type Props = { r: ReferenceMap; language: Language };
const coord = ([lon,lat]: number[]) => lat.toFixed(5) + ", " + lon.toFixed(5);
function currentImage(r: ReferenceMap, language: Language) {
  const capture = r.live ? r.capture : r.saved?.manifest;
  return {
    label: r.kind && imageLabel(r.kind, capture?.dates, language, capture?.medium, capture?.partialDates),
    note: capture?.partialDates ? wording(language)("Noen bilder mangler opptaksdato.", "Some capture dates are unknown.") : undefined,
  };
}

function SourceDetails({ r, language }: Props) {
  const say = wording(language);
  const kind = r.kind;
  const photo = r.saved?.area.kind !== "parcels" ? r.saved?.area : undefined;
  const capture = r.live ? r.capture : photo;
  const image = currentImage(r, language);
  const parcels = r.local?.area.kind === "parcels" ? r.local.area : undefined;
  const streets = r.streetSource;
  if (!kind && !r.parcels && !(r.topographic && r.streetNumbers)) return null;
  return <details className="ref-details">
    <summary>{say("Kilder og tegn", "Sources and key")}</summary>
    {kind && <>
      <strong>{layerName(kind, language)}</strong>
      <p>{image.label}{photo?.sheet && " · " + photo.sheet}</p>
      {isArchive(kind) && <>
        <p>{r.live ? say("Opptak ved kartmidten.", "Captures at the map centre.")
          : say("Opptak i midten av det lagrede utsnittet.", "Captures at the saved centre.")}
          {" "}{image.note ?? say("Flere bilder kan møtes her.", "Images can overlap.")}
          {" "}{say("Utgitt", "Released")} {dateText(editions[kind].date, language)}.</p>
        <p>{say("En nyere utgave kan ha eldre opptak. Se på opptaksdatoen.", "A newer edition can contain older imagery. Check the capture date.")}</p>
        <a href={"https://www.arcgis.com/home/item.html?id=" + editions[kind].item} target="_blank" rel="noreferrer">{editions[kind].credit}</a>
      </>}
      {kind === "n5" && <p>{say("Kartets ajourføringsår i midten av det lagrede utsnittet. Naboblad kan ha andre år.", "Map revision year at the saved centre. Adjacent sheets can differ.")}</p>}
      {kind === "m711" && <p>{say("År for kartbladet. Kartkantene kan være tomme.", "Sheet year. Margins may be blank.")}</p>}
      {isLandscape(kind) && photo && <p>
        {kind === "jan-mayen-2019"
          ? say("Dato fra Polarinstituttets lagnavn.", "Date from the Polar Institute’s layer name.")
          : <>{say("Mosaikk", "Mosaic")} · {areaDates(kind,photo.dates,language)}. {say(
            "Opptaksdagen kan variere i bildet.", "Acquisition days can vary within the image.")}</>}
      </p>}
      {kind.startsWith("lyr") && <p>{say("Katalogår for området. Opptakene kan variere innenfor bildet.", "Area catalogue year. Capture dates may vary within the image.")}</p>}
      {kind.startsWith("trd-") && <p>{say("Kommunens fotodato for hele kartlaget. Enkelte bilder kan være tatt en annen dag.",
        "The municipality gives one date for the whole layer. Individual photographs can have different dates.")}</p>}
      {kind === "bergen-2022" && <p>{say("Satt sammen av opptak fra juni til september 2022.", "Multiple flights from June to September 2022.")}</p>}
      {isFlight(kind) && photo && <p>
        {say("Prosjekt", "Survey")} · {areaDates(kind, photo.dates, language)}.
        {" "}{say("Datoen for et enkelt sted kan være usikker.", "The date for a particular place may be uncertain.")}
        {kind === "lillestrom-hans" && <><br/>{say(
          "Kommunen oppgir Frogner 16., Leirsund 18., Øya 22. og Nitelva 23. august 2023.",
          "The municipality lists 16 August 2023 for Frogner, 18 for Leirsund, 22 for Øya and 23 for Nitelva.")}</>}
        <br/>{say("Kartfliser", "Map tiles")} · {flights[kind].grid.step.toFixed(3)} m/px
      </p>}
      {capture?.source && <p>{capture.source}</p>}
      {photo?.downloadedAt && <p>{say("Fra fil · opprinnelig lastet ned", "From file · originally downloaded")}
        {" "}{dateText(photo.downloadedAt.slice(0,10),language)}</p>}
      {photo?.headerHash && !r.inParcels && kind!=="n5" && kind!=="m711" && <p>{say("Åpne et eiendomskart for samme sted for veier og husnummer.",
        "Open a parcel map of the same place for roads and house numbers.")}</p>}
      {photo?.file && <p>
        {photo.file.provenance.type === "oam"
          ? <a href={"https://api.openaerialmap.org/meta/" + photo.file.provenance.item} target="_blank" rel="noreferrer">OpenAerialMap</a>
          : say("Kilde og dato fra filen. Opptaksdagen kan variere i bildet.", "The file supplies the source and date. Capture days can vary across the image.")}
        {photo.file.metadataDate && <> · {say("Kildeopplysninger", "Source record")} {dateText(photo.file.metadataDate, language)}</>}
        <br/>{say("Fil laget", "File created")} {dateText(photo.file.generatedAt.slice(0,10), language)}
      </p>}
      {capture?.sourceMetres && <p>{say("Kilde", "Source")} · {Number(capture.sourceMetres.toFixed(2))} m/px</p>}
      {photo && <p>{say("Lagret bilde", "Saved image")} · {photo.width} × {photo.height} px · ≈ {photo.pixelMetres.toFixed(2)} m/px</p>}
      {capture?.accuracyMetres && <p>{say("Oppgitt nøyaktighet", "Reported accuracy")} · {capture.accuracyMetres.toFixed(2)} m</p>}
      <p>{say("Bildene og kartene kan være forskjøvet flere meter. Bruk dem til å se endringer, ikke til å fastsette grenser.", "Images and maps can be several metres out of alignment. Use them to spot changes, not to locate boundaries.")}</p>
    </>}
    {r.parcels && <>
      <strong>{say("Eiendomsgrenser", "Property boundaries")}</strong>
      {r.hasLimit && <p>{say(
        "Mørkeblå streker på hver side viser en kommunegrense. Den kan følge en hjelpelinje.",
        "Dark blue dashes on both sides mark a municipal limit. It can follow a guide line.")}</p>}
      {parcels?.municipal && <p>{say(
        "Kartfilen dekker bare én kommune. I overlappende utsnitt kan du velge kommune på kartet. Utsnittet kan ha tomme områder.",
        "The file covers only one municipality. Switch between overlapping municipal files on the map. Parts of the rectangle can be empty.")}</p>}
      <p>{say("Grønn er mest presis, lilla mindre presis, oransje grov og rød skissert eller ukjent. Lange streker betyr uavklart grense. Grå og blå hjelpelinjer er ikke grenser.",
        "Green is most precise, purple less precise, orange coarse and red approximate or unknown. Long dashes mark unsettled boundaries. Grey and blue guides are not boundaries.")}</p>
      <p>{say("Bygningsnummer kan også gjelde byggetillatelser. Plasseringen kan være usikker og viser ikke inngangen.",
        "Building IDs can include permits. Locations can be approximate and do not mark entrances.")}</p>
      {parcels && <p>{parcels.parcels} {say("teiger", "parcels")}{parcels.radius && " · " + parcels.radius + " m"} · {parcels.boundaries === null ? "–" : r.boundaryCount} {say("grenser", "boundaries")}
        {parcels.boundaries !== null && <> · {parcels.boundaries-r.boundaryCount} {say("hjelpelinjer", "guides")}</>}
        {" · "}{parcels.buildings ?? "–"} {say("bygg", "buildings")} · {parcels.addresses ?? "–"} {say("adresser", "addresses")}</p>}
      {parcels?.municipal && <p>
        {say("Uttak for kommune", "Extracts for municipality")} {parcels.municipal.number}<br/>
        {say("Eiendom", "Parcels")} · {parcels.municipal.land.map(d => dateText(d, language)).join(" / ")}<br/>
        {say("Adresser", "Addresses")} · {parcels.municipal.addresses.map(d => dateText(d, language)).join(" / ") || "–"}<br/>
        {say("Bygg", "Buildings")} · {parcels.municipal.buildings.map(d => dateText(d, language)).join(" / ") || "–"}<br/>
        NVDB · {parcels.municipal.roads?.map(d => dateText(d, language)).join(" / ") || "–"}
      </p>}
    </>}
    {streets && !streets.nvdb && <p>OpenFreeMap · {streets.roadBuild ?? "–"} · Kartverket · {streets.addresses ?? "–"} {say("adresser", "addresses")}</p>}
    {(r.canLabel && r.labels || r.topographic && r.streetNumbers) && <p>{say(
      "Trykk på et husnummer for å se gatenavnet. M foran et nummer betyr matrikkeladresse. Plasseringen kan være usikker.",
      "Tap a house number for the street name. M marks a cadastral address. Its position may be approximate."
    )}</p>}
    <p>{say("Lagene er bare synlige på dette kartet. De følger ikke med i rapport eller sikkerhetskopi.", "These layers appear only on this map. Reports and backups omit them.")}</p>
  </details>;
}

function TakeImage({entry,language}:{entry:OpenArea;language:Language}) {
  const say = wording(language);
  const [expanded,setExpanded] = useState(false);
  const [url,setUrl] = useState<string>();
  const {kind,name} = entry.manifest;
  const paper = kind==="n5" || kind==="m711";
  useEffect(()=>{
    if (!expanded) return;
    let closed = false, link:string | undefined;
    void savedImageFile(entry).then(blob=>{
      if (!closed) {
        link = URL.createObjectURL(blob);
        setUrl(link);
      }
    }).catch(()=>{ if (!closed) setUrl(""); });
    return ()=>{ closed=true; if (link) URL.revokeObjectURL(link); };
  },[expanded,entry]);
  const filename = name.replace(/[^\p{L}\p{N} _-]+/gu,"").trim() || kind+" "+coord(entry.area.center);
  return <details className="ref-take" onToggle={e=>{setUrl(undefined);setExpanded(e.currentTarget.open);}}>
    <summary>{paper ? say("Ta med kartbladet som fil", "Save map crop as a file")
      : say("Ta med bildet som fil", "Save image as a file")}</summary>
    <p>{paper ? say("Kartutsnittet med plassering og kildeopplysninger. Dagens veier og husnummer er utelatt.",
      "Map crop with location and source information. Modern roads and house numbers are excluded.")
      : say("Kun bildet, plasseringen og kildeopplysningene. Ta med en egen kartfil for veier og husnummer.",
      "Only the image, location and source information. Use a separate parcel file for roads and house numbers.")}</p>
    {url ? <a href={url} download={filename+".gcimage"} className="ref-viewer">{paper ? say("Lagre kartutsnitt", "Save map crop") : say("Lagre bildefil", "Save image file")} (.gcimage)</a>
      : url === "" ? <p role="alert">{say("Kunne ikke lage bildefilen.", "Could not prepare this image file.")}</p>
        : expanded && <p role="status">{say("Lager bildefil …", "Preparing image file…")}</p>}
  </details>;
}

function Library({ r, language, online, close }: Props & { online: boolean; close: () => void }) {
  const say = wording(language);
  const options = choices(r.center);
  const [selected, setSelected] = useState<AreaKind>();
  const [fine, setFine] = useState(false);
  const [name, setName] = useState("");
  const [deleting, setDeleting] = useState("");
  const [optionsFor, setOptionsFor] = useState("");
  const [page, setPage] = useState(0);
  const rowId = useId();
  const libraryTitle = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [filter,setFilter] = useState("");
  const phrase = foldName(filter);
  const rows = phrase ? r.library.filter(item => {
    if ("damaged" in item) return true;
    const fields = foldName([item.name,item.municipality,layerName(item.kind,language),
      areaDates(item.kind,item.dates,language,item.partialDates),...item.dates].join(" "));
    return phrase.split(/\s+/).every(word => fields.includes(word));
  }) : r.library;
  // On small screens, the filter and pager take the space of two files.
  const pageSize = r.library.length > 4 ? 2 : 4;
  const lastPage = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  function changePage(next: number) {
    setDeleting(""); setOptionsFor(""); setPage(next);
  }
  const { files, libraryState, operation } = r;
  const ready = libraryState === "ready";
  const removing = operation === "delete";
  const cancel = r.busy && !removing && <button className="ref-cancel" onClick={r.cancel}>{say("Avbryt", "Cancel")}</button>;
  const readNotice = libraryState === "failed" ? <div className="ref-row">
    <p role="alert">{say("Kunne ikke lese listen over lagrede kart.", "Could not read the list of saved maps.")}</p>
    <button disabled={r.busy} onClick={() => void r.refresh()}>{say("Prøv igjen", "Try again")}</button>
  </div> : !ready && !r.busy && <p role="status">{say("Leser lagrede kart …", "Reading saved maps…")}</p>;
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!r.busy && (r.failure || files)) feedback.current?.scrollIntoView({block:"nearest"});
  }, [r.busy, r.failure, files]);
  const count = files && <>{files.done} / {files.total}
    {files.reused > 0 && <> · {say("Fra før", "Already saved")} {files.reused}</>}</>;
  const message = r.busy ? <p role="status">{files
    ? <>{say("Leser kartfiler", "Reading map files")} · {count}</>
    : removing ? say("Sletter utsnitt …", "Deleting area…")
    : operation === "local" ? say("Åpner utsnitt …", "Opening area…") : say("Henter utsnitt …", "Loading area…")}</p>
    : r.failure ? <p ref={feedback} role="alert">
      {files && <>{say("Fullført", "Completed")} {count} · <bdi>{files.current}</bdi><br/></>}
      {failureMessage(r.failure, language)}</p>
    : files && files.done === files.total ? <p ref={feedback} role="status">
      {files.total === 1 ? <>{files.reused ? say("Fra før", "Already saved") : say("Lagt til", "Added")} · <bdi>{files.name}</bdi></>
        : <>{say("Fullført", "Completed")} {count}</>}</p> : null;
  const type = selected && options.includes(selected) ? selected : r.live && options.includes(r.live) ? r.live : options[0];
  const archive = !!type && isArchive(type);
  const level = archive && fine ? 18 : 17;
  const grid = archive ? archiveWindow(r.center,level) : null;
  const extent = type === "parcels" ? say("Radius 250 m, 125 m i tette områder", "250 m radius, 125 m in dense areas") :
    say("Kvadrat", "Square") + " · " + (grid ? "≈ " + Math.round(grid.pixelMetres * grid.size)
      : type && isFlight(type) ? flights[type].width : type && isLandscape(type) ? landscapeWidth
      : type === "m711" ? "4096" : "768") + say(" m bredt", " m wide");
  const size = (bytes: number) => bytes > 0 && bytes < 1048576
    ? Math.ceil(bytes / 1024).toLocaleString(language) + " KiB"
    : (bytes / 1048576).toLocaleString(language, {maximumFractionDigits:1}) + " MiB";
  const total = usedBytes(r.library);
  const choose = say("Velg filer", "Choose files");
  return <><details className="ref-library" onToggle={event => {
    setExpanded(event.currentTarget.open);
    if (!event.currentTarget.open) changePage(0);
  }}>
    <summary ref={libraryTitle}>{online ? say("Flyfoto og kart uten nett", "Offline photos and maps") : say("Utsnitt uten nett", "Offline areas")}{ready && ` (${r.library.length})`}</summary>
    {expanded && readNotice}
    <div className="ref-acquire">
    {online && type && <details className="ref-download" name="map-source" open={ready && !r.library.length}>
      <summary>{say("Last ned", "Download")}</summary>
      <form onSubmit={async e => {
        e.preventDefault();
        setDeleting("");
        if (await r.save(type, name, level)) { setName(""); close(); }
      }}>
        <label>{say("Rundt kartmidten", "Around the map centre")} · {coord(r.center)}
          <select value={type} disabled={r.busy} onChange={e => { setSelected(e.target.value as AreaKind); setFine(false); r.clearFailure(); }}>
            {options.map(kind => <option value={kind} key={kind}>{layerName(kind, language)}</option>)}
          </select>
        </label>
        {grid && <label className="ref-detail">
          <input type="checkbox" checked={fine} disabled={r.busy} onChange={e => { setFine(e.target.checked); r.clearFailure(); }}/>
          {say("Nærbilde der det finnes", "Close-up where available")}
        </label>}
        <small>{extent}{grid && " · ≈ " + grid.pixelMetres.toLocaleString(language,{maximumFractionDigits:2}) + " m/px"}</small>
        {type && isFlight(type) && <small>{say("Lokal flygning. Det kan være hull i dekningen.", "Local survey. Coverage may have gaps.")}</small>}
        {type && isLandscape(type) && <small>{say("Satellitt · 10 m/px · landskap", "Satellite · 10 m/px · landscape")}</small>}
        <input aria-label={say("Navn på utsnitt", "Area name")} placeholder={say("Navn (valgfritt)", "Name (optional)")}
          value={name} maxLength={60} onChange={e => setName(e.target.value)} />
        <button disabled={r.busy} className="primary">{say("Last ned og vis", "Download and show")}</button>
      </form>
    </details>}
    {online && !type && <p>{failureMessage("outside", language)}</p>}
    <details className="ref-import" name="map-source">
      <summary>{say("Legg til fil", "Add file")}</summary>
      <HelpHint label={choose} text={say(
        "Velg eiendomskart (.gcparcel), bilder eller historiske kart (.gcimage). Etter et avbrudd kan du velge de samme filene igjen.",
        "Choose parcel maps (.gcparcel), images or historic maps (.gcimage). After an interruption you can select the same files again."
      )}><span>{say("Bruk bare filer du stoler på.", "Only use files you trust.")}</span></HelpHint>
      <FileChoice multiple label={choose} accept=".gcparcel,.gcimage" disabled={r.busy}
        selectionLabel={n => say(`${n} filer valgt`, `${n} files selected`)}
        onFiles={selection => { setFilter(""); changePage(0); void r.importFiles(selection); }}/>
    </details>
    </div>
    {expanded && <>{(!removing || !rows.some(item => item.id === deleting)) && message}{cancel}</>}
    {ready && !online && !r.library.length && <p>{say("Ingen lagrede utsnitt.", "No saved areas.")}</p>}
    {ready && <p>{say("Lagret her", "On this device")} · {size(total)} / {size(libraryBytes)}<br/>
      {say("Nettleseren kan slette kartene.", "The browser may remove saved maps.")}</p>}
    {ready && <>
      {r.library.some(row=>"damaged" in row) && <p>{say("Hvert skadet utsnitt teller som 24 MiB.", "Each damaged entry counts as 24 MiB.")}</p>}
      {(r.library.length > 4 || !!filter) && <>
        <label className="ref-filter">
          <span>{say("Filtrer lagrede kart", "Filter saved maps")} · <small role="status">{say("Treff", "Matches")} {rows.length} / {r.library.length}</small></span>
          <input type="search" value={filter} maxLength={80}
            placeholder={say("Navn, kommunenr., karttype eller år", "Name, municipality no., type or year")}
            onChange={e => { changePage(0); setFilter(e.target.value); }}/>
        </label>
      </>}
      {lastPage > 0 && <div className="ref-pages">
        <button disabled={r.busy || !currentPage} onClick={() => changePage(currentPage-1)}>{say("Forrige", "Previous")}</button>
        <span role="status">{currentPage+1} / {lastPage+1}</span>
        <button disabled={r.busy || currentPage === lastPage} onClick={() => changePage(currentPage+1)}>{say("Neste", "Next")}</button>
      </div>}
      <ul>{rows.slice(currentPage * pageSize, (currentPage+1) * pageSize).map((item, index) => {
        const damaged = "damaged" in item;
        const shown = item.id === r.saved?.manifest.id || item.id === r.local?.manifest.id;
        const title = damaged ? say("Skadet utsnitt", "Damaged area") : item.name || coord(item.center);
        const question = damaged ? say("Slette det skadede utsnittet fra enheten?", "Delete the damaged area from this device?")
          : say(`Slette «${title}» fra enheten?`, `Delete “${title}” from this device?`);
        const more = optionsFor === item.id;
        return <li key={item.id} className={more || item.id === deleting ? "ref-active-row" : undefined}>
          {damaged ? <p>{failureMessage("corrupt", language)}</p> : <>
            <div className="ref-file-title" id={rowId+index}><strong>{title}</strong>
            <div>{layerName(item.kind, language)}{item.archiveZoom === 18 && say(" · nærbilde", " · close-up")}{item.municipality && " · " + item.municipality}
              {item.dates.length > 0 && <>{item.kind === "parcels" ? say(" · Uttrekk ", " · Extract ") : " · "}{areaDates(item.kind, item.dates, language, item.partialDates)}</>}</div>
            </div>
            <ActionButton icon="show" aria-describedby={rowId+index} label={say("Gå til", "Go to")} isDisabled={r.busy}
              onPress={async () => { setDeleting(""); if (await r.open(item.id, true)) close(); }}/>
            <button className="row-menu-trigger" aria-label={t.rowOptions(title)} aria-expanded={more} disabled={r.busy}
              onClick={() => { setDeleting(""); setOptionsFor(more ? "" : item.id); }}><span aria-hidden="true">{more ? "×" : "⋯"}</span></button>
          </>}
          <div hidden={!damaged && !more} className="ref-file-actions">
            {!damaged && <small>{item.imported || item.municipality || item.kind === "orthophoto" ? say("Importert", "Imported") : say("Lastet ned", "Downloaded")} {dateText(item.savedAt.slice(0,10), language)} · {size(item.size)}</small>}
          {item.id === deleting && removing ? message : item.id === deleting && !r.busy ? <div className="gc-confirm" role="group" aria-label={question}>
            <p>{question}</p>
            <div className="ref-row">
              <button autoFocus onClick={e => {
                const row = e.currentTarget.closest("li");
                setDeleting("");
                requestAnimationFrame(() => row?.querySelector<HTMLButtonElement>(".ref-delete")?.focus());
              }}>{say("Avbryt", "Cancel")}</button>
              <button className="danger" onClick={async () => {
                const removed = await r.remove(item.id);
                setDeleting("");
                if (removed) setOptionsFor("");
                requestAnimationFrame(() => libraryTitle.current?.focus());
              }}>{say("Slett utsnitt", "Delete area")}</button>
            </div>
          </div> : <div className="ref-row">
            {!damaged && shown && <button onClick={() => item.kind === "parcels" ? r.boundaries(null) : r.show(null)}>{say("Skjul", "Hide")}</button>}
            <button className="ref-delete" onClick={() => setDeleting(item.id)} disabled={r.busy}>
              {damaged ? say("Slett skadet utsnitt", "Delete damaged area") : say("Slett", "Delete")}
            </button>
          </div>}
          {more && !damaged && r.saved && item.id===r.saved.manifest.id && !r.saved.area.headerHash &&
            (isArchive(item.kind) || isFlight(item.kind) || item.kind==="n5" || item.kind==="m711") &&
            <TakeImage entry={r.saved} language={language}/>}
          </div>
        </li>;
      })}</ul>
    </>}
  </details>{!expanded && <>{readNotice}{message}{cancel}</>}</>;
}

export function ReferencePanel(props: Props & { online: boolean; close: () => void }) {
  const { r, language, online, close } = props;
  const say = wording(language);
  const title = say("Bilder og eiendom", "Imagery and property");
  const parcels = r.local?.area.kind === "parcels" ? r.local.area : null;
  return <section className="gc-section ref-panel" aria-labelledby="ref-title">
    <div className="section-head"><HelpHint label={title} text={say(
      "Når du velger nettlag eller laster ned, får kartleverandørene kartutsnittet ditt og IP-adressen. Bildekart bruker Esri, OpenFreeMap og Kartverket. Lagrede utsnitt kan også komme fra kommunen eller Norsk Polarinstitutt.",
      "Choosing online layers or downloading shares the map area and IP address with providers. Imagery uses Esri, OpenFreeMap and Kartverket. Saved areas may also use municipal or Norwegian Polar Institute imagery."
    )}><h3 id="ref-title">{title}</h3></HelpHint></div>
    <div className="ref-row ref-main">
      <button type="button" aria-pressed={r.hasImage} disabled={!online && !r.hasImage} onClick={() => { r.show(r.hasImage ? null : "wayback-2026"); close(); }}>{say("Bildekart", "Imagery")}</button>
      <button type="button" aria-pressed={!!r.parcels} disabled={!online && !r.parcels} onClick={() => r.boundaries(r.parcels ? null : "live")}>{say("Eiendomsgrenser", "Boundaries")}</button>
    </div>
    {r.topographic && <label><input type="checkbox" checked={r.streetNumbers} disabled={r.buildings && r.zoom >= 18} onChange={e => r.setStreetNumbers(e.target.checked)} />{say("Husnummer ved nærvisning", "House numbers at close zoom")}</label>}
    {r.showDetailChoice && <HelpHint label={say("Husnummer", "House numbers")} text={say(
      "Fra OpenStreetMap. Zoom inn for å se husnumre der de finnes. Åpne et eiendomskart for registrerte adresser.",
      "From OpenStreetMap. Zoom in to see available house numbers. Open a parcel map for registered addresses.")}>
      <label><input type="checkbox" checked={r.detailNumbers} onChange={e => r.setDetailNumbers(e.target.checked)} />
        {say("Husnummer ved nærvisning", "House numbers at close zoom")}</label>
    </HelpHint>}
    {r.canLabel && <label><input type="checkbox" checked={r.labels} onChange={e => r.setLabels(e.target.checked)} />{r.usesParcelLabels
      ? say("Veier og husnummer fra eiendomskartet", "Roads and house numbers from the parcel map")
      : say("Dagens veier og husnummer", "Modern roads and house numbers")}</label>}
    {r.parcels && <>
      <label><input type="checkbox" disabled={!!parcels && !parcels.buildings} checked={r.buildings} onChange={e => r.setBuildings(e.target.checked)} />{say("Bygningsnummer ved nærvisning", "Building IDs at close zoom")}</label>
      {parcels?.buildings === null && <p>{say("Kunne ikke hente bygningsnumre til utsnittet.", "Could not load building IDs for this area.")}</p>}
      {parcels?.buildings === 0 && <p>{say("Ingen bygningsnumre i utsnittet.", "No building IDs in this area.")}</p>}
      <button disabled={r.zoom < 14} onClick={() => { r.inspect(); close(); }}>{say("Eiendom i kartmidten", "Parcel at map centre")}</button>
    </>}
    <Library {...props}/>
    <SourceDetails r={r} language={language} />
    {online && choices(r.center).includes("n5") && <PhotoCatalogue key={r.center.join(",")} center={r.center} language={language}/>}
  </section>;
}

export function ParcelCard({ r, language }: Props) {
  const say = wording(language);
  const p = r.info;
  if (!p && !r.address) return null;
  return <div className="ref-card-surface"><div className="ref-card">
    <button aria-label={p ? say("Lukk eiendomsinfo", "Close parcel details") : say("Lukk adressen", "Close address")} onClick={r.dismiss}>×</button>
    <div role="status">
      {r.address && <div>
        <strong>{r.address.kind === "cadastralAddress" ? say("Matrikkeladresse ", "Cadastral address ")
          : r.address.kind === "building" ? say("Bygningsnummer ", "Building ID ") : ""}{r.address.text}</strong>
        {r.address.status && <div>{say("Byggstatus", "Building status")} · {r.address.status}
          {r.address.status === "RA" && say(" · rammetillatelse", " · framework permit")}</div>}
        {r.address.updated && <div>{say("Oppdatert", "Updated")} {dateText(r.address.updated,language)}</div>}
        {r.address.positionVerified !== true && <div>{t.areaPosition(r.address.positionVerified)}</div>}
      </div>}
      {p && (typeof p === "string"
        ? p === "outside" ? say("Utenfor lagret eiendomsområde", "Outside saved parcel area") :
          p === "ambiguous" ? say("Flere teiger ved punktet. Trykk lenger inne i én teig.",
            "Several parcels meet here. Tap further inside one parcel.") :
          p === "empty" ? r.local?.manifest.municipality
            ? say("Ingen teig her i denne kommunefilen.", "No parcel here in this municipality file.")
            : say("Ingen teig funnet her.", "No parcel found here.") :
          p === "loading" ? say("Henter eiendommen …", "Looking up parcel…") : failureMessage("network", language)
        : <>
          <strong>{r.address ? say("Teig ved punktet", "Parcel at this point") : say("Eiendom", "Parcel")} · {p.municipality} · {p.number}</strong>
          <div>{say("Teig", "Parcel ID")} {p.sourceId}{p.updated && <div>{say("Oppdatert", "Updated")} {dateText(p.updated, language)}</div>}</div>
          <div>{say("Grensekvalitet", "Boundary quality")} · {p.quality === "Grønt" ? say("god", "good")
            : p.quality === "Gult" ? say("varierende", "variable")
            : p.quality === "Rødt" ? say("svært usikker", "very uncertain") : say("ukjent", "unknown")}</div>
          {p.disputed && <strong>{say("Registrert tvil eller tvist", "Uncertainty or dispute recorded")}</strong>}
          {p.note && <div>{p.note}</div>}
          {p.multiple && <div>{say("Flere matrikkelenheter", "Multiple registered properties")}</div>}
        </>)}
    </div>
  </div></div>;
}

function ReferenceIcon({ name }: { name: "close" | "warning" | "details" | "swap" | "fit" | "down" }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width={name === "down" ? 16 : 20} height={name === "down" ? 16 : 20}
    stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {name === "details" ? <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/></> :
      <path d={{close:"M6 6l12 12M18 6L6 18",warning:"M12 3 2 21h20L12 3ZM12 10v4m0 3v.1",
        swap:"M3 8h17l-4-4m5 12H4l4 4",fit:"M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",down:"M6 9l6 6 6-6"}[name]}/>}
  </svg>;
}

export function ReferenceStatus({ r, language, readOnly }: Props & { readOnly: boolean }) {
  const details = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const openDetails = () => {
    details.current?.showModal();
    details.current?.querySelector("h2")?.focus();
  };
  const closeDetails = () => details.current?.close();
  const backdrop = useBackdropClose(closeDetails);
  const say = wording(language);
  const older = r.live === "wayback-2018";
  const other = r.library.filter((row): row is Manifest => !("damaged" in row) && row.kind !== "parcels" && row.id !== r.saved?.manifest.id && inside(r.center, row.bounds));
  const local = r.local?.area.kind === "parcels" ? r.local.area : null;
  const current = r.local?.manifest;
  // Rectangles overlap even when individual municipalities do not. Offer
  // other source files, without claiming the point belongs to any of them.
  const neighbours = current?.municipality && r.inParcels ? r.library.filter((row): row is Manifest =>
    !("damaged" in row) && row.kind === "parcels" && !!row.municipality &&
    row.municipality !== current.municipality && inside(r.center, row.bounds)) : [];
  const photo = r.saved?.area.kind !== "parcels" ? r.saved?.area : null;
  const streets = r.streetSource;
  const warning = r.issues.image ? say("Bilder mangler her. Bytt utgave eller lukk bildet.", "Missing imagery. Switch editions or close the image.")
    : r.issues.parcels ? say("Kunne ikke vise alle eiendomsdata. Prøv igjen.", "Some property data failed. Retry the layer.")
    : r.canLabel && r.labels && streets?.nvdb && !streets.roadBuild ? streets.addresses === 0
      ? say("Ingen veier eller adresser i kartfilen.", "No roads or addresses in this map file.")
      : say("Kartfilen mangler veier.", "No roads in this map file.")
    : r.issues.roads || r.issues.houses || (r.canLabel && r.labels && streets && (streets.addresses === null || !streets.roadBuild))
      ? say("Noen navn eller nummer mangler.", "Some labels are missing.") : null;
  const mismatch = r.kind && r.parcels && (r.canLabel && r.labels
    ? say("Grenser, veier og nummer kan ha andre datoer", "Boundaries, roads and numbers may have different dates")
    : say("Grensene kan være fra en annen dato", "Boundaries may be from another date"));
  const messages = [
    photo && !r.inImage && say("Utenfor lagret bilde", "Outside saved image"),
    local && !r.inParcels && say("Utenfor lagret eiendomsområde", "Outside saved parcel area"),
    photo?.weakDetail && r.inImage && say("Lite detaljer i midten av bildet.", "Low detail at the centre of the image."),
    photo?.gaps && r.inImage && (isArchive(photo.kind) ? say("Deler av bildet kan mangle", "This image may have gaps")
      : say("Grå felt kan mangle bilde", "Grey areas may lack imagery")),
    mismatch,
    local?.boundaries === null && say("Bare teigomriss. Grensekvalitet mangler.", "Parcel outlines only. Line quality unavailable."),
    local && local.boundaries !== null && !r.boundaryCount && r.inParcels &&
      say("Ingen eiendomsgrenser i utsnittet.", "No property boundary lines in this area."),
    r.topographic && r.streetNumbers && !r.buildings && r.zoom < 16 && say("Zoom inn for husnummer.", "Zoom in for house numbers."),
    r.parcels && (r.zoom < 14 || r.buildings && r.zoom < 18) && (r.buildings
      ? say("Zoom helt inn for bygningsnummer.", "Zoom all the way in for building IDs.") : say("Zoom inn for grenser.", "Zoom in for boundaries.")),
  ].filter((message): message is string => !!message);
  const municipality = local?.municipal && r.inParcels && current;
  const { label: date, note: dateNote } = currentImage(r, language);
  const [imageType, captureDate] = date?.split(" · ") ?? [];
  const title = t.moreDetails;
  const nextEdition = say("Vis utgave ", "Show edition ") + editions[older ? "wayback-2026" : "wayback-2018"].date.slice(0,4);
  const fit = say("Vis hele utsnittet", "Fit whole area") + " · 10 m/px";
  const imageOption = (row: Manifest) => imageLabel(row.kind, row.dates, language, row.medium, row.partialDates)
    + (row.archiveZoom === 18 ? say(" · nærbilde", " · close-up") : "")
    + (isArchive(row.kind) ? " · " + say("utg. ", "ed. ") + editions[row.kind].date.slice(0,4) : "")
    + (row.name ? " · " + row.name : "");
  const areaOption = (row: Manifest) => [row.municipality, row.name === row.municipality ? "" : row.name || coord(row.center),
    areaDates(row.kind,row.dates,language,row.partialDates)].filter(Boolean).join(" · ");
  // Disabling a focused native select drops keyboard focus on the first change.
  // Keep its identity and value while the local file is being opened.
  const switchArea = (id: string) => { if (!r.busy) void r.open(id, false); };
  const hasDetails = date || municipality || messages.length || warning;
  const note = warning?.split(". ")[0] || messages[0];
  const failed = warning && !(streets?.nvdb && !streets.roadBuild && !r.issues.image && !r.issues.parcels);
  return <div className="ref-status">
    {hasDetails && <div className="ref-tools" data-reading={readOnly || undefined}>
      {date && <div className="ref-switch">
        <span className="ref-date" role="status"><span className="ref-kind">{imageType}<span> · </span></span>{captureDate}</span>
        {!readOnly && r.saved && other.length > 0 && <>
          <ReferenceIcon name="down"/>
          <select aria-label={say("Sammenlign utsnitt", "Compare areas")} value={r.saved.manifest.id}
            aria-disabled={r.busy} onChange={e => switchArea(e.target.value)}>
            {[r.saved.manifest, ...other].sort(byImageDate).map(row => <option key={row.id} value={row.id}>{imageOption(row)}</option>)}
          </select>
        </>}
      </div>}
      {!readOnly && r.live && <button aria-label={nextEdition} title={nextEdition} onClick={() => r.show(older ? "wayback-2026" : "wayback-2018")}>
        <ReferenceIcon name="swap"/><span>{nextEdition}</span>
      </button>}
      {!readOnly && r.landscape && r.zoom > 13 && <button className="ref-fit" aria-label={fit} title={fit} onClick={r.fitSaved}>
        <ReferenceIcon name="fit"/><span>{fit}</span>
      </button>}
      {municipality && <div className="ref-switch ref-municipality">
        <span><span className="ref-only">{say("Viser kun", "Only showing")} </span>{municipality.municipality}
          <span className="ref-extract">{areaDates(municipality.kind, municipality.dates, language)}</span>
        </span>
        {!readOnly && neighbours.length > 0 && <>
          <ReferenceIcon name="down"/>
          <select aria-label={say("Bytt kommunefil", "Switch municipality file")} aria-disabled={r.busy}
            value={municipality.id} onChange={e => switchArea(e.target.value)}>
            {[municipality, ...neighbours].sort((a,b) => (a.municipality ?? "").localeCompare(b.municipality ?? ""))
              .map(row => <option key={row.id} value={row.id}>{areaOption(row)}</option>)}
          </select>
        </>}
      </div>}
      <button ref={trigger} className="ref-context" data-warning={!!note || undefined} data-failure={failed || undefined} title={note || title}
        aria-label={note || title} aria-haspopup="dialog" onClick={openDetails}>
        <ReferenceIcon name={note ? "warning" : "details"}/>
        {note && <span role={failed ? "alert" : "status"}>{note}</span>}
      </button>
      {!readOnly && date && <button className="ref-dismiss" aria-label={say("Lukk bildet", "Close image")} onClick={() => r.show(null)}>
        <ReferenceIcon name="close"/>
      </button>}
      <dialog className="save-dialog ref-context-dialog" ref={details} aria-labelledby="ref-context-title" {...backdrop}
        onClose={() => trigger.current?.focus({preventScroll:true})}>
        <DialogHead id="ref-context-title" title={title} onClose={closeDetails}/>
        {warning && <p>{warning}</p>}
        {date && <p>{r.saved ? imageOption(r.saved.manifest) : date}
          {r.live && " · " + say("utg. ", "ed. ") + editions[r.live].date.slice(0,4)}
        </p>}
        {dateNote && <p>{dateNote}</p>}
        {municipality && <p>{r.hasLimit ? say("Kommunegrense i utsnittet · viser kun", "Municipal limit in area · only showing")
          : say("Kartfil · kun kommune", "Map file · only municipality")} {areaOption(municipality)}</p>}
        {messages.map(message => <p key={message}>{message}</p>)}
      </dialog>
    </div>}
    {r.files && !r.panel && !r.failure && <p role="status">
      {r.busy ? <button className="ref-dismiss" aria-label={say("Avbryt import", "Cancel import")} onClick={r.cancel}>×</button>
        : <button className="ref-dismiss" aria-label={say("Lukk meldingen", "Dismiss message")} onClick={r.clearFailure}>×</button>}
      {r.busy ? say("Leser kartfiler", "Reading map files") : say("Fullført", "Completed")} {r.files.done} / {r.files.total}
    </p>}
    {r.failure && <p role="status">
      <button className="ref-dismiss" aria-label={say("Lukk meldingen", "Dismiss message")} onClick={r.clearFailure}>×</button>
      {r.files && <>{say("Fullført", "Completed")} {r.files.done} / {r.files.total} · </>}
      {failureMessage(r.failure, language)}
    </p>}
  </div>;
}

export function ReferenceCredit({ r, osm, topo }: { r: ReferenceMap; osm: boolean; topo: boolean }) {
  const kind = r.kind;
  const hybrid = r.labels && r.canLabel;
  const nvdb = r.usesRoads && r.streetSource?.nvdb;
  const kartverket = !topo && (r.parcels || hybrid || kind === "n5" || kind === "m711");
  return <>
    {!r.live && kind && kind !== "m711" && kind !== "n5" && " · "}
    {kind && isArchive(kind) && <>Powered by <a href={"https://www.arcgis.com/home/item.html?id=" + editions[kind].item} target="_blank" rel="noreferrer">Esri</a>
      {" · "}{(r.live ? r.capture : r.saved?.area.kind !== "parcels" ? r.saved?.area : null)?.source || "World Imagery"}</>}
    {kind?.startsWith("trd") && <a href="https://kart.trondheim.kommune.no/trondheimskartet/" target="_blank" rel="noreferrer">© Trondheim kommune</a>}
    {kind?.startsWith("bergen") && <a href="https://kart.bergen.kommune.no/" target="_blank" rel="noreferrer">© Bergen kommune</a>}
    {kind?.startsWith("oslo") && <a href="https://od2.pbe.oslo.kommune.no/kart/" target="_blank" rel="noreferrer">© Plan- og bygningsetaten, Oslo kommune</a>}
    {kind && isFlight(kind) && <a href={"https://www.arcgis.com/home/item.html?id=" + flights[kind].item} target="_blank" rel="noreferrer">© {flights[kind].credit}</a>}
    {kind && isLandscape(kind) && <a href={landscapes[kind].url} target="_blank" rel="noreferrer">
      {kind === "jan-mayen-2019" ? "© Norsk Polarinstitutt · Copernicus Sentinel data" :
        "Copernicus Sentinel-2 data (" + landscapes[kind].dates[0].slice(0,4) + ") / prosessert av Statens kartverk"}
    </a>}
    {kind?.startsWith("lyr") && <a href="https://toposvalbard.npolar.no/" target="_blank" rel="noreferrer">© Norsk Polarinstitutt</a>}
    {kind === "orthophoto" && r.saved?.area.kind === "orthophoto" && r.saved.area.source}
    {kartverket && <> · <a href="https://www.kartverket.no/" target="_blank" rel="noreferrer">© Kartverket</a></>}
    {nvdb && <> · <a href="https://www.vegvesen.no/fag/teknologi/nasjonal-vegdatabank/" target="_blank" rel="noreferrer">NVDB © Statens vegvesen / Kartverket</a></>}
    {r.usesRoads && !nvdb && <> · <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a>{!osm && <> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></>}</>}
  </>;
}
