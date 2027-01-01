import { useCallback, useEffect, useRef, useState } from "react";
import type { FeatureCollection } from "geojson";
import type { MapCore } from "../map-core.ts";
import type { MapMode } from "../map-sources.ts";
import { withinRadius, AreaError, type ArchiveKind, type AreaKind, type Bounds, type Failure, type ParcelInfo, type Point } from "./area.ts";
import { captureAt, type Capture } from "./archive.ts";
import { acquire, recent } from "./acquire.ts";
import { addressData, inspectParcel, parcelData } from "./parcels.ts";
import { roadTemplate } from "./streets.ts";
import { listAreas, openArea, removeArea, type LibraryRow, type OpenArea } from "./store.ts";
import { addressHere, parcelHere, showArchive, showCadastre, showHouses, showImage, showParcels, showRoads } from "./layers.ts";

export const inside = ([x,y]: Point, [w,s,e,n]: Bounds) => x >= w && x <= e && y >= s && y <= n;
const timeout = (controller: AbortController, ms = 15000) =>
  AbortSignal.any([controller.signal, AbortSignal.timeout(ms)]);
const reason = (error: unknown) => error instanceof AreaError ? error.reason : "network";
type Picture = ArchiveKind | OpenArea | null;
type Parcels = "live" | (OpenArea & { data: FeatureCollection }) | null;
type Info = ParcelInfo | "loading" | "empty" | "outside" | "network" | null;
type Layer = "image" | "parcels" | "roads" | "houses";

type Input = {
  core: MapCore | null; online: boolean; panel: boolean; inspectable: boolean; mode: MapMode;
};

/** Session-only references. Nothing is selected or fetched on startup,
 * including after a restart. Saved areas open from the local library. */
