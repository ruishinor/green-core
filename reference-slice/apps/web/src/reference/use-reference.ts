import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FeatureCollection } from "geojson";
import type { LngLat } from "maplibre-gl";
import type { MapCore } from "../map-core.ts";
import type { MapMode } from "../map-sources.ts";
import { municipalLimits, withinRadius, AreaError, type ArchiveKind, type AreaKind, type Bounds, type Failure, type ParcelArea, type ParcelInfo, type Point } from "./area.ts";
import { captureAt, type Capture } from "./archive.ts";
import { acquire, recent } from "./acquire.ts";
import { isFlight } from "./flight-catalogue.ts";
import { isLandscape } from "./landscape.ts";
import { addressData, inspectParcel, parcelData, savedParcelAt } from "./parcels.ts";
import { roadTemplate } from "./streets.ts";
import { listAreas, openArea, removeArea, saveArea, type LibraryRow, type OpenArea } from "./store.ts";
import { municipalFile } from "./municipal.ts";
import { photoFile } from "./orthophoto.ts";
import { interruptibleRead } from "./local-file.ts";
import { addressHere, chosenBuildingAt, showArchive, showCadastre, showChosenNumber, showDetailNumbers, showHouses, showImage, showParcels, showRoads } from "./layers.ts";
import type { AreaNumber } from "./area-search.ts";

export const inside = ([x,y]: Point, [w,s,e,n]: Bounds) => x >= w && x <= e && y >= s && y <= n;
const inParcelArea = (point: Point, area: ParcelArea) => area.radius === null
  ? inside(point, area.bounds) : withinRadius(point, area.center, area.radius);
const timeout = (controller: AbortController, ms = 15000) =>
  AbortSignal.any([controller.signal, AbortSignal.timeout(ms)]);
type Picture = ArchiveKind | OpenArea | null;
type Parcels = "live" | (OpenArea & { data: FeatureCollection }) | null;
type Info = ParcelInfo | "loading" | "empty" | "ambiguous" | "outside" | "network" | null;
type Layer = "image" | "parcels" | "roads" | "houses";
type FileProgress = { done:number; total:number; reused:number; current:string; name?:string };
type JobScope = "local" | "network" | "files" | "delete";

type Input = {
  core: MapCore | null; online: boolean; panel: boolean; inspectable: boolean; mode: MapMode;
  focus: { areaId?: string; areaNumber?: AreaNumber } | null;
};

/** Session-only references. Nothing is selected or fetched on startup,
 * including after a restart. Saved areas open from the local library. */
