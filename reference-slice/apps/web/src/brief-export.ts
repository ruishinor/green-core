import { PERSONAL_WORKSPACE_ID, type Item, type Geometry } from "@gc/domain";
import { trustedOfflineRegion } from "./region-catalog.ts";
import { snapshotCoversRecords, validBriefPng, type BriefMapSnapshot } from "./brief-map-contract.ts";
import { t, catalogLabel, getLanguage } from "./i18n.ts";
import { pointReadback } from "./location-readback.ts";
import { buildBriefDiagram } from "./brief-diagram.ts";
import { PERSONAL_SCOPE, type WriteScope } from "./repo.ts";
import {orderedWaypointLines} from "./route-waypoints.ts";
import { linkTarget } from "./task-links.ts";
import {prerequisiteTarget,pendingPrerequisites} from "./task-planning.ts";

// Plain text only, no external transmission. Indent user text so it does not
// masquerade as a generated record heading. Retain Norwegian characters.
const indented = (s: string) => s.replace(/\r\n?/g, "\n").split("\n").map(line => "  " + line).join("\n");
function positionSummary(g: Geometry | null): string {
  if (!g) return t.noPosition;
  if (g.type === "Point") {
    const position = pointReadback(g);
    return position === null ? t.noPosition : t.pointPosition + position;
  }
  const coordinates = g.type === "LineString" ? g.coordinates : g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [lon, lat] of coordinates) {
    west = Math.min(west, lon); east = Math.max(east, lon);
    south = Math.min(south, lat); north = Math.max(north, lat);
  }
  return t.boundsPosition + [west, south, east, north].join(", ");
}
export function toBriefText(items: Item[], exportedAt: string, workspaceName=t.workspacePersonal, scope: WriteScope = PERSONAL_SCOPE): string {
  const live = items.filter(item => !item.deleted);
  const header = [
    t.briefHeading,
    t.workspaceName+": "+workspaceName,
    t.exportedAt + exportedAt,
    t.briefUnverified,
    t.briefExclusions,
    t.briefPrivacy,
    t.briefCounts(live.length, live.filter(i => i.kind === "task" && (i.workStatus === "open" || i.workStatus === "in_progress")).length, live.filter(i => i.kind === "task" && i.workStatus === "in_progress").length),
  ];
  const entries = live.map((item, index) => {
    const linked = linkTarget(item, live);
    return [
    "",
    (index + 1) + ". " + t.kindName(item.kind),
    t.title+":",
    indented(item.title || t.untitled(item.kind)),
    t.sourceType+": " + catalogLabel(t.sources,item.sourceType),
    t.verification+": " + catalogLabel(t.verifications,item.verification),
    // The offline brief has no member directory. Keep the timestamp for every
    // edit, but never use an account ID or a free-text reference as a name.
    ...(scope.actor && item.workspaceId === scope.workspaceId && item.updatedBy === scope.actor
      ? [t.editedBy+": "+t.localEditor] : []),
    ...(item.referenceName?[t.referenceName+": "+item.referenceName]:[]),
    ...(item.kind === "task" ? [t.workStatus+": " + t.workStatuses[item.workStatus],
      t.priority+": "+(item.priority?t.priorities[item.priority]:t.notRecorded),t.deadline+" (UTC): "+(item.dueAt??t.notRecorded),
      ...((item.prerequisiteTaskIds??[]).map(id=>{const target=prerequisiteTarget(item,id,live);return t.prerequisite+":\n"+indented(target?(target.title||t.untitled("task"))+" · "+t.workStatuses[target.workStatus]:t.prerequisiteUnavailable);})),
      ...(pendingPrerequisites(item,live).length?[t.pendingPrerequisites(pendingPrerequisites(item,live).length)]:[])] : []),
    ...(item.kind === "task" && item.relatedItemId ? [t.relatedObject + ":", indented(linked ? linked.title || t.untitled(linked.kind) : t.linkUnavailable)] : []),
    t.observedAt+": " + (item.observedAt ?? t.notRecorded),
    t.validUntil+": " + (item.validUntil ?? t.notRecorded),
    t.updatedAt+": " + item.updatedAt,
    positionSummary(item.geometry),
    ...(item.kind === "line" && item.geometry?.type === "LineString" ? [t.orderedWaypoints + " (WGS84):", t.routeBriefDisclosure, ...orderedWaypointLines(item).map(row=>"  "+row)] : []),
    t.note+":",
    indented(item.note || t.noNote),
  ].join("\n"); });
  return [...header, ...entries].join("\n") + "\n";
}

/** Self-contained printable rendering of the committed text brief.
 * Authored content is always escaped; there are no executable scripts,
 * external assets or network dependencies.
 */
const escapeHtml = (value: string): string => value
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");


