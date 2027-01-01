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
    "wayback-2018": say("Bildekart · utgave 2018", "Imagery · 2018 edition"),
    "wayback-2014": say("Bildekart · utgave 2014", "Imagery · 2014 edition"),
    "trd-2026": say("Flyfoto Trondheim 2026", "Trondheim aerial 2026"),
    "trd-1999": say("Flyfoto Trondheim 1999", "Trondheim aerial 1999"),
    "trd-1973": say("Flyfoto Trondheim 1973", "Trondheim aerial 1973"),
    "bergen-2022": say("Flyfoto Bergen 2022", "Bergen aerial 2022"),
    "bergen-1951": say("Flyfoto Bergen 1951", "Bergen aerial 1951"),
    "oslo-latest": say("Flyfoto Oslo · nyeste mosaikk", "Oslo aerial · latest mosaic"),
    "oslo-1937": say("Flyfoto Oslo 1937", "Oslo aerial 1937"),
    "lyr-recent": say("Flyfoto Longyearbyen 2024", "Longyearbyen aerial 2024"),
    "lyr-archive": say("Flyfoto Longyearbyen 2008–12", "Longyearbyen aerial 2008–12"),
    n5: say("Økonomisk kart · første utgave", "Economic map · first edition"),
    m711: say("Historisk kart · 1:50 000", "Historical map · 1:50,000"),
  } satisfies Record<AreaKind, string>)[kind];
}
export function failureMessage(reason: Failure, language: Language) {
  const say = wording(language);
  return {
    empty: say("Ingen dekning her. Velg en annen kilde eller flytt kartet.", "No coverage here. Choose another source or move the map."),
    outside: say("Flytt kartet til et område med dekning.", "Move the map to a covered area."),
    invalid: say("Kunne ikke lese kartdata. Prøv igjen senere.", "Could not read the map data. Try again later."),
    dense: say("For mange treff her. Flytt midten litt og prøv igjen.", "Too many results. Move the centre slightly and try again."),
    capacity: say("Ikke plass eller tilgang til lagring. Frigjør plass og prøv igjen.", "Storage is full or unavailable. Free up space and try again."),
    large: say("Utsnittet er for stort. Prøv et annet sted.", "Area too large. Try a different location."),
    network: say("Kilden svarte ikke eller mangler data her. Prøv igjen eller velg en annen kilde.", "The source is unavailable or has no data here. Retry or choose another source."),
    corrupt: say("Utsnittet mangler eller er skadet. Last det ned på nytt.", "The area is missing or damaged. Download it again."),
    cancelled: say("Avbrutt.", "Cancelled."),
    file: say("Ugyldig eller skadet kartfil. Velg en hel .gcparcel- eller .gcimage-fil.", "Invalid or damaged map file. Choose a complete .gcparcel or .gcimage file."),
    unsupported: say("Nettleseren kan ikke pakke ut filen. Prøv en nyere nettleser.", "This browser cannot unpack the file. Try a newer browser."),
  }[reason];
}
export function dateText(day: string, language: Language) {
  return day.length === 10 && language === "nb" ? day.split("-").reverse().join(".") : day;
}
export function imageLabel(kind: AreaKind, dates: string[] | undefined, language: Language, medium?: string) {
  const say = wording(language);
  const title = kind === "n5" ? "N5" : kind === "m711" ? "M711" :
    medium === "satellite" ? say("Satellitt", "Satellite") :
    !isArchive(kind) || medium === "aerial" ? say("Flyfoto", "Aerial") : say("Bilde", "Image");
  if (dates && !dates.length) return title + " · " + say("ukjent dato", "date unknown");
  return title + " · " + (dates ? dates.map(day => dateText(day, language)).join(" / ") : "…");
}

export function aerialViewer(center: Point, projectId?: number) {
  const [x,y] = proj4("EPSG:4326", "+proj=utm +zone=33 +ellps=GRS80 +units=m +no_defs +type=crs", center).map(Math.round);
  const viewer = `https://www.norgeibilder.no/?wkid=25833&xmin=${x-384}&ymin=${y-384}&xmax=${x+384}&ymax=${y+384}`;
  return projectId && Number.isSafeInteger(projectId) && projectId > 0 ? viewer + "&id=" + projectId : viewer;
}
