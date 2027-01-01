// Route planning (owner request, 4 December 2026): driving, cycling and walking
// routes from the FOSSGIS OSRM servers (OpenStreetMap data, the router that
// openstreetmap.org uses), and public transport from Entur's open Journey Planner
// (NLOD). Both are called from the browser only when the person asks for a route.
import { nb, en, type Language } from "./i18n.ts";

export type TravelMode = "car" | "transit" | "foot" | "bike";
export const TRAVEL_MODES: readonly TravelMode[] = ["car", "transit", "foot", "bike"];
export type RoutePoint = { lon: number; lat: number; label: string };
export type RouteStep = { text: string; distance: number };
export type RouteLeg = { distance: number; duration: number; steps: RouteStep[] };
export type TransitLeg = {
  mode: string; line: string | null; from: string; to: string;
  start: string; end: string; duration: number; distance: number;
};
export type RouteOption = {
  mode: TravelMode; distance: number; duration: number; summary: string;
  geometry: [number, number][];
  legs: RouteLeg[];
  transit?: { start: string; end: string; walkDistance: number; legs: TransitLeg[]; paths: { mode: string; geometry: [number, number][] }[] };
};
export type When = { kind: "now" } | { kind: "depart" | "arrive"; at: string };

/** Google Maps allows up to ten places on one route: a start and nine stops. */
export const MAX_ROUTE_POINTS = 10;
export const OSRM_ORIGIN = "https://routing.openstreetmap.de";
export const ENTUR_URL = "https://api.entur.io/journey-planner/v3/graphql";
export const ENTUR_CLIENT = "coreawareness-web";
const OSRM_PROFILE: Record<Exclude<TravelMode, "transit">, string> = { car: "routed-car", bike: "routed-bike", foot: "routed-foot" };

export function validPoint(p: RoutePoint | null | undefined): p is RoutePoint {
  return !!p && Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lat) <= 85.05 && Math.abs(p.lon) <= 180;
}

