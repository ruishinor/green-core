import { ActionButton } from "./ui/ActionButton.tsx";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from "react";
import { Button, Menu, MenuItem, MenuSection, Header, MenuTrigger, Popover, Label, RadioGroup, Radio, Dialog, DialogTrigger, I18nProvider, GridList, GridListItem, DropIndicator, useDragAndDrop } from "react-aria-components";
import { DEFAULT_STYLE, type Style, type ItemFields, type Geometry, newItemFields, ItemFields as ItemFieldsSchema } from "@gc/domain";
import { type Coverage, MapCore, type DrawKind } from "./map-core.ts";
import { arcgisKey, ESRI_IMAGERY_ATTRIBUTION, LOCAL_REGION, type MapMode } from "./map-sources.ts";
const SATELLITE = arcgisKey() !== null;
import { EXTRA_OFFLINE_REGIONS, NORWAY_REGION, type OfflineRegion } from "./region-catalog.ts";
import { RoutePlanner, DirectionsIcon, type RouteView } from "./RoutePlanner.tsx";
import { ParcelCard, ReferenceCredit, ReferencePanel, ReferenceStatus } from "./reference/ReferenceMap.tsx";
import { useReference } from "./reference/use-reference.ts";
import { areaSearch, type AreaNumber } from "./reference/area-search.ts";
import { PlaceField } from "./PlaceField.tsx";
import type { RoutePoint } from "./route-planning.ts";
import type { SearchResult } from "./location-search.ts";
import { GreenCoreDB, requestPersistence, type LocalItem } from "./local-db.ts";
import { sortItems, isSorted } from "./ordering.ts";
import { Announcer, announce } from "./ui/announce.tsx";
import { rowAfterDeletion, focusRowOrHeading, focusSavedRowWhenRendered } from "./ui/row-focus.ts";
import { CloseButton, EditButton, useBackdropClose } from "./ui/CloseButton.tsx";
import { TaskStatusToggle } from "./ui/TaskStatusToggle.tsx";
import { PerspectiveTabs } from "./ui/PerspectiveTabs.tsx";
import { STATUS_FILTERS, matchesStatusFilter, statusCounts, statusGroup, toggledStatus, type StatusGroup } from "./task-status.ts";
import { createItem, importPersonalItems, commitPersonalDrawing, patchItem, movePersonalPoint, deleteItem, restoreDeletedItem, liveItems, moveInOrder, type ItemPatch } from "./repo.ts";
import { toGeoJSON } from "./io.ts";
import { toBriefText, toBriefHtml } from "./brief-export.ts";
import { renderBriefMap } from "./brief-map.ts";
import { linkTarget, linkChoices } from "./task-links.ts";
import {prerequisiteTarget,pendingPrerequisites} from "./task-planning.ts";
import { t, catalogLabel, getLanguage, setLanguage, type Language } from "./i18n.ts";
import { PreparednessPanel } from "./PreparednessPanel.tsx";
import { ExercisePlanningPanel } from "./ExercisePlanningPanel.tsx";
import { applyExerciseTemplate } from "./exercise-planning.ts";
import { useExerciseAvailable, usePreparednessOverlay } from "./use-preparedness-overlay.ts";
import { RouteWaypoints } from "./RouteWaypoints.tsx";
import { movePersonalWaypoint, namePersonalWaypoint, routeText, type Line } from "./route-waypoints.ts";
import { ActivityTemplates } from "./ActivityTemplates.tsx";
import { TemplatesDialog } from "./TemplatesDialog.tsx";
import { TaskPrivateLinks } from "./TaskPrivateLinks.tsx";
import { applyActivityTemplate, type TemplateId } from "./activity-templates.ts";
import { CoordinationOverview } from "./CoordinationOverview.tsx";
import { HouseholdPlaces } from "./HouseholdPlaces.tsx";
import { linkHouseholdPlace } from "./household-places.ts";
import { CopyButton, CopyContent } from "./CopyContent.tsx";
import { WorkspaceName } from "./WorkspaceName.tsx";
import { readWorkspaceName,saveWorkspaceName } from "./workspace-name.ts";
import { SourceDirectory } from "./SourceDirectory.tsx";
import { ArchiveDialog } from "./ArchiveDialog.tsx";
import { DeletedItemsDialog } from "./DeletedItemsDialog.tsx";
import { ImportDialog } from "./ImportDialog.tsx";
import { ExportXmlDialog } from "./ExportXmlDialog.tsx";
import { BuildInfo } from "./BuildInfo.tsx";
import { SettingsPanel, ThemeIcon } from "./SettingsPanel.tsx";
import { CommPanel, useCommRequest, type CommContext } from "./CommPanel.tsx";
import { COMM_ENABLED } from "./comm-client.ts";
import { AccountSettings } from "./AccountSettings.tsx";
import { ct } from "./comm-i18n.ts";
import { Marker } from "maplibre-gl";
import { SearchPanel } from "./LocationSearch.tsx";
import { preferredMapMode, readMapPreference, saveMapPreference } from "./map-preference.ts";
import { readHomeFocus, saveHomeFocus, type HomeFocus } from "./home-focus.ts";
import { BrandMark } from "./BrandMark.tsx";
import { useAppearance } from "./appearance.ts";
import { workspaceMode, workspaceDbName, workspaceModeUrl, journalNamespace } from "./workspace-mode.ts";
import { ExerciseDataDialog } from "./ExerciseDataDialog.tsx";
import { PERSONAL_WORKSPACE_ID } from "./workspace-archive.ts";
import { createAccountDatabase, type AccountGreenCoreDB } from "./account-db.ts";
import { activeGroup, canEditGroup, groupUrl } from "./workspace-context.ts";
import { WorkspaceBar, leaveNotice } from "./WorkspaceBar.tsx";
import { ShareDialog } from "./ShareDialog.tsx";
import { CopyToPersonalDialog } from "./CopyToPersonalDialog.tsx";
import { useGroupSync, type GroupGone } from "./group-sync.ts";
import { groupJournal, purgeGroup, purgeGroupJournal } from "./group-cache.ts";
import { browserSync, shareable } from "./share.ts";
import { st } from "./share-i18n.ts";
import { reloadGroups, useAccount, OPEN_COMM_EVENT } from "./comm-account.ts";
import { CommIcon } from "./comm-icons.tsx";
import { ItemEditor } from "./ItemEditor.tsx";
import { draftKey, discardDraft, workspaceDrafts, migrateLegacyFieldDrafts, type FormDraft } from "./form-drafts.ts";
import { ModalOverlay, Modal } from "react-aria-components";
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
// A group's map (chosen in main.tsx, see workspace-context.ts) lives in the signed-in account's
// database and is written as that account; everything else is the personal map on this device.
const GROUP = EXERCISE ? null : activeGroup();
const GROUP_DB: AccountGreenCoreDB | null = GROUP ? createAccountDatabase(GROUP.accountId) : null;
const db: GreenCoreDB = GROUP_DB ?? new GreenCoreDB(workspaceDbName(MODE));
export function closeExerciseDatabase() { if (EXERCISE) db.close(); }
const ACTOR = GROUP ? GROUP.accountId : "local-user";
const WS = GROUP ? GROUP.id : PERSONAL_WORKSPACE_ID;
const SCOPE = { workspaceId: WS, actor: ACTOR };
const JOURNAL_WS = GROUP ? groupJournal(GROUP.accountId, GROUP.id) : journalNamespace(MODE, WS);
/** Personal-only tools (import, archive, templates, places, manual order, waypoint names) stay off a group's map. */
const PERSONAL = !GROUP;
const READ_ONLY = !!GROUP && !canEditGroup(GROUP.role);
const SYNC_DEPS = GROUP ? browserSync() : null;
const BASEMAP_URL = `${location.origin}/basemap/lillestrom.pmtiles`;
const OFFLINE_MAP_PREFERENCE = "gc-offline-basemap";
const OFFLINE_DETAIL_PREFERENCE = "gc-offline-detail-region";
// Test builds keep the offline map first so browser tests never reach Kartverket by accident.
const ONLINE_MAP_BY_DEFAULT = import.meta.env.VITE_E2E !== "1";
const packageSize=(bytes:number)=>`${new Intl.NumberFormat(getLanguage()==="en"?"en-GB":"nb-NO",{maximumSignificantDigits:3}).format(bytes/1e6)} MB`;
const packageDate=(date:string)=>new Intl.DateTimeFormat(getLanguage()==="en"?"en-GB":"nb-NO",getLanguage()==="en"?{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}:{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"UTC"}).format(new Date(`${date}T00:00:00Z`));
const regionDetails=(region:OfflineRegion)=>region.name?t.countyOfflineDetails(region.name,packageDate(region.sourceDate)):t.regionalPilotDetails;
function centerOfflineMap(core: MapCore, region: OfflineRegion) {
  const reset = {bearing:0,pitch:0,padding:{top:0,bottom:0,left:0,right:0}};
  core.map.jumpTo({...reset,center:region.center,zoom:region.zoom});
  if(region===NORWAY_REGION){const [west,south,east,north]=region.bounds;core.map.fitBounds([[west,south],[east,north]],{duration:0,padding:24});}
}


function DownloadIcon(){return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>;}