export function useReference({ core, online, panel, inspectable, mode }: Input) {
  const map = core?.map;
  const [view, setView] = useState<{ center: Point; zoom: number }>({ center: [0,0], zoom: 0 });
  const { center, zoom } = view;
  const [picture, setPicture] = useState<Picture>(null);
  const [parcels, setParcels] = useState<Parcels>(null);
  const [buildings, setBuildings] = useState(false);
  const [labels, setLabels] = useState(true);
  const [streetNumbers, setStreetNumbers] = useState(false);
  const [requestedCapture, setCapture] = useState<Capture>();
  const [address, setAddress] = useState<string>();
  const [info, setInfo] = useState<Info>(null);
  const [library, setLibrary] = useState<LibraryRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>();
  const [issues, setIssues] = useState<Partial<Record<Layer, boolean>>>({});
  const report = useCallback((layer: Layer, failed = true) =>
    setIssues(state => !!state[layer] === failed ? state : { ...state, [layer]: failed }), []);
  const job = useRef<AbortController | null>(null);
  const query = useRef<AbortController | null>(null);
  const live = typeof picture === "string" && online ? picture : null;
  // A missing tile may be replaced by a parent with different photography.
  // Requested-scale metadata cannot date those fallback pixels.
  const capture: Capture | undefined = live && issues.image ? { dates: [] } : requestedCapture;
  const onlineImage = !!live;
  const saved = typeof picture === "object" ? picture : null;
  const local = typeof parcels === "object" ? parcels : null;
  const kind = live ?? saved?.area.kind;
  const hasImage = !!kind, active = hasImage || !!parcels;
  const topographic = !hasImage && (mode === "topo" || mode === "topograatone");
  const inImage = !!saved && inside(center, saved.area.bounds);
  const inParcels = !!local && local.area.kind === "parcels" && withinRadius(center, local.area.center, local.area.radius);
  const localStreets = !!core?.hasOfflineStreets(...center);
  const covers = !!live || inImage && zoom >= (kind === "m711" ? 10 : 12) || inParcels && zoom >= 14;
  const canLabel = kind ? recent(kind) : !!local && mode === "local";
  const hybrid = canLabel && labels;
  const numbers = (hybrid || (topographic && streetNumbers)) && !(buildings && zoom >= 18);
  const streets = !live && hybrid ? (saved ?? local)?.streets : undefined;
  const savedAddresses = live ? undefined : saved ? streets?.data : local?.data;
  const refresh = useCallback(() => listAreas().then(setLibrary).catch(() => setFailure("capacity")), []);

  useEffect(() => {
    if (panel && core) void refresh();
  }, [core, panel, refresh]);
  useEffect(() => {
    if (!map || !(panel || active || numbers)) return;
    const read = () => {
      const p = map.getCenter().wrap();
      const point: Point = [Number(p.lng.toFixed(6)), Number(p.lat.toFixed(6))];
      const zoom = map.getZoom();
      setView(prev => prev.zoom === zoom && prev.center[0] === point[0] && prev.center[1] === point[1]
        ? prev : { center: point, zoom });
    };
    read();
    map.on("moveend", read);
    return () => { map.off("moveend", read); };
  }, [map, panel, active, numbers]);
  useEffect(() => () => { job.current?.abort(); query.current?.abort(); }, [map]);

  function leaveNetwork() {
    setPicture(current => typeof current === "string" ? null : current);
    setParcels(current => current === "live" ? null : current);
    setStreetNumbers(false);
    setBuildings(false);
    query.current?.abort();
    setAddress(undefined);
    setInfo(null);
  }
  useEffect(() => {
    if (!online) { leaveNetwork(); job.current?.abort(); }
  }, [online]);

  // Cancel an obsolete request before it can replace a newer layer or
  // close a subsequently opened panel. The current verified area stays.
  function supersede() { job.current?.abort("superseded"); }
  function backgroundChosen(next: MapMode) {
    supersede();
    setPicture(null);
    if (next === "local") leaveNetwork();
  }
  function show(next: Picture) {
    setFailure(undefined);
    setCapture(undefined);
    if (next && !recent(typeof next === "string" ? next : next.area.kind)) setBuildings(false);
    setPicture(next);
  }
  function boundaries(next: Parcels) {
    query.current?.abort();
    setAddress(undefined);
    setInfo(null);
    setFailure(undefined);
    setBuildings(false);
    setParcels(next);
  }

  // A new click takes precedence over an older reply. MapCore gives item
  // hits, drawing, editing, route picking and point picking priority.
  const inspect = useCallback((tap: Point, exact = false) => {
    if (!map || map.getZoom() < 14) return false;
    const label = exact ? undefined : addressHere(map, tap);
    const point = label?.point ?? tap;
    setAddress(label?.text);
    if (!parcels) return !!label;
    query.current?.abort();
    if (parcels !== "live") {
      const a = parcels.area;
      setInfo(a.kind === "parcels" && withinRadius(point, a.center, a.radius) ? parcelHere(map, point) ?? "empty" : "outside");
    } else {
      const controller = new AbortController();
      query.current = controller;
      setInfo("loading");
      inspectParcel(point, timeout(controller)).then(value => {
        if (!controller.signal.aborted) setInfo(value ?? "empty");
      }).catch(() => { if (!controller.signal.aborted) setInfo("network"); });
    }
    return true;
  }, [map, parcels]);
  useEffect(() => {
    if (!core || !inspectable) return;
    const clear = () => { query.current?.abort(); setAddress(undefined); setInfo(null); };
    core.inspectReference = inspect;
    core.map.on("movestart", clear);
    return () => { core.map.off("movestart", clear); core.inspectReference = null; clear(); };
  }, [core, inspect, inspectable, picture, numbers, mode]);

  // Give bounded failures to the reference layer, not to the underlying
  // background. A failed online tile never becomes an offline acquisition.
  useEffect(() => {
    if (!map || !active) return;
    const listener = (event: unknown) => {
      const e = event as { sourceId?: string };
      if (!e.sourceId?.startsWith("gc-ref-")) return;
      report(e.sourceId.includes("image") ? "image" : e.sourceId.includes("roads") ? "roads"
        : e.sourceId.includes("addresses") ? "houses" : "parcels");
    };
    map.on("error", listener);
    return () => { map.off("error", listener); };
  }, [map, active, report]);
  useEffect(() => {
    if (!core || !onlineImage) return;
    core.setBackgroundCovered(true);
    return () => { if (core.map.getStyle()) core.setBackgroundCovered(false); };
  }, [core, onlineImage, mode]);
  useEffect(() => {
    report("image", false);
    if (!map) return;
    try {
      if (live) return showArchive(map, live, () => report("image"));
      if (saved && saved.area.kind !== "parcels") return showImage(map, saved.area);
    } catch { report("image"); }
  }, [map, live, saved, report]);
  const linesOnly = buildings || numbers || (hasImage && !canLabel);
  useEffect(() => {
    report("parcels", false);
    if (!map || !parcels) return;
    let remove: (() => void) | undefined;
    try {
      if (local && local.area.kind === "parcels") return showParcels(map, local.area, local.data, buildings);
      if (!online) return;
      const missing = () => report("parcels");
      remove = showCadastre(map, false, linesOnly, missing);
      const removeNumbers = buildings ? showCadastre(map, true, false, missing) : null;
      return () => { removeNumbers?.(); remove?.(); };
    } catch { remove?.(); report("parcels"); }
  }, [map, parcels, local, buildings, linesOnly, online, report]);

  useEffect(() => {
    setCapture(undefined);
    if (!live) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      captureAt(live, center, zoom, timeout(controller)).then(value => {
        if (!controller.signal.aborted) setCapture(value);
      }).catch(() => { if (!controller.signal.aborted) setCapture({ dates: [] }); });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [live, view]);

  useEffect(() => {
    report("roads", false);
    if (!map || !hybrid) return;
    const controller = new AbortController();
    let remove: (() => void) | undefined;
    if (live) {
      roadTemplate(timeout(controller)).then(({ template }) => {
        if (!controller.signal.aborted) remove = showRoads(map, template);
      }).catch(() => { if (!controller.signal.aborted) report("roads"); });
    } else if (streets?.roadBuild && (saved || !localStreets)) {
      try { remove = showRoads(map, streets.data); } catch { report("roads"); }
    }
    return () => { controller.abort(); remove?.(); };
  }, [map, hybrid, live, streets, saved, localStreets, report]);

  useEffect(() => {
    report("houses", false);
    if (!map || !numbers || zoom < 16) return;
    if (!live && !(topographic && online)) {
      try { if (savedAddresses) return showHouses(map, savedAddresses); } catch { report("houses"); }
      return;
    }
    const controller = new AbortController();
    let remove: (() => void) | undefined;
    const timer = setTimeout(() => {
      addressData(center, 250, timeout(controller)).then(points => {
        if (!controller.signal.aborted) remove = showHouses(map, points);
      }).catch(() => { if (!controller.signal.aborted) report("houses"); });
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); remove?.(); };
  }, [map, numbers, live, view, savedAddresses, topographic, online, report]);

  async function run(operation: (signal: AbortSignal) => Promise<void>) {
    if (job.current) return false;
    const controller = new AbortController();
    job.current = controller;
    setBusy(true);
    setFailure(undefined);
    try { await operation(timeout(controller, 90000)); return true; }
    catch (error) {
      if (controller.signal.reason !== "superseded") setFailure(reason(error));
      return false;
    }
    finally { job.current = null; setBusy(false); }
  }
  async function activate(id: string, locate: boolean, signal: AbortSignal) {
    const entry = await openArea(id);
    const data = entry.area.kind === "parcels" ? await parcelData(entry.area) : null;
    if (signal.aborted) throw new AreaError("cancelled");
    if (data) boundaries({ ...entry, data });
    else show(entry);
    if (locate) map?.jumpTo({ center: entry.area.center, zoom: entry.area.kind === "m711" ? 13 : 16 });
  }
  const save = (type: AreaKind, name: string) => run(async signal => {
    const entry = await acquire(type, center, name, signal);
    await refresh();
    await activate(entry.manifest.id, false, signal);
  });
  const open = (id: string, locate: boolean) => run(signal => activate(id, locate, signal));
  const remove = (id: string) => run(async () => {
    await removeArea(id);
    if (saved?.manifest.id === id) show(null);
    if (local?.manifest.id === id) boundaries(null);
    await refresh();
  });

  return {
    center, zoom, picture, saved, live, kind, hasImage, capture, parcels, local, labels, setLabels, canLabel,
    topographic, streetNumbers, setStreetNumbers, buildings, setBuildings, info, address, inspect, dismiss: () => { query.current?.abort(); setAddress(undefined); setInfo(null); },
    inImage, inParcels, covers, backgroundChosen, supersede,
    show: (next: Picture) => { supersede(); show(next); },
    boundaries: (next: Parcels) => { supersede(); boundaries(next); },
    library, save, open, remove, busy, cancel: () => job.current?.abort(), failure, issues,
    clearFailure: () => setFailure(undefined),
  };
}
export type ReferenceMap = ReturnType<typeof useReference>;
