import type { Item, Geometry } from "@gc/domain";
import { t, getLanguage } from "./i18n.ts";
import { buildBriefDiagram } from "./brief-diagram.ts";
import { linkTarget } from "./task-links.ts";
import {prerequisiteTarget,pendingPrerequisites} from "./task-planning.ts";

// Plain text only, no external transmission. Indent user text so it does not
// masquerade as a generated record heading. Retain Norwegian characters.
const indented = (s: string) => s.replace(/\r\n?/g, "\n").split("\n").map(line => "  " + line).join("\n");
function positionSummary(g: Geometry | null): string {
  if (!g) return t.noPosition;
  if (g.type === "Point") return t.pointPosition + g.coordinates.slice(0, 2).join(", ");
  const coordinates = g.type === "LineString" ? g.coordinates : g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [lon, lat] of coordinates) {
    west = Math.min(west, lon); east = Math.max(east, lon);
    south = Math.min(south, lat); north = Math.max(north, lat);
  }
  return t.boundsPosition + [west, south, east, north].join(", ");
}
export function toBriefText(items: Item[], exportedAt: string): string {
  const live = items.filter(item => !item.deleted);
  const header = [
    t.briefHeading,
    t.exportedAt + exportedAt,
    t.briefUnverified,
    t.briefExclusions,
    t.briefPrivacy,
    t.briefCounts(live.length, live.filter(i => i.kind === "task" && (i.workStatus === "open" || i.workStatus === "in_progress")).length),
  ];
  const entries = live.map((item, index) => {
    const linked = linkTarget(item, live);
    return [
    "",
    (index + 1) + ". " + t.kindName(item.kind),
    t.title+":",
    indented(item.title || t.untitled(item.kind)),
    t.sourceType+": " + t.sources[item.sourceType],
    t.verification+": " + t.verifications[item.verification],
    ...(item.kind === "task" ? [t.workStatus+": " + t.workStatuses[item.workStatus],
      t.priority+": "+(item.priority?t.priorities[item.priority]:t.notRecorded),t.deadline+" (UTC): "+(item.dueAt??t.notRecorded),
      ...((item.prerequisiteTaskIds??[]).map(id=>{const target=prerequisiteTarget(item,id,live);return t.prerequisite+":\n"+indented(target?(target.title||t.untitled("task"))+" · "+t.workStatuses[target.workStatus]:t.prerequisiteUnavailable);})),
      ...(pendingPrerequisites(item,live).length?[t.pendingPrerequisites(pendingPrerequisites(item,live).length)]:[])] : []),
    ...(item.kind === "task" && item.relatedItemId ? [t.relatedObject + ":", indented(linked ? linked.title || t.untitled(linked.kind) : t.linkUnavailable)] : []),
    t.observedAt+": " + (item.observedAt ?? t.notRecorded),
    t.validUntil+": " + (item.validUntil ?? t.notRecorded),
    t.updatedAt+": " + item.updatedAt,
    positionSummary(item.geometry),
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

export function toBriefHtml(items: Item[], exportedAt: string): string {
  const content = escapeHtml(toBriefText(items, exportedAt));
  const heading = escapeHtml(t.briefHeading);
  const hint = escapeHtml(t.briefPrintHint);
  const diagram = buildBriefDiagram(items);
  const map = "svg" in diagram
    ? `<figure><figcaption>${escapeHtml(t.briefDiagramTitle)} — ${escapeHtml(t.briefDiagramNotice)}</figcaption>${diagram.svg}<p>${escapeHtml(t.boundsPosition)}${diagram.bounds.join(", ")}</p></figure>`
    : `<p>${escapeHtml(diagram.reason === "empty" ? t.briefDiagramEmpty : t.briefDiagramUnsupported)}</p>`;
  return `<!doctype html>
<html lang="${getLanguage()}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${heading}</title>
<style>
body { font: 16px/1.5 system-ui, sans-serif; color: #171717; background: #fff; margin: 2rem auto; padding: 0 1rem; max-width: 75ch; }
pre { font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
figure { margin: 1rem 0; break-inside: avoid; }
.brief-diagram { display: block; width: 100%; height: auto; }
@page { margin: 16mm; }
@media print { body { font-size: 11pt; margin: 0; padding: 0; max-width: none; } .print-hint { display: none; } }
</style>
</head>
<body><main><p class="print-hint">${hint}</p>${map}<pre>${content}</pre></main></body>
</html>`;
}
