import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Button, Menu, MenuItem, MenuSection, Header, MenuTrigger, Popover, Label, RadioGroup, Radio, Dialog, DialogTrigger, I18nProvider } from "react-aria-components";
import { DEFAULT_STYLE, type Style, type ItemFields, type Geometry } from "@gc/domain";
import { MapCore, type DrawKind } from "./map-core.ts";
import { LOCAL_REGION, type MapMode } from "./map-sources.ts";
import { EXTRA_OFFLINE_REGIONS, NORWAY_REGION, type OfflineRegion } from "./region-catalog.ts";
import { LocationSearch } from "./LocationSearch.tsx";
import type { SearchResult } from "./location-search.ts";
import { GreenCoreDB, requestPersistence, type LocalItem } from "./local-db.ts";
import { sortItems, isSorted } from "./ordering.ts";
import { Announcer, announce } from "./ui/announce.tsx";
import { rowAfterDeletion, focusRowOrHeading } from "./ui/row-focus.ts";
import { STATUS_FILTERS, matchesStatusFilter, statusCounts, type StatusGroup } from "./task-status.ts";
import { createItem, importPersonalItems, commitPersonalDrawing, patchItem, movePersonalPoint, deleteItem, restoreDeletedItem, liveItems, type ItemPatch } from "./repo.ts";
import { toGeoJSON } from "./io.ts";
import { toBriefText, toBriefHtml } from "./brief-export.ts";
import { renderBriefMap } from "./brief-map.ts";
import { linkTarget, linkChoices } from "./task-links.ts";
import {prerequisiteTarget,pendingPrerequisites} from "./task-planning.ts";
import { t, catalogLabel, getLanguage, setLanguage, type Language } from "./i18n.ts";
import { PreparednessPanel } from "./PreparednessPanel.tsx";
import { ExercisePlanningPanel } from "./ExercisePlanningPanel.tsx";
import { applyExerciseTemplate } from "./exercise-planning.ts";
import { usePreparednessOverlay } from "./use-preparedness-overlay.ts";
import { RouteWaypoints } from "./RouteWaypoints.tsx";
import { movePersonalWaypoint, namePersonalWaypoint, routeText, type Line } from "./route-waypoints.ts";
import { ActivityTemplates } from "./ActivityTemplates.tsx";
import { applyActivityTemplate, type TemplateId } from "./activity-templates.ts";
import { CoordinationOverview } from "./CoordinationOverview.tsx";
import { HouseholdPlaces } from "./HouseholdPlaces.tsx";
import { linkHouseholdPlace } from "./household-places.ts";
import { CopyContent } from "./CopyContent.tsx";
import { WorkspaceName } from "./WorkspaceName.tsx";
import { readWorkspaceName,saveWorkspaceName } from "./workspace-name.ts";
import { SourceDirectory } from "./SourceDirectory.tsx";
import { ArchiveDialog } from "./ArchiveDialog.tsx";
import { DeletedItemsDialog } from "./DeletedItemsDialog.tsx";
import { ImportDialog } from "./ImportDialog.tsx";
import { ExportXmlDialog } from "./ExportXmlDialog.tsx";
import { BuildInfo } from "./BuildInfo.tsx";
import { SettingsPanel, ThemeIcon } from "./SettingsPanel.tsx";
import { useAppearance } from "./appearance.ts";
import { workspaceMode, workspaceDbName, workspaceModeUrl, journalNamespace } from "./workspace-mode.ts";
import { ExerciseDataDialog } from "./ExerciseDataDialog.tsx";
import { PERSONAL_WORKSPACE_ID } from "./workspace-archive.ts";
import { DraftField, type DraftFieldHandle } from "./DraftField.tsx";
import { utcMinuteField, parseUtcMinute } from "./item-time.ts";
import { KindIcon } from "./KindIcon.tsx";
import { HelpHint } from "./HelpHint.tsx";
import { LocationReadback } from "./LocationReadback.tsx";
import { qualifiedShelterReference, parseShelterReference, type ShelterReferenceRow, type ShelterReferenceSnapshot } from "./shelter-reference.ts";
import { ShelterSearch } from "./ShelterSearch.tsx";
import { StorageStatus } from "./StorageStatus.tsx";
import { CoordinateDialog } from "./CoordinateDialog.tsx";
import { GraphicalGeometryEditor } from "./GraphicalGeometryEditor.tsx";
import { coordinateText, graphicalGeometrySupported, replacePersonalGeometry } from "./coordinate-geometry.ts";
import { PointCoordinatesDialog } from "./PointCoordinatesDialog.tsx";
import type { CoordinatePair } from "./point-coordinates.ts";

import { journalDrawing, recoverDrawings, clearDrawing, type PendingDrawing } from "./drawing-journal.ts";
import { basemapCached, ensureOfflineBasemap, ensureRegionalPack, type BasemapState } from "./offline-basemap.ts";

const MODE = workspaceMode(location.search);
const EXERCISE = MODE === "exercise";
const db = new GreenCoreDB(workspaceDbName(MODE));
export function closeExerciseDatabase() { if (EXERCISE) db.close(); }
const ACTOR = "local-user"; // replaced by the signed-in user id once accounts exist (WP-08)
const PERSONAL_WS = PERSONAL_WORKSPACE_ID;
const JOURNAL_WS = journalNamespace(MODE, PERSONAL_WS);
const BASEMAP_URL = `${location.origin}/basemap/lillestrom.pmtiles`;
const OFFLINE_MAP_PREFERENCE = "gc-offline-basemap";
function centerOfflineMap(core: MapCore, region: OfflineRegion) {
  const reset = {bearing:0,pitch:0,padding:{top:0,bottom:0,left:0,right:0}};
  core.map.jumpTo({...reset,center:region.center,zoom:region.zoom});
  if(region===NORWAY_REGION){const [west,south,east,north]=region.bounds;core.map.fitBounds([[west,south],[east,north]],{duration:0,padding:24});}
}


function DownloadIcon(){return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>;}

const UNDO_NOTICE_MS = 10_000;