export function useReference({ core, online, panel, inspectable, mode, focus }: Input) {
  const map = core?.map;
  const [view, setView] = useState<{ center: Point; zoom: number }>({ center: [0,0], zoom: 0 });
  const { center, zoom } = view;
  const [picture, setPicture] = useState<Picture>(null);
  const [parcels, setParcels] = useState<Parcels>(null);
  const [buildings, setBuildings] = useState(false);
  const [hybridLabels, setHybridLabels] = useState(true);
  const [parcelLabels, setParcelLabels] = useState(false);
  const [streetNumbers, setStreetNumbers] = useState(false);
  const [detailNumbers, setDetailNumbers] = useState(true);
  const [requestedCapture, setCapture] = useState<Capture>();
  const [address, setAddress] = useState<ReturnType<typeof addressHere>>();
  const [info, setInfo] = useState<Info>(null);
  const [library, setLibrary] = useState<LibraryRow[]>([]);
  const [libraryState, setLibraryState] = useState<"loading" | "ready" | "failed">("loading");
  const latestRead = useRef(0);
  const [operation, setOperation] = useState<JobScope>();
  const [files, setFiles] = useState<FileProgress>();
  const [failure, setFailure] = useState<Failure>();
  const [issues, setIssues] = useState<Partial<Record<Layer, boolean>>>({});
  const report = useCallback((layer: Layer, failed = true) =>
    setIssues(state => !!state[layer] === failed ? state : { ...state, [layer]: failed }), []);
  const job = useRef<{ controller: AbortController; scope: JobScope } | null>(null);
  const query = useRef<AbortController | null>(null);
  const live = typeof picture === "string" && online ? picture : null;
  // A missing tile may be replaced by a parent with different photography.
  // Requested-scale metadata cannot date those fallback pixels.
  const capture: Capture | undefined = live && issues.image ? { dates: [] } : requestedCapture;
  const onlineImage = !!live;
  const saved = typeof picture === "object" ? picture : null;
  const local = typeof parcels === "object" ? parcels : null;
  const {hasLimit, boundaryCount} = useMemo(() => {
    let hasLimit = false, boundaryCount = 0;
    for (const f of local?.data.features ?? []) {
      if (f.properties?.kind === "boundary") boundaryCount++;
      if (municipalLimits.includes(f.properties?.administrative)) hasLimit = true;
    }
    return {hasLimit,boundaryCount};
  }, [local]);
  const kind = live ?? saved?.area.kind;
  const hasImage = !!kind, active = hasImage || !!parcels;
  const inImage = !!saved && inside(center, saved.area.bounds);
  const inParcels = !!local && local.area.kind === "parcels" && inParcelArea(center, local.area);
  // At the edge the centre can be on the parcel map while half of the
  // screen is still a historical image. Respect the photograph's labels
  // until even its edge has left the viewport.
  const [visiblePhoto, setVisiblePhoto] = useState(false);
  useEffect(() => {
    if (!map || !saved || !local) return;
    const read = () => setVisiblePhoto(map.getBounds().intersects(saved.area.bounds));
    read();
    map.on("move", read);
    map.on("resize", read);
    return () => { map.off("move", read); map.off("resize", read); };
  }, [map, saved, local]);
  const photo = saved && (inImage || visiblePhoto || !inParcels) ? saved : null;
  const topographic = !photo && !live && (mode === "topo" || mode === "topograatone");
  const localStreets = !!core?.hasOfflineStreets(...center);
  const plainMap = mode === "local" && !active;
  const landscape = !!kind && isLandscape(kind);
  const covers = !!live || inImage && zoom >= (landscape ? 9 : kind === "m711" ? 10 : 12) || inParcels && zoom >= 14;
  // A searched address can lie outside the photograph even when both
  // downloads share a centre. Use the open parcel data inside its range.
  // A municipal clip stays authoritative even when it has no addresses.
  // A saved older photo only borrows modern labels by explicit request.
  const municipal = inParcels && !!local?.manifest.municipality;
  const nearbyNumbers = inParcels && local?.area.kind === "parcels" && !!local.area.addresses;
  const usesParcelLabels = live ? municipal && recent(live)
    : !!photo && !landscape && photo.area.kind !== "n5" && photo.area.kind !== "m711" &&
      (municipal || nearbyNumbers || !recent(photo.area.kind) || !!photo.area.headerHash);
  const optional = usesParcelLabels && !!photo && !recent(photo.area.kind);
  const labels = optional ? parcelLabels : hybridLabels;
  const setLabels = optional ? setParcelLabels : setHybridLabels;
  const canLabel = usesParcelLabels ? inParcels : live ? recent(live) : photo ? recent(photo.area.kind) : !!local && mode === "local";
  const hybrid = canLabel && labels;
  const numbers = (hybrid || (topographic && streetNumbers)) && !(buildings && zoom >= 18);
  const networkLabels = onlineImage && !usesParcelLabels;
  const primary = networkLabels ? undefined : (usesParcelLabels ? local : photo ?? local)?.streets;
  // Roads and addresses can fail independently. Keep a recent photo's
  // verified roads if the small download lacks them. Never mix municipal
  // sources or use the photograph's points for the parcel address count.
  const photoRoads = usesParcelLabels && !municipal && !primary?.roadBuild && photo?.streets?.roadBuild
    ? photo.streets : undefined;
  const streetSource = useMemo(() => photoRoads
    ? { ...photoRoads, addresses:primary?.addresses ?? null } : primary, [primary, photoRoads]);
  const streets = hybrid ? streetSource : undefined;
  const savedAddresses = networkLabels ? undefined : photo && !usesParcelLabels ? streets?.data : local?.data;
  // Index one verified source. A nearby download with no addresses can
  // still be used for boundaries over a photo that has its own numbers.
  // Keep the source stable on pan and never substitute another municipality.
  const searchPhoto = !local || (local.area.kind === "parcels" && local.area.radius !== null &&
    !local.area.addresses && !buildings && !!saved?.streets?.addresses);
  const searchPoints = searchPhoto ? saved?.streets?.data : local.data;
  const searchId = (searchPhoto ? saved : local)?.manifest.id;
  const houseLayer = numbers && zoom >= 16;
  const overImage = onlineImage || !!photo;
  const usesRoads = hybrid && (networkLabels || !!streets?.roadBuild && (overImage || !localStreets));
  // Panel openings and completed writes can overlap. Only the newest read
  // can confirm the list and its size, including a genuinely empty library.
  const refresh = useCallback(async () => {
    const read = ++latestRead.current;
    setLibraryState(state => state === "failed" ? "loading" : state);
    try {
      const rows = await listAreas();
      if (read !== latestRead.current) return;
      setLibrary(rows);
      setLibraryState("ready");
    } catch {
      if (read === latestRead.current) setLibraryState("failed");
    }
  }, []);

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
  useEffect(() => () => { job.current?.controller.abort(); query.current?.abort(); }, [map]);

  function leaveNetwork() {
    setPicture(current => typeof current === "string" ? null : current);
    setParcels(current => current === "live" ? null : current);
    setStreetNumbers(false);
    if (!local) setBuildings(false);
    query.current?.abort();
    setAddress(undefined);
    setInfo(null);
  }
  useEffect(() => {
    if (!online) {
      leaveNetwork();
      if (job.current?.scope === "network") job.current.controller.abort();
    }
  }, [online]);

  // Cancel an obsolete request before it can replace a newer layer or
  // close a subsequently opened panel. The current verified area stays.
  function supersede() {
    // A file import never changes the visible map or closes the panel.
    // Only explicit cancellation or leaving this map should interrupt it.
    if (job.current?.scope === "files" || job.current?.scope === "delete") return;
    job.current?.controller.abort("superseded");
    if (!failure) setFiles(undefined);
  }
  function backgroundChosen(next: MapMode) {
    supersede();
    setPicture(null);
    if (next === "local") leaveNetwork();
  }
  function show(next: Picture) {
    if (!files || files.done === files.total) setFailure(undefined);
    setParcelLabels(false);
    setCapture(undefined);
    if (next && !recent(typeof next === "string" ? next : next.area.kind)) setBuildings(false);
    setPicture(next);
  }
  function boundaries(next: Parcels, keepLabels = false) {
    if (!keepLabels) setParcelLabels(false);
    query.current?.abort();
    setAddress(undefined);
    setInfo(null);
    if (!files || files.done === files.total) setFailure(undefined);
    if (!keepLabels || !next || next === "live" || next.area.kind !== "parcels" || !next.area.buildings) setBuildings(false);
    setParcels(next);
  }

  // A new click takes precedence over an older reply. MapCore gives item
  // hits, drawing, editing, route picking and point picking priority.
  const inspect = useCallback((tap?: LngLat) => {
    if (!map || map.getZoom() < 14) return false;
    // Read the actual centre on demand. The rounded viewport and even an
    // unnecessary wrap can move a shared vertex into just one neighbour.
    const raw = tap ?? map.getCenter();
    const at: Point = [Math.abs(raw.lng) > 180 ? raw.wrap().lng : raw.lng, raw.lat];
    const label = tap ? addressHere(map, at, savedAddresses, local?.data)
      : local && buildings && map.getZoom() >= 18 && focus?.areaId === local.manifest.id && focus.areaNumber
        ? chosenBuildingAt(local.data, focus.areaNumber, at) : undefined;
    const point = label?.point ?? at;
    setAddress(label);
    if (!parcels) return !!label;
    query.current?.abort();
    if (parcels !== "live") {
      const a = parcels.area;
      setInfo(a.kind === "parcels" && inParcelArea(point, a) ? savedParcelAt(parcels.data, point) ?? "empty" : "outside");
    } else {
      const controller = new AbortController();
      query.current = controller;
      setInfo("loading");
      inspectParcel(point, timeout(controller)).then(value => {
        if (!controller.signal.aborted) setInfo(value ?? "empty");
      }).catch(() => { if (!controller.signal.aborted) setInfo("network"); });
    }
    return true;
  }, [map, parcels, savedAddresses, local, buildings, focus]);
  useEffect(() => {
    if (!core || !inspectable) return;
    const clear = () => { query.current?.abort(); setAddress(undefined); setInfo(null); };
    core.inspectReference = inspect;
    core.map.on("movestart", clear);
    return () => { core.map.off("movestart", clear); core.inspectReference = null; clear(); };
  }, [core, inspect, inspectable, picture, numbers, buildings, mode]);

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
  // Only the live WMS needs a different tile request as labels change.
  const liveParcels = parcels === "live" && online;
  const linesOnly = liveParcels && (buildings || numbers || (hasImage && !canLabel));
  useEffect(() => {
    report("parcels", false);
    if (!map || !parcels) return;
    let remove: (() => void) | undefined;
    try {
      if (local && local.area.kind === "parcels") return showParcels(map, local.area, local.data, buildings, hasLimit);
      if (!liveParcels) return;
      const missing = () => report("parcels");
      remove = showCadastre(map, false, linesOnly, missing);
      const removeNumbers = buildings ? showCadastre(map, true, false, missing) : null;
      return () => { removeNumbers?.(); remove?.(); };
    } catch { remove?.(); report("parcels"); }
  }, [map, parcels, local, buildings, linesOnly, liveParcels, report, hasLimit]);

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
    if (!map || !usesRoads) return;
    const controller = new AbortController();
    let remove: (() => void) | undefined;
    if (networkLabels) {
      roadTemplate(timeout(controller)).then(({ template }) => {
        if (!controller.signal.aborted) remove = showRoads(map, template);
      }).catch(() => { if (!controller.signal.aborted) report("roads"); });
    } else if (streets?.roadBuild) {
      try { remove = showRoads(map, streets.data, overImage); } catch { report("roads"); }
    }
    return () => { controller.abort(); remove?.(); };
  }, [map, usesRoads, networkLabels, streets, overImage, report]);

  // Do not rebuild a large local address source on every pan.
  useEffect(() => {
    report("houses", false);
    // MapLibre handles the detail tiles and z18 cutoff even when the
    // layers panel is closed and we are not tracking the camera.
    if (map && plainMap && detailNumbers) {
      try { return showDetailNumbers(map); } catch { report("houses"); }
    }
    if (!map || !houseLayer || !savedAddresses) return;
    try { return showHouses(map, savedAddresses); } catch { report("houses"); }
  }, [map, houseLayer, savedAddresses, report, plainMap, detailNumbers]);
  // Match the file and label type as well as the provider ID. A search
  // must never enable a disabled layer or leak across a change of area.
  useEffect(() => {
    if (!map || !focus?.areaNumber || focus.areaId !== searchId || !searchPoints) return;
    const visible = focus.areaNumber.kind === "building" ? buildings && !!local : houseLayer && searchPoints === savedAddresses;
    if (!visible) return;
    try { return showChosenNumber(map, searchPoints, focus.areaNumber); } catch { report("houses"); }
  }, [map, focus, local, searchPoints, searchId, buildings, houseLayer, savedAddresses, report]);
  useEffect(() => {
    if (!map || !houseLayer || savedAddresses || !online || !(live || topographic)) return;
    report("houses", false);
    const controller = new AbortController();
    let remove: (() => void) | undefined;
    const timer = setTimeout(() => {
      addressData(center, 250, timeout(controller)).then(points => {
        if (!controller.signal.aborted) remove = showHouses(map, points);
      }).catch(() => { if (!controller.signal.aborted) report("houses"); });
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); remove?.(); };
  }, [map, houseLayer, live, view, savedAddresses, topographic, online, report]);

  async function run(operation: (signal: AbortSignal) => Promise<void>, scope: JobScope = "local") {
    if (job.current) return false;
    const controller = new AbortController();
    job.current = { controller, scope };
    setOperation(scope);
    setFailure(undefined);
    setFiles(undefined);
    try { await operation(scope === "files" ? controller.signal : timeout(controller, 90000)); return true; }
    catch (error) {
      if (controller.signal.reason !== "superseded") {
        setFailure(error instanceof AreaError ? error.reason :
          scope === "files" ? "file" : scope === "local" ? "read" : scope);
      }
      return false;
    }
    finally { job.current = null; setOperation(undefined); }
  }
  function locateArea(entry: OpenArea) {
    if (!map) return;
    const { center, bounds, kind } = entry.area;
    // A landscape is about 10 km across. Show its extent on explicit
    // navigation only, retaining the camera on download and comparison.
    const zoom = isLandscape(kind) ? map.cameraForBounds(bounds, {padding:12,bearing:map.getBearing()})?.zoom ?? 10
      : kind === "m711" ? 13 : isFlight(kind) || entry.manifest.archiveZoom === 18 ? 17 : 16;
    map.jumpTo({center,zoom});
  }
  async function activate(id: string, locate: boolean, signal: AbortSignal) {
    const entry = await openArea(id);
    let next: Parcels = null;
    if (entry.area.kind === "parcels") {
      next = entry.area.municipal ? { ...entry, ...await municipalFile(entry.area.blob, signal) }
        : { ...entry, data: await parcelData(entry.area) };
    }
    if (signal.aborted) throw new AreaError("cancelled");
    if (next) {
      if (locate && saved && !inside(entry.area.center, saved.area.bounds)) show(null);
      // Switching municipal files at the same camera keeps the comparison
      // image, the requested numbering mode and any explicit modern labels.
      boundaries(next, !locate && !!local?.manifest.municipality && !!entry.manifest.municipality);
    } else {
      if (locate && local?.area.kind === "parcels" && !inParcelArea(entry.area.center, local.area)) boundaries(null);
      show(entry);
    }
    if (locate) locateArea(entry);
  }
  const save = (type: AreaKind, name: string, level: 17 | 18 = 17) => run(async signal => {
    const entry = await acquire(type, center, name, signal, level);
    await refresh();
    await activate(entry.manifest.id, false, signal);
  }, "network");
  const open = (id: string, locate: boolean) => run(signal => activate(id, locate, signal));
  const importFiles = (selection: File[]) => run(async signal => {
    let done = 0, reused = 0;
    const total = selection.length;
    try {
      // One bounded decode and transaction at a time. Count a file only
      // after the transaction finishes. Stop on the first failure.
      for (const file of selection) {
        setFiles({done,total,reused,current:file.name});
        const step = AbortSignal.any([signal, AbortSignal.timeout(90000)]);
        const area = await interruptibleRead(async () => /\.gcimage$/i.test(file.name) ? await photoFile(file,step)
          : (await municipalFile(file,step)).area,step);
        const entry = await saveArea({ area }, file.name.replace(/\.gc(parcel|image)$/i, ""), step);
        if (entry.reused) reused++;
        setFiles({done:++done,total,reused,current:"",name:entry.manifest.name});
      }
    } finally { await refresh(); }
  }, "files");
  const remove = (id: string) => run(async () => {
    await removeArea(id);
    setLibrary(rows => rows.filter(row => row.id !== id));
    if (saved?.manifest.id === id) show(null);
    if (local?.manifest.id === id) boundaries(null);
    await refresh();
  }, "delete");

  return {
    center, zoom, picture, saved, live, kind, hasImage, capture, parcels, local, labels, setLabels, canLabel,
    usesParcelLabels:usesParcelLabels && !photoRoads, searchPoints, searchId,
    topographic, streetNumbers, setStreetNumbers, buildings, setBuildings, info, address, inspect, dismiss: () => { query.current?.abort(); setAddress(undefined); setInfo(null); },
    inImage, inParcels, covers, hasLimit, boundaryCount, backgroundChosen, supersede,
    // Retain verified local layers, as when the connection goes away.
    preparePrivateFocus: () => { supersede(); leaveNetwork(); },
    showDetailChoice:plainMap && localStreets, detailNumbers, setDetailNumbers,
    landscape, fitSaved: () => { if (saved) locateArea(saved); },
    show: (next: Picture) => { supersede(); show(next); },
    boundaries: (next: Parcels) => { supersede(); boundaries(next); },
    library, libraryState, refresh, save, open, files, panel, importFiles, remove, usesRoads, streetSource,
    operation, busy: !!operation, cancel: () => { if (job.current?.scope !== "delete") job.current?.controller.abort(); }, failure, issues,
    clearFailure: () => { setFailure(undefined); setFiles(undefined); },
  };
}
export type ReferenceMap = ReturnType<typeof useReference>;