function handoverSummary(items: Item[], exportedAt: string): string {
  const rows = items.filter(i => !i.deleted).map((item,index) => ({item,index:index+1}));
  const stamp = Date.parse(exportedAt);
  const review = rows.filter(({item}) => item.verification !== "confirmed" ||
    (item.validUntil !== null && Date.parse(item.validUntil) <= stamp));
  const open = rows.filter(({item}) => item.kind === "task" &&
    (item.workStatus === "open" || item.workStatus === "in_progress"));
  const e = escapeHtml;
  const ref = ({item,index}: typeof rows[number]) => `${index}. ${e(item.title || t.untitled(item.kind))}`;
  const list = (entries: string[]) => entries.length
    ? "<ul>" + entries.slice(0,20).map(line=>"<li>"+line+"</li>").join("") + "</ul>" +
      (entries.length > 20 ? "<p>"+e(t.handoverMore(entries.length - 20))+"</p>" : "")
    : "<p>"+e(t.handoverNone)+"</p>";
  const reviewLines = review.map(row => ref(row) + " — " + e(t.verifications[row.item.verification]) +
    (row.item.validUntil !== null && Date.parse(row.item.validUntil) <= stamp ? " · " + e(t.handoverExpired) : ""));
  const activeLines = open.map((row,index) => {
    if (index >= 20) return ""; // full details remain below
    const pending = pendingPrerequisites(row.item, items).length;
    return ref(row) + " — " + e(t.workStatuses[row.item.workStatus]) +
      (row.item.priority ? " · " + e(t.priority + ": " + t.priorities[row.item.priority]) : "") +
      (row.item.dueAt ? " · " + e(t.deadline + " (UTC): " + row.item.dueAt) : "") +
      (pending ? " · " + e(t.pendingPrerequisites(pending)) : "");
  });
  return "<section><h2>"+e(t.handoverWhat)+"</h2><p>"+e(t.briefCounts(rows.length,open.filter(({item})=>item.workStatus==="open"||item.workStatus==="in_progress").length,open.filter(({item})=>item.workStatus==="in_progress").length))+"</p>"+
    "<h2>"+e(t.handoverReview)+"</h2><p>"+e(t.handoverReviewNotice)+"</p>"+list(reviewLines)+
    "<h2>"+e(t.handoverNext)+"</h2><p>"+e(t.handoverNextNotice)+"</p>"+list(activeLines)+"</section>";
}

export function toBriefHtml(items: Item[], exportedAt: string, snapshot?: BriefMapSnapshot, workspaceName=t.workspacePersonal, scope: WriteScope = PERSONAL_SCOPE): string {
  const content = escapeHtml(toBriefText(items, exportedAt, workspaceName, scope));
  const heading = escapeHtml(t.briefHeading);
  const hint = escapeHtml(t.briefPrintHint);
  const diagram = buildBriefDiagram(items);
  const map = "svg" in diagram
    ? `<figure><figcaption>${escapeHtml(t.briefDiagramTitle)} — ${escapeHtml(t.briefDiagramNotice)}</figcaption>${diagram.svg}<p>${escapeHtml(t.boundsPosition)}${diagram.bounds.join(", ")}</p></figure>`
    : `<p>${escapeHtml(diagram.reason === "empty" ? t.briefDiagramEmpty :
      diagram.reason === "crowded" ? t.briefDiagramCrowded : t.briefDiagramUnsupported)}</p>`;
  const region=snapshot && "image" in snapshot ? trustedOfflineRegion(snapshot.regionId) : undefined;
  const printableMap = snapshot === undefined ? "" : "image" in snapshot && validBriefPng(snapshot.image) && "bounds" in diagram &&
    items.every(i=>i.deleted || i.workspaceId===PERSONAL_WORKSPACE_ID) && region && snapshotCoversRecords(snapshot.bounds, diagram.bounds,region.bounds)
    ? `<figure><figcaption>${escapeHtml(t.briefMapTitle)} — ${escapeHtml(t.briefMapNotice(new Date(region.sourceDate+"T00:00:00Z").toLocaleDateString(getLanguage()==="nb"?"nb-NO":"en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"})))}</figcaption><img class="brief-basemap" alt="${escapeHtml(t.briefMapTitle)}" src="${escapeHtml(snapshot.image)}"><p>${escapeHtml(t.boundsPosition)}${snapshot.bounds.join(", ")}</p><p class="map-credit">${escapeHtml(region.credit)}</p></figure>`
    : `<p>${escapeHtml(t.briefMapUnavailable)}</p>`;
  return `<!doctype html>
<html lang="${getLanguage()}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>${heading} — ${escapeHtml(workspaceName)}</title>
<style>
body { font: 16px/1.5 system-ui, sans-serif; color: #171717; background: #fff; margin: 2rem auto; padding: 0 1rem; max-width: 75ch; }
pre { font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
figure { margin: 1rem 0; break-inside: avoid; }
.brief-diagram, .brief-basemap { display: block; width: 100%; height: auto; }
.map-credit { font-size: 0.9em; overflow-wrap: anywhere; }
@page { margin: 16mm; }
@media print { body { font-size: 11pt; margin: 0; padding: 0; max-width: none; } .print-hint { display: none; } }
</style>
</head>
<body><main><h1>${heading}</h1><p>${escapeHtml(workspaceName)}</p><p>${escapeHtml(t.exportedAt + exportedAt)}</p><p>${escapeHtml(t.briefUnverified)}</p><p>${escapeHtml(t.briefPrivacy)}</p><p class="print-hint">${hint}</p>${handoverSummary(items, exportedAt)}${printableMap}${map}<h2>${escapeHtml(t.handoverDetails)}</h2><pre>${content}</pre></main></body>
</html>`;
}
