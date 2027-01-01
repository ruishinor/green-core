import proj4 from "proj4";
import type { Language } from "../i18n.ts";
import type { AreaKind, Failure, Point } from "./area.ts";
import { isArchive } from "./archive.ts";

export const wording = (language: Language) => (nb: string, en: string) => language === "nb" ? nb : en;
export function layerName(kind: AreaKind, language: Language) {
  const say = wording(language);
  return ({
    parcels: say("Eiendommer og adresser", "Parcels and addresses"),
    orthophoto: say("Flyfoto fra fil", "Aerial from file"),
    "wayback-2026": say("Bildekart · utgave 2026", "Imagery · 2026 edition"),
    "wayback-2020": say("Bildekart · utgave 2020", "Imagery · 2020 edition"),
    "wayback-2018": say("Bildekart · utgave 2018", "Imagery · 2018 edition"),
    "wayback-2014": say("Bildekart · utgave 2014", "Imagery · 2014 edition"),
    "trd-2026": say("Flyfoto Trondheim 2026", "Trondheim aerial 2026"),
    "trd-1999": say("Flyfoto Trondheim 1999", "Trondheim aerial 1999"),
    "trd-1973": say("Flyfoto Trondheim 1973", "Trondheim aerial 1973"),
    "bergen-2022": say("Flyfoto Bergen 2022", "Bergen aerial 2022"),
    "bergen-1951": say("Flyfoto Bergen 1951", "Bergen aerial 1951"),
    "oslo-latest": say("Flyfoto Oslo · nyeste mosaikk", "Oslo aerial · latest mosaic"),
    "oslo-1937": say("Flyfoto Oslo 1937", "Oslo aerial 1937"),
    "lyr-recent": say("Flyfoto · Polarinstituttet 2024", "Polar Institute aerial 2024"),
    "lyr-archive": say("Flyfoto · Polarinstituttet 2008–12", "Polar Institute aerial 2008–12"),
    "lillestrom-hans": say("Drone · Hans i Lillestrøm 2023", "Drone · Hans in Lillestrøm 2023"),
    "oygarden-2026": say("Flyfoto Øygarden 2026", "Øygarden aerial 2026"),
    "oygarden-2023": say("Flyfoto Øygarden 2023", "Øygarden aerial 2023"),
    "oygarden-1962": say("Flyfoto Øygarden 1962", "Øygarden aerial 1962"),
    "bodo-june": say("Drone · Bodø juni 2025", "Drone · Bodø June 2025"),
    "bodo-may": say("Drone · Bodø mai 2025", "Drone · Bodø May 2025"),
    "sarpsborg-2017": say("Flyfoto Sarpsborg 2017", "Sarpsborg aerial 2017"),
    "olderdalen-2025": say("Flyfoto Olderdalen aug. 2025", "Olderdalen aerial Aug 2025"),
    "sentinel-2018": say("Landskap · Sentinel-2 2018", "Landscape · Sentinel-2 2018"),
    "sentinel-2025": say("Landskap · Sentinel-2 2025", "Landscape · Sentinel-2 2025"),
    "jan-mayen-2019": say("Jan Mayen · satellitt 2019", "Jan Mayen · satellite 2019"),
    n5: say("Økonomisk kart · første utgave", "Economic map · first edition"),
    m711: say("Historisk kart · 1:50 000", "Historical map · 1:50,000"),
  } satisfies Record<AreaKind, string>)[kind];
}
export function failureMessage(reason: Failure, language: Language) {
  const say = wording(language);
  return {
    empty: say("Ingen dekning her. Velg en annen kilde eller flytt kartet.", "No coverage here. Choose another source or move the map."),
    detail: say("Kunne ikke hente nærbildet. Slå av Nærbilde og prøv igjen.", "Close-up unavailable. Turn off Close-up and try again."),
    outside: say("Flytt kartet til et område med dekning.", "Move the map to a covered area."),
    invalid: say("Kunne ikke lese kartdata. Prøv igjen senere.", "Could not read the map data. Try again later."),
    dense: say("For mange treff her. Flytt midten litt og prøv igjen.", "Too many results. Move the centre slightly and try again."),
    capacity: say("Ikke nok plass. Frigjør plass og prøv igjen.", "Not enough storage. Free up space and try again."),
    read: say("Kunne ikke lese det lagrede kartet. Prøv igjen.", "Could not read the saved map. Try again."),
    write: say("Kunne ikke lagre kartet på enheten. Prøv igjen.", "Could not save the map on this device. Try again."),
    delete: say("Kunne ikke slette utsnittet. Prøv igjen.", "Could not delete the area. Try again."),
    fileTimeout: say("Det tok for lang tid å lese filen. Velg den på nytt.", "Reading the file took too long. Select it again."),
    large: say("Utsnittet er for stort. Prøv et annet sted.", "Area too large. Try a different location."),
    network: say("Kilden svarte ikke eller mangler data her. Prøv igjen eller velg en annen kilde.", "The source is unavailable or has no data here. Retry or choose another source."),
    corrupt: say("Utsnittet mangler eller er skadet. Velg filen eller last ned på nytt.", "The area is missing or damaged. Select the file or download the area again."),
    cancelled: say("Avbrutt.", "Cancelled."),
    file: say("Ugyldig eller skadet kartfil. Velg en hel .gcparcel- eller .gcimage-fil.", "Invalid or damaged map file. Choose a complete .gcparcel or .gcimage file."),
    unsupported: say("Nettleseren kan ikke pakke ut filen. Prøv en nyere nettleser.", "This browser cannot unpack the file. Try a newer browser."),
  }[reason];
}
export function dateText(day: string, language: Language) {
  if (/^\d{4}-\d\d$/.test(day)) return new Intl.DateTimeFormat(language, {
    year: "numeric", month: "short", timeZone: "UTC",
  }).format(new Date(day + "-01T00:00:00Z"));
  return day.length === 10 && language === "nb" ? day.split("-").reverse().join(".") : day;
}
export function areaDates(kind: AreaKind, dates: string[], language: Language, partialDates = false) {
  const period = kind === "bodo-may" || kind === "oygarden-2023" || kind.startsWith("sentinel-");
  const labels = dates.map(day => dateText(day, language));
  if (partialDates && isArchive(kind)) labels.push(wording(language)("ukjent dato", "date unknown"));
  return labels.join(period ? " – " : " / ");
}
// Sort by the first recorded date of a scene, series or sheet. Leave
// unknowns last. Publication order can reverse actual capture order.
export function byImageDate(a:{dates:string[]},b:{dates:string[]}) {
  const first = a.dates[0], second = b.dates[0];
  if (!first || !second) return Number(!first)-Number(!second);
  return first < second ? -1 : first > second ? 1 : 0;
}

