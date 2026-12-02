import type { Item, Geometry } from "@gc/domain";
import { t } from "./i18n.ts";
import { linkTarget } from "./task-links.ts";
import {prerequisiteTarget,pendingPrerequisites} from "./task-planning.ts";

// Plain text only, no external transmission. Indent user text so it does not
// masquerade as a generated record heading. Retain Norwegian characters.
const indented = (s: string) => s.replace(/\r\n?/g, "\n").split("\n").map(line => "  " + line).join("\n");
function positionSummary(g: Geometry | null): string {
  if (!g) return "Ingen posisjon registrert";
  if (g.type === "Point") return "Punkt (lengdegrad, breddegrad; WGS84): " + g.coordinates.slice(0, 2).join(", ");
  const coordinates = g.type === "LineString" ? g.coordinates : g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [lon, lat] of coordinates) {
    west = Math.min(west, lon); east = Math.max(east, lon);
    south = Math.min(south, lat); north = Math.max(north, lat);
  }
  return "Omtrentlig avgrensning (vest, sør, øst, nord; WGS84): " + [west, south, east, north].join(", ");
}
export function toBriefText(items: Item[], exportedAt: string): string {
  const live = items.filter(item => !item.deleted);
  const header = [
    "Green Core – lokal oversikt",
    "Eksportert (UTC): " + exportedAt,
    "Dette er lagret, brukerregistrert informasjon, ikke en uavhengig bekreftet situasjonsrapport.",
    "Inneholder ikke utkast, slettede objekter, kartfliser eller eksterne varsler. Bruk GeoJSON for full geometri.",
    "Privat, ukryptert tekstfil. Kontroller før deling.",
    t.briefCounts(live.length, live.filter(i => i.kind === "task" && (i.workStatus === "open" || i.workStatus === "in_progress")).length),
  ];
  const entries = live.map((item, index) => {
    const linked = linkTarget(item, live);
    return [
    "",
    (index + 1) + ". " + t.kindName(item.kind),
    "Tittel:",
    indented(item.title || t.untitled(item.kind)),
    "Kildetype: " + t.sources[item.sourceType],
    "Vurdering: " + t.verifications[item.verification],
    ...(item.kind === "task" ? ["Oppgavestatus: " + t.workStatuses[item.workStatus],
      t.priority+": "+(item.priority?t.priorities[item.priority]:t.notRecorded),t.deadline+" (UTC): "+(item.dueAt??t.notRecorded),
      ...((item.prerequisiteTaskIds??[]).map(id=>{const target=prerequisiteTarget(item,id,live);return t.prerequisite+":\n"+indented(target?(target.title||t.untitled("task"))+" · "+t.workStatuses[target.workStatus]:t.prerequisiteUnavailable);})),
      ...(pendingPrerequisites(item,live).length?[t.pendingPrerequisites(pendingPrerequisites(item,live).length)]:[])] : []),
    ...(item.kind === "task" && item.relatedItemId ? [t.relatedObject + ":", indented(linked ? linked.title || t.untitled(linked.kind) : t.linkUnavailable)] : []),
    "Observert: " + (item.observedAt ?? "Ikke registrert"),
    "Gyldig til: " + (item.validUntil ?? "Ikke registrert"),
    "Sist endret: " + item.updatedAt,
    positionSummary(item.geometry),
    ...(item.kind === "line" && item.geometry?.type === "LineString" ? [t.orderedWaypoints + " (WGS84):", t.routeBriefDisclosure, ...item.geometry.coordinates.map((p,i)=>`  ${i+1}. ${p.slice(0,2).join(", ")}`)] : []),
    "Notat:",
    indented(item.note || "Ingen notattekst"),
  ].join("\n"); });
  return [...header, ...entries].join("\n") + "\n";
}
