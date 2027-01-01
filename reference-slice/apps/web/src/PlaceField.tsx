import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useLocationSuggestions } from "./LocationSearch.tsx";
import { isCoordinateQuery, parseTypedCoordinates } from "./route-planning.ts";
import type { SearchResult } from "./location-search.ts";
import type { AreaNumber, AreaResult } from "./reference/area-search.ts";
import { t } from "./i18n.ts";

export type PlaceChoice = { lon: number; lat: number; label: string; kind?: SearchResult["kind"] | "coordinates" | "saved"; areaNumber?: AreaNumber };
export type PlaceShortcut = { key: string; label: string; detail?: string; icon?: ReactNode; run: () => void };

// One place field with suggestions, as in Google Maps: type a name, an address or
// "lat, lon"; empty, it offers shortcuts such as your position or the map.
export function PlaceField({ label, placeholder, online, value, onChoose, onEdit, shortcuts = [], inputRef, autoFocus, className, onEscape, searchArea, personalMap, clearSavedLabel }: {
  label: string; placeholder: string; online: boolean; value: string; onChoose: (place: PlaceChoice) => void; onEdit?: () => void;
  shortcuts?: PlaceShortcut[]; inputRef?: RefObject<HTMLInputElement | null>; autoFocus?: boolean; className?: string; onEscape?: () => void;
  searchArea?: (query: string) => AreaResult[];
  personalMap?: boolean; clearSavedLabel?: () => void;
}) {
  const id = useId();
  // Protect offline text even if an area is opened later. A chosen label
  // can outlive this field (e.g. opening and closing the list view).
  const [savedOnly, setSavedOnly] = useState(false);
  const remote = online && !savedOnly;
  const s = useLocationSuggestions(remote, isCoordinateQuery);
  const [editing, setEditing] = useState(false);
  const [invalidPoint, setInvalidPoint] = useState(false);
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<number | undefined>(undefined);
  const typed = editing ? parseTypedCoordinates(s.query) : null;
  type Row = { key: string; title: string; detail: string; icon?: ReactNode; run: () => void };
  const saved = !remote && editing && !typed ? searchArea?.(s.query) : undefined;
  const choose = (place: PlaceChoice) => { s.reset(); s.setQuery(""); setSavedOnly(false); setEditing(false); s.setOpen(false); onChoose(place); };
  const rows: Row[] = [
    ...(typed ? [{ key: "coords", title: `${typed[1].toFixed(5)}, ${typed[0].toFixed(5)}`, detail: t.locationCoordinates, run: () => choose({ lon: typed[0], lat: typed[1], label: `${typed[1].toFixed(5)}, ${typed[0].toFixed(5)}`, kind: "coordinates" }) }] : []),
    ...(!editing || !s.query.trim() ? shortcuts.map(x => ({ key: x.key, title: x.label, detail: x.detail ?? "", icon: x.icon, run: () => { s.setOpen(false); setEditing(false); x.run(); } })) : []),
    ...(saved ?? []).map((r,i) => ({key:`a${i}`,title:r.title,
      detail:[r.kind === "building" ? t.areaBuilding : r.kind === "cadastralAddress" ? t.areaCadastral : t.address,
        t.savedArea,t.areaPosition(r.positionVerified)].filter(Boolean).join(" · "),
      run:() => choose({lon:r.lon,lat:r.lat,label:r.title,kind:"saved",areaNumber:{kind:r.kind,sourceId:r.sourceId}})})),
    ...(remote && editing && s.query.trim() ? s.results.map((r, i) => ({ key: `r${i}`, title: r.title, detail: [r.kind === "address" ? t.address : t.placeName, r.detail].filter(Boolean).join(" · "),
      run: () => choose({ lon: r.lon, lat: r.lat, label: r.detail ? `${r.title}, ${r.detail}` : r.title, kind: r.kind }) })) : []),
  ];
  const listOpen = focused && s.open && rows.length > 0;
  useEffect(() => {
    if (listOpen && s.active >= 0) document.getElementById(`${id}-option-${s.active}`)?.scrollIntoView({block:"nearest"});
  }, [id,listOpen,s.active]);
  const status = !editing || !s.query.trim() || typed ? "" : invalidPoint ? t.locationCoordinateInvalid : !remote && online && !saved?.length ? t.areaOnlineAgain
    : saved ? (!saved.length && s.query.trim().length >= 2 ? t.noAreaResult : "") : !remote ? t.searchOffline
    : s.state === "busy" ? t.searching : s.state === "limited" ? t.locationRateLimited
    : s.state === "failed" ? t.locationSearchFailed : s.state === "done" && s.results.length === 0 && !typed ? t.locationNoResults : "";
  return <div className={`place-field${className ? ` ${className}` : ""}`}>
    <input ref={inputRef} id={`${id}-input`} type="search" role="combobox" aria-label={label} placeholder={placeholder} autoFocus={autoFocus}
      aria-invalid={editing && invalidPoint || undefined} aria-expanded={listOpen} aria-controls={`${id}-list`} aria-autocomplete="list" autoComplete="off" maxLength={100}
      aria-activedescendant={listOpen && s.active >= 0 && s.active < rows.length ? `${id}-option-${s.active}` : undefined}
      value={editing ? s.query : value}
      onFocus={() => { window.clearTimeout(blurTimer.current); setFocused(true); s.setOpen(true); }}
      onBlur={() => { blurTimer.current = window.setTimeout(() => { setFocused(false); if (!s.query.trim()) setEditing(false); }, 150); }}
      onChange={e => {
        onEdit?.(); setInvalidPoint(false);
        const next = e.target.value;
        setSavedOnly(!!next.trim() && (savedOnly || (!!personalMap && !online) || (!editing && !!clearSavedLabel)));
        if (!editing) clearSavedLabel?.();
        s.reset(); setEditing(true); s.setOpen(true); s.setQuery(next);
      }}
      onKeyDown={e => {
        if (e.key === "ArrowDown" && rows.length) { e.preventDefault(); s.setOpen(true); s.setActive(i => Math.min(i + 1, rows.length - 1)); }
        else if (e.key === "ArrowUp" && rows.length) { e.preventDefault(); s.setActive(i => Math.max(i - 1, 0)); }
        else if (e.key === "Enter") {
          e.preventDefault();
          const row = listOpen ? rows[Math.max(0, s.active)] : undefined;
          if (row && (s.active >= 0 || editing)) row.run();
          else if (editing && isCoordinateQuery(s.query)) {
            if (typed) s.setOpen(true);
            else setInvalidPoint(true);
          } else void s.submit();
        }
        else if (e.key === "Escape") {
          if (listOpen) { e.preventDefault(); e.stopPropagation(); s.setOpen(false); }
          else if (editing && s.query) { e.preventDefault(); e.stopPropagation(); s.reset(); s.setQuery(""); setSavedOnly(false); setEditing(false); }
          else if (onEscape) { e.preventDefault(); e.stopPropagation(); onEscape(); }
        }
      }} />
    <ul id={`${id}-list`} role="listbox" aria-label={t.locationResultsLabel} className="place-options" data-saved={saved ? "" : undefined} hidden={!listOpen}>
      {rows.map((row, i) => <li key={row.key} id={`${id}-option-${i}`} role="option" aria-selected={i === s.active} data-active={i === s.active || undefined}
        onMouseDown={e => e.preventDefault()} onClick={row.run}>
        {row.icon && <span className="place-option-icon" aria-hidden="true">{row.icon}</span>}
        <span className="place-option-text"><strong>{row.title}</strong>{row.detail && <span>{row.detail}</span>}</span>
      </li>)}
      {editing && s.partial && s.results.length > 0 && <li role="presentation" className="place-credit">{t.locationPartial}</li>}
      {editing && (s.results.length > 0 || !!saved?.length) && <li role="presentation" className="place-credit"><a href="https://www.kartverket.no/" target="_blank" rel="noopener noreferrer" tabIndex={-1}>© Kartverket</a></li>}
    </ul>
    {focused && status && <p role="status" className="place-status">{status}</p>}
  </div>;
}