export function imageLabel(kind: AreaKind, dates: string[] | undefined, language: Language, medium?: string, partialDates = false) {
  const say = wording(language);
  const title = kind === "n5" ? "N5" : kind === "m711" ? "M711" :
    medium === "satellite" ? say("Satellitt", "Satellite") :
    !isArchive(kind) || medium === "aerial" ? say("Flyfoto", "Aerial") : say("Bilde", "Image");
  if (dates && !dates.length) return title + " · " + say("ukjent dato", "date unknown");
  if (dates?.length && kind.startsWith("sentinel-")) return title + say(" · sommer ", " · summer ") + dates[0].slice(0,4);
  if (dates && dates.length > 1 && (kind === "lillestrom-hans" || kind === "bodo-may" || kind === "oygarden-2023"))
    return title + " · " + dateText(dates[0].slice(0,7), language);
  return title + " · " + (dates ? areaDates(kind, dates, language, partialDates) : "…");
}

export function aerialViewer(center: Point, projectId?: number) {
  const [x,y] = proj4("EPSG:4326", "+proj=utm +zone=33 +ellps=GRS80 +units=m +no_defs +type=crs", center).map(Math.round);
  const viewer = `https://www.norgeibilder.no/?wkid=25833&xmin=${x-384}&ymin=${y-384}&xmax=${x+384}&ymax=${y+384}`;
  return projectId && Number.isSafeInteger(projectId) && projectId > 0 ? viewer + "&id=" + projectId : viewer;
}