const UNDO_NOTICE_MS = 10_000, STATUS_NOTICE_MS = 5_000;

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
  const [selectedId, setRawSelectedId] = useState<string | null>(null);
  // Create mode (WP-B2): an unsaved new record lives only in the open form.
  const [creating, setCreating] = useState<LocalItem | null>(null);
  const [restoreDraft, setRestoreDraft] = useState<FormDraft | null>(null);
  const [formDrafts, setFormDrafts] = useState<FormDraft[]>([]);
  // Leaving a form with unsaved changes asks first (N-5).
  const editorDirty = useRef(false);
  const [discardPrompt, setDiscardPrompt] = useState<null | { action: () => void }>(null);
  const guard = useCallback((action: () => void) => {
    if (!editorDirty.current) { action(); return; }
    setDiscardPrompt({ action });
  }, []);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedId;
  const setSelectedId = useCallback((next: string | null | ((current: string | null) => string | null)) => {
    const value = typeof next === "function" ? next(selectedRef.current) : next;
    if (value === selectedRef.current) return;
    guard(() => {
      selectedRef.current = value;
      setCreating(current => current && current.id === value ? current : null);
      setRestoreDraft(current => current && current.recordId === value ? current : null);
      setRawSelectedId(value);
    });
  }, [guard]);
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
  const [showVisibility, setShowVisibility] = useState(false);
  const visibilityDialog = useRef<HTMLDialogElement>(null);
  const visibilityBackdrop = useBackdropClose(() => visibilityDialog.current?.close());
  const transferBackdrop = useBackdropClose(() => transferDialog.current?.close());
  const visibilityTrigger = useRef<HTMLButtonElement>(null);
  const [shelterSnapshot, setShelterSnapshot] = useState<ShelterReferenceSnapshot | null>(EXERCISE ? null : qualifiedShelterReference);
  const [sheltersVisible, setSheltersVisible] = useState(false);
  const [coverage, setCoverage] = useState<Coverage>("detail");
  const [overviewLoaded, setOverviewLoaded] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [routeDestination, setRouteDestination] = useState<RoutePoint | null>(null);
  const [routeMapSelect, setRouteMapSelect] = useState<{ index: number; at: number } | null>(null);
  const routePanel = useRef<HTMLDivElement>(null);
  const lastRouteOptions = useRef<unknown>(null);
  const [searchPlace, setSearchPlace] = useState<(RoutePoint & { areaId?: string; areaNumber?: AreaNumber }) | null>(null);
  const [pickingLocation, setPickingLocation] = useState<((point: [number, number] | null) => void) | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>("local");
  const [regionChecking,setRegionChecking]=useState(false);
  const regionCheckLock=useRef(false);
  const [activeRegion,setActiveRegion]=useState<OfflineRegion>(LOCAL_REGION);
  const [regionalState,setRegionalState]=useState<BasemapState|null>(null);
  const [offlineRestoreFailed,setOfflineRestoreFailed]=useState(false);
  const [countyRestoreFailed,setCountyRestoreFailed]=useState<string|null>(null);
  const triedOfflineRestore=useRef(false);
  const [onlineMapFailed, setOnlineMapFailed] = useState(false);
  const [homeFocus, setHomeFocus] = useState<HomeFocus|null>(() => readHomeFocus(localStorage));
  const [homeFocusFailed, setHomeFocusFailed] = useState(false);
  const lastOnline = useRef<boolean|null>(null);
  // A reconnect must not bring the preferred provider back at a private place.
  const keepPlaceLocal = useRef(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  // Messages open from the envelope, from a notification (?comm=1) or from a map record.
  const [commOpen,setCommOpen]=useState(()=>COMM_ENABLED&&new URLSearchParams(location.search).has("comm"));
  const comm=useCommRequest();
  const account = useAccount();
  // "Del med gruppe" is offered on the personal map to a signed-in person in a group they can add to.
  const shareGroups = PERSONAL && !EXERCISE && COMM_ENABLED && account.session && account.status?.enabled ? account.groups.filter(g => canEditGroup(g.role)) : [];
  const canShare = shareGroups.length > 0;
  const [shareOpen, setShareOpen] = useState<string[] | null>(null);
  // "Kopier til Mitt kart" on a group's map (A32); available to everyone who can see the group's map.
  const [copyOpen, setCopyOpen] = useState<string[] | null>(null);
  const commMarker=useRef<Marker|null>(null);
  useEffect(()=>{
    if(!COMM_ENABLED||!("serviceWorker" in navigator))return;
    const open=(e:MessageEvent)=>{if(e.data?.type==="gc-open-comm")setCommOpen(true);};
    navigator.serviceWorker.addEventListener("message",open);
    return ()=>navigator.serviceWorker.removeEventListener("message",open);
  },[]);
  // From Settings: an arrangement to end before deleting the account opens Meldinger on its group (A33).
  useEffect(()=>{
    if(!COMM_ENABLED)return;
    const open=()=>{setSettingsOpen(false);setCommOpen(true);};
    window.addEventListener(OPEN_COMM_EVENT,open);
    return ()=>window.removeEventListener(OPEN_COMM_EVENT,open);
  },[]);
  const sourcesDialog = useRef<HTMLDialogElement>(null);
  const sourceReturnToSettings=useRef(false);
  // The source dialog returns to whichever surface opened it (D-09, N-1/N-2).
  const sourceOrigin=useRef<"settings"|"overview">("settings");
  const overviewSourcesTrigger=useRef<HTMLButtonElement>(null);
  const sourceBackdropDown=useRef(false);
  const sourceRecordLock = useRef(false);
  const [sourceRecordBusy, setSourceRecordBusy] = useState(false);
  const recordSourceNote = async (fields: ItemFields) => {
    if (EXERCISE || GROUP || workspaceState !== "ready" || sourceRecordLock.current) throw new Error("source note cannot be saved");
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
  const exerciseAvailable=useExerciseAvailable(!EXERCISE && visibilityOpen,showExercise);
  const {failed:overlayFailed,hasExercise}=usePreparednessOverlay(core.current,mapState==="ready",MODE,showPlaces,showExercise);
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
  const [templatesOpen, setTemplatesOpen] = useState<null | "list" | "create">(null);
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
  const dependencyLock=useRef(false);
  const [dependencyBusy,setDependencyBusy]=useState(false);
  const pendingSettings = useRef(new Map<string, { itemId: string; work: Promise<boolean> }>());
  const [toast, setToast] = useState<{ key: "stylePreferenceFailed" | "actionFailed" | "prerequisiteError" | "undoTooLate" | "deleted" | "statusChanged" | "briefExportFailed"; undo?: () => void; title?: string; message?: string; anchorId?: string } | null>(null);
  const selected = useMemo(() => items.find((i) => i.id === selectedId) ?? (creating && creating.id === selectedId ? creating : null), [items, selectedId, creating]);
  // A saved row can appear after the App's commit (React Aria collection).
  const savedRowFocus = useRef<{ view: typeof view; id: string } | null>(null);
  // Only successful deletion notices expire. Failed writes and recovery errors
  // remain visible. Deleted Items retains recovery after the notice disappears.
  // The deletion notice stays for 10 s and pauses while hovered or focused, so
  // keyboard and screen-reader users can reach Undo (GC-UX-303, WCAG 2.2.1).
  const [toastPaused,setToastPaused]=useState(false);
  useEffect(()=>{
    if((toast?.key!=="deleted"&&toast?.key!=="statusChanged")||toastPaused)return;
    const timer=window.setTimeout(()=>setToast(current=>current===toast?null:current),toast.key==="statusChanged"?STATUS_NOTICE_MS:UNDO_NOTICE_MS);
    return ()=>window.clearTimeout(timer);
  },[toast,toastPaused]);
  // A status notice sits just under the task it is about, not in a far corner (owner feedback, 4 Dec 2026).
  const [toastAnchor,setToastAnchor]=useState<{top:number;left:number;width:number}|null>(null);
  useLayoutEffect(()=>{
    const id=toast?.anchorId;
    if(!id){setToastAnchor(null);return;}
    const place=()=>{
      const row=document.querySelector(`[data-item-row="${CSS.escape(id)}"]`)?.closest(".task-row") as HTMLElement|null;
      if(!row){setToastAnchor(null);return;}
      const r=row.getBoundingClientRect();
      if(r.bottom<0||r.top>window.innerHeight){setToastAnchor(null);return;}
      // Beside the row when there is room (wide screens), otherwise just below or above it.
      if(window.innerWidth-r.right>=380){setToastAnchor({top:r.top+(r.height-44)/2,left:r.right+8,width:window.innerWidth-r.right-16});return;}
      setToastAnchor({top:r.bottom+56>window.innerHeight?Math.max(4,r.top-52):r.bottom+4,left:r.left,width:r.width});
    };
    place();
    window.addEventListener("scroll",place,true);window.addEventListener("resize",place);
    return()=>{window.removeEventListener("scroll",place,true);window.removeEventListener("resize",place);};
  },[toast,view]);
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
  const reload = useCallback(async () => setItems(await liveItems(db, WS)), []);
  const openShare = (ids: string[]) => { if (canShare) guard(() => setShareOpen(ids)); };
  // Leaving a group's map: after removal nothing of the group stays here, including unsent changes.
  const leaveGroup = useCallback(async (why: GroupGone) => {
    if (!GROUP || !GROUP_DB) return;
    editorDirty.current = false;
    if (why === "generation") {
      // Removed and added again: what this device kept belongs to the earlier membership. The server
      // refuses it, so it is cleared and the map opens again from the group's current state.
      let unsent = 0;
      try { unsent = await GROUP_DB.outbox.where("workspaceId").equals(GROUP.id).count(); await purgeGroup(GROUP_DB, GROUP.id); } catch { /* the server still refuses it */ }
      purgeGroupJournal(localStorage, GROUP.accountId, GROUP.id);
      if (unsent) leaveNotice(st().earlierChangesDropped(unsent));
      location.reload();
      return;
    }
    if (why === "removed") {
      try { await purgeGroup(GROUP_DB, GROUP.id); } catch { /* the next account refresh removes it */ }
      purgeGroupJournal(localStorage, GROUP.accountId, GROUP.id);
      leaveNotice(st().groupGone(GROUP.name));
    } else leaveNotice(st().groupUnavailable);
    location.replace(groupUrl(location.href, null));
  }, []);
  const groupSync = useGroupSync(GROUP_DB, WS, SYNC_DEPS, () => void reload().catch(() => undefined), why => void leaveGroup(why),
    () => void reloadGroups().catch(() => undefined));
  useEffect(() => {
    if (!sourcesOpen || !sourcesDialog.current || sourcesDialog.current.open) return;
    sourcesDialog.current.showModal();
    sourcesDialog.current.querySelector("h2")?.focus();
  }, [sourcesOpen]);
  useEffect(() => {
    if (!visibilityOpen || !visibilityDialog.current || visibilityDialog.current.open) return;
    visibilityDialog.current.showModal();
    // "Use online map" from the coverage pill lands on the Online group; it never switches by itself.
    visibilityDialog.current.querySelector<HTMLElement>("h2")?.focus();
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
        const stored = await liveItems(db, WS);
        const name=EXERCISE||GROUP?"":await readWorkspaceName(db);
        if (!active) return;
        setWorkspaceName(name);
        if (style) setLastStyle(style);
        setItems(stored);
        // WP-B3: move the old per-field journal into the drafts table, then list drafts.
        if (PERSONAL) try { await migrateLegacyFieldDrafts(db, localStorage, JOURNAL_WS, WS); } catch { /* old entries stay in place */ }
        if (active) void refreshDrafts();
        try {
          const drafts = recoverDrawings(localStorage, () => setDrawingJournalFailed(true), JOURNAL_WS);
          const pending: PendingDrawing[] = [];
          for (const draft of drafts) {
            try {
              const prior = await db.items.get(draft.id);
              if (prior && prior.workspaceId === WS && prior.createdBy === ACTOR && prior.kind === draft.kind)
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
      // The editor focuses its own first field when it opens.
      if (preview) selectionPanel.current?.focus({preventScroll:true});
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
      const item = await commitPersonalDrawing(db, pending.id, pending.kind, pending.geometry, pending.style, SCOPE);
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
    c.on("coverage", setCoverage);
    c.on("onlineMapError", () => setOnlineMapFailed(true));
    c.on("routeSelect", index => setRouteMapSelect({ index, at: Date.now() }));
    c.on("drawingProgress", setPoints);
    c.on("drawingValidity", valid => setInvalidDrawing(!valid));
    c.on("drawn", (kind, geometry) => queueCompletedDrawing(kind, geometry, false));
  }, [queueCompletedDrawing]);

  const personalMap = !EXERCISE && !GROUP;
  const references = useReference({
    focus: searchPlace?.areaId ? searchPlace : null,
    core: personalMap && mapState === "ready" ? core.current : null, online, panel: visibilityOpen, mode: mapMode,
    inspectable: !selectedId && !overlapIds.length && !pickingLocation && !routeOpen && !drawing && !pendingDrawing && !graphicalEdit && view === "map",
  });
  const areaPoints = personalMap ? references.searchPoints : undefined;
  const areaId = references.searchId;
  useEffect(() => {
    if (searchPlace?.areaId && searchPlace.areaId !== areaId) setSearchPlace(null);
  }, [areaId, searchPlace]);
  const searchArea = useMemo(() => areaSearch(areaPoints, references.buildings), [areaPoints,references.buildings]);
  const chooseMap = (mode: MapMode, remember = true) => {
    if (mapState !== "ready" || !core.current || (mode !== "local" && (!online || EXERCISE))) return;
    setOnlineMapFailed(false);
    if (remember) references.backgroundChosen(mode);
    if (remember && !EXERCISE) saveMapPreference(localStorage, mode);
    try {
      core.current.setBasemap(mode, onlineMapFailed);
      setMapMode(mode);
      if (mode !== "local") keepPlaceLocal.current = false;
      return true;
    } catch { setMapMode("local"); setOnlineMapFailed(true); return false; }
  };
  useEffect(() => {
    if (!online && mapMode !== "local") {
      try { core.current?.setBasemap("local"); setOnlineMapFailed(false); }
      catch { setOnlineMapFailed(true); }
      setMapMode("local");
    }
  }, [online, mapMode]);
  // With a connection, show the full online map unless the person chose an
  // offline map. Runs once the map is ready and again when the connection returns.
  useEffect(() => {
    if (mapState !== "ready" || EXERCISE) return;
    const was = lastOnline.current; lastOnline.current = online;
    if (!online || was === true || mapMode !== "local" || keepPlaceLocal.current) return;
    // Only an explicit "Uten nett" choice keeps the offline map; a download does not.
    const mode = preferredMapMode(readMapPreference(localStorage), online, EXERCISE, ONLINE_MAP_BY_DEFAULT, SATELLITE);
    if (mode !== "local") chooseMap(mode, false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, mapState]);
  useEffect(() => {
    if (mapState !== "ready" || !homeFocus || !core.current) return;
    core.current.map.jumpTo({center:[homeFocus.lon,homeFocus.lat],zoom:homeFocus.zoom,bearing:0,pitch:0});
  // Only the first view; later changes move the map from where they are made.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapState]);
  const chooseHomeFocus = (focus: HomeFocus | null) => {
    if (!saveHomeFocus(localStorage, focus)) { setHomeFocusFailed(true); return; }
    setHomeFocusFailed(false); setHomeFocus(focus);
    if (focus && core.current && mapState === "ready") core.current.map.jumpTo({center:[focus.lon,focus.lat],zoom:focus.zoom,bearing:0,pitch:0});
  };
  const pickHomeOnMap = () => {
    if (!core.current || mapState !== "ready" || regionChecking || drawing || pendingDrawing || graphicalEdit) return;
    setSettingsOpen(false); setSelectedId(null); setPreview(false); setOverlapIds([]); setView("map");
    const finish = (point: [number, number] | null) => {
      if (core.current) core.current.pointPick = null; setPickingLocation(null);
      if (point && core.current) chooseHomeFocus({lon:point[0],lat:point[1],zoom:Math.min(16,Math.max(10,Math.round(core.current.map.getZoom()))),label:t.homeFocusPicked(point[1].toFixed(4),point[0].toFixed(4))});
    };
    core.current.pointPick = point => finish(point);
    setPickingLocation(() => finish);
  };
  const focusExtraRegion=useCallback(async(region:OfflineRegion,allowDownload:boolean,show=true)=>{
    const map=core.current;
    if(EXERCISE||!map||mapState!=="ready"||regionCheckLock.current||!EXTRA_OFFLINE_REGIONS.includes(region))return false;
    // A controlling worker is needed for the verified cache-only range path.
    if(!navigator.serviceWorker?.controller){setRegionalState("unsupported");return false;}
    regionCheckLock.current=true;setRegionChecking(true);
    try{
      const ready=await ensureRegionalPack(region,allowDownload,setRegionalState);
      if(ready!=="ready"||core.current!==map)return false;
      if(show){references.backgroundChosen("local");map.setBasemap("local");setMapMode("local");setOnlineMapFailed(false);}
      map.setOfflineRegion(region);setActiveRegion(region);if(region===NORWAY_REGION)setOverviewLoaded(true);
      if(show){
        if(allowDownload)saveMapPreference(localStorage,"local");
        setMapFocus(null);setSelectedId(null);setPreview(false);setOverlapIds([]);
        centerOfflineMap(map,region);
      }
      if(region===NORWAY_REGION){try{localStorage.setItem(OFFLINE_MAP_PREFERENCE,region.id);}catch{/* current session still works */}setOfflineRestoreFailed(false);}
      else if(region.parts){try{localStorage.setItem(OFFLINE_DETAIL_PREFERENCE,region.id);}catch{/* current session still works */}setCountyRestoreFailed(null);}
      return true;
    }catch{setRegionalState("failed");return false;}
    finally{regionCheckLock.current=false;setRegionChecking(false);}
  },[mapState]);
  useEffect(()=>{
    if(EXERCISE||mapState!=="ready"||triedOfflineRestore.current)return;triedOfflineRestore.current=true;
    let restore=false,detail:OfflineRegion|undefined;
    try{restore=localStorage.getItem(OFFLINE_MAP_PREFERENCE)===NORWAY_REGION.id;const id=localStorage.getItem(OFFLINE_DETAIL_PREFERENCE);detail=EXTRA_OFFLINE_REGIONS.find(region=>region.parts&&region.id===id);}catch{/* storage unavailable */}
    if(!restore&&!detail)return;
    void (async()=>{
      const overview=restore?await focusExtraRegion(NORWAY_REGION,false,false):true;
      const county=detail?await focusExtraRegion(detail,false,false):true;
      setOfflineRestoreFailed(!overview);setCountyRestoreFailed(county?null:detail!.name!);
    })();
  },[focusExtraRegion,mapState]);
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
    // Remove online tiles now. The reference effects also detach live layers
    // and cancel centre lookups before the focus effect moves the camera.
    // Resources also exposes local private places over a group map.
    if (!EXERCISE) {
      if (!chooseMap("local", false)) return;
      keepPlaceLocal.current = true;
      references.preparePrivateFocus();
      setSearchPlace(null);
    }
    setShowPlaces(true);setOverlapIds([]);setSelectedId(null);setPreview(false);setView("map");
    setMapFocus({geometry:{type:"Point",coordinates:[place.longitude,place.latitude]}});
  };
  const showSharedPlace=(point:{type:"Point";coordinates:[number,number]})=>{
    if(!core.current||mapState!=="ready"||drawing||pendingDrawing||graphicalEdit||regionChecking)return;
    commMarker.current?.remove();
    commMarker.current=new Marker({color:"#b42318"}).setLngLat(point.coordinates).addTo(core.current.map);
    setOverlapIds([]);setSelectedId(null);setPreview(false);setView("map");setMapFocus({geometry:point});
  };
  const commContextFor=(item:LocalItem):CommContext=>{
    const g=item.geometry;
    const at:[number,number]|null=!g?null:g.type==="Point"?[g.coordinates[0],g.coordinates[1]]:g.type==="LineString"?[g.coordinates.at(-1)![0],g.coordinates.at(-1)![1]]
      :g.type==="Polygon"?[g.coordinates[0].reduce((a,c)=>a+c[0],0)/g.coordinates[0].length,g.coordinates[0].reduce((a,c)=>a+c[1],0)/g.coordinates[0].length]:null;
    return {label:item.title||t.untitled(item.kind),location:at?{type:"Point",coordinates:[Number(at[0].toFixed(5)),Number(at[1].toFixed(5))]}:null};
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
    if(homeFocus){core.current.map.jumpTo({center:[homeFocus.lon,homeFocus.lat],zoom:homeFocus.zoom,bearing:0,pitch:0,padding:{top:0,bottom:0,left:0,right:0}});return;}
    centerOfflineMap(core.current,activeRegion);
  };
  const showLocation = (result: SearchResult) => {
    if (!online || EXERCISE || !core.current || mapState !== "ready") return;
    // Focus the deliberately selected result before enabling a provider; do not
    // issue a tile request for the previously viewed private map extent.
    core.current.map.jumpTo({center:[result.lon,result.lat],zoom:result.kind==="address"?16:13});
    if (mapMode === "local") chooseMap("topo", false);
  };
  const downloadMap = (region: OfflineRegion) => { void focusExtraRegion(region, true, false); };
  const isDownloaded = (region: OfflineRegion) => region === NORWAY_REGION ? overviewLoaded : activeRegion === region;
  const pickRoutePoint = (done: (point: [number, number] | null) => void) => {
    if (!core.current || mapState !== "ready" || drawing || pendingDrawing || graphicalEdit) { done(null); return; }
    const finish = (point: [number, number] | null) => { if (core.current) core.current.pointPick = null; setPickingLocation(null); done(point); };
    core.current.pointPick = point => finish(point);
    setPickingLocation(() => finish);
  };
  const showRoutes = (route: RouteView | null) => {
    const map = core.current; if (!map) return;
    map.setRoute(route);
    if (!route) { lastRouteOptions.current = null; return; }
    const chosen = route.options[route.selected];
    // Fit once for new results (or new stops), not when another option is chosen.
    if (route.options !== lastRouteOptions.current || !chosen) {
      lastRouteOptions.current = route.options;
      const coords: [number, number][] = [...(chosen?.geometry ?? []), ...route.stops.map(p => [p.lon, p.lat] as [number, number])];
      if (route.options.length || route.stops.length) map.fitRoute(coords, routePanel.current ?? undefined);
    }
  };
  const openDirections = (destination: RoutePoint | null = null) => {
    if (EXERCISE || mapState !== "ready") return;
    setRouteDestination(destination); setRouteOpen(true);
    setSelectedId(null); setPreview(false); setOverlapIds([]);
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
  const taskCreation = useRef(false);
  const [taskBusy, setTaskBusy] = useState(false);
  // Add opens the editor in create mode; nothing is stored until Save (GC-UX-301, WP-B2).
  const addLocalItem = async (kind: "task" | "note" | "resource", draft: FormDraft | null = null) => {
    if (taskCreation.current) return;
    guard(() => {
      const now = new Date().toISOString();
      const fields = ItemFieldsSchema.parse(newItemFields(kind, null, lastStyle));
      const record: LocalItem = { ...fields, id: draft?.recordId ?? crypto.randomUUID(), workspaceId: WS, version: 0, deleted: false,
        createdBy: ACTOR, createdAt: now, updatedBy: ACTOR, updatedAt: now, syncState: "local" };
      selectedRef.current = record.id;
      setCreating(record); setRestoreDraft(draft); setPreview(false); setRawSelectedId(record.id);
    });
  };
  const refreshDrafts = useCallback(async () => {
    try { setFormDrafts(await workspaceDrafts(db, WS)); } catch { /* recovery list is best effort */ }
  }, []);
  const closeEditor = (record: LocalItem, wasNew: boolean) => {
    if (view === "map" && !wasNew) { closeMapSelection(); return; }
    selectedRef.current = null;
    setCreating(null); setRestoreDraft(null); setRawSelectedId(null);
    const focusView = view;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const opener = wasNew ? document.querySelector<HTMLElement>(`[data-perspective="${focusView}"] [data-create-kind="${record.kind}"]`) : null;
      if (opener) opener.focus(); else focusRowOrHeading(focusView, wasNew ? null : record.id);
    }));
  };
  const onEditorSaved = (record: LocalItem, wasNew: boolean) => {
    editorDirty.current = false;
    if (view !== "map") savedRowFocus.current = { view, id: record.id };
    setItems(xs => [...xs.filter(x => x.id !== record.id), record]);
    if (view === "map" && !wasNew) { setPreview(true); return; } // return to the selection card
    selectedRef.current = null;
    setCreating(null); setRestoreDraft(null); setRawSelectedId(null);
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
    if (!id || statusWrites.current.has(id)) return false;
    statusWrites.current.add(id);
    setStatusBusy([...statusWrites.current]);
    try { await updateSetting(id, { workStatus: status }); return true; }
    catch { setToast({ key: "actionFailed" }); return false; }
    finally { statusWrites.current.delete(id); setStatusBusy([...statusWrites.current]); }
  };
  // Manual order (J-3, D-05): Move up / down / to top from the row menu, persisted at once.
  const moving = useRef(false);
  const moveTask = async (task: LocalItem, toIndex: number) => {
    if (moving.current) return;
    moving.current = true;
    const order = tasks.map(x => x.id);
    try {
      const changed = await moveInOrder(db, ACTOR, order, task.id, toIndex);
      setItems(xs => xs.map(x => changed.find(c => c.id === x.id) ?? x));
      announce(t.movedTo(task.title || t.untitled(task.kind), toIndex + 1, order.length));
    } catch { setToast({ key: "actionFailed" }); }
    finally { moving.current = false; }
  };
  // Direct manipulation commits at once, is announced, and offers Undo for 10 s (D-01, J-2).
  const changeTaskStatus = async (task: LocalItem, next: ItemFields["workStatus"]) => {
    const previous = task.workStatus, title = task.title || t.untitled(task.kind);
    if (previous === next || !(await setTaskStatus(next, task.id))) return;
    const message = t.statusMarked(title, statusGroup(next));
    announce(message);
    const entry = { key: "statusChanged" as const, message, undo: () => void revert(), anchorId: task.id };
    const revert = async () => {
      if (await setTaskStatus(previous, task.id)) {
        setToast(current => current === entry ? null : current);
        announce(t.statusMarked(title, statusGroup(previous)));
      }
    };
    setToast(entry);
  };
  const tasks = items.filter(i => i.kind === "task");
  // C-06: drag by the handle (mouse, touch, keyboard Enter → arrows → Enter) with Move up/down as the
  // single-pointer alternative (SC 2.5.7). Only for the whole list; a filtered list cannot be reordered.
  // GridList reads the drag hooks conditionally, so switching them on or off remounts the list (key below).
  const canDragTasks = PERSONAL && planStatusFilter === "all" && tasks.length > 1;
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: keys => [...keys].map(key => ({ "text/plain": tasks.find(task => task.id === key)?.title ?? "" })),
    renderDropIndicator: target => <DropIndicator target={target} className="task-drop-indicator"/>,
    onReorder: event => {
      const task = tasks.find(x => x.id === [...event.keys][0]);
      const target = tasks.findIndex(x => x.id === event.target.key);
      if (!task || target < 0) return;
      const from = tasks.indexOf(task);
      const to = event.target.dropPosition === "before" ? (target > from ? target - 1 : target) : (target > from ? target : target + 1);
      if (to !== from) void moveTask(task, to);
    },
  });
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
  const visibleLibraryResources = items.filter(i=>i.kind==="resource"&&(!libraryQuery.trim()||`${i.title} ${i.note}`.toLocaleLowerCase(language).includes(libraryQuery.trim().toLocaleLowerCase(language))));
  useLayoutEffect(() => {
    const pending = savedRowFocus.current;
    if (!pending) return;
    if (pending.view !== view) { savedRowFocus.current = null; return; }
    if (selectedId !== null || !items.some(item => item.id === pending.id)) return;
    const record = items.find(item => item.id === pending.id)!;
    const visible = view === "plan" ? record.kind === "task" && matchesStatusFilter(record.workStatus, planStatusFilter)
      : view === "list" ? visibleItems.some(item => item.id === pending.id)
      : view === "library" ? record.kind === "resource" && (!libraryQuery.trim() || `${record.title} ${record.note}`.toLocaleLowerCase(language).includes(libraryQuery.trim().toLocaleLowerCase(language)))
      : view === "brief";
    const complete = () => { if (savedRowFocus.current === pending) savedRowFocus.current = null; };
    // A row intentionally excluded by a filter should return focus to the heading.
    if (!visible) { complete(); focusRowOrHeading(view, null); return; }
    return focusSavedRowWhenRendered(view, pending.id, complete);
  }, [items, selectedId, view, visibleItems, planStatusFilter, libraryQuery, language]);

  const dependencyLabel=(task:LocalItem,id:string)=>{
    const target=prerequisiteTarget(task,id,items);
    return target?(target.title||t.untitled("task"))+" · "+t.workStatuses[target.workStatus]:t.prerequisiteUnavailable;
  };
  // Recovery for interrupted edits (J-10): drafts are offered, never committed on their own.
  const draftIds = useMemo(() => new Set(formDrafts.filter(d => !d.isNew).map(d => d.recordId)), [formDrafts]);
  const unsavedNew = (kind: "task" | null) => {
    const rows = formDrafts.filter(d => d.isNew && (kind === null || d.kind === kind) && d.recordId !== selectedId);
    if (!rows.length) return null;
    return <section className="unsaved-new" aria-labelledby={`unsaved-new-${kind ?? "all"}`}>
      <h3 id={`unsaved-new-${kind ?? "all"}`}>{t.unsavedNewItems}</h3>
      <ul>{rows.map(d => <li key={d.key} className="gc-cluster">
        <span>{d.fields.title || t.untitled(d.kind)} · {t.kindName(d.kind)}</span>
        <Button isDisabled={taskBusy || !!selected} onPress={() => { if (d.kind === "task" || d.kind === "note" || d.kind === "resource") void addLocalItem(d.kind, d); }}>{t.draftRestore}</Button>
        <Button isDisabled={!!selected} onPress={() => void discardDraft(db, d.key).then(refreshDrafts, () => {})}>{t.draftDiscard}</Button>
      </li>)}</ul>
    </section>;
  };
  const scheduleSummary=(item:LocalItem)=><>
    {item.locationLabel&&<span className="row-kind row-location">{item.locationLabel}</span>}
    {/* Priority and deadline side by side, like the card they summarise (UI contract, compact composition). */}
    {(item.priority||item.dueAt)&&<span className="row-kind row-schedule">
      {item.priority&&<span>{t.priority}: {t.priorities[item.priority]}</span>}
      {item.dueAt&&<span>{t.deadline}: <time dateTime={item.dueAt}>{new Date(item.dueAt).toLocaleString(language === "en" ? "en-GB" : "nb-NO", { weekday: "short", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time></span>}
    </span>}
    {!!pendingPrerequisites(item,items).length&&<span className="row-kind">{t.pendingPrerequisites(pendingPrerequisites(item,items).length)}</span>}
  </>;
  const briefRow = (i: LocalItem) => <li key={i.id} className="brief-item">
    <Button className="row" data-item-row={i.id} onPress={() => { setPreview(false); setSelectedId(i.id); }}><KindIcon kind={i.kind}/><span className="row-title">{i.title || t.untitled(i.kind)}</span></Button>
    <p className="brief-provenance">{t.kindName(i.kind)}{i.kind === "task" && <> · <span className="brief-task-status">{t.workStatuses[i.workStatus]}</span></>}{(i.verification==="disputed"||i.verification==="retracted")&&<> · <strong>{catalogLabel(t.verifications,i.verification)}</strong></>}</p>
    {i.kind === "task" && i.relatedItemId && <p>{t.relatedObject}: {linkLabel(i)}</p>}
    {i.kind==="task"&&<>{scheduleSummary(i)}{(i.prerequisiteTaskIds??[]).map(id=><p key={id}>{t.prerequisite}: {dependencyLabel(i,id)}</p>)}</>}
    {i.observedAt && <p className="brief-time">{t.observedAt}: {localTime(i.observedAt)}</p>}
    {i.validUntil && <p className="brief-time">{t.validUntil}: {localTime(i.validUntil)}{validityEnded(i) && <strong className="brief-expired"> · {t.handoverExpired}</strong>}</p>}
    {(i.note || i.sourceType==="external_feed" || i.sourceType==="reported_by_other" || i.verification==="confirmed") && <details className="brief-details"><summary>{i.note ? t.noteAndDetails : t.itemDetails}</summary>
      {i.note && <p className="brief-note">{i.note}</p>}
      {(i.sourceType==="external_feed"||i.sourceType==="reported_by_other")&&<p>{t.sourceType}: {catalogLabel(t.sources,i.sourceType)}</p>}
      {i.verification==="confirmed"&&<p>{t.verification}: {catalogLabel(t.verifications,i.verification)}</p>}
    </details>}
    {mapState==="ready"&&(i.geometry||linkTarget(i,items)?.geometry)&&<ActionButton icon="show" label={i.geometry ? t.showOnMap : t.showRelatedObject} className="context-action" onPress={()=>showItemOnMap(i.geometry?i:linkTarget(i,items)!)}/>}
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
      editorDirty.current = false;
      void discardDraft(db, draftKey(WS, id)).then(refreshDrafts, () => {});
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
    const blob = new Blob([JSON.stringify(toGeoJSON(items, { workspaceName: GROUP ? GROUP.name : (await readWorkspaceName(db))||t.workspacePersonal, exportedAt: new Date().toISOString() }), null, 2)], { type: "application/geo+json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "green-core.geojson"; a.click();
  };

  const [briefBusy, setBriefBusy] = useState(false);
  const briefExportLock = useRef(false);
  const downloadBrief = async (format: "text" | "html" = "text", includeMap = false) => {
    if (EXERCISE || briefExportLock.current) return;
    briefExportLock.current = true; setBriefBusy(true);
    // Read committed rows rather than a possibly stale rendered list.
    try {
      const committed = await liveItems(db, WS);
      const stamp=new Date().toISOString();
      const snapshot = format === "html" && includeMap ? await renderBriefMap(committed, db.name,activeRegion.id) : undefined;
      const name=GROUP ? GROUP.name : (await readWorkspaceName(db))||t.workspacePersonal;
      const body=format==="html"?toBriefHtml(committed,stamp,snapshot,name,SCOPE):toBriefText(committed,stamp,name,SCOPE);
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
  const feedbackNotice=toast&&!graphicalEdit?<div className={`toast ${toast.key==="deleted"||toast.key==="statusChanged"?"toast-success":""} ${toast.anchorId&&view!=="map"?(toastAnchor?"toast-anchored":"toast-floating"):""}`}
    style={toastAnchor?{top:toastAnchor.top,left:toastAnchor.left,maxWidth:toastAnchor.width}:undefined} role={toast.key==="deleted"||toast.key==="statusChanged"?undefined:"status"}
    onMouseEnter={()=>setToastPaused(true)} onMouseLeave={e=>{if(!e.currentTarget.contains(document.activeElement))setToastPaused(false);}}
    onFocus={()=>setToastPaused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setToastPaused(false);}}>
    <span>{toast.message??(toast.key==="deleted"&&toast.title?t.deletedNamed(toast.title):toast.key==="statusChanged"?"":t[toast.key])}</span>{toast.undo&&<Button onPress={toast.undo}>{t.undo}</Button>}
    <CloseButton onPress={()=>setToast(null)}/></div>:null;

  const statusMessages = [workspaceState==="loading" && t.workspaceLoading, workspaceState!=="loading" && workspaceState!=="ready" && t.storageUnavailableShort, !online && !GROUP && t.offlineShort, updateWaiting && t.updateWaitingShort, basemap==="failed" && t.basemapMissingShort, view==="map" && mapItems.length<geographicItems.length && t.hiddenMapItems, view==="map" && sheltersVisible && shelterSnapshot && t.sheltersLegend].filter(Boolean);
  return (
    <I18nProvider locale={language === "en" ? "en-GB" : "nb-NO"}><div className="app">
      <header className="topbar">
        <BrandMark/>
        <DialogTrigger>
          <Button className={`status-chip ${statusMessages.length ? "has-status" : "normal-status"} ${online ? "" : "offline"} ${basemap === "failed" ? "warn" : ""}`}
            aria-label={[...statusMessages, t.statusDetails].join(" · ")}>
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
            <p>{activeRegion===NORWAY_REGION?t.norwayOfflineDetails:activeRegion.id==="lillestrom" ? t.coverage : regionDetails(activeRegion)}</p>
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
            if (k === "share") openShare([]);
          }}>
            {PERSONAL && <MenuSection><Header>{t.workspaceMenuHeading}</Header>
              <MenuItem id="workspaceMode" isDisabled={!!selected || !!drawing || !!pendingDrawing || taskBusy || preparednessBusy || savingDrawing || deleting || dependencyBusy || !!statusBusy.length}>{EXERCISE ? t.openPersonalWorkspace : t.openExerciseWorkspace}</MenuItem>
              {EXERCISE && <MenuItem id="exerciseData" isDisabled={workspaceState!=="ready"||!!selected||!!drawing||savingDrawing||taskBusy||preparednessBusy||dependencyBusy||!!statusBusy.length||deleting}>{t.exerciseDataTitle}</MenuItem>}
            </MenuSection>}
            <MenuSection><Header>{t.transferMenuHeading}</Header>
              {canShare && <MenuItem id="share" isDisabled={workspaceState !== "ready" || !!drawing || !!pendingDrawing || taskBusy}><CommIcon name="share" size={20}/><span>{st().shareWithGroup}</span></MenuItem>}
              {PERSONAL && <MenuItem id="import" isDisabled={EXERCISE || workspaceState !== "ready" || !!selected || !!drawing || !!pendingDrawing || taskBusy}>{t.importItems}</MenuItem>}
              <MenuItem id="export" isDisabled={EXERCISE || workspaceState !== "ready"}>{t.exportItems}</MenuItem>
              {PERSONAL && <MenuItem id="archive" isDisabled={EXERCISE || workspaceState !== "ready" || !!selected || !!drawing || !!pendingDrawing}><DownloadIcon/><span>{t.archiveTitle}</span></MenuItem>}
              {PERSONAL && <MenuItem id="deleted" isDisabled={workspaceState !== "ready" || !!selected || !!drawing || !!pendingDrawing || deleting || taskBusy}>{t.deletedItemsTitle}</MenuItem>}
            </MenuSection>
          </Menu></Popover>
        </MenuTrigger>
        {COMM_ENABLED&&!EXERCISE&&<CommPanel isOpen={commOpen} onOpenChange={setCommOpen} disabled={!!graphicalEdit||regionChecking} request={comm.request} onShowOnMap={showSharedPlace}
          onOpenGroups={()=>{setCommOpen(false);setSettingsOpen(true);requestAnimationFrame(()=>document.getElementById("settings-groups-title")?.scrollIntoView({block:"start"}));}}/>}
        <SettingsPanel account={COMM_ENABLED&&!EXERCISE?<AccountSettings/>:undefined} workspace={EXERCISE?<p className="ws-name"><strong>{t.workspaceExercise}</strong></p>:GROUP?<p className="ws-name"><strong>{GROUP.name}</strong></p>:<WorkspaceName name={workspaceName} disabled={workspaceState!=="ready"||!!selected||!!drawing||!!graphicalEdit} onSave={async value=>setWorkspaceName(await saveWorkspaceName(db,value))}/>}
          homeFocus={EXERCISE?undefined:<section className="gc-section home-focus" aria-labelledby="home-focus-title">
            <div className="section-head"><h3 id="home-focus-title">{t.homeFocusHeading}</h3></div>
            <p>{homeFocus?homeFocus.label:t.homeFocusNone}</p>
            <SearchPanel online={online} pick onSelect={result=>chooseHomeFocus({lon:result.lon,lat:result.lat,zoom:result.kind==="address"?16:13,label:[result.title,result.detail].filter(Boolean).join(", ")})}
              onCoordinate={point=>chooseHomeFocus({lon:point[0],lat:point[1],zoom:14,label:t.homeFocusPicked(point[1].toFixed(4),point[0].toFixed(4))})}/>
            <div className="row-buttons"><ActionButton icon="pick" label={t.pickOnMap} isDisabled={mapState!=="ready"||regionChecking||!!drawing||!!pendingDrawing||!!graphicalEdit} onPress={pickHomeOnMap}/>
            {homeFocus&&<Button onPress={()=>chooseHomeFocus(null)}>{t.homeFocusClear}</Button>}</div>
            {homeFocusFailed&&<p role="alert">{t.actionFailed}</p>}
          </section>}
          triggerRef={settingsTrigger} isOpen={settingsOpen} onOpenChange={setSettingsOpen} onSources={EXERCISE ? undefined : () => {sourceOrigin.current="settings";setSettingsOpen(false);setSourcesOpen(true);}} disabled={!!graphicalEdit || regionChecking} appearance={appearance} language={language} languageFailed={languageFailed} changeLanguage={changeLanguage}/>
      </header>
      {EXERCISE && <p className="exercise-banner">{t.exerciseDisclosure}</p>}
      {COMM_ENABLED && !EXERCISE && <WorkspaceBar group={GROUP} sync={groupSync ?? undefined} db={GROUP_DB ?? undefined}
        canLeave={() => !editorDirty.current && !drawing && !pendingDrawing && !savingDrawing && !deleting}
        onReloadGroup={() => location.reload()} onLeave={why => void leaveGroup(why)}/>}
      <PerspectiveTabs label={t.perspectives} view={view} labels={{ map: t.map, list: t.list, plan: t.plan, brief: t.brief, library: t.library }}
        disabled={!!drawing || !!pendingDrawing || !!graphicalEdit || regionChecking || taskBusy || preparednessBusy}
        onSelect={v => guard(() => { setMapFocus(null); setOverlapIds([]); setPreview(false); setSelectedId(null); setView(v); })}/>
      {/* A status notice floats beside its task (portal), so it never pushes the list down. */}
      {view!=="map"&&!selected&&!overlapIds.length&&feedbackNotice&&(toast?.anchorId?createPortal(feedbackNotice,document.body):<div className="notice-band">{feedbackNotice}</div>)}
      <main className="stage">
        {/* Keep the map mounted for continuity, but exclude covered controls from focus and interaction. */}
        <div ref={mapEl} className="map" aria-label={t.map} role="application" inert={view !== "map" || mapState !== "ready" || workspaceState !== "ready" || regionChecking} />
        {view==="map"&&mapState==="ready"&&workspaceState==="ready"&&!drawing&&!pendingDrawing&&!graphicalEdit&&!regionChecking&&
          <Button className="map-reset" aria-label={t.resetMapView} onPress={resetMapView}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="m3 10 9-7 9 7M5 9v12h14V9m-10 12v-7h6v7"/></svg>
          </Button>}
        {view === "map" && mapState === "ready" && workspaceState === "ready" && !drawing && !pendingDrawing && !graphicalEdit && !selected && !overlapIds.length && <div className="map-switch">
          {!EXERCISE && !routeOpen && <div className="map-searchbar" role="search">
            <svg className="map-searchbar-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
            <PlaceField label={t.locationSearch} placeholder={!online && searchArea ? t.searchArea : t.searchMapPlaceholder}
              online={online} searchArea={searchArea} value={searchPlace?.label ?? ""}
              personalMap={personalMap} clearSavedLabel={searchPlace?.areaId ? () => setSearchPlace(null) : undefined}
              onChoose={place=>{
                if(!core.current||regionChecking||mapState!=="ready")return;
                setSearchPlace({lon:place.lon,lat:place.lat,label:place.label,areaId:place.kind==="saved" ? areaId : undefined,
                  areaNumber:place.areaNumber});
                if(place.kind==="saved"){core.current.map.jumpTo({center:[place.lon,place.lat],zoom:18});return;}
                if(place.kind==="coordinates"){core.current.map.jumpTo({center:[place.lon,place.lat],zoom:mapMode==="local"?Math.min(16,activeRegion.maxZoom):16});return;}
                showLocation({title:place.label,detail:"",lon:place.lon,lat:place.lat,kind:place.kind==="address"?"address":"place"});
              }}/>
            <Button className="map-searchbar-directions" aria-label={t.directions} data-tip={t.directions}
              onPress={()=>openDirections(searchPlace?.areaId
                ? {lon:searchPlace.lon,lat:searchPlace.lat,label:t.coordinatesRow}
                : searchPlace)}><DirectionsIcon/></Button>
          </div>}
          {personalMap && !routeOpen && <ParcelCard r={references} language={language}/>}
          {/* C-16 coverage pill (WP-E2): on the map, never in the header. It never switches to an online map by itself. */}
          {!EXERCISE && mapMode === "local" && !references.covers && coverage !== "detail" && <div className="map-coverage-pill">
            <span role="status">{coverage === "none" ? t.localOutside : t.overviewLessDetail}</span>
            {online && <Button className="quiet" onPress={() => chooseMap("topo")}>{t.useOnlineMap}</Button>}
          </div>}
          {!EXERCISE && mapMode==="local"&&offlineRestoreFailed&&<p className="map-coverage-warning" role="status">{t.norwayOfflineMissing}</p>}
          {!EXERCISE && mapMode==="local"&&countyRestoreFailed&&<p className="map-coverage-warning" role="status">{t.countyOfflineMissing(countyRestoreFailed)}</p>}
          {!EXERCISE && !references.live && onlineMapFailed && <p className="map-coverage-warning" role="alert">{t.onlineMapError}</p>}
        </div>}
        {!EXERCISE && routeOpen && mapState === "ready" && <div ref={routePanel} className="route-panel-host" hidden={view !== "map" || !!drawing || !!pendingDrawing || !!graphicalEdit}>
          <RoutePlanner online={online} homeFocus={homeFocus} initial={routeDestination} selectFromMap={routeMapSelect}
            onClose={() => { setRouteOpen(false); setRouteDestination(null); }} onRoutes={showRoutes} pickOnMap={pickRoutePoint}/>
        </div>}
        {view === "map" && mapState === "ready" && workspaceState === "ready" && !drawing && !pendingDrawing && !graphicalEdit && !selected && !overlapIds.length &&
          <Button ref={visibilityTrigger} className="layers-button" data-map-mode={mapMode} aria-label={t.layers} isDisabled={regionChecking} onPress={() => setVisibilityOpen(true)}>
            <span className={`layers-thumb layers-thumb-${mapMode}`} aria-hidden="true"/>
            <span className="layers-label"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 18l9 5 9-5"/></svg>{t.layers}</span>
          </Button>}
        {pickingLocation && <div className="map-pick-banner" role="status">{t.pickOnMapPrompt} <Button autoFocus onPress={() => pickingLocation(null)}>{t.cancel}</Button></div>}
        {view==="map"&&mapState==="ready"&&(showPlaces||showExercise)&&<div className="preview-legend" role="status">
          {overlayFailed ? t.preparednessOverlayFailed : <>
            {showPlaces && (EXERCISE ? t.exercisePreviewLegend : t.preparednessLegend)}
            {showPlaces && !EXERCISE && mapMode === "local" && !references.live && references.parcels !== "live" && ` · ${t.preparednessOfflineMap}`}
            {showPlaces && showExercise && hasExercise !== null ? " · " : ""}
            {showExercise && hasExercise !== null && (hasExercise ? t.exercisePreviewLegend : t.exercisePreviewEmpty)}
          </>}
        </div>}
        {workspaceState !== "ready" && <section className="list" aria-label={t.statusDetails}>
          {workspaceState === "loading" ? <p role="status">{t.workspaceLoading}</p> : <>
            <p role="alert">{t.workspaceReadFailed}</p>
            <Button onPress={() => location.reload()}>{t.retry}</Button>
          </>}
        </section>}
        {workspaceState === "ready" && view === "map" && mapState !== "ready" &&
          <section className={`map-state${mapState === "failed" ? " is-failed" : ""}`} aria-label={t.map}>
            {mapState === "failed" ? <><p role="alert">{t.mapUnavailable}</p><Button onPress={() => location.reload()}>{t.retry}</Button></>
              : <p role="status"><span className="map-spinner" aria-hidden="true"/>{t.mapLoading}</p>}
          </section>}
        {workspaceState === "ready" && view === "list" && (
          <section data-perspective="list" className="list perspective-panel items-panel" aria-label={t.list} inert={!!pendingDrawing}>
            <h2>{t.list}</h2>
            {!READ_ONLY && <><div className="row-buttons item-create-actions">
              <Button data-create-kind="note" isDisabled={taskBusy || !!selected} onPress={() => void addLocalItem("note")}><KindIcon kind="note"/>{t.addNote}</Button>
              <Button data-create-kind="resource" isDisabled={taskBusy || !!selected} onPress={() => void addLocalItem("resource")}><KindIcon kind="resource"/>{t.addResource}</Button>
            </div>
            <details className="coordinate-create">
              <summary>{t.coordinatesCreateHeading}</summary>
              <div className="row-buttons">
                <Button isDisabled={taskBusy || !!selected || !!drawing || !!pendingDrawing} onPress={() => setCoordinateTarget({ kind: "new" })}>{t.pointByCoordinates}</Button>
                <Button isDisabled={taskBusy || !!selected || !!drawing || !!pendingDrawing} onPress={()=>setShapeCoordinates("create")}>{t.shapeCoordinateCreate}</Button>
              </div>
            </details></>}
            {canShare && items.length > 0 && <Button className="share-trigger" isDisabled={taskBusy || !!selected} onPress={() => openShare([])}><CommIcon name="share" size={18}/>{st().shareWithGroup}</Button>}
            {GROUP && items.length > 0 && <CopyButton name={st().copyToMyMap} disabled={taskBusy || !!selected} onPress={() => setCopyOpen([])}/>}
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
              {unsavedNew(null)}
              {visibleItems.length === 0 ? <p role="status">{t.noMatches}</p> : null}
              <ul>{visibleItems.map((i) => (
                <li key={i.id} className="map-link-row"><Button className="row" data-item-row={i.id} onPress={() => { setPreview(false); setSelectedId(i.id); }}>
                  <KindIcon kind={i.kind}/><span className="row-title"><span>{i.title || t.untitled(i.kind)}</span><span className="row-kind">{t.kindName(i.kind)}</span>{i.locationLabel&&<span className="row-kind row-location">{i.locationLabel}</span>}{(i.verification==="disputed"||i.verification==="retracted")&&<span className="row-kind">{catalogLabel(t.verifications,i.verification)}</span>}{draftIds.has(i.id) && <span className="row-kind unsaved-tag">{t.unsavedChanges}</span>}</span>
                  {(i.kind === "task" || i.note) && <small>{i.kind === "task" ? t.workStatuses[i.workStatus] : i.note.slice(0, 60)}</small>}</Button>{i.geometry&&mapState==="ready"&&<ActionButton icon="show" label={t.showOnMap} className="map-row-action" onPress={()=>showItemOnMap(i)}/>}</li>))}</ul></>)}
          </section>)}
        {workspaceState === "ready" && view === "plan" && <section data-perspective="plan" className="list perspective-panel plan-panel" aria-label={t.plan}>
          <h2>{t.plan}</h2>
          <div className="row-buttons plan-actions">
            {!READ_ONLY && <Button className="primary" data-create-kind="task" isDisabled={taskBusy} onPress={() => void addLocalItem("task")}>{t.addTask}</Button>}
            {PERSONAL && !EXERCISE && <MenuTrigger>
              <Button className="templates-trigger" isDisabled={taskBusy || !!selected}>{t.myTemplates} <span aria-hidden="true">▾</span></Button>
              <Popover placement="bottom start"><Menu onAction={key => setTemplatesOpen(key === "save" ? "create" : "list")}>
                <MenuItem id="use">{t.useTemplate}</MenuItem>
                <MenuItem id="save">{t.saveAsTemplate}</MenuItem>
              </Menu></Popover>
            </MenuTrigger>}
          </div>
          {tasks.length > 0 && <div className="item-filters"><label>{t.filterStatus}<select aria-label={t.filterStatus} value={planStatusFilter} onChange={e => setPlanStatusFilter(e.target.value as typeof planStatusFilter)}>
            <option value="all">{t.allKinds}</option>
            {STATUS_FILTERS.map(status => <option key={status} value={status}>{t.workStatuses[status]}</option>)}
          </select></label></div>}
          {tasks.length === 0 ? <p>{t.noTasks}</p> : visibleTasks.length === 0 ? <p role="status">{t.noMatches}</p> : <GridList key={canDragTasks ? "sortable" : "fixed"} aria-label={t.plan} className="task-list" layout="stack" keyboardNavigationBehavior="tab"
            dragAndDropHooks={canDragTasks ? dragAndDropHooks : undefined}>{visibleTasks.map(i =>
            <GridListItem key={i.id} id={i.id} textValue={i.title || t.untitled(i.kind)} className="task-row" data-task-status={i.workStatus}>
              {canDragTasks && <Button slot="drag" className="drag-handle" aria-label={t.reorderHandle(i.title || t.untitled(i.kind))}><span aria-hidden="true">⠿</span></Button>}
              <TaskStatusToggle status={i.workStatus} title={i.title || t.untitled(i.kind)} busy={READ_ONLY || statusBusy.includes(i.id)} onToggle={() => void changeTaskStatus(i, toggledStatus(i.workStatus))}/>
              <Button className="row" data-item-row={i.id} onPress={() => { setPreview(false); setSelectedId(i.id); }}>
                <span className="row-title"><span id={`task-title-${i.id}`}>{i.title || t.untitled(i.kind)}</span>{i.relatedItemId && <span className="row-kind">{t.relatedObject}: {linkLabel(i)}</span>}{scheduleSummary(i)}{draftIds.has(i.id) && <span className="row-kind unsaved-tag">{t.unsavedChanges}</span>}</span>
              </Button>{mapState==="ready"&&(i.geometry||linkTarget(i,items)?.geometry)&&<ActionButton icon="show" label={i.geometry ? t.showOnMap : t.showRelatedObject} className="task-map-action" onPress={()=>showItemOnMap(i.geometry?i:linkTarget(i,items)!)}/>}
              <span className="row-actions"><EditButton label={`${t.edit}: ${i.title || t.untitled(i.kind)}`} onPress={() => { setPreview(false); setSelectedId(i.id); }}/>
              <MenuTrigger>
                <Button className="row-menu-trigger" aria-label={t.rowOptions(i.title || t.untitled(i.kind))}><span aria-hidden="true">⋯</span></Button>
                <Popover placement="bottom end"><Menu onAction={key => {
                  if (key === "edit") { setPreview(false); setSelectedId(i.id); }
                  else if (key === "cancel") void changeTaskStatus(i, "cancelled");
                  else if (key === "reopen") void changeTaskStatus(i, "open");
                  else if (key === "top") void moveTask(i, 0);
                  else if (key === "up") void moveTask(i, tasks.indexOf(i) - 1);
                  else if (key === "down") void moveTask(i, tasks.indexOf(i) + 1);
                }}>
                  {/* Edit is the pencil beside this menu. Moving needs the whole list; it is offered only when no filter is active (J-3). */}
                  {PERSONAL && planStatusFilter === "all" && tasks.indexOf(i) > 0 && <MenuItem id="up">{t.moveUp}</MenuItem>}
                  {PERSONAL && planStatusFilter === "all" && tasks.indexOf(i) < tasks.length - 1 && <MenuItem id="down">{t.moveDown}</MenuItem>}
                  {PERSONAL && planStatusFilter === "all" && tasks.indexOf(i) > 1 && <MenuItem id="top">{t.moveToTop}</MenuItem>}
                  {READ_ONLY ? null : i.workStatus === "cancelled" ? <MenuItem id="reopen">{t.reopenTask}</MenuItem> : <MenuItem id="cancel" isDisabled={statusBusy.includes(i.id)}>{t.markCancelled}</MenuItem>}
                </Menu></Popover>
              </MenuTrigger></span></GridListItem>)}</GridList>}
          {unsavedNew("task")}
          <div className="plan-tools">
          <CoordinationOverview workspaceId={WS} items={items}/>
          {/* G2: private places and contacts live in Resources only (the Ressurser tab); no second entry here. */}
          {EXERCISE&&<ExercisePlanningPanel key={`planning-${exerciseDataEpoch}`} db={db} items={items} disabled={taskBusy||!!selected} onBusy={busy=>{taskCreation.current=busy;setTaskBusy(busy);}} onApply={async(prep,row)=>{
            const result=await applyExerciseTemplate(prep,db,row,lastStyle);
            setItems(xs=>[...xs,...result.added.filter(item=>!xs.some(x=>x.id===item.id))]);return result;
          }}/> }
          {/* Personal suggestions live in Maler (one place); the exercise area has no Maler menu. */}
          {EXERCISE && <ActivityTemplates disabled={taskBusy||!!selected} onApply={addTemplate}/>}
          {PERSONAL && !EXERCISE && <HouseholdPlaces items={items} disabled={taskBusy||!!selected} canFocus={mapState==="ready"}
            onLink={(taskId,expected,targetId)=>updateSetting(taskId,{relatedItemId:targetId},async()=>{
              const next=await linkHouseholdPlace(db,taskId,expected,targetId);
              setItems(xs=>xs.map(x=>x.id===next.id?next:x));
            })}
            onFocus={showItemOnMap}/> }
          </div>
        </section>}
        {workspaceState==="ready"&&view==="library"&&<section data-perspective="library" className="list perspective-panel library-panel" aria-label={t.library}>
          <h2>{t.library}</h2>
          {/* Search and Add share one row; each group is its own section (owner feedback, 4 Dec 2026). */}
          <div className="search-add-row"><input type="search" aria-label={t.librarySearch} placeholder={t.libraryQueryShort} value={libraryQuery} onChange={e=>setLibraryQuery(e.target.value)}/>
          <Button className="primary" data-create-kind="resource" isDisabled={taskBusy||!!selected} onPress={()=>void addLocalItem("resource")}><KindIcon kind="resource"/>{t.addResource}</Button></div>
          <section className="gc-section" aria-labelledby="things-title"><div className="section-head"><HelpHint label={t.thingsAndPlaces} text={t.thingsHelp}><h3 id="things-title">{t.thingsAndPlaces}</h3></HelpHint></div>
          {!items.some(i=>i.kind==="resource")&&<p className="section-empty">{t.noResources}</p>}
          <ul>{visibleLibraryResources.map(i=><li key={i.id} className="library-resource-row"><Button className="row" data-item-row={i.id} onPress={()=>{setPreview(false);setSelectedId(i.id);}}><KindIcon kind="resource"/><span className="row-title">{i.title||t.untitled(i.kind)}</span></Button><CopyContent value={[i.title,i.note].filter(Boolean).join("\n")} label={t.libraryResources}/>{i.geometry&&mapState==="ready"&&<ActionButton icon="show" label={t.showOnMap} onPress={()=>showItemOnMap(i)}/>}</li>)}</ul></section>
          <PreparednessPanel key={`library-${exerciseDataEpoch}`} mode={MODE} online={online} onBusy={setPreparednessBusy} libraryQuery={libraryQuery} libraryMode canFocus={mapState==="ready"&&!selected&&!taskBusy&&!preparednessBusy&&!regionChecking&&!deleting&&!drawing&&!pendingDrawing&&!graphicalEdit} onFocus={showPreparednessOnMap}/>
        </section>}
        {workspaceState === "ready" && view === "brief" && <section data-perspective="brief" className="list perspective-panel overview-panel" aria-label={t.brief}>
          {EXERCISE ? <h2>{t.brief}</h2> : <HelpHint label={t.brief} text={t.briefDisclosure}><h2>{t.brief}</h2></HelpHint>}
          <dl className="overview-counts">
            <div><dt>{t.overviewItemCount}</dt><dd>{items.length}</dd></div>
            <div><dt>{t.overviewOpenCount}</dt><dd>{taskCounts.open}</dd></div>
            {taskCounts.started > 0 && <div><dt>{t.overviewProgressCount}</dt><dd>{taskCounts.started}</dd></div>}
          </dl>
          <div className="overview-rows">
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
          </div>
          <div className="overview-actions">
            {!EXERCISE && <HelpHint label={t.usefulSources} text={t.usefulSourcesIntro}>
              <Button ref={overviewSourcesTrigger} onPress={() => { sourceOrigin.current = "overview"; setSourcesOpen(true); }}>{t.usefulSources}</Button>
            </HelpHint>}
            <div className="overview-export">
            {EXERCISE ? <p>{t.exerciseNoTransfer}</p> : <><MenuTrigger>
              {/* One secondary Download menu instead of three primary buttons (GC-UX-316, C-17). */}
              <Button className="brief-download-menu" isDisabled={!!selected || taskBusy || briefBusy}><DownloadIcon/><span>{t.downloadMenu}</span><span aria-hidden="true">▾</span></Button>
              <Popover placement="bottom start">
              <p className="file-notice" id="brief-file-notice">{t.briefExportDisclosure}</p>
              <Menu aria-label={t.downloadMenu} aria-describedby="brief-file-notice" onAction={key => {
                if (key === "txt") void downloadBrief(); else if (key === "html") void downloadBrief("html"); else if (key === "map") void downloadBrief("html", true);
              }}>
                <MenuItem id="txt">{t.briefExport}</MenuItem>
                <MenuItem id="html">{t.briefHtmlExport}</MenuItem>
                {PERSONAL && <MenuItem id="map">{t.briefMapDownload}</MenuItem>}
              </Menu></Popover>
            </MenuTrigger>
            <HelpHint label={t.briefTransferHeading} text={t.briefMapDisclosure}/></>}
            </div>
          </div>
          {briefBusy && <p role="status">{t.briefMapWorking}</p>}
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
          const saved = await replacePersonalGeometry(db, item.id, item.geometry!, next, SCOPE);
          setItems(xs => xs.map(x => x.id === saved.id ? saved : x));
        }} />}
        {workspaceState === "ready" && mapState === "ready" && !READ_ONLY && !drawing && !pendingDrawing && !graphicalEdit && !regionChecking && view === "map" && (
          <MenuTrigger>
            <Button className="fab" aria-label={t.add}><span aria-hidden="true">＋</span> <span className="fab-label">{t.add}</span></Button>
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
              <CloseButton onPress={() => setOverlapIds([])}/>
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
              <CopyContent value={[selected.title, selected.note].filter(Boolean).join("\n")} label={t.itemContent}/>
              <CloseButton onPress={closeMapSelection}/>
            </div>
            <div className="sheet-body">
              {selected.locationLabel && <p className="row-location">{selected.locationLabel}</p>}
              {selected.copiedFrom && <div className="meta-line copied-from"><HelpHint label={t.copiedFrom} text={t.copiedFromHint}><span>{t.copiedFromLine(selected.copiedFrom)}</span></HelpHint></div>}
              <div className="selection-actions">
                {!READ_ONLY && <Button className="primary" isDisabled={deleting} onPress={() => setPreview(false)}>{t.edit}</Button>}
                <Button isDisabled={deleting} onPress={() => {setHiddenIds(xs=>[...new Set([...xs,selected.id])]);setOverlapIds([]);closeMapSelection();}}>{t.hideMarking}</Button>
                {!READ_ONLY && <Button className="danger" isDisabled={deleting} onPress={remove}>{t.delete}</Button>}
                {canShare && <Button className="share-context" aria-label={st().shareWithGroup} data-tip={st().shareWithGroup} isDisabled={deleting} onPress={() => openShare([selected.id])}><CommIcon name="share" size={20}/></Button>}
                {GROUP && <CopyButton name={st().copyToMyMap} disabled={deleting} onPress={() => setCopyOpen([selected.id])}/>}
                {COMM_ENABLED&&!EXERCISE&&<MenuTrigger>
                  <Button className="comm-context" aria-label={ct().messages}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/></svg></Button>
                  <Popover placement="bottom end"><Menu aria-label={ct().messages} onAction={k=>{comm.open(k==="help"?"help":"plan",commContextFor(selected));setCommOpen(true);}}>
                    <MenuItem id="plan">{ct().arrange}</MenuItem><MenuItem id="help">{ct().askHelp}</MenuItem>
                  </Menu></Popover>
                </MenuTrigger>}
              </div>
              {(selected.verification==="disputed"||selected.verification==="retracted")&&<div className="row-kind">{catalogLabel(t.verifications,selected.verification)}</div>}
              {selected.kind === "task" && selected.relatedItemId && <p>{t.relatedObject}: {linkLabel(selected)}</p>}
              {selected.note && <div className="copy-row"><p className="card-note">{selected.note.slice(0, 240)}{selected.note.length > 240 ? "…" : ""}</p><CopyContent value={selected.note} label={t.note}/></div>}
              <LocationReadback key={`location-${selected.id}`} geometry={selected.geometry} allowNearby={!EXERCISE}/>
              {selected.kind === "task" && <div className="gc-cluster card-status">
                <TaskStatusToggle status={selected.workStatus} title={selected.title || t.untitled(selected.kind)} busy={READ_ONLY || statusBusy.includes(selected.id)} onToggle={() => void changeTaskStatus(selected, toggledStatus(selected.workStatus))}/>
                {selected.workStatus !== "cancelled" && !READ_ONLY && <Button className="quiet" isDisabled={statusBusy.includes(selected.id)} onPress={() => void changeTaskStatus(selected, "cancelled")}>{t.markCancelled}</Button>}
              </div>}
              {selected.kind === "task" && PERSONAL && !EXERCISE && <TaskPrivateLinks taskId={selected.id}/>}
              
              {selected.validUntil&&Date.parse(selected.validUntil)<=Date.now()&&<div className="row-kind">{t.validUntil}: {localTime(selected.validUntil)} · {t.overviewPastDate}</div>}
            </div>
          </section>)}
        {selected && !drawing && !graphicalEdit && !preview && (
          <ItemEditor key={selected.id} panelRef={editorPanel} db={db} workspaceId={WS} actor={ACTOR} record={selected}
            isNew={creating?.id === selected.id} restoreDraft={restoreDraft?.recordId === selected.id ? restoreDraft : null}
            language={language} items={items} deleting={deleting}
            onClose={() => guard(() => closeEditor(selected, creating?.id === selected.id))}
            onDelete={() => void remove()} onSaved={onEditorSaved}
            onDirtyChange={dirty => { editorDirty.current = dirty; }} onDraftsChanged={() => void refreshDrafts()}
            linkChoices={record => linkChoices(record, items)} dependencyLabel={dependencyLabel}
            showOnMap={mapState === "ready" && view !== "map" ? showItemOnMap : undefined}
            allowLocationLabel={!EXERCISE} shared={!PERSONAL} readOnly={READ_ONLY} online={online} hidden={!!pickingLocation}
            onPickOnMap={mapState === "ready" && !regionChecking && core.current ? done => {
              // The map is shown for the one tap, then the person returns to the view they came from.
              const from = view;
              if (from !== "map") setView("map");
              const finish = (point: [number, number] | null) => { if (core.current) core.current.pointPick = null; setPickingLocation(null); if (from !== "map") setView(from); done(point); };
              core.current!.pointPick = point => finish(point);
              setPickingLocation(() => finish);
            } : undefined}
            locationReadback={useAsLabel => <LocationReadback key={`location-${selected.id}`} geometry={selected.geometry} allowNearby={!EXERCISE} onUseAddress={useAsLabel}/>}
            mapActions={<>
            {selected.geometry && graphicalGeometrySupported(selected.geometry) && mapState === "ready" && <ActionButton icon="editMap" label={t.editOnMap} ref={editMapButton} isDisabled={deleting || !!pendingDrawing || !!drawing} onPress={() => {
              revealMapItem(selected);
              setOverlapIds([]); setGraphicalEdit({ item: selected, previousView: view }); setPreview(false); setView("map");
            }}/>}
            {selected.geometry?.type === "Point" && selected.geometry.coordinates.length === 2 && <Button isDisabled={deleting} onPress={() => {
              if (selected.geometry?.type !== "Point") return;
              setCoordinateTarget({ kind: "edit", id: selected.id, point: [selected.geometry.coordinates[0], selected.geometry.coordinates[1]] });
            }} aria-label={t.editPointCoordinates}>{t.coordinatesShort}</Button>}
            {selected.geometry && selected.geometry.type!=="Point" && (coordinateText(selected.geometry)!==null ? <Button isDisabled={deleting} onPress={()=>setShapeCoordinates(selected)}>{t.shapeCoordinateEdit}</Button> : <p>{t.shapeCoordinateUnsupported}</p>)}
            </>}
            geometryControls={<>
            {(PERSONAL || !READ_ONLY) && selected.kind === "line" && selected.geometry?.type === "LineString" && <RouteWaypoints key={selected.id} item={selected}
              onMove={(expected:Line,from,to)=>updateSetting(selected.id,{geometry:expected},async()=>{
                const next=await movePersonalWaypoint(db,selected.id,ACTOR,expected,from,to);
                setItems(xs=>xs.map(x=>x.id===next.id?{...x,geometry:next.geometry,updatedAt:x.updatedAt>next.updatedAt?x.updatedAt:next.updatedAt}:x));
              })}
              onName={(expected,names,position,name)=>updateSetting(selected.id,{waypointNames:[...names]},async()=>{
                const next=await namePersonalWaypoint(db,selected.id,expected,names,position,name,ACTOR);
                setItems(xs=>xs.map(x=>x.id===next.id?{...x,waypointNames:next.waypointNames,updatedAt:x.updatedAt>next.updatedAt?x.updatedAt:next.updatedAt}:x));
              })}
              onDownload={EXERCISE||GROUP?undefined:async()=>{
                const current=await db.items.get(selected.id);
                if(!current)throw Error("Route unavailable");
                return routeText(current);
              }}/>}
            {selected.geometry && <RadioGroup className="swatches" value={selected.style.fill} orientation="horizontal"
              onChange={(fill) => void setStyle({ fill, stroke: fill })}>
              <Label className="group-label">{t.colour}</Label>
              {t.swatches.map(([hex, name]) => <Radio key={hex} value={hex} aria-label={name}><span className="swatch" style={{ background: hex }} /></Radio>)}
            </RadioGroup>}
            {selected.kind === "area" && (
              <RadioGroup className="opacity" value={String(selected.style.fillOpacity)} orientation="horizontal"
                onChange={(v) => void setStyle({ fillOpacity: Number(v) })}>
                <Label className="group-label">{t.opacity}</Label>
                {t.opacities.map(([v, name]) => <Radio key={v} value={String(v)}>{name}</Radio>)}
              </RadioGroup>)}
            </>}/>)}
        </div>
      </main>
      {personalMap && view === "map" && mapState === "ready" && workspaceState === "ready" && !selected && !overlapIds.length &&
        <ReferenceStatus r={references} language={language} readOnly={routeOpen || !!drawing || !!pendingDrawing || !!graphicalEdit}/>}
      <footer className="map-attribution" data-image={references.hasImage || undefined} aria-label={t.mapAttribution}><span className="footer-build"><BuildInfo/></span><span className="footer-map-credit">
        {!references.hasImage && t.mapAttribution + ": "}{references.live ? null : mapMode === "local" ? <><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank" rel="noopener noreferrer">Protomaps</a>{overviewLoaded && <> · <a href="https://www.kartverket.no/" target="_blank" rel="noopener noreferrer">© Kartverket</a></>}</> : mapMode === "satellite" ? <>Powered by <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> · {ESRI_IMAGERY_ATTRIBUTION}</> : <a href="https://www.kartverket.no/" target="_blank" rel="noopener noreferrer">© Kartverket</a>}
        {(references.picture || references.parcels) && <ReferenceCredit r={references}
          osm={!references.live && mapMode === "local"}
          topo={!references.live && (references.topographic || mapMode === "topo" || mapMode === "topograatone" || (overviewLoaded && mapMode === "local"))}/>}{sheltersVisible && shelterSnapshot && <> · {shelterSnapshot.source === "synthetic-test" ? t.syntheticReference : <a href="https://www.dsb.no/" target="_blank" rel="noopener noreferrer">DSB / Geonorge ({shelterSnapshot.sourceDate})</a>}</>}
      </span></footer>
      {!EXERCISE && transferChoice && <dialog ref={transferDialog} className="save-dialog transfer-choice" aria-labelledby="transfer-choice-title" {...transferBackdrop}
        onClose={() => { setTransferChoice(null); moreTrigger.current?.focus(); }}>
        <div className="dialog-head"><CloseButton onPress={() => transferDialog.current?.close()}/><HelpHint label={transferChoice === "import" ? t.importItems : t.exportItems} text={transferChoice === "import" ? t.importDisclosure : t.geojsonExportDisclosure}><h2 id="transfer-choice-title">{transferChoice === "import" ? t.importItems : t.exportItems}</h2></HelpHint></div>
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
      </dialog>}
      {visibilityOpen && <dialog ref={visibilityDialog} className="save-dialog map-visibility layers-panel" aria-labelledby="map-visibility-title" {...visibilityBackdrop} onClose={() => { references.supersede(); setShowVisibility(false); setVisibilityOpen(false); visibilityTrigger.current?.focus(); }}>
        <div className="dialog-head">
          <h2 id="map-visibility-title" tabIndex={-1}>{t.layers}</h2>
          {!EXERCISE && <div className="layer-switch">
            <button type="button" aria-expanded={showVisibility} aria-controls="map-show-choices"
              disabled={references.busy} onClick={() => setShowVisibility(!showVisibility)}>
              {showVisibility ? t.layerReturn : t.showOnMapHeading}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={showVisibility ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"}/>
              </svg>
            </button>
          </div>}
          <CloseButton onPress={() => visibilityDialog.current?.close()}/>
        </div>
        <div className="map-visibility-body">
        <div className="map-backgrounds" hidden={showVisibility}>
        {!EXERCISE && <section className="gc-section map-type" aria-labelledby="map-type-title">
          <div className="section-head"><HelpHint label={t.mapTypeHeading} text={SATELLITE ? `${t.mapNetworkDisclosure} ${t.satelliteNetworkDisclosure}` : t.mapNetworkDisclosure}><h3 id="map-type-title">{t.mapTypeHeading}</h3></HelpHint></div>
          <div className="map-type-tiles">
            {([["topo",t.mapTypeTopo],...(SATELLITE?[["satellite",t.mapTypeSatellite]] as const:[]),["topograatone",t.mapTypeGray],["local",t.mapTypeOffline]] as const).map(([mode,label])=>
              <Button key={mode} className="map-type-tile" aria-pressed={!references.live && mapMode===mode} isDisabled={regionChecking||(mode!=="local"&&!online)}
                onPress={()=>{chooseMap(mode);visibilityDialog.current?.close();}}><span className={`layers-thumb layers-thumb-${mode}`} aria-hidden="true"/>{label}</Button>)}
          </div>
          {EXTRA_OFFLINE_REGIONS.length===1
            ? <Button className="download-map" isDisabled={regionChecking||!online||isDownloaded(NORWAY_REGION)} onPress={()=>downloadMap(NORWAY_REGION)}><DownloadIcon/>{isDownloaded(NORWAY_REGION)?t.downloadMapDone:t.downloadMap}</Button>
            : <details className="download-choices"><summary><DownloadIcon/>{t.downloadMap}</summary>
              {EXTRA_OFFLINE_REGIONS.map(region=><Button key={region.id} isDisabled={regionChecking} aria-pressed={isDownloaded(region)} onPress={()=>downloadMap(region)}>
                {region===NORWAY_REGION?t.downloadNorway(packageSize(region.size)):region.name?t.countyOfflineAction(region.name,packageSize(region.size)):t.regionalPilotAction}</Button>)}
            </details>}
          {regionalState!==null&&regionalState!=="ready"&&<p role="status" className="section-lead" data-regional-state={regionalState}>{t.basemap[regionalState]}</p>}
        </section>}
        {personalMap && <ReferencePanel r={references} language={language} online={online} close={() => visibilityDialog.current?.close()}/>}
        </div>
        <section id="map-show-choices" className="gc-section map-show" hidden={!EXERCISE && !showVisibility} aria-labelledby="map-show-title">
        <div className="section-head"><h3 id="map-show-title" className="map-show-heading">{t.showOnMapHeading}</h3></div>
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
          {!EXERCISE && exerciseAvailable && <label><input type="checkbox" checked={showExercise} onChange={e=>setShowExercise(e.target.checked)}/><KindIcon kind="area"/>{t.exerciseGeometryLayer}</label>}
          <div className="layer-row"><label><input type="checkbox" disabled={!shelterSnapshot} checked={sheltersVisible && !!shelterSnapshot} onChange={e => setSheltersVisible(e.target.checked)}/>{t.publicShelters}</label>
            <HelpHint label={t.publicShelters} text={`${t.shelterMeaning} ${shelterSnapshot ? (shelterSnapshot.source === "synthetic-test" ? t.syntheticReference : t.shelterSnapshot(shelterSnapshot.sourceDate, shelterSnapshot.rows.length)) : t.shelterUnavailable}`}/></div>
          {sheltersVisible&&shelterSnapshot?.source==="dsb-public-shelters-geonorge"&&<><ShelterSearch rows={shelterSnapshot.rows} language={language} onSelect={showShelter}/>
            <a href="https://www.dsb.no/sikkerhverdag/egenberedskap/verdt-a-vite-om-tilfluktsrom/" target="_blank" rel="noopener noreferrer">{t.shelterOfficial}</a></>}
        </fieldset>
        </section>
        </div>
        {(hiddenKinds.length>0||hiddenIds.length>0)&&<div className="row-buttons visibility-actions"><Button onPress={() => {setHiddenKinds([]);setHiddenIds([]);setRevealedItems([]);}}>{t.showAllMapItems}</Button></div>}
      </dialog>}
      {!EXERCISE && sourcesOpen && <dialog ref={sourcesDialog} className="save-dialog source-directory" aria-labelledby="official-source-title"
        onCancel={e=>{if(sourceRecordLock.current)e.preventDefault();else sourceReturnToSettings.current=false;}}
        onPointerDown={e=>{const b=e.currentTarget.getBoundingClientRect();sourceBackdropDown.current=e.target===e.currentTarget&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom);}}
        onClick={e=>{const b=e.currentTarget.getBoundingClientRect();const outside=e.target===e.currentTarget&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom);if(sourceBackdropDown.current&&outside&&!sourceRecordLock.current){sourceReturnToSettings.current=false;e.currentTarget.close();}sourceBackdropDown.current=false;}}
        onClose={()=>{setSourcesOpen(false);if(sourceOrigin.current==="overview"){sourceReturnToSettings.current=false;overviewSourcesTrigger.current?.focus();return;}setSettingsOpen(sourceReturnToSettings.current);if(!sourceReturnToSettings.current)settingsTrigger.current?.focus();sourceReturnToSettings.current=false;}}>
        <div className="dialog-head"><CloseButton isDisabled={sourceRecordBusy} onPress={() => { if (!sourceRecordLock.current){sourceReturnToSettings.current=true;sourcesDialog.current?.close();} }}/><HelpHint label={t.officialSources} text={t.sourcesNotFetched}>
          <h2 id="official-source-title" tabIndex={-1}>{t.officialSources}</h2>
        </HelpHint></div>
        <SourceDirectory busy={sourceRecordBusy} onRecord={recordSourceNote}
          notesFrom={href => items.filter(i => i.kind === "note" && i.note.includes(`\n${href}\n`)).length}
          onShowInList={() => { if (sourceRecordLock.current) return; sourceReturnToSettings.current = false; sourcesDialog.current?.close(); setView("list"); }}/>
      </dialog>}
      {shapeCoordinates && <CoordinateDialog geometry={shapeCoordinates==="create"?undefined:shapeCoordinates.geometry!} onClose={()=>setShapeCoordinates(null)} onCommit={async geometry=>{
        if(shapeCoordinates==="create"){
          if(geometry.type!=="LineString"&&geometry.type!=="Polygon")throw new Error("unsupported shape");
          queueCompletedDrawing(geometry.type==="LineString"?"line":"area",geometry);
        }else{
          const next=await replacePersonalGeometry(db,shapeCoordinates.id,shapeCoordinates.geometry!,geometry,SCOPE);
          setItems(xs=>xs.map(x=>x.id===next.id?next:x));
        }
      }}/>}
      {coordinateTarget && <PointCoordinatesDialog initial={coordinateTarget.kind === "edit" ? coordinateTarget.point : undefined}
        onClose={() => setCoordinateTarget(null)} onCommit={async point => {
          if (coordinateTarget.kind === "new") {
            queueCompletedDrawing("point", { type: "Point", coordinates: point });
          } else {
            const next = await movePersonalPoint(db, coordinateTarget.id, coordinateTarget.point, point, SCOPE);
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
      {!EXERCISE && templatesOpen && <TemplatesDialog db={db} items={items} start={templatesOpen} onClose={() => {
        setTemplatesOpen(null);
        requestAnimationFrame(() => { const opener = document.querySelector<HTMLElement>(".templates-trigger"); if (opener) opener.focus(); else focusRowOrHeading("plan", null); });
      }} onApplied={reload} onApplySuggestion={addTemplate}/>}
      {copyOpen && GROUP && <CopyToPersonalDialog groupId={GROUP.id} groupName={GROUP.name} items={items} initial={copyOpen} onClose={() => setCopyOpen(null)}/>}
      {shareOpen && account.session && <ShareDialog accountId={account.session.id} groups={shareGroups} items={shareable(items)} initial={shareOpen}
        onClose={() => setShareOpen(null)}/>}
      {!EXERCISE && archiveOpen && <ArchiveDialog db={db} onClose={() => setArchiveOpen(false)} onRestored={async () => { await reload(); const style = (await db.meta.get("lastStyle"))?.value as Style | undefined; setLastStyle(style ?? DEFAULT_STYLE); setWorkspaceName(await readWorkspaceName(db)); }} />}
      <ModalOverlay className="gc-modal-overlay" isOpen={!!discardPrompt} isDismissable={false} isKeyboardDismissDisabled>
        <Modal className="gc-modal"><Dialog role="alertdialog" aria-labelledby="discard-title" aria-describedby="discard-detail" className="gc-dialog">
          <h2 id="discard-title">{t.discardQuestion}</h2>
          <p id="discard-detail">{t.discardDetail}</p>
          <div className="gc-cluster">
            <Button autoFocus className="primary" onPress={() => setDiscardPrompt(null)}>{t.keepEditing}</Button>
            <Button className="danger" onPress={() => {
              const prompt = discardPrompt, id = selectedRef.current;
              editorDirty.current = false; setDiscardPrompt(null);
              prompt?.action();
              if (id) void discardDraft(db, draftKey(WS, id)).then(refreshDrafts, () => {});
            }}>{t.discardChanges}</Button>
          </div>
        </Dialog></Modal>
      </ModalOverlay>
      <Announcer/>
    </div></I18nProvider>
  );
}