export function osrmUrl(mode: Exclude<TravelMode, "transit">, points: RoutePoint[]): string {
  if (points.length < 2 || points.length > MAX_ROUTE_POINTS || !points.every(validPoint)) throw Error("Invalid route points");
  const coords = points.map(p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
  // Alternatives exist only for a route between two places, as in Google Maps.
  const alternatives = points.length === 2 ? "3" : "false";
  return `${OSRM_ORIGIN}/${OSRM_PROFILE[mode]}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&alternatives=${alternatives}`;
}

type OsrmManeuver = { type?: string; modifier?: string; exit?: number };
type OsrmStep = { name?: string; ref?: string; distance?: number; maneuver?: OsrmManeuver; rotary_name?: string; destinations?: string };
type OsrmRoute = { distance?: number; duration?: number; geometry?: { type?: string; coordinates?: unknown }; legs?: { distance?: number; duration?: number; summary?: string; steps?: OsrmStep[] }[] };

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
function coords(value: unknown): [number, number][] {
  if (!Array.isArray(value)) return [];
  return value.filter((c): c is [number, number] => Array.isArray(c) && finite(c[0]) && finite(c[1])).map(c => [c[0], c[1]]);
}

export function parseOsrm(mode: Exclude<TravelMode, "transit">, data: unknown, lang: Language): RouteOption[] {
  const d = data as { code?: string; routes?: OsrmRoute[] };
  if (!d || d.code !== "Ok" || !Array.isArray(d.routes)) return [];
  return d.routes.flatMap(route => {
    if (!finite(route.distance) || !finite(route.duration) || !Array.isArray(route.legs)) return [];
    const geometry = coords(route.geometry?.coordinates);
    if (geometry.length < 2) return [];
    const legs: RouteLeg[] = route.legs.map((leg, i) => ({
      distance: finite(leg.distance) ? leg.distance : 0,
      duration: finite(leg.duration) ? leg.duration : 0,
      steps: (leg.steps ?? []).map(step => ({ text: instruction(step, lang, i === route.legs!.length - 1), distance: finite(step.distance) ? step.distance : 0 })).filter(s => s.text),
    }));
    const summary = route.legs.map(leg => leg.summary ?? "").filter(Boolean).join(", ").split(", ").filter((x, i, xs) => x && xs.indexOf(x) === i).slice(0, 2).join(lang === "nb" ? " og " : " and ");
    return [{ mode, distance: route.distance, duration: route.duration, summary, geometry, legs }];
  });
}

const MOD_NB: Record<string, string> = { "uturn": "Ta en U-sving", "sharp right": "Ta skarpt til høyre", "right": "Ta til høyre", "slight right": "Hold til høyre", "straight": "Fortsett rett frem", "slight left": "Hold til venstre", "left": "Ta til venstre", "sharp left": "Ta skarpt til venstre" };
const MOD_EN: Record<string, string> = { "uturn": "Make a U-turn", "sharp right": "Turn sharp right", "right": "Turn right", "slight right": "Keep right", "straight": "Continue straight", "slight left": "Keep left", "left": "Turn left", "sharp left": "Turn sharp left" };

/** A short turn instruction in the person's language, from an OSRM step. */
export function instruction(step: OsrmStep, lang: Language, lastLeg = true): string {
  const nb = lang === "nb";
  const m = step.maneuver ?? {};
  const road = [step.name, step.ref].filter(Boolean)[0] ?? "";
  const onto = road ? (nb ? ` inn på ${road}` : ` onto ${road}`) : "";
  const turn = (nb ? MOD_NB : MOD_EN)[m.modifier ?? "straight"] ?? (nb ? "Fortsett" : "Continue");
  switch (m.type) {
    case "depart": return road ? (nb ? `Start på ${road}` : `Head out on ${road}`) : (nb ? "Start" : "Head out");
    case "arrive": return lastLeg ? (nb ? "Du er fremme" : "You have arrived") : (nb ? "Du er ved stoppet" : "You have reached the stop");
    case "roundabout": case "rotary": case "exit roundabout": case "exit rotary":
      if (m.type.startsWith("exit")) return "";
      return m.exit ? (nb ? `Ta ${m.exit}. avkjøring i rundkjøringen${onto}` : `At the roundabout, take exit ${m.exit}${onto}`) : (nb ? `Kjør inn i rundkjøringen${onto}` : `Enter the roundabout${onto}`);
    case "roundabout turn": return `${turn}${onto}`;
    case "merge": return nb ? `Flett inn${onto}` : `Merge${onto}`;
    case "on ramp": return nb ? `Ta påkjøringen${onto}` : `Take the ramp${onto}`;
    case "off ramp": return nb ? `Ta avkjøringen${onto}` : `Take the exit${onto}`;
    case "fork": return `${(nb ? MOD_NB : MOD_EN)[m.modifier ?? ""] && m.modifier?.includes("left") ? (nb ? "Hold til venstre" : "Keep left") : (nb ? "Hold til høyre" : "Keep right")}${nb ? " i delet" : " at the fork"}${onto}`;
    case "new name": return road ? (nb ? `Fortsett på ${road}` : `Continue onto ${road}`) : "";
    case "continue": return m.modifier === "straight" || !m.modifier ? (road ? (nb ? `Fortsett på ${road}` : `Continue on ${road}`) : "") : `${turn}${onto}`;
    case "notification": case "use lane": return "";
    default: return `${turn}${onto}`;
  }
}

export function enturRequest(from: RoutePoint, to: RoutePoint, when: When): { query: string; variables: Record<string, unknown> } {
  if (!validPoint(from) || !validPoint(to)) throw Error("Invalid route points");
  return {
    query: `query($from:Location!,$to:Location!,$dateTime:DateTime,$arriveBy:Boolean){trip(from:$from,to:$to,dateTime:$dateTime,arriveBy:$arriveBy,numTripPatterns:5){tripPatterns{expectedStartTime expectedEndTime duration walkDistance distance legs{mode distance duration expectedStartTime expectedEndTime fromPlace{name} toPlace{name} line{publicCode name} pointsOnLink{points}}}}}`,
    variables: {
      from: { coordinates: { latitude: from.lat, longitude: from.lon }, name: from.label.slice(0, 100) },
      to: { coordinates: { latitude: to.lat, longitude: to.lon }, name: to.label.slice(0, 100) },
      dateTime: when.kind === "now" || Number.isNaN(new Date(when.at).getTime()) ? null : new Date(when.at).toISOString(), arriveBy: when.kind === "arrive",
    },
  };
}

/** Decode a Google encoded polyline (precision 5) to [lon, lat] pairs. */
export function decodePolyline(text: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0, lat = 0, lon = 0;
  const next = () => {
    let result = 0, shift = 0, b: number;
    do { if (i >= text.length) throw Error("Truncated polyline"); b = text.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  try { while (i < text.length) { lat += next(); lon += next(); out.push([lon / 1e5, lat / 1e5]); } } catch { return []; }
  return out;
}

type EnturLeg = { mode?: string; distance?: number; duration?: number; expectedStartTime?: string; expectedEndTime?: string; fromPlace?: { name?: string }; toPlace?: { name?: string }; line?: { publicCode?: string; name?: string } | null; pointsOnLink?: { points?: string } | null };
type EnturPattern = { expectedStartTime?: string; expectedEndTime?: string; duration?: number; walkDistance?: number; distance?: number; legs?: EnturLeg[] };

export function parseEntur(data: unknown): RouteOption[] {
  const patterns = (data as { data?: { trip?: { tripPatterns?: EnturPattern[] } } })?.data?.trip?.tripPatterns;
  if (!Array.isArray(patterns)) return [];
  return patterns.flatMap(p => {
    if (!finite(p.duration) || !p.expectedStartTime || !p.expectedEndTime || !Array.isArray(p.legs)) return [];
    const paths = p.legs.map(leg => ({ mode: leg.mode ?? "foot", geometry: leg.pointsOnLink?.points ? decodePolyline(leg.pointsOnLink.points) : [] }));
    const geometry = paths.flatMap(path => path.geometry);
    if (geometry.length < 2) return [];
    const legs: TransitLeg[] = p.legs.map(leg => ({
      mode: leg.mode ?? "foot", line: leg.line?.publicCode || leg.line?.name || null,
      from: leg.fromPlace?.name ?? "", to: leg.toPlace?.name ?? "",
      start: leg.expectedStartTime ?? "", end: leg.expectedEndTime ?? "",
      duration: finite(leg.duration) ? leg.duration : 0, distance: finite(leg.distance) ? leg.distance : 0,
    }));
    return [{
      mode: "transit" as const, distance: finite(p.distance) ? p.distance : 0, duration: p.duration,
      summary: legs.filter(l => l.mode !== "foot").map(l => l.line ?? l.mode).join(" › "),
      geometry, legs: [],
      transit: { start: p.expectedStartTime, end: p.expectedEndTime, walkDistance: finite(p.walkDistance) ? p.walkDistance : 0, legs, paths },
    }];
  });
}

// The public OSRM server asks for at most one request a second.
let lastRouteRequest = 0;
export function routeWait(now = Date.now()): number { return Math.max(0, lastRouteRequest + 1000 - now); }
export function resetRouteClock() { lastRouteRequest = 0; }

export async function fetchRoutes(mode: TravelMode, points: RoutePoint[], when: When, lang: Language, signal: AbortSignal): Promise<RouteOption[]> {
  const wait = routeWait();
  if (wait) await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, wait);
    signal.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
  });
  lastRouteRequest = Date.now();
  if (mode === "transit") {
    if (points.length !== 2) throw Error("Transit takes two places");
    const response = await fetch(ENTUR_URL, { method: "POST", signal, credentials: "omit", referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json", "ET-Client-Name": ENTUR_CLIENT }, body: JSON.stringify(enturRequest(points[0]!, points[1]!, when)) });
    if (!response.ok) throw Error(`Journey planner ${response.status}`);
    return parseEntur(await response.json());
  }
  const response = await fetch(osrmUrl(mode, points), { signal, credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw Error(`Router ${response.status}`);
  return parseOsrm(mode, await response.json(), lang);
}

export function formatDuration(seconds: number, lang: Language): string {
  const total = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(total / 60), m = total % 60;
  if (lang === "nb") return h ? `${h} t${m ? ` ${m} min` : ""}` : `${m} min`;
  return h ? `${h} hr${m ? ` ${m} min` : ""}` : `${m} min`;
}
export function formatDistance(meters: number, lang: Language): string {
  const locale = lang === "nb" ? "nb-NO" : "en-GB";
  if (meters < 950) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toLocaleString(locale, { minimumFractionDigits: meters < 9500 ? 1 : 0, maximumFractionDigits: meters < 9500 ? 1 : 0 })} km`;
}
export function clockTime(iso: string, lang: Language): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(lang === "nb" ? "nb-NO" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" });
}

// Older briefs labelled points longitude first. An unlabelled pair always
// follows the map's latitude-first convention, regardless of the current view.
const legacyPoints = ["Punkt (lengdegrad, breddegrad; WGS84):", "Point (longitude, latitude; WGS84):"];
const briefPoints = [nb.pointPosition.trim(), en.pointPosition.trim(), ...legacyPoints];

/** Keep coordinate input, including an unfinished or invalid pair, out of address suggestions. */
export function isCoordinateQuery(text: string): boolean {
  const value = text.trim();
  return briefPoints.some(label => value.startsWith(label)) || /^\[\s*[-+\d.]/.test(value)
    || (/^[+-]?\d[\d.,;\s+eE-]*$/.test(value) && /[.,;\s]/.test(value));
}

export function parseTypedCoordinates(text: string): [number, number] | null {
  const input = text.trim();
  const label = briefPoints.find(prefix => input.startsWith(prefix));
  const pair = label ? input.slice(label.length).trim() : input;
  // A bracketed GeoJSON pair is explicitly [longitude, latitude].
  const bracketed = !label && pair.startsWith("[");
  const match = bracketed
    ? /^\[\s*(-?\d{1,3}(?:\.\d+)?(?:e[+-]?\d+)?)\s*,\s*(-?\d{1,2}(?:\.\d+)?(?:e[+-]?\d+)?)\s*\]$/i.exec(pair)
    : /^(-?\d{1,3}(?:[.,]\d+)?(?:e[+-]?\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?(?:e[+-]?\d+)?)$/i.exec(pair);
  if (!match) return null;
  const first = Number(match[1]!.replace(",", ".")), second = Number(match[2]!.replace(",", "."));
  const [lon,lat] = bracketed || (label && legacyPoints.includes(label)) ? [first,second] : [second,first];
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85.05 || Math.abs(lon) > 180) return null;
  return [lon, lat];
}
