#!/usr/bin/env node
// WP-F1 (handbook Part 8, owner decision O-7): build the nationwide municipality catalogue at
// build time from Kartverket kommuneinfo (names, counties) and Brønnøysundregistrene (main website).
// Never guesses a URL. Run by a person with network access:
//   node scripts/build-municipality-catalogue.mjs [--allow-count-change] [--check-websites]
// Output: apps/web/src/reference-data/municipalities.json (see docs/05-sources/GC-SRC-009).
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const SOURCES = {
  kommuner: "https://ws.geonorge.no/kommuneinfo/v1/kommuner",
  fylker: "https://ws.geonorge.no/kommuneinfo/v1/fylker",
  enheter: "https://data.brreg.no/enhetsregisteret/api/enheter?organisasjonsform=KOMM&size=500",
};

/** Add https://, lower-case the host, drop a trailing slash on the path. Returns null when it is not a usable web address. */
export function normaliseWebsite(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const text = raw.trim();
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".") || url.username || url.password) return null;
  url.protocol = "https:";
  url.hostname = url.hostname.toLowerCase();
  url.hash = "";
  const path = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${path}/${url.search}`;
}

/**
 * Join the three sources on kommunenummer. Reviewed destinations (water, disruptions) are merged
 * by number. Throws when the count moves by more than five from the previous catalogue unless allowed.
 */
export function joinCatalogue({ kommuner, fylker, enheter, reviewed = [], previousCount, allowCountChange = false, sourceDate }) {
  if (!Array.isArray(kommuner) || !Array.isArray(fylker) || !Array.isArray(enheter)) throw new Error("Unexpected source shape");
  const counties = new Map(fylker.map(f => [String(f.fylkesnummer), String(f.fylkesnavn)]));
  const units = new Map();
  for (const unit of enheter) {
    const number = unit?.forretningsadresse?.kommunenummer;
    if (!number) continue;
    if (units.has(number)) throw new Error(`Two municipal units for ${number}`);
    units.set(number, unit);
  }
  const extra = new Map(reviewed.map(r => [String(r.number), r.reviewed ?? []]));
  const rows = kommuner.map(k => {
    const number = String(k.kommunenummer);
    if (!/^\d{4}$/.test(number)) throw new Error(`Invalid municipality number ${number}`);
    const unit = units.get(number);
    const official = String(k.kommunenavn), norwegian = String(k.kommunenavnNorsk ?? k.kommunenavn);
    const county = counties.get(number.slice(0, 2));
    if (!county) throw new Error(`No county for ${number}`);
    const url = normaliseWebsite(unit?.hjemmeside);
    return {
      number, name: norwegian, ...(official !== norwegian ? { officialName: official } : {}), county,
      ...(unit?.organisasjonsnummer ? { orgNumber: String(unit.organisasjonsnummer) } : {}),
      website: url ? { url, source: "brreg", checkedAt: sourceDate } : null,
      reviewed: extra.get(number) ?? [],
    };
  }).sort((a, b) => a.number.localeCompare(b.number));
  if (new Set(rows.map(r => r.number)).size !== rows.length) throw new Error("Duplicate municipality number");
  if (previousCount !== undefined && Math.abs(rows.length - previousCount) > 5 && !allowCountChange)
    throw new Error(`Municipality count changed from ${previousCount} to ${rows.length}; rerun with --allow-count-change after checking`);
  return {
    sourceDate,
    sources: [
      { id: "GC-SRC-009-kommuneinfo", url: SOURCES.kommuner, licence: "NLOD 2.0" },
      { id: "GC-SRC-009-brreg", url: SOURCES.enheter, licence: "NLOD 2.0 (confirm during qualification)" },
    ],
    counts: { municipalities: rows.length, withWebsite: rows.filter(r => r.website).length },
    municipalities: rows,
  };
}

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json" }, redirect: "error" });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const out = fileURLToPath(new URL("../apps/web/src/reference-data/municipalities.json", import.meta.url));
  const reviewedPath = fileURLToPath(new URL("../apps/web/src/reference-data/municipal-destinations.reviewed.json", import.meta.url));
  const previous = await readFile(out, "utf8").then(JSON.parse).catch(() => undefined);
  const reviewed = await readFile(reviewedPath, "utf8").then(JSON.parse).catch(() => []);
  const [kommuner, fylker, brreg] = await Promise.all([getJson(SOURCES.kommuner), getJson(SOURCES.fylker), getJson(SOURCES.enheter)]);
  const catalogue = joinCatalogue({ kommuner, fylker, enheter: brreg?._embedded?.enheter ?? [], reviewed,
    previousCount: previous?.counts?.municipalities, allowCountChange: args.has("--allow-count-change"),
    sourceDate: new Date().toISOString().slice(0, 10) });
  if (args.has("--check-websites")) {
    for (const row of catalogue.municipalities) if (row.website) {
      try { const r = await fetch(row.website.url, { method: "HEAD", redirect: "follow" }); row.website.status = r.status; }
      catch { row.website.status = 0; } // recorded, never replaced
    }
  }
  await writeFile(out, JSON.stringify(catalogue, null, 2) + "\n");
  console.log(`Wrote ${catalogue.counts.municipalities} municipalities, ${catalogue.counts.withWebsite} with a registered website.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch(error => { console.error(error.message); process.exit(1); });
