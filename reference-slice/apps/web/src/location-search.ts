// Bounded user-entered Kartverket lookup, including debounced suggestions.
// No workspace input, search history, reverse geocoding, tracking or result import.
export type SearchKind = "address" | "place";
export type SearchResult = { title: string; detail: string; lon: number; lat: number; kind: SearchKind };
const LIMIT = 10;
const MAX_RESPONSE = 256 * 1024;
type Obj = Record<string, unknown>;
function obj(v: unknown): Obj | null { return v !== null && typeof v === "object" && !Array.isArray(v) ? v as Obj : null; }
function str(v: unknown) { return typeof v === "string" ? v.trim().slice(0,200) : ""; }
function coord(v: unknown) { return typeof v === "number" && Number.isFinite(v) ? v : NaN; }
export function locationSearchUrl(kind: SearchKind, query: string, suggestion=false, limit=LIMIT): URL {
  if (kind !== "address" && kind !== "place") throw new Error("Invalid search kind");
  const q = query.trim();
  if (q.length < 2 || q.length > 100 || /[\u0000-\u001f\u007f]/.test(q)) throw new Error("Invalid search phrase");
  const url = new URL(kind === "address" ? "https://ws.geonorge.no/adresser/v1/sok" : "https://api.kartverket.no/stedsnavn/v1/navn");
  // Kartverket documents wildcard address searches; keep numeric endings exact.
  const phrase=suggestion&&kind==="address"&&q.length<100&&/\p{L}$/u.test(q)?q+"*":q;
  url.search = new URLSearchParams({ sok:phrase, treffPerSide:String(Math.min(Math.max(1,Math.trunc(limit)),LIMIT)), side:kind==="address"?"0":"1", utkoordsys:"4326" }).toString();
  return url;
}
export function parseLocationResults(kind: SearchKind, data: unknown): { results: SearchResult[]; discarded: number } {
  const envelope = obj(data);
  const rows = envelope?.[kind === "address" ? "adresser" : "navn"];
  if (!Array.isArray(rows) || rows.length > LIMIT) throw new Error("Unexpected search response");
  const results: SearchResult[] = []; let discarded = 0;
  for (const value of rows) {
    const row = obj(value), point = obj(row?.representasjonspunkt);
    const epsg = kind === "address" ? point?.epsg : point?.koordsys;
    const lon = coord(kind === "address" ? point?.lon : point?.["øst"]);
    const lat = coord(kind === "address" ? point?.lat : point?.nord);
    const title = str(kind === "address" ? row?.adressetekst : row?.["skrivemåte"]);
    if (!row || !title || String(epsg).replace(/^EPSG:/i,"") !== "4326" || !Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon)>180 || Math.abs(lat)>85.051129) {
      discarded++; continue;
    }
    const context = kind === "address"
      ? [str(row.postnummer),str(row.poststed),str(row.kommunenavn)]
      : [str(row.navneobjekttype), ...(Array.isArray(row.kommuner) ? row.kommuner.slice(0,5).map(v=>str(obj(v)?.kommunenavn)) : []), str(row.stedstatus), str(row["skrivemåtestatus"])];
    results.push({ title, detail:[...new Set(context.filter(Boolean))].join(" · "), lon, lat, kind });
  }
  if (rows.length && !results.length) throw new Error("No usable coordinates");
  return { results, discarded };
}
export async function searchLocations(kind: SearchKind, query: string, signal: AbortSignal, suggestion=false, limit=LIMIT) {
  const response = await fetch(locationSearchUrl(kind,query,suggestion,limit), { signal, credentials:"omit", referrerPolicy:"no-referrer", cache:"no-store", redirect:"error", headers:{ Accept:"application/json" } });
  if (!response.ok || !/^application\/(json|[^;]+\+json)(?:;|$)/i.test(response.headers.get("Content-Type") ?? "")) throw new Error("Search unavailable");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty response");
  const decoder = new TextDecoder("utf-8",{ fatal:true });
  let n=0, body="";
  try {
    for (;;) {
      const chunk=await reader.read(); if (chunk.done) break;
      n+=chunk.value.byteLength;
      if(n>MAX_RESPONSE) throw new Error("Search response too large");
      body+=decoder.decode(chunk.value,{stream:true});
    }
    body+=decoder.decode();
  } finally { await reader.cancel().catch(()=>{}); reader.releaseLock(); }
  return parseLocationResults(kind,JSON.parse(body));
}

/**
 * One search box for both (handbook C-07, D-06): address and place-name lookups run in parallel,
 * five results each, addresses first. One failing provider still shows the other's results.
 */
export const BOTH_LIMIT = 5;
export async function searchBoth(query: string, signal: AbortSignal, suggestion=false): Promise<{ results: SearchResult[]; discarded: number; failed: SearchKind[] }> {
  const kinds: SearchKind[] = ["address", "place"];
  const settled = await Promise.allSettled(kinds.map(kind => searchLocations(kind, query, signal, suggestion, BOTH_LIMIT)));
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  const failed = kinds.filter((_, i) => settled[i]!.status === "rejected");
  if (failed.length === kinds.length) throw new Error("Search unavailable");
  const results: SearchResult[] = [], seen = new Set<string>(); let discarded = 0;
  for (const outcome of settled) if (outcome.status === "fulfilled") {
    discarded += outcome.value.discarded;
    for (const row of outcome.value.results) {
      const key = `${row.kind}|${row.title}|${row.detail}|${row.lon}|${row.lat}`;
      if (!seen.has(key)) { seen.add(key); results.push(row); }
    }
  }
  return { results, discarded, failed };
}

/** Courtesy cap for a free public service: at most 20 searches a minute in this tab. */
const RATE_WINDOW = 60_000, RATE_MAX = 20;
const recent: number[] = [];
export function takeSearchSlot(now = Date.now()): boolean {
  while (recent.length && now - recent[0]! >= RATE_WINDOW) recent.shift();
  if (recent.length >= RATE_MAX) return false;
  recent.push(now); return true;
}
export function resetSearchSlots() { recent.length = 0; }
