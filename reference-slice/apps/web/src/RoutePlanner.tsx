import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { PlaceField, type PlaceChoice } from "./PlaceField.tsx";
import { CloseButton } from "./ui/CloseButton.tsx";
import { HelpHint } from "./HelpHint.tsx";
import { getLanguage, t } from "./i18n.ts";
import { MAX_ROUTE_POINTS, TRAVEL_MODES, clockTime, fetchRoutes, formatDistance, formatDuration, type RouteOption, type RoutePoint, type TravelMode, type When } from "./route-planning.ts";
import type { HomeFocus } from "./home-focus.ts";

export type RouteView = { options: RouteOption[]; selected: number; stops: RoutePoint[] };
type Stop = { key: number; point: RoutePoint | null };

const icon = (d: ReactNode) => <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
export const MODE_ICON: Record<TravelMode, ReactNode> = {
  car: icon(<><path d="M5 16V11l2-5h10l2 5v5"/><path d="M3 16h18v3H3z"/><circle cx="7.5" cy="13.5" r=".8"/><circle cx="16.5" cy="13.5" r=".8"/></>),
  transit: icon(<><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l1.5-4M16 21l-1.5-4"/><circle cx="8.5" cy="14" r=".8"/><circle cx="15.5" cy="14" r=".8"/></>),
  foot: icon(<><circle cx="13" cy="4" r="2"/><path d="m9 21 2.5-6.5L14 17v4M10 9l3-2 2.5 4 3 1M11.5 14.5 10 9l-3 3"/></>),
  bike: icon(<><circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16 9.5 8h5L18 16M9.5 8 12 16h-6M13 5h3"/></>),
};
export const DirectionsIcon = () => icon(<><path d="m12 2.5 9.5 9.5-9.5 9.5L2.5 12Z"/><path d="M9 14v-3h6M13 9l2 2-2 2"/></>);
const LocateIcon = () => icon(<><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/><circle cx="12" cy="12" r="7.5"/></>);
const HomeIcon = () => icon(<path d="m3 10 9-7 9 7M5 9v12h14V9m-10 12v-7h6v7"/>);
const PinIcon = () => icon(<><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12Z"/><circle cx="12" cy="9" r="2.5"/></>);
const letter = (i: number) => String.fromCharCode(65 + i);

export function RoutePlanner({ online, homeFocus, initial, onClose, onRoutes, pickOnMap, selectFromMap }: {
  online: boolean; homeFocus: HomeFocus | null; initial?: RoutePoint | null; selectFromMap?: { index: number; at: number } | null;
  onClose: () => void; onRoutes: (view: RouteView | null) => void; pickOnMap: (done: (point: [number, number] | null) => void) => void;
}) {
  const lang = getLanguage();
  const keys = useRef(2);
  const [mode, setMode] = useState<TravelMode>("car");
  const [stops, setStops] = useState<Stop[]>([{ key: 0, point: null }, { key: 1, point: initial ?? null }]);
  const [when, setWhen] = useState<When>({ kind: "now" });
  const [options, setOptions] = useState<RouteOption[]>([]);
  const [selected, setSelected] = useState(0);
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const [details, setDetails] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateFailed, setLocateFailed] = useState(false);
  const firstField = useRef<HTMLInputElement | null>(null);
  const rows = useRef<HTMLLIElement[]>([]);
  const [dragging, setDragging] = useState<number | null>(null);
  const points = stops.map(s => s.point);
  const ready = points.every((p): p is RoutePoint => !!p);
  const transitBlocked = stops.length > 2;
  const routeKey = JSON.stringify([mode, when, points]);

  useEffect(() => { firstField.current?.focus(); }, []);
  useEffect(() => {
    setOptions([]); setSelected(0); setDetails(null);
    if (!ready || !online || (mode === "transit" && transitBlocked)) { setState("idle"); onRoutes(ready ? { options: [], selected: 0, stops: points as RoutePoint[] } : null); return; }
    const controller = new AbortController();
    setState("busy");
    const timer = window.setTimeout(() => {
      fetchRoutes(mode, points as RoutePoint[], when, lang, controller.signal)
        .then(found => { if (controller.signal.aborted) return; setOptions(found); setState("done"); onRoutes({ options: found, selected: 0, stops: points as RoutePoint[] }); })
        .catch(() => { if (!controller.signal.aborted) { setState("failed"); onRoutes({ options: [], selected: 0, stops: points as RoutePoint[] }); } });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [routeKey, online]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onRoutes(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Draft text invalidates the old choice immediately. Matching the original
  // stop also prevents a late position callback replacing an edit or a different row.
  const choose = (i: number, point: RoutePoint | null) =>
    setStops(xs => xs.map(s => s === stops[i] ? { ...s, point } : s));
  const select = (i: number) => { setSelected(i); onRoutes({ options, selected: i, stops: points as RoutePoint[] }); };
  useEffect(() => { if (selectFromMap && selectFromMap.index < options.length) select(selectFromMap.index); }, [selectFromMap]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= stops.length) return;
    setStops(xs => { const next = [...xs]; const [row] = next.splice(from, 1); next.splice(to, 0, row!); return next; });
  };
  const locate = (i: number) => {
    if (!navigator.geolocation) { setLocateFailed(true); return; }
    setLocating(true); setLocateFailed(false);
    navigator.geolocation.getCurrentPosition(
      pos => { setLocating(false); choose(i, { lon: pos.coords.longitude, lat: pos.coords.latitude, label: t.yourLocation }); },
      () => { setLocating(false); setLocateFailed(true); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
  const shortcuts = (i: number) => [
    { key: "me", label: t.yourLocation, icon: <LocateIcon/>, run: () => locate(i) },
    ...(homeFocus ? [{ key: "home", label: t.homeShortcut, detail: homeFocus.label, icon: <HomeIcon/>, run: () => choose(i, { lon: homeFocus.lon, lat: homeFocus.lat, label: homeFocus.label }) }] : []),
    { key: "map", label: t.pickOnMap, icon: <PinIcon/>, run: () => pickOnMap(point => { if (point) choose(i, { lon: point[0], lat: point[1], label: `${point[1].toFixed(5)}, ${point[0].toFixed(5)}` }); }) },
  ];
  const dragStart = (from: number, e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault(); setDragging(from);
    let target = from;
    const moveTo = (y: number) => {
      const centres = rows.current.slice(0, stops.length).map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
      target = centres.reduce((best, c, i) => Math.abs(c - y) < Math.abs(centres[best]! - y) ? i : best, 0);
    };
    const onMove = (ev: PointerEvent) => moveTo(ev.clientY);
    const onUp = () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onUp); setDragging(null); move(from, target); };
    window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onUp);
  };
  const best = options[0];
  return <section className="route-planner" aria-label={t.directions}>
    <div className="route-head">
      <div className="route-modes" role="radiogroup" aria-label={t.travelMode}>
        {TRAVEL_MODES.map(m => <button key={m} type="button" role="radio" aria-checked={mode === m} aria-label={t.travelModes[m]} data-tip={t.travelModes[m]}
          disabled={m === "transit" && transitBlocked} onClick={() => setMode(m)}>{MODE_ICON[m]}</button>)}
      </div>
      <HelpHint label={t.directions} text={t.routeProviders}/>
      <CloseButton onPress={onClose}/>
    </div>
    <ol className="route-stops">
      {stops.map((stop, i) => <li key={stop.key} ref={el => { if (el) rows.current[i] = el; }} data-dragging={dragging === i || undefined}>
        <button type="button" className="route-handle" aria-label={t.moveStop(letter(i))} disabled={stops.length < 2}
          onPointerDown={e => dragStart(i, e)}
          onKeyDown={e => { if (e.key === "ArrowUp") { e.preventDefault(); move(i, i - 1); } else if (e.key === "ArrowDown") { e.preventDefault(); move(i, i + 1); } }}>
          <span className="route-letter" data-last={i === stops.length - 1 || undefined}>{letter(i)}</span>
        </button>
        <PlaceField label={i === 0 ? t.routeFrom : t.routeTo(letter(i))} placeholder={i === 0 ? t.chooseStart : t.chooseDestination}
          online={online} value={stop.point?.label ?? ""} inputRef={i === 0 ? firstField : undefined} shortcuts={shortcuts(i)} onEscape={onClose} onEdit={() => choose(i, null)}
          onChoose={(p: PlaceChoice) => choose(i, { lon: p.lon, lat: p.lat, label: p.label })}/>
        {stops.length > 2 && <button type="button" className="route-remove" aria-label={t.removeStop(letter(i))} onClick={() => setStops(xs => xs.filter((_, j) => j !== i))}>×</button>}
      </li>)}
    </ol>
    <div className="route-stop-actions">
      {stops.length === 2 && <Button className="quiet" aria-label={t.swapStops} onPress={() => setStops(xs => [xs[1]!, xs[0]!])}>
        {icon(<path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3"/>)}{t.swapStops}</Button>}
      {mode !== "transit" && stops.length < MAX_ROUTE_POINTS && <Button className="quiet" onPress={() => setStops(xs => [...xs, { key: keys.current++, point: null }])}>+ {t.addStop}</Button>}
    </div>
    {mode === "transit" && <div className="route-when">
      <select aria-label={t.departureChoice} value={when.kind} onChange={e => { const kind = e.target.value as When["kind"]; setWhen(kind === "now" ? { kind } : { kind, at: (when.kind === "now" ? localNow() : when.at) }); }}>
        <option value="now">{t.leaveNow}</option><option value="depart">{t.departAt}</option><option value="arrive">{t.arriveBy}</option>
      </select>
      {when.kind !== "now" && <input type="datetime-local" aria-label={t.departureTime} value={when.at.slice(0, 16)} onChange={e => e.target.value && setWhen({ kind: when.kind, at: e.target.value })}/>}
    </div>}
    {locating && <p role="status" className="route-status">{t.locating}</p>}
    {locateFailed && <p role="alert" className="route-status">{t.locateFailed}</p>}
    {!online && <p role="status" className="route-status">{t.routeOffline}</p>}
    {state === "busy" && <p role="status" className="route-status">{t.routeSearching}</p>}
    {state === "failed" && <p role="alert" className="route-status">{t.routeFailed}</p>}
    {state === "done" && !best && <p role="status" className="route-status">{t.routeNone}</p>}
    {options.length > 0 && <ul className="route-options" aria-label={t.routeOptions}>
      {options.map((o, i) => <li key={i} data-selected={i === selected || undefined}>
        <button type="button" className="route-option" aria-pressed={i === selected} onClick={() => select(i)}>
          <span className="route-option-icon" aria-hidden="true">{MODE_ICON[o.mode]}</span>
          <span className="route-option-main">
            {o.transit ? <strong>{clockTime(o.transit.start, lang)}–{clockTime(o.transit.end, lang)}</strong> : <strong>{o.summary ? t.via(o.summary) : t.travelModes[o.mode]}</strong>}
            {o.transit ? <span className="transit-chain">{o.transit.legs.map((l, j) => <span key={j} className="transit-leg" data-mode={l.mode}>{l.mode === "foot" ? t.walkShort(formatDuration(l.duration, lang)) : `${t.transitModes[l.mode] ?? l.mode}${l.line ? ` ${l.line}` : ""}`}</span>)}</span>
              : i === 0 && options.length > 1 ? <span>{t.fastestRoute}</span> : null}
          </span>
          <span className="route-option-figures"><strong className="route-duration">{formatDuration(o.duration, lang)}</strong><span>{formatDistance(o.transit ? o.transit.walkDistance : o.distance, lang)}{o.transit ? ` ${t.walking}` : ""}</span></span>
        </button>
        {i === selected && <details open={details === i} onToggle={e => setDetails(e.currentTarget.open ? i : null)}>
          <summary>{t.routeDetails}</summary>
          {o.transit ? <ol className="route-steps">{o.transit.legs.map((l, j) => <li key={j}><strong>{clockTime(l.start, lang)}</strong> {l.mode === "foot" ? t.walkTo(l.to || t.destination, formatDistance(l.distance, lang)) : t.rideFromTo(`${t.transitModes[l.mode] ?? l.mode}${l.line ? ` ${l.line}` : ""}`, l.from, l.to)}</li>)}</ol>
            : o.legs.map((leg, j) => <div key={j} className="route-leg">
              {o.legs.length > 1 && <h4>{letter(j)} → {letter(j + 1)} · {formatDuration(leg.duration, lang)} · {formatDistance(leg.distance, lang)}</h4>}
              <ol className="route-steps">{leg.steps.map((step, k) => <li key={k}>{step.text}{step.distance >= 10 ? <span> · {formatDistance(step.distance, lang)}</span> : null}</li>)}</ol>
            </div>)}
        </details>}
      </li>)}
    </ul>}
    {state === "done" && <p className="route-credit">{mode === "transit"
      ? <a href="https://developer.entur.no/" target="_blank" rel="noopener noreferrer">Entur</a>
      : <><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener noreferrer">FOSSGIS</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer">{t.fixTheMap}</a></>}</p>}
  </section>;
}

function localNow() {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}