export function App() {
  const appearance = useAppearance();
  const [mapAppearanceFailed, setMapAppearanceFailed] = useState(false);
  const [language, chooseLanguage] = useState(getLanguage);
  const [languageFailed, setLanguageFailed] = useState(false);
  const changeLanguage = (next: Language) => { setLanguageFailed(!setLanguage(next)); chooseLanguage(next); };
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const mapEl = useRef<HTMLDivElement>(null);
  const [mapFocus,setMapFocus]=useState<{geometry:Geometry}|null>(null);
  const core = useRef<MapCore | null>(null);
  // Every state update keeps compareItems order, so new rows appear where they
  // will be after a reload instead of being appended (GC-UX-302, WP-A1).
  const [items, setRawItems] = useState<LocalItem[]>([]);
  const setItems = useCallback((next: LocalItem[] | ((xs: LocalItem[]) => LocalItem[])) =>
    setRawItems(xs => { const rows = typeof next === "function" ? next(xs) : next; return isSorted(rows) ? rows : sortItems(rows); }), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [advancedTaskId,setAdvancedTaskId]=useState<string|null>(null);
  useEffect(()=>setAdvancedTaskId(null),[selectedId]);
  const [preview, setPreview] = useState(false);
  const selectionPanel = useRef<HTMLElement>(null);
  const editorPanel = useRef<HTMLElement>(null);
  const [overlapIds, setOverlapIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | ItemFields["kind"]>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | StatusGroup>("all");
  const [planStatusFilter, setPlanStatusFilter] = useState<"all" | StatusGroup>("all");
  const [hiddenKinds, setHiddenKinds] = useState<ItemFields["kind"][]>([]);
  const [hiddenIds,setHiddenIds]=useState<string[]>([]);
  const [revealedItems,setRevealedItems]=useState<Pick<LocalItem,"id"|"kind">[]>([]);
  const [visibilityOpen, setVisibilityOpen] = useState(false);
  const visibilityDialog = useRef<HTMLDialogElement>(null);
  const visibilityTrigger = useRef<HTMLButtonElement>(null);
  const [shelterSnapshot, setShelterSnapshot] = useState<ShelterReferenceSnapshot | null>(EXERCISE ? null : qualifiedShelterReference);
  const [sheltersVisible, setSheltersVisible] = useState(false);
  const [outsideCoverage, setOutsideCoverage] = useState(false);
  const [mapMode, setMapMode] = useState<MapMode>("local");
  const [regionChecking,setRegionChecking]=useState(false);
  const regionCheckLock=useRef(false);
  const [activeRegion,setActiveRegion]=useState<OfflineRegion>(LOCAL_REGION);
  const [regionalState,setRegionalState]=useState<BasemapState|null>(null);
  const [offlineRestoreFailed,setOfflineRestoreFailed]=useState(false);
  const triedOfflineRestore=useRef(false);
  const [onlineMapFailed, setOnlineMapFailed] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const sourcesDialog = useRef<HTMLDialogElement>(null);
  const sourceReturnToSettings=useRef(false);
  // The source dialog returns to whichever surface opened it (D-09, N-1/N-2).
  const sourceOrigin=useRef<"settings"|"overview">("settings");
  const overviewSourcesTrigger=useRef<HTMLButtonElement>(null);
  const sourceBackdropDown=useRef(false);
  const sourceRecordLock = useRef(false);
  const [sourceRecordBusy, setSourceRecordBusy] = useState(false);
  const recordSourceNote = async (fields: ItemFields) => {
    if (EXERCISE || workspaceState !== "ready" || sourceRecordLock.current) throw new Error("source note cannot be saved");
    sourceRecordLock.current = true; setSourceRecordBusy(true);
    try {
      const rows = await importPersonalItems(db, [fields]);
      setItems(xs => [...xs, ...rows.filter(row => !xs.some(x => x.id === row.id))]);
    } finally { sourceRecordLock.current = false; setSourceRecordBusy(false); }
  };
  const [drawing, setDrawing] = useState<DrawKind | null>(null);
  const [points, setPoints] = useState(0);
  const [invalidDrawing, setInvalidDrawing] = useState(false);
  const [pendingDrawings, setPendingDrawings] = useState<PendingDrawing[]>([]);
  const pendingDrawing = pendingDrawings[0];
  const [drawingJournalFailed, setDrawingJournalFailed] = useState(false);
  const [savingDrawing, setSavingDrawing] = useState(false);
  const drawingSaveInFlight = useRef(false);
  const [lastStyle, setLastStyle] = useState<Style>(DEFAULT_STYLE);
  const [online, setOnline] = useState(navigator.onLine);
  const [updateWaiting, setUpdateWaiting] = useState(false);
  const [persist, setPersist] = useState<string>("unknown");
  const [basemap, setBasemap] = useState<BasemapState>("checking");
  const [workspaceState, setWorkspaceState] = useState<"loading" | "ready" | "failed">("loading");
  const [mapState, setMapState] = useState<"loading" | "ready" | "failed">("loading");
  const [showPlaces,setShowPlaces]=useState(false);
  const [showExercise,setShowExercise]=useState(false);
  const overlayFailed=usePreparednessOverlay(core.current,mapState==="ready",MODE,showPlaces,showExercise);
  const [view, setView] = useState<"map" | "list" | "plan" | "brief" | "library">("map");
  const [workspaceName,setWorkspaceName]=useState("");
  const [libraryQuery,setLibraryQuery]=useState("");
  const displayWorkspaceName=workspaceName||t.workspacePersonal;
  const [overviewNow, setOverviewNow] = useState(Date.now);
  useEffect(() => {
    if (view !== "brief") return;
    const refresh = () => setOverviewNow(Date.now());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [view]);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [preparednessBusy,setPreparednessBusy]=useState(false);
  const [exerciseDataOpen, setExerciseDataOpen] = useState(false);
  const [exerciseDataEpoch,setExerciseDataEpoch]=useState(0);

  const [deletedItemsOpen, setDeletedItemsOpen] = useState(false);
  const [shapeCoordinates,setShapeCoordinates]=useState<"create"|LocalItem|null>(null);
  const [coordinateTarget, setCoordinateTarget] = useState<{ kind: "new" } | { kind: "edit"; id: string; point: CoordinatePair } | null>(null);

  const [importOpen, setImportOpen] = useState<"geojson" | "xml" | null>(null);
  const [exportXmlOpen, setExportXmlOpen] = useState(false);
  const [transferChoice, setTransferChoice] = useState<"import" | "export" | null>(null);
  const transferDialog = useRef<HTMLDialogElement>(null);
  const moreTrigger = useRef<HTMLButtonElement>(null);
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const [graphicalEdit, setGraphicalEdit] = useState<{ item: LocalItem; previousView: typeof view } | null>(null);
  const editMapButton = useRef<HTMLButtonElement>(null);
  const restoreGeometryFocus = useRef(false);
  const endGraphicalEdit = () => {
    if (!graphicalEdit) return;
    restoreGeometryFocus.current = true;
    setView(graphicalEdit.previousView); setGraphicalEdit(null);
  };
  useEffect(() => {
    if (!graphicalEdit && restoreGeometryFocus.current) {
      restoreGeometryFocus.current = false;
      editMapButton.current?.focus();
    }
  }, [graphicalEdit]);
  const titleSave = useRef<DraftFieldHandle>(null);
  const noteSave = useRef<DraftFieldHandle>(null);
  const referenceSave=useRef<DraftFieldHandle>(null);
  const observedSave = useRef<DraftFieldHandle>(null);
  const validitySave = useRef<DraftFieldHandle>(null);
  const dueSave=useRef<DraftFieldHandle>(null);
  const dependencyLock=useRef(false);
  const [dependencyBusy,setDependencyBusy]=useState(false);
  const saveDialog = useRef<HTMLDialogElement>(null);
  const saveLock = useRef(false);
  const [saveState, setSaveState] = useState<"saving" | "saved" | "failed">("saving");
  const pendingSettings = useRef(new Map<string, { itemId: string; work: Promise<boolean> }>());
  const [toast, setToast] = useState<{ key: "stylePreferenceFailed" | "actionFailed" | "prerequisiteError" | "undoTooLate" | "deleted" | "briefExportFailed"; undo?: () => void; title?: string } | null>(null);
  const selected = useMemo(() => items.find((i) => i.id === selectedId) ?? null, [items, selectedId]);
  // Only successful deletion notices expire. Failed writes and recovery errors
  // remain visible. Deleted Items retains recovery after the notice disappears.
  // The deletion notice stays for 10 s and pauses while hovered or focused, so
  // keyboard and screen-reader users can reach Undo (GC-UX-303, WCAG 2.2.1).
  const [toastPaused,setToastPaused]=useState(false);
  useEffect(()=>{
    if(toast?.key!=="deleted"||toastPaused)return;
    const timer=window.setTimeout(()=>setToast(current=>current===toast?null:current),UNDO_NOTICE_MS);
    return ()=>window.clearTimeout(timer);
  },[toast,toastPaused]);
  useEffect(()=>{if(!toast)setToastPaused(false);},[toast]);

  const localTime = (value: string | null) => value ? <time dateTime={value}>{new Date(value).toLocaleString(language === "en" ? "en-GB" : "nb-NO")}</time> : t.notRecorded;
  const linkedObject = selected ? linkTarget(selected, items) : undefined;
  const linkLabel = (item: LocalItem) => {
    const target = linkTarget(item, items);
    return target ? target.title || t.untitled(target.kind) : t.linkUnavailable;
  };
  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(language);
    return items.filter(i => (kindFilter === "all" || i.kind === kindFilter) &&
      (statusFilter === "all" || (i.kind === "task" && matchesStatusFilter(i.workStatus, statusFilter))) &&
      (!query || [i.title, i.note, t.kindName(i.kind)].some(v => v.toLocaleLowerCase(language).includes(query))));
  }, [items, search, kindFilter, statusFilter, language]);
  const geographicItems = useMemo(() => items.filter(item => item.geometry), [items]);
  const mapItems = useMemo(() => geographicItems.filter(item => !hiddenIds.includes(item.id) &&
    (!hiddenKinds.includes(item.kind) || revealedItems.some(revealed => revealed.id === item.id))),
  [geographicItems, hiddenKinds, hiddenIds, revealedItems]);
  const overlaps = mapItems.filter(item => overlapIds.includes(item.id));
  const reload = useCallback(async () => setItems(await liveItems(db, PERSONAL_WS)), []);
  useEffect(() => {
    if (!sourcesOpen || !sourcesDialog.current || sourcesDialog.current.open) return;
    sourcesDialog.current.showModal();
    sourcesDialog.current.querySelector("h2")?.focus();
  }, [sourcesOpen]);
  useEffect(() => {
    if (!visibilityOpen || !visibilityDialog.current || visibilityDialog.current.open) return;
    visibilityDialog.current.showModal();
    visibilityDialog.current.querySelector("h2")?.focus();
  }, [visibilityOpen]);
  useEffect(() => {
    if (transferChoice && transferDialog.current && !transferDialog.current.open) transferDialog.current.showModal();
  }, [transferChoice]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let active = true;
    const waiting = () => setUpdateWaiting(true);
    window.addEventListener("gc-worker-waiting", waiting);
    void navigator.serviceWorker.getRegistration().then(reg => {
      if (active && reg?.waiting) setUpdateWaiting(true);
    }).catch(() => { /* service workers can be unavailable */ });
    return () => { active = false; window.removeEventListener("gc-worker-waiting", waiting); };
  }, []);

  // Local information must remain available even if WebGL or the basemap cannot load.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const style = (await db.meta.get("lastStyle"))?.value as Style | undefined;
        const stored = await liveItems(db, PERSONAL_WS);
        const name=EXERCISE?"":await readWorkspaceName(db);
        if (!active) return;
        setWorkspaceName(name);
        if (style) setLastStyle(style);
        setItems(stored);
        try {
          const drafts = recoverDrawings(localStorage, () => setDrawingJournalFailed(true), JOURNAL_WS);
          const pending: PendingDrawing[] = [];
          for (const draft of drafts) {
            try {
              const prior = await db.items.get(draft.id);
              if (prior && prior.workspaceId === PERSONAL_WS && prior.createdBy === ACTOR && prior.kind === draft.kind)
                clearDrawing(localStorage, draft);
              else pending.push(draft);
            } catch {
              // A failed check/cleanup of one journal must not hide other drafts.
              pending.push(draft);
              if (active) setDrawingJournalFailed(true);
            }
          }
          if (active) setPendingDrawings(pending);
        } catch { if (active) setDrawingJournalFailed(true); }
        if (active) setWorkspaceState("ready");
      } catch { if (active) setWorkspaceState("failed"); }
    })();
    void requestPersistence().then(s => { if (active) setPersist(s); });
    void ensureOfflineBasemap(BASEMAP_URL, s => { if (active) setBasemap(s); });
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener("online", on); addEventListener("offline", off);
    return () => { active = false; removeEventListener("online", on); removeEventListener("offline", off); };
  }, []);

  useEffect(() => {
    let active = true;
    let c: MapCore | undefined;
    try {
      c = new MapCore(mapEl.current!, { pmtilesUrl: BASEMAP_URL, center: LOCAL_REGION.center, zoom: LOCAL_REGION.zoom });
      core.current = c;
      void c.ready.then(() => { if (active) setMapState("ready"); }, () => { if (active) setMapState("failed"); });
    } catch { setMapState("failed"); }
    return () => { active = false; core.current = null; c?.destroy(); };
  }, []);

  useEffect(() => {
    if (mapState === "ready" && core.current) {
      try { setMapAppearanceFailed(!core.current.setBasemapAppearance(appearance.dark)); }
      catch { setMapAppearanceFailed(true); }
    }
  }, [appearance.dark, mapState]);

  // Relabel the existing navigation controls without reconstructing the map or its drawing adapter.
  useEffect(() => {
    const map = core.current?.map;
    if (!map) return;
    map.getCanvas().setAttribute("aria-label", t.map);
    for (const [className, label] of [["maplibregl-ctrl-zoom-in", t.zoomIn], ["maplibregl-ctrl-zoom-out", t.zoomOut]]) {
      const button = map.getContainer().querySelector("." + className);
      button?.setAttribute("aria-label", label);
      button?.setAttribute("title", label);
    }
  }, [language, mapState]);
  useEffect(() => { if (mapState === "ready") core.current?.setItems(mapItems); }, [mapItems, mapState]);
  useEffect(() => {
    if (mapState === "ready") core.current?.setShelterReference(sheltersVisible ? shelterSnapshot : null);
  }, [mapState, shelterSnapshot, sheltersVisible]);
  useEffect(() => { if (mapState === "ready") core.current?.setSelected(selectedId); }, [selectedId, items, mapState]);
  useEffect(() => {
    if (view === "map" && selectedId) {
      (preview ? selectionPanel : editorPanel).current?.focus({preventScroll:true});
    }
  }, [view, selectedId, preview]);
  useEffect(() => {
    // Test-only workspace readiness is independent of map initialization.
    // Preserve the existing combined-readiness hook for map exercises.
    if (import.meta.env.VITE_E2E === "1" && workspaceState === "ready") {
      (window as any).__gcWorkspace = { db, setSyntheticShelters: (value: unknown) => { const snapshot = parseShelterReference(value, true); if (snapshot.source !== "synthetic-test") throw Error("Synthetic reference only"); setShelterSnapshot(snapshot); setSheltersVisible(false); } };
      if (mapState === "ready") (window as any).__gc = { core: core.current, db, ready: true };
    }
  }, [workspaceState, mapState]);

  // Terra Draw has already cleared the completed shape. Keep its payload until
  // the atomic item/outbox transaction acknowledges it, including after a failure.
  const saveDrawing = useCallback(async (pending: PendingDrawing, openEditor = true) => {
    if (drawingSaveInFlight.current) return;
    drawingSaveInFlight.current = true;
    setSavingDrawing(true);
    try {
      const item = await commitPersonalDrawing(db, pending.id, pending.kind, pending.geometry, pending.style);
      // The returned item is committed; a separate read failure must not cause
      // retrying the create and producing a duplicate.
      setItems(xs => item.deleted ? xs.filter(x => x.id !== item.id) : [...xs.filter(x => x.id !== item.id), item]);
      setPreview(false);
      setSelectedId(item.deleted || !openEditor ? null : item.id);
      if (!item.deleted) setRevealedItems(xs => [...xs.filter(row => row.id !== item.id), {id:item.id,kind:item.kind}]);
      try { if (pending.journal) clearDrawing(localStorage, pending); } catch { setDrawingJournalFailed(true); }
      setPendingDrawings(xs => xs.filter(x => x.id !== pending.id));
    } catch {
      // The transaction rejected. The completed geometry remains in memory.
    } finally {
      drawingSaveInFlight.current = false;
      setSavingDrawing(false);
    }
  }, []);

  const queueCompletedDrawing = useCallback((kind: DrawKind, geometry: Geometry, openEditor = true) => {
    let pending: PendingDrawing = { id: crypto.randomUUID(), kind, geometry, style: lastStyle };
    try { pending = journalDrawing(localStorage, pending, JOURNAL_WS); }
    catch { setDrawingJournalFailed(true); }
    setPendingDrawings(xs => [...xs, pending]);
    setDrawing(null);
    void saveDrawing(pending, openEditor);
  }, [lastStyle, saveDrawing]);
  useEffect(() => {
    const c = core.current; if (!c) return;
    c.on("select", (id) => { setOverlapIds([]); setPreview(!!id); setSelectedId(id); });
    c.on("selectOverlaps", ids => { setSelectedId(null); setPreview(false); setOverlapIds(ids); });
    c.on("outsideCoverage", setOutsideCoverage);
    c.on("onlineMapError", () => setOnlineMapFailed(true));
    c.on("drawingProgress", setPoints);
    c.on("drawingValidity", valid => setInvalidDrawing(!valid));
    c.on("drawn", (kind, geometry) => queueCompletedDrawing(kind, geometry, false));
  }, [queueCompletedDrawing]);

  const chooseMap = (mode: MapMode) => {
    if (mapState !== "ready" || !core.current || (mode !== "local" && (!online || EXERCISE))) return;
    setOnlineMapFailed(false);
    try { core.current.setBasemap(mode, onlineMapFailed); setMapMode(mode); }
    catch { setMapMode("local"); setOnlineMapFailed(true); }
  };
  useEffect(() => {
    if (!online && mapMode !== "local") {
      try { core.current?.setBasemap("local"); setOnlineMapFailed(false); }
      catch { setOnlineMapFailed(true); }
      setMapMode("local");
    }
  }, [online, mapMode]);
  const focusOfflineRegion = async () => {
    const map=core.current;
    if(!map || regionCheckLock.current || mapState!=="ready")return false;
    regionCheckLock.current=true;setRegionChecking(true);
    try{
      // Recheck the whole pinned file; a prior ready status can become stale.
      const cached=await basemapCached(BASEMAP_URL);
      if(!cached){setBasemap("failed");return false;}
      if(core.current!==map)return false;
      map.setBasemap("local");map.setOfflineRegion(LOCAL_REGION);setActiveRegion(LOCAL_REGION);setMapMode("local");setOnlineMapFailed(false);setBasemap("ready");
      setMapFocus(null);setSelectedId(null);setPreview(false);setOverlapIds([]);
      try{localStorage.removeItem(OFFLINE_MAP_PREFERENCE);}catch{/* current session still works */}
      setOfflineRestoreFailed(false);
      centerOfflineMap(map,LOCAL_REGION);
      return true;
    }catch{setBasemap("failed");return false;}
    finally{regionCheckLock.current=false;setRegionChecking(false);}
  };
  const focusExtraRegion=useCallback(async(region:OfflineRegion,allowDownload:boolean)=>{
    const map=core.current;
    if(EXERCISE||!map||mapState!=="ready"||regionCheckLock.current||!EXTRA_OFFLINE_REGIONS.includes(region))return false;
    // A controlling worker is needed for the verified cache-only range path.
    if(!navigator.serviceWorker?.controller){setRegionalState("unsupported");return false;}
    regionCheckLock.current=true;setRegionChecking(true);
    try{
      const ready=await ensureRegionalPack(region,allowDownload,setRegionalState);
      if(ready!=="ready"||core.current!==map)return false;
      map.setBasemap("local");setMapMode("local");setOnlineMapFailed(false);
      map.setOfflineRegion(region);setActiveRegion(region);
      setMapFocus(null);setSelectedId(null);setPreview(false);setOverlapIds([]);
      centerOfflineMap(map,region);
      if(region===NORWAY_REGION){try{localStorage.setItem(OFFLINE_MAP_PREFERENCE,region.id);}catch{/* current session still works */}setOfflineRestoreFailed(false);}
      return true;
    }catch{setRegionalState("failed");return false;}
    finally{regionCheckLock.current=false;setRegionChecking(false);}
  },[mapState]);
  useEffect(()=>{if(EXERCISE||mapState!=="ready"||triedOfflineRestore.current)return;triedOfflineRestore.current=true;let restore=false;try{restore=localStorage.getItem(OFFLINE_MAP_PREFERENCE)===NORWAY_REGION.id;}catch{/* storage unavailable */}if(restore)void focusExtraRegion(NORWAY_REGION,false).then(ready=>setOfflineRestoreFailed(!ready));},[focusExtraRegion,mapState]);
  const showShelter=(shelter:ShelterReferenceRow)=>{if(!core.current||mapState!=="ready")return;visibilityDialog.current?.close();core.current.map.jumpTo({center:[shelter.lon,shelter.lat],zoom:12,bearing:0,pitch:0,padding:{top:0,bottom:0,left:0,right:0}});};
  const revealMapItem = (item: Pick<LocalItem,"id"|"kind">) => {
    setHiddenIds(xs => xs.filter(id => id !== item.id));
    if (hiddenKinds.includes(item.kind)) {
      setRevealedItems(xs => [...xs.filter(row => row.id !== item.id), {id:item.id,kind:item.kind}]);
    }
  };
  const showItemOnMap=(item:Pick<LocalItem,"id"|"kind"|"geometry">)=>{
    if(!item.geometry||!core.current||mapState!=="ready"||drawing||pendingDrawing||graphicalEdit||regionChecking||deleting)return;
    revealMapItem(item);
    setOverlapIds([]);setSelectedId(item.id);setPreview(true);setView("map");
    setMapFocus({geometry:item.geometry});
  };
  const showPreparednessOnMap=(place:{longitude:number;latitude:number})=>{
    if(!core.current||mapState!=="ready"||selected||drawing||pendingDrawing||graphicalEdit||regionChecking||deleting||taskBusy||preparednessBusy)return;
    // The explicit action enables only the existing read-only projection for
    // this workspace; never create a map item or switch the basemap provider.
    setShowPlaces(true);setOverlapIds([]);setSelectedId(null);setPreview(false);setView("map");
    setMapFocus({geometry:{type:"Point",coordinates:[place.longitude,place.latitude]}});
  };
  // Run after the map is the active perspective and the contextual card is
  // laid out. Fit the target to the unobstructed canvas, not the hidden map.
  useEffect(()=>{
    if(!mapFocus||view!=="map"||mapState!=="ready")return;
    const frame=requestAnimationFrame(()=>{
      if(!core.current)return;
      const card=mapEl.current?.parentElement?.querySelector<HTMLElement>(".map-card");
      core.current.map.resize();
      core.current.focusGeometry(mapFocus.geometry,card??undefined);
      setMapFocus(current=>current===mapFocus?null:current);
    });
    return ()=>cancelAnimationFrame(frame);
  },[mapFocus,view,mapState]);
  const resetMapView=()=>{
    if(!core.current||mapState!=="ready"||drawing||pendingDrawing||graphicalEdit||regionChecking)return;
    setMapFocus(null);setSelectedId(null);setPreview(false);setOverlapIds([]);
    centerOfflineMap(core.current,activeRegion);
  };
  const showLocation = (result: SearchResult) => {
    if (!online || EXERCISE || !core.current || mapState !== "ready") return;
    // Focus the deliberately selected result before enabling a provider; do not
    // issue a tile request for the previously viewed private map extent.
    core.current.map.jumpTo({center:[result.lon,result.lat],zoom:result.kind==="address"?16:13});
    if (mapMode === "local") chooseMap("topo");
  };
  const closeMapSelection = () => {
    setSelectedId(null);
    setPreview(false);
    core.current?.map.getCanvas().focus({preventScroll:true});
  };
  const start = (kind: DrawKind) => { setOverlapIds([]); setView("map"); setPreview(false); setSelectedId(null); setDrawing(kind); core.current?.startDrawing(kind, lastStyle); };
  // `id` is explicit so a field flushing on unmount writes to the item it was editing.
  const updateById = async (id: string, patch: ItemPatch) => {
    const next = await patchItem(db, id, ACTOR, patch);
    setItems((xs) => xs.map((x) => (x.id === next.id ? next : x)));
    if (patch.style) {
      setLastStyle(next.style);
      // A preference failure cannot undo the already committed item edit.
      try { await db.meta.put({ key: "lastStyle", value: next.style }); }
      catch { setToast({ key: "stylePreferenceFailed" }); }
    }
  };
  // Style controls send only the property they change; the repository merges (see repo.ts).
  const updateSetting = (id: string, patch: ItemPatch, operation?: () => Promise<void>) => {
    const work = operation ? operation() : updateById(id, patch);
    const acknowledged = work.then(() => true, () => false);
    // A rejected setting must not disappear before the user asks to save.
    // A later selection of the same setting supersedes its earlier result.
    const key = id + ":" + (patch.style ? Object.keys(patch.style).sort().join(",") : Object.keys(patch).sort().join(","));
    const entry = { itemId: id, work: acknowledged };
    pendingSettings.current.set(key, entry);
    void acknowledged.then(ok => {
      if (ok && pendingSettings.current.get(key) === entry) pendingSettings.current.delete(key);
    });
    return work;
  };
  const update = (patch: ItemPatch) => selected ? updateSetting(selected.id, patch) : undefined;
  const saveSelected = async () => {
    if (!selected || saveLock.current || !saveDialog.current || !titleSave.current || !noteSave.current) return;
    const id = selected.id;
    saveLock.current = true;
    setSaveState("saving");
    // Modal confirmation keeps the underlying editor unchanged while writes settle.
    try {
      saveDialog.current.showModal();
      const settings = [...pendingSettings.current.values()].filter(entry => entry.itemId === id).map(entry => entry.work);
      const results = await Promise.all([titleSave.current.flush(), noteSave.current.flush(), referenceSave.current?.flush()??true, observedSave.current?.flush() ?? true, validitySave.current?.flush() ?? true, dueSave.current?.flush() ?? true, ...settings]);
      setSaveState(results.every(Boolean) ? "saved" : "failed");
    } catch { setSaveState("failed"); }
    finally { saveLock.current = false; }
  };
  const taskCreation = useRef(false);
  const [taskBusy, setTaskBusy] = useState(false);
  const addLocalItem = async (kind: "task" | "note" | "resource") => {
    if (taskCreation.current) return;
    taskCreation.current = true; setTaskBusy(true);
    try {
      const item = await createItem(db, PERSONAL_WS, ACTOR, kind, null, lastStyle);
      // The transaction result is the acknowledgement, not a second read.
      setItems(xs => [...xs.filter(x => x.id !== item.id), item]);
      setPreview(false);
      setSelectedId(item.id);
    } catch { setToast({ key: "actionFailed" }); }
    finally { taskCreation.current = false; setTaskBusy(false); }
  };
  const addTemplate = async (id: TemplateId, indices: number[]) => {
    if (taskCreation.current || selected) throw Error("Workspace busy");
    taskCreation.current = true; setTaskBusy(true);
    try {
      const result = await applyActivityTemplate(db,id,indices,lastStyle);
      setItems(xs=>[...xs,...result.present.filter(row=>!xs.some(x=>x.id===row.id))]);
      return result;
    } finally { taskCreation.current=false;setTaskBusy(false); }
  };
  const statusWrites = useRef(new Set<string>());
  const [statusBusy, setStatusBusy] = useState<string[]>([]);
  const setTaskStatus = async (status: ItemFields["workStatus"], id = selected?.id) => {
    if (!id || statusWrites.current.has(id)) return;
    statusWrites.current.add(id);
    setStatusBusy([...statusWrites.current]);
    try { await updateSetting(id, { workStatus: status }); }
    catch { setToast({ key: "actionFailed" }); }
    finally { statusWrites.current.delete(id); setStatusBusy([...statusWrites.current]); }
  };
  const nextTaskStatus=(status:ItemFields["workStatus"]):ItemFields["workStatus"]=>status==="done"?"cancelled":status==="cancelled"?"open":"done";
  const tasks = items.filter(i => i.kind === "task");
  const taskCounts = statusCounts(tasks);
  const outstandingTasks = tasks.filter(i => i.workStatus === "open" || i.workStatus === "in_progress");
  const otherBriefItems = items.filter(i => i.kind !== "task" || (i.workStatus !== "open" && i.workStatus !== "in_progress"));
  const validityEnded = (i: LocalItem) => i.validUntil !== null && Date.parse(i.validUntil) <= overviewNow;
  const needsReview = (i: LocalItem) => validityEnded(i);
  const reviewItems = otherBriefItems.filter(needsReview);
  const remainingBriefItems = otherBriefItems.filter(i => !needsReview(i));
  const finishedBriefTasks=remainingBriefItems.filter(i=>i.kind==="task");
  const nonTaskBriefItems=remainingBriefItems.filter(i=>i.kind!=="task");
  const visibleTasks = tasks.filter(i => matchesStatusFilter(i.workStatus, planStatusFilter));
  const dependencyLabel=(task:LocalItem,id:string)=>{
    const target=prerequisiteTarget(task,id,items);
    return target?(target.title||t.untitled("task"))+" · "+t.workStatuses[target.workStatus]:t.prerequisiteUnavailable;
  };
  const changePrerequisites=async(id:string,next:string[])=>{
    if(dependencyLock.current)return;
    dependencyLock.current=true;setDependencyBusy(true);
    try{await updateSetting(id,{prerequisiteTaskIds:next});}
    catch{setToast({key: "prerequisiteError"});}
    finally{dependencyLock.current=false;setDependencyBusy(false);}
  };
  const scheduleSummary=(item:LocalItem)=><>
    {item.priority&&<span className="row-kind">{t.priority}: {t.priorities[item.priority]}</span>}
    {item.dueAt&&<span className="row-kind">{t.deadline}: <time dateTime={item.dueAt}>{new Date(item.dueAt).toLocaleString(language === "en" ? "en-GB" : "nb-NO")}</time></span>}
    {!!pendingPrerequisites(item,items).length&&<span className="row-kind">{t.pendingPrerequisites(pendingPrerequisites(item,items).length)}</span>}
  </>;
  const briefRow = (i: LocalItem) => <li key={i.id} className="brief-item">
    <Button className="row" data-item-row={i.id} onPress={() => { setPreview(false); setSelectedId(i.id); }}><KindIcon kind={i.kind}/><span className="row-title">{i.title || t.untitled(i.kind)}</span></Button>
    <p className="brief-provenance">{t.kindName(i.kind)}{(i.verification==="disputed"||i.verification==="retracted")&&<> · <strong>{catalogLabel(t.verifications,i.verification)}</strong></>}</p>
    {i.kind === "task" && <p className="brief-task-status">{t.workStatuses[i.workStatus]}</p>}
    {i.kind === "task" && i.relatedItemId && <p>{t.relatedObject}: {linkLabel(i)}</p>}
    {i.kind==="task"&&<>{scheduleSummary(i)}{(i.prerequisiteTaskIds??[]).map(id=><p key={id}>{t.prerequisite}: {dependencyLabel(i,id)}</p>)}</>}
    {i.observedAt && <p className="brief-time">{t.observedAt}: {localTime(i.observedAt)}</p>}
    {i.validUntil && <p className="brief-time">{t.validUntil}: {localTime(i.validUntil)}{validityEnded(i) && <strong className="brief-expired"> · {t.handoverExpired}</strong>}</p>}
    {(i.note || i.sourceType==="external_feed" || i.sourceType==="reported_by_other" || i.verification==="confirmed") && <details className="brief-details"><summary>{i.note ? t.noteAndDetails : t.itemDetails}</summary>
      {i.note && <p className="brief-note">{i.note}</p>}
      {(i.sourceType==="external_feed"||i.sourceType==="reported_by_other")&&<p>{t.sourceType}: {catalogLabel(t.sources,i.sourceType)}</p>}
      {i.verification==="confirmed"&&<p>{t.verification}: {catalogLabel(t.verifications,i.verification)}</p>}
    </details>}
    {mapState==="ready"&&(i.geometry||linkTarget(i,items)?.geometry)&&<Button className="context-action" onPress={()=>showItemOnMap(i.geometry?i:linkTarget(i,items)!)}>{i.geometry?t.showOnMap:t.showRelatedObject}</Button>}
  </li>;
  const setStyle = async (style: Partial<Style>) => {
    try { await update({ style }); }
    catch { setToast({ key: "actionFailed" }); }
  };
  const deletionInFlight = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const remove = async () => {
    if (!selected || deletionInFlight.current) return;
    const id = selected.id;
    const deletedTitle = selected.title || t.untitled(selected.kind);
    // Focus goes to the next row (or the previous, or the list heading) after the
    // editor closes, never to the page body (GC-UX-303, WCAG 2.4.3).
    const focusAfter = view === "map" ? null : rowAfterDeletion(view, id);
    deletionInFlight.current = true;
    setDeleting(true);
    try {
      await deleteItem(db, id, ACTOR);
      for (const [key, entry] of pendingSettings.current) if (entry.itemId === id) pendingSettings.current.delete(key);
      setItems(xs => xs.filter(x => x.id !== id));
      setSelectedId(current => current === id ? null : current);
      if (view === "map") core.current?.map.getCanvas().focus({preventScroll:true});
      else requestAnimationFrame(() => requestAnimationFrame(() => focusRowOrHeading(view, focusAfter)));
      setHiddenIds(xs=>xs.filter(hidden=>hidden!==id));
      setRevealedItems(xs=>xs.filter(item=>item.id!==id));
      let undoInFlight = false;
      const undo = async () => {
        if (undoInFlight) return;
        undoInFlight = true;
        try {
          const restored = await restoreDeletedItem(db, id);
          if (restored) { setItems(xs => [...xs.filter(x => x.id !== id), restored]); announce(t.restoredNamed(deletedTitle)); }
          setToast(current => !current || current.undo === undo ? (restored ? null : { key: "undoTooLate" }) : current);
        } catch {
          // Keep the same undo action available when the transaction rejects.
          setToast(current => !current || current.undo === undo ? { key: "actionFailed", undo } : current);
        } finally { undoInFlight = false; }
      };
      setToast({ key: "deleted", undo, title: deletedTitle });
      announce(t.deletedNamed(deletedTitle));
    } catch { setToast({ key: "actionFailed" }); }
    finally { deletionInFlight.current = false; setDeleting(false); }
  };
  const download = async () => {
    if (EXERCISE) return;
    const blob = new Blob([JSON.stringify(toGeoJSON(items, { workspaceName: (await readWorkspaceName(db))||t.workspacePersonal, exportedAt: new Date().toISOString() }), null, 2)], { type: "application/geo+json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "green-core.geojson"; a.click();
  };

  const [briefBusy, setBriefBusy] = useState(false);
  const briefExportLock = useRef(false);
  const downloadBrief = async (format: "text" | "html" = "text", includeMap = false) => {
    if (EXERCISE || briefExportLock.current) return;
    briefExportLock.current = true; setBriefBusy(true);
    // Read committed rows rather than a possibly stale rendered list.
    try {
      const committed = await liveItems(db, PERSONAL_WS);
      const stamp=new Date().toISOString();
      const snapshot = format === "html" && includeMap ? await renderBriefMap(committed, db.name,activeRegion.id) : undefined;
      const name=(await readWorkspaceName(db))||t.workspacePersonal;
      const body=format==="html"?toBriefHtml(committed,stamp,snapshot,name):toBriefText(committed,stamp,name);
      const url=URL.createObjectURL(new Blob([body],{type:format==="html"?"text/html;charset=utf-8":"text/plain;charset=utf-8"}));
      const link = document.createElement("a");
      link.href = url; link.download = format==="html"?t.briefHtmlFilename:t.briefFilename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setToast({ key: "briefExportFailed" }); }
    finally { briefExportLock.current = false; setBriefBusy(false); }
  };

  // The deletion notice is announced through the persistent announcer, so it is
  // not itself a live region; failure notices keep their status role and never expire.
  const feedbackNotice=toast&&!graphicalEdit?<div className={`toast ${toast.key==="deleted"?"toast-success":""}`} role={toast.key==="deleted"?undefined:"status"}
    onMouseEnter={()=>setToastPaused(true)} onMouseLeave={e=>{if(!e.currentTarget.contains(document.activeElement))setToastPaused(false);}}
    onFocus={()=>setToastPaused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setToastPaused(false);}}>
    <span>{toast.key==="deleted"&&toast.title?t.deletedNamed(toast.title):t[toast.key]}</span>{toast.undo&&<Button onPress={toast.undo}>{t.undo}</Button>}
    <Button aria-label={t.close} onPress={()=>setToast(null)}>×</Button></div>:null;

  const currentBasemapName = mapMode === "local" ? (activeRegion===NORWAY_REGION?t.norwayOfflineName:activeRegion===LOCAL_REGION?t.localMap:t.regionalPilotName) : mapMode === "topo" ? t.onlineTopo : t.onlineGray;
  const statusMessages = [workspaceState==="loading" && t.workspaceLoading, workspaceState!=="loading" && workspaceState!=="ready" && t.storageUnavailableShort, !online && t.offlineShort, updateWaiting && t.updateWaitingShort, basemap==="failed" && t.basemapMissingShort, view==="map" && mapMode==="local" && outsideCoverage && t.outsideCoverage, view==="map" && mapItems.length<geographicItems.length && t.hiddenMapItems, view==="map" && sheltersVisible && shelterSnapshot && t.sheltersLegend].filter(Boolean);
  return (
    <I18nProvider locale={language === "en" ? "en-GB" : "nb-NO"}><div className="app">
      <header className="topbar">
        {EXERCISE?<strong className="ws-name">{t.workspaceExercise}</strong>:<WorkspaceName name={workspaceName} disabled={workspaceState!=="ready"||!!selected||!!drawing||!!graphicalEdit} onSave={async value=>setWorkspaceName(await saveWorkspaceName(db,value))}/> }
        <DialogTrigger>
          <Button className={`status-chip ${statusMessages.length ? "has-status" : "normal-status"} ${online ? "" : "offline"} ${basemap === "failed" ? "warn" : ""}`} aria-label={t.statusDetails}>
            <span role="status" aria-live="polite" data-basemap={basemap}>
              {statusMessages.length ? statusMessages.join(" · ") : <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>}
            </span>
          </Button>
          <Popover placement="bottom start"><Dialog className="details" aria-label={t.statusDetails}>
            <h3 className="status-heading">{t.storageStatusHeading}</h3>
            <p>{workspaceState==="ready" ? t.savedLocal : workspaceState==="loading" ? t.workspaceLoading : t.workspaceReadFailed}</p>
            {workspaceState==="ready" && <StorageStatus persistence={persist} hasItems={items.length > 0} exercise={EXERCISE}/>}
            <h3 className="status-heading">{t.connectionStatusHeading}</h3><p>{online ? t.onlineStatus : t.offlineShort}</p>
            <h3 className="status-heading">{t.map}</h3>
            <p>{t.basemap[basemap]}</p>
            <p>{activeRegion===NORWAY_REGION?t.norwayOfflineDetails:activeRegion.id==="lillestrom" ? t.coverage : t.regionalPilotDetails}</p>
            {mapAppearanceFailed && <p role="status">{t.mapAppearanceFailed}</p>}
            {updateWaiting && <><h3 className="status-heading">{t.applicationStatusHeading}</h3><p>{t.updateWaiting}</p></>}
            {drawingJournalFailed && <p role="status">{t.drawingJournalFailed}</p>}
            {basemap === "failed" && online && <Button onPress={() => ensureOfflineBasemap(BASEMAP_URL, setBasemap)}>{t.retry}</Button>}
          </Dialog></Popover>
        </DialogTrigger>
        <span className="spacer" />
        <Button className="ghost appearance-toggle" isDisabled={!!graphicalEdit} aria-label={appearance.dark ? t.switchLight : t.switchDark} onPress={() => appearance.choose(appearance.dark ? "light" : "dark")}><ThemeIcon dark={appearance.dark}/></Button>
        <MenuTrigger>
          <Button ref={moreTrigger} className="ghost more-menu" aria-label={t.more} isDisabled={!!graphicalEdit || regionChecking}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M3 6h7l2 3h9v11H3z"/></svg></Button>
          <Popover placement="bottom end"><Menu aria-label={t.more} onAction={(k) => {
            if (k === "workspaceMode") {
              if (!selected && !drawing && !pendingDrawing && !taskBusy && !preparednessBusy && !savingDrawing && !deleting && !dependencyBusy && !statusBusy.length)
                location.assign(workspaceModeUrl(location.href, EXERCISE ? "personal" : "exercise"));
              return;
            }
            if(k==="deleted" && workspaceState==="ready" && !selected && !drawing && !pendingDrawing && !deleting && !taskBusy){setDeletedItemsOpen(true);return;}
            if (EXERCISE) {
              if(k==="exerciseData" && workspaceState==="ready" && !selected && !drawing && !savingDrawing && !taskBusy && !preparednessBusy && !dependencyBusy && !statusBusy.length && !deleting) setExerciseDataOpen(true);
              return;
            }
            if (k === "export" && workspaceState === "ready") setTransferChoice("export");
            if (k === "import" && workspaceState === "ready" && !selected && !drawing && !pendingDrawing && !taskBusy) setTransferChoice("import");
            if (k === "archive") setArchiveOpen(true);
          }}>
            <MenuSection><Header>{t.workspaceMenuHeading}</Header>
              <MenuItem id="workspaceMode" isDisabled={!!selected || !!drawing || !!pendingDrawing || taskBusy || preparednessBusy || savingDrawing || deleting || dependencyBusy || !!statusBusy.length}>{EXERCISE ? t.openPersonalWorkspace : t.openExerciseWorkspace}</MenuItem>
              {EXERCISE && <MenuItem id="exerciseData" isDisabled={workspaceState!=="ready"||!!selected||!!drawing||savingDrawing||taskBusy||preparednessBusy||dependencyBusy||!!statusBusy.length||deleting}>{t.exerciseDataTitle}</MenuItem>}
            </MenuSection>
            <MenuSection><Header>{t.transferMenuHeading}</Header>
              <MenuItem id="import" isDisabled={EXERCISE || workspaceState !== "ready" || !!selected || !!drawing || !!pendingDrawing || taskBusy}>{t.importItems}</MenuItem>
              <MenuItem id="export" isDisabled={EXERCISE || workspaceState !== "ready"}>{t.exportItems}</MenuItem>
              <MenuItem id="archive" isDisabled={EXERCISE || workspaceState !== "ready" || !!selected || !!drawing || !!pendingDrawing}><DownloadIcon/><span>{t.archiveTitle}</span></MenuItem>
              <MenuItem id="deleted" isDisabled={workspaceState !== "ready" || !!selected || !!drawing || !!pendingDrawing || deleting || taskBusy}>{t.deletedItemsTitle}</MenuItem>
            </MenuSection>
          </Menu></Popover>
        </MenuTrigger>
        <SettingsPanel triggerRef={settingsTrigger} isOpen={settingsOpen} onOpenChange={setSettingsOpen} onSources={EXERCISE ? undefined : () => {sourceOrigin.current="settings";setSettingsOpen(false);setSourcesOpen(true);}} disabled={!!graphicalEdit || regionChecking} appearance={appearance} language={language} languageFailed={languageFailed} changeLanguage={changeLanguage}/>
      </header>
      {EXERCISE && <p className="exercise-banner">{t.exerciseDisclosure}</p>}
      <nav className="perspectives" aria-label={t.perspectives}>
        {(["map", "list", "plan", "brief", "library"] as const).map(v => <Button key={v} aria-pressed={v === view} isDisabled={!!drawing || !!pendingDrawing || !!graphicalEdit || regionChecking || taskBusy || preparednessBusy} onPress={() => { setMapFocus(null); setOverlapIds([]); setPreview(false); setSelectedId(null); setView(v); }}>{t[v]}</Button>)}
      </nav>
      {view!=="map"&&!selected&&!overlapIds.length&&feedbackNotice&&<div className="notice-band">{feedbackNotice}</div>}
      <main className="stage">
        {/* Keep the map mounted for continuity, but exclude covered controls from focus and interaction. */}
        <div ref={mapEl} className="map" aria-label={t.map} role="application" inert={view !== "map" || mapState !== "ready" || workspaceState !== "ready" || regionChecking} />
        {view==="map"&&mapState==="ready"&&workspaceState==="ready"&&!drawing&&!pendingDrawing&&!graphicalEdit&&!regionChecking&&
          <Button className="map-reset" aria-label={t.resetMapView} onPress={resetMapView}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="m3 10 9-7 9 7M5 9v12h14V9m-10 12v-7h6v7"/></svg>
          </Button>}
        {view === "map" && mapState === "ready" && workspaceState === "ready" && !drawing && !pendingDrawing && !graphicalEdit && !selected && !overlapIds.length && <div className="map-switch">
          <div className="map-switch-actions">
            {!EXERCISE && <><DialogTrigger>
              {/* Accessible name starts with the visible map name (WCAG 2.5.3, GC-UX-309). */}
              <Button className="map-switch-button" aria-label={`${currentBasemapName}: ${t.mapLayers}`}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 18l9 5 9-5"/></svg>
                {currentBasemapName}
              </Button>
              <Popover placement="bottom start"><Dialog className="details map-choices" aria-label={t.mapLayers}>{({close}) => <>
                <p>{t.mapNetworkDisclosure}</p>
                <Button aria-pressed={mapMode === "topo"} isDisabled={!online || regionChecking} onPress={() => {chooseMap("topo"); close();}}>{t.onlineTopo}</Button>
                <Button aria-pressed={mapMode === "topograatone"} isDisabled={!online || regionChecking} onPress={() => {chooseMap("topograatone"); close();}}>{t.onlineGray}</Button>
                <Button aria-pressed={mapMode === "local"} isDisabled={regionChecking} onPress={() => {chooseMap("local"); close();}}>{t.localMap}</Button>
                <p role="status">{regionChecking?t.basemap.checking:t.basemap[basemap]}</p>
                <Button isDisabled={regionChecking || basemap==="checking" || basemap==="downloading"} onPress={()=>{void focusOfflineRegion().then(ok=>{if(ok)close();});}}>{t.focusOfflineRegion}</Button>
                {EXTRA_OFFLINE_REGIONS.map(region=><Button key={region.id} isDisabled={regionChecking} onPress={()=>{void focusExtraRegion(region,online).then(ok=>{if(ok)close();});}}>{region===NORWAY_REGION?t.norwayOfflineAction:t.regionalPilotAction}</Button>)}
                {EXTRA_OFFLINE_REGIONS.length>1&&<HelpHint label={t.regionalPilotName} text={t.regionalPilotDisclosure}/>}
                {regionalState!==null&&<p role="status" data-regional-state={regionalState}>{t.basemap[regionalState]}</p>}
                <HelpHint label={t.norwayOfflineName} text={t.norwayOfflineDetails}/>
                {activeRegion!==NORWAY_REGION&&<HelpHint label={t.localMap} text={activeRegion===LOCAL_REGION?t.localMapDetails:t.regionalPilotDetails}/>}
              </>}</Dialog></Popover>
            </DialogTrigger>
            <LocationSearch online={online} disabled={regionChecking} onSelect={showLocation} onCoordinate={point=>{if(!core.current||regionChecking||EXERCISE||mapState!=="ready")return;core.current.map.jumpTo({center:point,zoom:mapMode==="local"?Math.min(16,activeRegion.maxZoom):16});}}/></>}
            <Button ref={visibilityTrigger} className="map-visibility-trigger" aria-label={t.mapVisibilityTitle} isDisabled={regionChecking} onPress={()=>setVisibilityOpen(true)}>{t.mapVisibilityShort}</Button>
          </div>
          {!EXERCISE && mapMode === "local" && outsideCoverage && <p className="map-coverage-warning">{t.localOutside}</p>}
          {!EXERCISE && mapMode==="local"&&offlineRestoreFailed&&<p className="map-coverage-warning" role="status">{t.norwayOfflineMissing}</p>}
          {!EXERCISE && onlineMapFailed && <p className="map-coverage-warning" role="alert">{t.onlineMapError}</p>}
        </div>}
        {view==="map"&&mapState==="ready"&&(showPlaces||showExercise)&&<div className="preview-legend" role="status">
          {overlayFailed?t.preparednessOverlayFailed:<>{showPlaces&&(EXERCISE?t.exercisePreviewLegend:t.preparednessLegend)}{showPlaces&&showExercise?" · ":""}{showExercise&&t.exercisePreviewLegend}</>}
        </div>}
        {workspaceState !== "ready" && <section className="list" aria-label={t.statusDetails}>
          {workspaceState === "loading" ? <p role="status">{t.workspaceLoading}</p> : <>
            <p role="alert">{t.workspaceReadFailed}</p>
            <Button onPress={() => location.reload()}>{t.retry}</Button>
          </>}
        </section>}
        {workspaceState === "ready" && view === "map" && mapState !== "ready" &&
          <section className="drawbar" aria-label={t.map}>
            <p role={mapState === "failed" ? "alert" : "status"}>{mapState === "failed" ? t.mapUnavailable : t.mapLoading}</p>
            <Button onPress={() => setView("list")}>{t.list}</Button>
          </section>}
        {workspaceState === "ready" && view === "list" && (
          <section data-perspective="list" className="list perspective-panel items-panel" aria-label={t.list} inert={!!pendingDrawing}>
            <h2>{t.list}</h2>
            <div className="row-buttons item-create-actions">
              <Button isDisabled={taskBusy || !!selected} onPress={() => void addLocalItem("note")}><KindIcon kind="note"/>{t.addNote}</Button>
              <Button isDisabled={taskBusy || !!selected} onPress={() => void addLocalItem("resource")}><KindIcon kind="resource"/>{t.addResource}</Button>
            </div>
            <details className="coordinate-create">
              <summary>{t.coordinatesCreateHeading}</summary>
              <div className="row-buttons">
                <Button isDisabled={taskBusy || !!selected || !!drawing || !!pendingDrawing} onPress={() => setCoordinateTarget({ kind: "new" })}>{t.pointByCoordinates}</Button>
                <Button isDisabled={taskBusy || !!selected || !!drawing || !!pendingDrawing} onPress={()=>setShapeCoordinates("create")}>{t.shapeCoordinateCreate}</Button>
              </div>
            </details>
            {items.length === 0 ? <div className="empty-list">
              <p>{t.empty}</p>
              <div className="row-buttons">
                <Button className="primary" isDisabled={mapState !== "ready"} onPress={() => setView("map")}>{t.goToMap}</Button>
                <Button onPress={() => setView("plan")}>{t.goToPlan}</Button>
              </div>
            </div> : (
              <>
              <div className="item-filters">
                <label>{t.searchItems}<input type="search" value={search} onChange={e => setSearch(e.target.value)}/></label>
                <label>{t.filterKind}<select aria-label={t.filterKind} value={kindFilter} onChange={e => setKindFilter(e.target.value as typeof kindFilter)}>
                  <option value="all">{t.allKinds}</option>
                  {(["area", "line", "point", "task", "note", "resource"] as const).map(kind => <option key={kind} value={kind}>{t.kindName(kind)}</option>)}
                </select></label>
                <label>{t.filterStatus}<select aria-label={t.filterStatus} value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}>
                  <option value="all">{t.allKinds}</option>
                  {STATUS_FILTERS.map(status => <option key={status} value={status}>{t.workStatuses[status]}</option>)}
                </select></label>
              </div>
              {visibleItems.length === 0 ? <p role="status">{t.noMatches}</p> : null}
              <ul>{visibleItems.map((i) => (
                <li key={i.id} className="map-link-row"><Button className="row" data-item-row={i.id} onPress={() => { setPreview(false); setSelectedId(i.id); }}>
                  <KindIcon kind={i.kind}/><span className="row-title"><span>{i.title || t.untitled(i.kind)}</span><span className="row-kind">{t.kindName(i.kind)}</span>{(i.verification==="disputed"||i.verification==="retracted")&&<span className="row-kind">{catalogLabel(t.verifications,i.verification)}</span>}</span>
                  <small>{i.kind === "task" ? t.workStatuses[i.workStatus] : i.note.slice(0, 60)}</small></Button>{i.geometry&&mapState==="ready"&&<Button className="map-row-action" aria-label={t.showOnMap} onPress={()=>showItemOnMap(i)}>{t.map}</Button>}</li>))}</ul></>)}
          </section>)}
        {workspaceState === "ready" && view === "plan" && <section data-perspective="plan" className="list perspective-panel plan-panel" aria-label={t.plan}>
          <h2>{t.plan}</h2>
          <Button className="primary" isDisabled={taskBusy} onPress={() => void addLocalItem("task")}>{t.addTask}</Button>
          {tasks.length > 0 && <div className="item-filters"><label>{t.filterStatus}<select aria-label={t.filterStatus} value={planStatusFilter} onChange={e => setPlanStatusFilter(e.target.value as typeof planStatusFilter)}>
            <option value="all">{t.allKinds}</option>
            {STATUS_FILTERS.map(status => <option key={status} value={status}>{t.workStatuses[status]}</option>)}
          </select></label></div>}
          {tasks.length === 0 ? <p>{t.noTasks}</p> : visibleTasks.length === 0 ? <p role="status">{t.noMatches}</p> : <ul>{visibleTasks.map(i =>
            <li key={i.id} className="task-row" data-task-status={i.workStatus}>
              <Button className="task-status-toggle" aria-label={t.taskCycleAction(t.taskCycleLabels[i.workStatus],t.taskCycleLabels[nextTaskStatus(i.workStatus)])} aria-describedby={`task-title-${i.id}`} isDisabled={statusBusy.includes(i.id)} onPress={()=>void setTaskStatus(nextTaskStatus(i.workStatus),i.id)}>
                <span className="task-status-mark" aria-hidden="true">{i.workStatus==="done"?"✓":i.workStatus==="cancelled"?"×":i.workStatus==="in_progress"?"–":""}</span>
                <span className="task-status-text">{t.taskCycleLabels[i.workStatus]}</span>
              </Button>
              <Button className="row" data-item-row={i.id} onPress={() => { setPreview(false); setSelectedId(i.id); }}>
                <span className="row-title"><span id={`task-title-${i.id}`}>{i.title || t.untitled(i.kind)}</span>{i.relatedItemId && <span className="row-kind">{t.relatedObject}: {linkLabel(i)}</span>}{scheduleSummary(i)}</span>
              </Button>{mapState==="ready"&&(i.geometry||linkTarget(i,items)?.geometry)&&<Button className="task-map-action" onPress={()=>showItemOnMap(i.geometry?i:linkTarget(i,items)!)}>{i.geometry?t.showOnMap:t.showRelatedObject}</Button>}</li>)}</ul>}
          <div className="plan-tools">
          <CoordinationOverview workspaceId={PERSONAL_WS} items={items}/>
          <PreparednessPanel key={`preparedness-${exerciseDataEpoch}`} mode={MODE} online={online} onBusy={setPreparednessBusy}
            canFocus={mapState==="ready"&&!selected&&!taskBusy&&!preparednessBusy&&!regionChecking&&!deleting&&!drawing&&!pendingDrawing&&!graphicalEdit} onFocus={showPreparednessOnMap}/>
          {EXERCISE&&<ExercisePlanningPanel key={`planning-${exerciseDataEpoch}`} db={db} items={items} disabled={taskBusy||!!selected} onBusy={busy=>{taskCreation.current=busy;setTaskBusy(busy);}} onApply={async(prep,row)=>{
            const result=await applyExerciseTemplate(prep,db,row,lastStyle);
            setItems(xs=>[...xs,...result.added.filter(item=>!xs.some(x=>x.id===item.id))]);return result;
          }}/> }
          <ActivityTemplates disabled={taskBusy||!!selected} onApply={addTemplate}/>
          {!EXERCISE && <HouseholdPlaces items={items} disabled={taskBusy||!!selected} canFocus={mapState==="ready"}
            onLink={(taskId,expected,targetId)=>updateSetting(taskId,{relatedItemId:targetId},async()=>{
              const next=await linkHouseholdPlace(db,taskId,expected,targetId);
              setItems(xs=>xs.map(x=>x.id===next.id?next:x));
            })}
            onFocus={showItemOnMap}/> }
          </div>
        </section>}
        {workspaceState==="ready"&&view==="library"&&<section data-perspective="library" className="list perspective-panel library-panel" aria-label={t.library}>
          <h2>{t.library}</h2>
          <label>{t.librarySearch}<input type="search" value={libraryQuery} onChange={e=>setLibraryQuery(e.target.value)}/></label>
          <div className="row-buttons"><Button className="primary" isDisabled={taskBusy||!!selected} onPress={()=>void addLocalItem("resource")}><KindIcon kind="resource"/>{t.addResource}</Button></div>
          <h3>{t.libraryResources}</h3>
          <ul>{items.filter(i=>i.kind==="resource"&&(!libraryQuery.trim()||`${i.title} ${i.note}`.toLocaleLowerCase(language).includes(libraryQuery.trim().toLocaleLowerCase(language)))).map(i=><li key={i.id} className="library-resource-row"><Button className="row" data-item-row={i.id} onPress={()=>{setPreview(false);setSelectedId(i.id);}}><KindIcon kind="resource"/><span className="row-title">{i.title||t.untitled(i.kind)}</span></Button><CopyContent value={[i.title,i.note].filter(Boolean).join("\n")} label={t.libraryResources}/>{i.geometry&&mapState==="ready"&&<Button onPress={()=>showItemOnMap(i)}>{t.showOnMap}</Button>}</li>)}</ul>
          <PreparednessPanel key={`library-${exerciseDataEpoch}`} mode={MODE} online={online} onBusy={setPreparednessBusy} libraryQuery={libraryQuery} libraryMode canFocus={mapState==="ready"&&!selected&&!taskBusy&&!preparednessBusy&&!regionChecking&&!deleting&&!drawing&&!pendingDrawing&&!graphicalEdit} onFocus={showPreparednessOnMap}/>
        </section>}
        {workspaceState === "ready" && view === "brief" && <section data-perspective="brief" className="list perspective-panel overview-panel" aria-label={t.brief}>
          <h2>{t.brief}</h2>
          {!EXERCISE && <p className="overview-intro">{t.briefDisclosure}</p>}
          <dl className="overview-counts">
            <div><dt>{t.overviewItemCount}</dt><dd>{items.length}</dd></div>
            <div><dt>{t.overviewOpenCount}</dt><dd>{taskCounts.open}</dd></div>
            {taskCounts.started > 0 && <div><dt>{t.overviewProgressCount}</dt><dd>{taskCounts.started}</dd></div>}
          </dl>
          {outstandingTasks.length > 0 && <section className="overview-section">
            <h3>{t.overviewOutstanding}</h3>
            <ul>{outstandingTasks.map(briefRow)}</ul>
          </section>}
          {reviewItems.length > 0 && <section className="overview-section">
            <h3>{t.overviewPastDate}</h3>
            <ul>{reviewItems.map(briefRow)}</ul>
          </section>}
          {finishedBriefTasks.length > 0 && <section className="overview-section"><h3>{t.overviewFinished}</h3><ul>{finishedBriefTasks.map(briefRow)}</ul></section>}
          {nonTaskBriefItems.length > 0 && <section className="overview-section">
            <h3>{t.overviewOther}</h3><ul>{nonTaskBriefItems.map(briefRow)}</ul>
          </section>}
          {items.length === 0 && <p>{t.empty}</p>}
          {!EXERCISE && <section className="overview-section overview-sources">
            <h3>{t.usefulSources}</h3>
            <p>{t.usefulSourcesIntro}</p>
            <Button ref={overviewSourcesTrigger} onPress={() => { sourceOrigin.current = "overview"; setSourcesOpen(true); }}>{t.usefulSourcesOpen}</Button>
          </section>}
          <section className="overview-export">
            <div className="help-heading"><h3>{t.briefTransferHeading}</h3>{!EXERCISE && <HelpHint label={t.briefMapDownload} text={t.briefMapDisclosure}/>}</div>
            {EXERCISE ? <p>{t.exerciseNoTransfer}</p> : <><MenuTrigger>
              {/* One secondary Download menu instead of three primary buttons (GC-UX-316, C-17). */}
              <Button className="brief-download-menu" isDisabled={!!selected || taskBusy || briefBusy}><DownloadIcon/><span>{t.downloadMenu}</span><span aria-hidden="true">▾</span></Button>
              <Popover placement="bottom start"><Menu aria-label={t.downloadMenu} onAction={key => {
                if (key === "txt") void downloadBrief(); else if (key === "html") void downloadBrief("html"); else if (key === "map") void downloadBrief("html", true);
              }}>
                <MenuItem id="txt">{t.briefExport}</MenuItem>
                <MenuItem id="html">{t.briefHtmlExport}</MenuItem>
                <MenuItem id="map">{t.briefMapDownload}</MenuItem>
              </Menu></Popover>
            </MenuTrigger>{briefBusy && <p role="status">{t.briefMapWorking}</p>}</>}
          </section>
        </section>}
        {drawing && (
          <div className="drawbar" role="region" aria-label={t.drawing}>
            <p>{drawing === "area" ? t.drawHintArea : drawing === "line" ? t.drawHintLine : drawing === "task" ? t.drawHintTask : drawing === "note" ? t.drawHintNote : drawing === "resource" ? t.drawHintResource : t.drawHintPoint} <b>{t.points(points)}</b></p>
            {invalidDrawing && <p role="alert">{t.invalidArea}</p>}
            <div className="row-buttons">
              {(drawing === "area" || drawing === "line") && <Button onPress={() => core.current?.undoPoint()} isDisabled={points === 0}>{t.undoPoint}</Button>}
              {(drawing === "area" || drawing === "line") && <Button className="primary" onPress={() => core.current?.finishDrawing()} isDisabled={points < (drawing === "area" ? 3 : 2)}>{t.finish}</Button>}
              <Button onPress={() => { core.current?.cancelDrawing(); setDrawing(null); }}>{t.cancel}</Button>
            </div>
          </div>)}
        {pendingDrawing && (
          <div className="drawbar" role="region" aria-label={t.unsavedDrawing}>
            {savingDrawing ? <p role="status">{t.savingDrawing}</p> : <p role="alert">{t.drawingSaveFailed}</p>}
            <p>{t.kindName(pendingDrawing.kind)}{pendingDrawings.length > 1 ? ` · ${pendingDrawings.length}` : ""}</p>
            {drawingJournalFailed && <p role="status">{t.drawingJournalFailed}</p>}
            <div className="row-buttons">
              <Button className="primary" isDisabled={savingDrawing} onPress={() => void saveDrawing(pendingDrawing)}>{t.retry}</Button>
              <Button isDisabled={savingDrawing} onPress={() => {
                if (drawingSaveInFlight.current) return;
                try { if (pendingDrawing.journal) clearDrawing(localStorage, pendingDrawing); setPendingDrawings(xs => xs.filter(x => x.id !== pendingDrawing.id)); }
                catch { setDrawingJournalFailed(true); }
              }}>{t.discardDrawing}</Button>
            </div>
          </div>)}
        {graphicalEdit && core.current && <GraphicalGeometryEditor key={graphicalEdit.item.id} core={core.current} geometry={graphicalEdit.item.geometry!} onClose={endGraphicalEdit} onCommit={async next => {
          const item = graphicalEdit.item;
          const saved = await replacePersonalGeometry(db, item.id, item.geometry!, next);
          setItems(xs => xs.map(x => x.id === saved.id ? saved : x));
        }} />}
        {workspaceState === "ready" && mapState === "ready" && !drawing && !pendingDrawing && !graphicalEdit && !regionChecking && view === "map" && (
          <MenuTrigger>
            <Button className="fab"><span aria-hidden="true">＋</span> {t.add}</Button>
            <Popover placement="top end"><Menu onAction={(k) => start(k as DrawKind)} aria-label={t.add}>
              <MenuItem id="area"><KindIcon kind="area"/>{t.area}</MenuItem><MenuItem id="line"><KindIcon kind="line"/>{t.line}</MenuItem><MenuItem id="point"><KindIcon kind="point"/>{t.point}</MenuItem><MenuItem id="task"><KindIcon kind="task"/>{t.taskOnMap}</MenuItem>
              <MenuItem id="note"><KindIcon kind="note"/>{t.noteOnMap}</MenuItem><MenuItem id="resource"><KindIcon kind="resource"/>{t.resourceOnMap}</MenuItem>
            </Menu></Popover>
          </MenuTrigger>)}
        <div className={`work-stack ${selected||overlapIds.length?"has-work":""} ${preview?"compact-work":""} ${view==="map"?"map-work":"other-work"}`}>
        {(view==="map"||selected||overlapIds.length>0)&&feedbackNotice}
        {overlaps.length > 0 && !selected && !drawing && !pendingDrawing && !graphicalEdit && !regionChecking && view === "map" && (
          <section className="sheet map-card" role="region" aria-label={t.chooseMapItem}>
            <div className="sheet-head">
              <strong className="row-title">{t.chooseMapItem}</strong>
              <Button onPress={() => setOverlapIds([])}>{t.close}</Button>
            </div>
            <div className="sheet-body">
              {overlaps.map(item =>
                <Button key={item.id} className="row" onPress={() => {
                  setOverlapIds([]); setSelectedId(item.id); setPreview(true);
                }}><KindIcon kind={item.kind}/><span className="row-title">{item.title || t.untitled(item.kind)}<span className="row-kind">{t.kindName(item.kind)}</span></span></Button>)}
            </div>
          </section>
        )}
        {selected && !drawing && !graphicalEdit && preview && view === "map" && (
          <section ref={selectionPanel} tabIndex={-1} className="sheet map-card" role="region" aria-label={t.itemInfo}>
            <div className="sheet-head">
              <KindIcon kind={selected.kind}/><strong className="row-title">{selected.title || t.untitled(selected.kind)}</strong>
              
              <Button onPress={closeMapSelection}>{t.close}</Button>
            </div>
            <div className="sheet-body">
              <div className="selection-actions">
                <Button className="primary" isDisabled={deleting} onPress={() => setPreview(false)}>{t.edit}</Button>
                <Button isDisabled={deleting} onPress={() => {setHiddenIds(xs=>[...new Set([...xs,selected.id])]);setOverlapIds([]);closeMapSelection();}}>{t.hideMarking}</Button>
                <Button className="danger" isDisabled={deleting} onPress={remove}>{t.delete}</Button>
              </div>
              {(selected.verification==="disputed"||selected.verification==="retracted")&&<div className="row-kind">{catalogLabel(t.verifications,selected.verification)}</div>}
              {selected.kind === "task" && selected.relatedItemId && <p>{t.relatedObject}: {linkLabel(selected)}</p>}
              {selected.note && <div className="copy-row"><p className="card-note">{selected.note.slice(0, 240)}{selected.note.length > 240 ? "…" : ""}</p><CopyContent value={selected.note} label={t.note}/></div>}
              <CopyContent value={[selected.title,selected.note].filter(Boolean).join("\n")} label={t.itemContent}/>
              <LocationReadback key={`location-${selected.id}`} geometry={selected.geometry} allowNearby={!EXERCISE}/>
              {selected.kind === "task" && <label>{t.workStatus}<select aria-label={t.workStatus} className="quick-status" value={selected.workStatus} disabled={statusBusy.includes(selected.id)}
                onChange={e => void setTaskStatus(e.target.value as ItemFields["workStatus"], selected.id)}>
                {(["open", "in_progress", "done", "cancelled"] as const).map(status => <option key={status} value={status}>{t.workStatuses[status]}</option>)}
              </select></label>}
              
              {selected.validUntil&&Date.parse(selected.validUntil)<=Date.now()&&<div className="row-kind">{t.validUntil}: {localTime(selected.validUntil)} · {t.overviewPastDate}</div>}
            </div>
          </section>)}
        {selected && !drawing && !graphicalEdit && !preview && (
          <section ref={editorPanel} tabIndex={-1} className="sheet" role="region" aria-label={t.selected}>
            <div className="sheet-head">
              <Button onPress={() => view==="map" ? closeMapSelection() : setSelectedId(null)}>{t.close}</Button>
              <span className="sheet-kind">{t.kindName(selected.kind)}</span>
              <Button className="primary" isDisabled={deleting} onPress={() => void saveSelected()}>{t.save}</Button>
              <Button className="danger" isDisabled={deleting} onPress={remove}>{t.delete}</Button>
            </div>
            <div className="sheet-body">
            {view !== "map" && mapState === "ready" && selected.geometry && <Button onPress={() => showItemOnMap(selected)}>{t.showOnMap}</Button>}
            <DraftField copyable saveRef={titleSave} key={`title-${selected.id}`} journalScope={`${JOURNAL_WS}:${selected.id}:title`} label={t.title} value={selected.title} placeholder={t.untitled(selected.kind)}
              onCommit={((id) => (v: string) => updateById(id, { title: v }))(selected.id)} />
            <DraftField copyable saveRef={noteSave} key={`note-${selected.id}`} journalScope={`${JOURNAL_WS}:${selected.id}:note`} label={t.note} value={selected.note} multiline
              onCommit={((id) => (v: string) => updateById(id, { note: v }))(selected.id)} />
            <LocationReadback key={`location-${selected.id}`} geometry={selected.geometry} allowNearby={!EXERCISE}/>
            {selected.geometry && graphicalGeometrySupported(selected.geometry) && mapState === "ready" && <Button ref={editMapButton} isDisabled={deleting || !!pendingDrawing || !!drawing} onPress={() => {
              revealMapItem(selected);
              setOverlapIds([]); setGraphicalEdit({ item: selected, previousView: view }); setPreview(false); setView("map");
            }}>{t.editOnMap}</Button>}
            {selected.geometry?.type === "Point" && selected.geometry.coordinates.length === 2 && <Button isDisabled={deleting} onPress={() => {
              if (selected.geometry?.type !== "Point") return;
              setCoordinateTarget({ kind: "edit", id: selected.id, point: [selected.geometry.coordinates[0], selected.geometry.coordinates[1]] });
            }}>{t.editPointCoordinates}</Button>}
            {selected.geometry && selected.geometry.type!=="Point" && (coordinateText(selected.geometry)!==null ? <Button isDisabled={deleting} onPress={()=>setShapeCoordinates(selected)}>{t.shapeCoordinateEdit}</Button> : <p>{t.shapeCoordinateUnsupported}</p>)}
            {selected.kind === "task" && <label>{t.workStatus}<select value={selected.workStatus} disabled={statusBusy.includes(selected.id)} onChange={e => void setTaskStatus(e.target.value as ItemFields["workStatus"])}>
              {(["open", "in_progress", "done", "cancelled"] as const).map(status => <option key={status} value={status}>{t.workStatuses[status]}</option>)}
            </select></label>}
            <dl className="task-edit-meta"><div><dt>{t.lastUpdated}</dt><dd><time dateTime={selected.updatedAt}>{new Date(selected.updatedAt).toLocaleString(language==="en"?"en-GB":"nb-NO",{dateStyle:"short",timeStyle:"short"})}</time></dd></div><div><dt>{t.editedBy}</dt><dd>{t.localEditor}</dd></div></dl>
            <DraftField copyable manualSave maxLength={120} saveRef={referenceSave} key={`reference-${selected.id}`} journalScope={`${JOURNAL_WS}:${selected.id}:referenceName`} label={t.referenceName} value={selected.referenceName??""} onCommit={v=>updateById(selected.id,{referenceName:v.trim()||null})}/>
            {selected.kind==="task"&&<>
              <Button className="advanced-task-trigger ghost" aria-label={t.taskAdvanced} aria-expanded={advancedTaskId===selected.id} onPress={()=>setAdvancedTaskId(old=>old===selected.id?null:selected.id)}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="var(--bg)"/><circle cx="15" cy="12" r="2" fill="var(--bg)"/><circle cx="10" cy="18" r="2" fill="var(--bg)"/></svg></Button>
            </>}
            {selected.kind==="task"&&<details className="task-planning" hidden={advancedTaskId!==selected.id}>
              <summary>{t.taskPlanning}</summary>
              <label>{t.priority}<select aria-label={t.priority} value={selected.priority??""} onChange={e=>void updateSetting(selected.id,{priority:(e.target.value||null) as ItemFields["priority"]}).catch(()=>setToast({key: "actionFailed"}))}>
                <option value="">{t.notRecorded}</option>
                {(["low","normal","high"] as const).map(value=><option key={value} value={value}>{t.priorities[value]}</option>)}
              </select></label>
              <DraftField key={`due-${selected.id}`} saveRef={dueSave} journalScope={`${JOURNAL_WS}:${selected.id}:dueAt`}
                label={t.deadlineUtc} value={utcMinuteField(selected.dueAt??null)} inputType="datetime-local" manualSave
                onCommit={((id)=>(value:string)=>updateById(id,{dueAt:parseUtcMinute(value)}))(selected.id)} />
              <HelpHint label={t.deadline} text={t.deadlineDisclosure}/>
              <label>{t.addPrerequisite}<select aria-label={t.addPrerequisite} value="" disabled={dependencyBusy||(selected.prerequisiteTaskIds??[]).length>=20}
                onChange={e=>{if(e.target.value)void changePrerequisites(selected.id,[...(selected.prerequisiteTaskIds??[]),e.target.value]);}}>
                <option value="">{t.chooseTask}</option>
                {tasks.filter(task=>task.id!==selected.id&&!(selected.prerequisiteTaskIds??[]).includes(task.id)).map(task=><option key={task.id} value={task.id}>{task.title||t.untitled("task")}</option>)}
              </select></label>
              {(selected.prerequisiteTaskIds??[]).map(id=><div className="row-buttons" key={id}><span>{dependencyLabel(selected,id)}</span>
                <Button isDisabled={dependencyBusy} onPress={()=>void changePrerequisites(selected.id,(selected.prerequisiteTaskIds??[]).filter(x=>x!==id))}>{t.removePrerequisite}</Button></div>)}
            </details>}
            {selected.kind === "task" && <div className="task-link" hidden={advancedTaskId!==selected.id}>
              <label>{t.relatedObject}<select aria-label={t.relatedObject} value={selected.relatedItemId ?? ""}
                onChange={e => void updateSetting(selected.id, { relatedItemId: e.target.value || null }).catch(() => setToast({ key: "actionFailed" }))}>
                <option value="">{t.noRelatedObject}</option>
                {selected.relatedItemId && !linkedObject && <option value={selected.relatedItemId}>{t.linkUnavailable}</option>}
                {linkChoices(selected, items).map(item => <option key={item.id} value={item.id}>{item.title || t.untitled(item.kind)} · {t.kindName(item.kind)}</option>)}
              </select></label>
              {selected.relatedItemId && !linkedObject && <p>{t.linkUnavailable}</p>}
              {linkedObject?.geometry && mapState === "ready" && <Button onPress={() => showItemOnMap(linkedObject)}>{t.showRelatedObject}</Button>}
            </div>}
            {selected.kind === "line" && selected.geometry?.type === "LineString" && <RouteWaypoints key={selected.id} item={selected}
              onMove={(expected:Line,from,to)=>updateSetting(selected.id,{geometry:expected},async()=>{
                const next=await movePersonalWaypoint(db,selected.id,ACTOR,expected,from,to);
                setItems(xs=>xs.map(x=>x.id===next.id?{...x,geometry:next.geometry,updatedAt:x.updatedAt>next.updatedAt?x.updatedAt:next.updatedAt}:x));
              })}
              onName={(expected,names,position,name)=>updateSetting(selected.id,{waypointNames:[...names]},async()=>{
                const next=await namePersonalWaypoint(db,selected.id,expected,names,position,name);
                setItems(xs=>xs.map(x=>x.id===next.id?{...x,waypointNames:next.waypointNames,updatedAt:x.updatedAt>next.updatedAt?x.updatedAt:next.updatedAt}:x));
              })}
              onDownload={EXERCISE?undefined:async()=>{
                const current=await db.items.get(selected.id);
                if(!current)throw Error("Route unavailable");
                return routeText(current);
              }}/>}
            {selected.geometry && <RadioGroup className="swatches" aria-label={t.colour} value={selected.style.fill} orientation="horizontal"
              onChange={(fill) => void setStyle({ fill, stroke: fill })}>
              <Label className="group-label">{t.colour}</Label>
              {t.swatches.map(([hex, name]) => <Radio key={hex} value={hex} aria-label={name}><span className="swatch" style={{ background: hex }} /></Radio>)}
            </RadioGroup>}
            {selected.kind === "area" && (
              <RadioGroup className="opacity" aria-label={t.opacity} value={String(selected.style.fillOpacity)} orientation="horizontal"
                onChange={(v) => void setStyle({ fillOpacity: Number(v) })}>
                <Label className="group-label">{t.opacity}</Label>
                {t.opacities.map(([v, name]) => <Radio key={v} value={String(v)}>{name}</Radio>)}
              </RadioGroup>)}
            <details className="item-provenance" hidden={selected.kind==="task"&&advancedTaskId!==selected.id}>
              <summary>{t.itemDetails}</summary>
              <label>{t.sourceType}<select aria-label={t.sourceType} value={selected.sourceType} onChange={e => {
                const value = e.target.value as ItemFields["sourceType"];
                if (value !== "external_feed") void updateSetting(selected.id, { sourceType: value }).catch(() => setToast({ key: "actionFailed" }));
              }}>
                {(["own_observation", "reported_by_other", "inferred", "plan", "external_feed"] as const).map(value =>
                  <option key={value} value={value} disabled={value === "external_feed"}>{t.sources[value]}</option>)}
              </select></label>
              <label>{t.verification}<select aria-label={t.verification} value={selected.verification} onChange={e => {
                void updateSetting(selected.id, { verification: e.target.value as ItemFields["verification"] }).catch(() => setToast({ key: "actionFailed" }));
              }}>
                {(["unverified", "confirmed", "disputed", "retracted"] as const).map(value =>
                  <option key={value} value={value}>{t.verifications[value]}</option>)}
              </select></label>
              {selected.kind!=="task"&&<p>{t.createdAt}: <time dateTime={selected.createdAt}>{new Date(selected.createdAt).toLocaleString(language === "en" ? "en-GB" : "nb-NO")}</time></p>}
              {selected.kind!=="task"&&<p>{t.updatedAt}: <time dateTime={selected.updatedAt}>{new Date(selected.updatedAt).toLocaleString(language === "en" ? "en-GB" : "nb-NO")}</time></p>}
              <HelpHint label={t.provenance} text={t.timeEditingDisclosure}/>
              <DraftField key={`observed-${selected.id}`} saveRef={observedSave} journalScope={`${JOURNAL_WS}:${selected.id}:observedAt`}
                label={t.observedAtUtc} value={utcMinuteField(selected.observedAt)} inputType="datetime-local" manualSave
                onCommit={((id) => (value: string) => updateById(id, { observedAt: parseUtcMinute(value) }))(selected.id)} />
              <DraftField key={`validity-${selected.id}`} saveRef={validitySave} journalScope={`${JOURNAL_WS}:${selected.id}:validUntil`}
                label={t.validUntilUtc} value={utcMinuteField(selected.validUntil)} inputType="datetime-local" manualSave
                onCommit={((id) => (value: string) => updateById(id, { validUntil: parseUtcMinute(value) }))(selected.id)} />
              <HelpHint label={t.validUntil} text={t.validityDisclosure}/>
            </details>
            </div>
            <dialog ref={saveDialog} className="save-dialog" aria-labelledby="save-dialog-title"
              onCancel={e => { if (saveLock.current) e.preventDefault(); }}
              onClose={() => { if (saveState === "saved" && view === "map") closeMapSelection(); }}>
              <h2 id="save-dialog-title">{saveState === "saved" ? t.saveConfirmed : saveState === "failed" ? t.saveNotConfirmed : t.saving}</h2>
              <p role={saveState === "failed" ? "alert" : "status"}>{saveState === "saved" ? t.saveLocalConfirmed : saveState === "failed" ? t.saveNotConfirmedHint : t.saveWaiting}</p>
              <Button className="primary" isDisabled={saveState === "saving"} onPress={() => saveDialog.current?.close()}>{t.ok}</Button>
            </dialog>
          </section>)}
        </div>
      </main>
      <footer className="map-attribution" aria-label={t.mapAttribution}><span className="footer-build"><BuildInfo/></span><span className="footer-map-credit">
        {t.mapAttribution}: {mapMode === "local" && activeRegion!==NORWAY_REGION ? <><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank" rel="noopener noreferrer">Protomaps</a></> : <a href="https://www.kartverket.no/" target="_blank" rel="noopener noreferrer">© Kartverket</a>}{sheltersVisible && shelterSnapshot && <> · {shelterSnapshot.source === "synthetic-test" ? t.syntheticReference : <a href="https://www.dsb.no/" target="_blank" rel="noopener noreferrer">DSB / Geonorge ({shelterSnapshot.sourceDate})</a>}</>}
      </span></footer>
      {!EXERCISE && transferChoice && <dialog ref={transferDialog} className="save-dialog transfer-choice" aria-labelledby="transfer-choice-title"
        onClose={() => { setTransferChoice(null); moreTrigger.current?.focus(); }}>
        <h2 id="transfer-choice-title">{transferChoice === "import" ? t.importItems : t.exportItems}</h2>
        <p>{transferChoice === "import" ? t.importDisclosure : t.geojsonExportDisclosure}</p>
        <div className="transfer-options">
          <Button isDisabled={workspaceState !== "ready" || (transferChoice === "import" && (!!selected || !!drawing || !!pendingDrawing || taskBusy))}
            onPress={() => {
              const choice=transferChoice;
              transferDialog.current?.close();
              if (choice === "import") setImportOpen("geojson");
              else void download();
            }}>GeoJSON</Button>
          <p className="view-intro">{transferChoice === "import" ? t.importXmlDisclosure : t.exportXmlDisclosure}</p>
          <Button isDisabled={workspaceState !== "ready" || !!selected || !!drawing || !!pendingDrawing || taskBusy}
            onPress={() => {
              const choice=transferChoice;
              transferDialog.current?.close();
              if (choice === "import") setImportOpen("xml");
              else setExportXmlOpen(true);
            }}>KML / GPX</Button>
        </div>
        <Button onPress={() => transferDialog.current?.close()}>{t.cancel}</Button>
      </dialog>}
      {visibilityOpen && <dialog ref={visibilityDialog} className="save-dialog map-visibility" aria-labelledby="map-visibility-title" onClose={() => { setVisibilityOpen(false); visibilityTrigger.current?.focus(); }}>
        <h2 id="map-visibility-title" tabIndex={-1}>{t.mapVisibilityTitle}</h2>
        <div className="map-visibility-body">
        <fieldset className="map-item-visibility authored-visibility" aria-label={t.visibleMapItems}>
          <legend>{t.authoredObjectsHeading}</legend>
          {(["area", "line", "point", "task", "note", "resource"] as const).map(kind => <label key={kind}><input type="checkbox" checked={!hiddenKinds.includes(kind)} onChange={e => {
            const visible = e.target.checked;
            setHiddenKinds(xs => visible ? xs.filter(k => k !== kind) : [...xs, kind]);
            setRevealedItems(xs => xs.filter(item => item.kind !== kind));
          }}/><KindIcon kind={kind}/>{t.kindName(kind)}</label>)}
        </fieldset>
        <fieldset className="map-item-visibility">
          <legend>{t.referenceLayers}</legend>
          <label><input type="checkbox" checked={showPlaces} onChange={e=>setShowPlaces(e.target.checked)}/><KindIcon kind="point"/>{t.preparednessPlacesLayer}</label>
          {!EXERCISE && <label><input type="checkbox" checked={showExercise} onChange={e=>setShowExercise(e.target.checked)}/><KindIcon kind="area"/>{t.exerciseGeometryLayer}</label>}
          <label><input type="checkbox" disabled={!shelterSnapshot} checked={sheltersVisible && !!shelterSnapshot} onChange={e => setSheltersVisible(e.target.checked)}/>{t.publicShelters}</label>
          {shelterSnapshot ? <p>{shelterSnapshot.source === "synthetic-test" ? t.syntheticReference : t.shelterSnapshot(shelterSnapshot.sourceDate, shelterSnapshot.rows.length)}</p> : <p>{t.shelterUnavailable}</p>}
          {sheltersVisible&&shelterSnapshot?.source==="dsb-public-shelters-geonorge"&&<ShelterSearch rows={shelterSnapshot.rows} language={language} onSelect={showShelter}/>}
          <HelpHint label={t.publicShelters} text={t.shelterMeaning}/>
          <a href="https://www.dsb.no/sikkerhverdag/egenberedskap/verdt-a-vite-om-tilfluktsrom/" target="_blank" rel="noopener noreferrer">{t.shelterOfficial}</a>
        </fieldset>
        </div>
        <div className="row-buttons visibility-actions"><Button onPress={() => {setHiddenKinds([]);setHiddenIds([]);setRevealedItems([]);}}>{t.showAllMapItems}</Button><Button className="primary" onPress={() => visibilityDialog.current?.close()}>{t.close}</Button></div>
      </dialog>}
      {!EXERCISE && sourcesOpen && <dialog ref={sourcesDialog} className="save-dialog source-directory" aria-labelledby="official-source-title"
        onCancel={e=>{if(sourceRecordLock.current)e.preventDefault();else sourceReturnToSettings.current=false;}}
        onPointerDown={e=>{const b=e.currentTarget.getBoundingClientRect();sourceBackdropDown.current=e.target===e.currentTarget&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom);}}
        onClick={e=>{const b=e.currentTarget.getBoundingClientRect();const outside=e.target===e.currentTarget&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom);if(sourceBackdropDown.current&&outside&&!sourceRecordLock.current){sourceReturnToSettings.current=false;e.currentTarget.close();}sourceBackdropDown.current=false;}}
        onClose={()=>{setSourcesOpen(false);if(sourceOrigin.current==="overview"){sourceReturnToSettings.current=false;overviewSourcesTrigger.current?.focus();return;}setSettingsOpen(sourceReturnToSettings.current);if(!sourceReturnToSettings.current)settingsTrigger.current?.focus();sourceReturnToSettings.current=false;}}>
        <HelpHint label={t.officialSources} text={t.sourcesNotFetched}>
          <h2 id="official-source-title" tabIndex={-1}>{t.officialSources}</h2>
        </HelpHint>
        <SourceDirectory busy={sourceRecordBusy} onRecord={recordSourceNote} />
        <Button isDisabled={sourceRecordBusy} onPress={() => { if (!sourceRecordLock.current){sourceReturnToSettings.current=true;sourcesDialog.current?.close();} }}>{t.close}</Button>
      </dialog>}
      {shapeCoordinates && <CoordinateDialog geometry={shapeCoordinates==="create"?undefined:shapeCoordinates.geometry!} onClose={()=>setShapeCoordinates(null)} onCommit={async geometry=>{
        if(shapeCoordinates==="create"){
          if(geometry.type!=="LineString"&&geometry.type!=="Polygon")throw new Error("unsupported shape");
          queueCompletedDrawing(geometry.type==="LineString"?"line":"area",geometry);
        }else{
          const next=await replacePersonalGeometry(db,shapeCoordinates.id,shapeCoordinates.geometry!,geometry);
          setItems(xs=>xs.map(x=>x.id===next.id?next:x));
        }
      }}/>}
      {coordinateTarget && <PointCoordinatesDialog initial={coordinateTarget.kind === "edit" ? coordinateTarget.point : undefined}
        onClose={() => setCoordinateTarget(null)} onCommit={async point => {
          if (coordinateTarget.kind === "new") {
            queueCompletedDrawing("point", { type: "Point", coordinates: point });
          } else {
            const next = await movePersonalPoint(db, coordinateTarget.id, coordinateTarget.point, point);
            setItems(xs => xs.map(row => row.id === next.id ? next : row));
          }
        }}/>}
      {EXERCISE && exerciseDataOpen && <ExerciseDataDialog db={db} onClose={()=>setExerciseDataOpen(false)} onChanged={async (erased)=>{
        if (erased) { setExerciseDataEpoch(v=>v+1);setItems([]); setPendingDrawings([]); setDrawingJournalFailed(false); setToast(null); pendingSettings.current.clear(); }
        try {
          await reload();
          const style = (await db.meta.get("lastStyle"))?.value as Style | undefined;
          setLastStyle(style ?? DEFAULT_STYLE);
        } catch (error) { setWorkspaceState("failed"); throw error; }
      }}/>}
      {!EXERCISE && exportXmlOpen && <ExportXmlDialog items={items} workspaceName={displayWorkspaceName} onClose={() => setExportXmlOpen(false)} />}
      {!EXERCISE && importOpen && <ImportDialog db={db} format={importOpen} onClose={() => setImportOpen(null)} onImported={rows => setItems(xs => [...xs, ...rows.filter(row => !xs.some(x => x.id === row.id))])} />}
      {deletedItemsOpen && <DeletedItemsDialog db={db} onClose={() => setDeletedItemsOpen(false)} onRestored={item => {
        setItems(xs => [...xs.filter(x => x.id !== item.id), item]); setToast(null);
      }} />}
      {!EXERCISE && archiveOpen && <ArchiveDialog db={db} onClose={() => setArchiveOpen(false)} onRestored={async () => { await reload(); const style = (await db.meta.get("lastStyle"))?.value as Style | undefined; setLastStyle(style ?? DEFAULT_STYLE); setWorkspaceName(await readWorkspaceName(db)); }} />}
      <Announcer/>
    </div></I18nProvider>
  );
}
