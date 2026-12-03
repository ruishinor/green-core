// WP-F2 (handbook Part 8): local municipality search. Works offline on the bundled catalogue.
export type MunicipalityRow = { id: string; name: string; officialName?: string; county?: string; number?: string };

/** Case-, accent- and Sámi-letter-insensitive form ("Guovdageaidnu", "Kárášjohka" → "karasjohka"). */
export function foldName(value: string): string {
  return value.trim().toLocaleLowerCase("nb-NO")
    .replace(/æ/g, "ae").replace(/ø/g, "o").replace(/đ/g, "d").replace(/ŋ/g, "n").replace(/ŧ/g, "t")
    .normalize("NFD").replace(/\p{M}/gu, "");
}

/** "Kautokeino – Guovdageaidnu (Finnmark)"; a county only when it is needed to tell two apart or known. */
export function municipalityLabel(row: MunicipalityRow, all: readonly MunicipalityRow[]): string {
  const twin = all.some(other => other !== row && other.name === row.name);
  const base = row.officialName && row.officialName !== row.name ? `${row.name} – ${row.officialName}` : row.name;
  return row.county && (twin || row.officialName) ? `${base} (${row.county})` : twin && row.number ? `${base} (${row.number})` : base;
}

/** Up to eight matches: names starting with the text first, then names containing it, then number. */
export function searchMunicipalities(rows: readonly MunicipalityRow[], query: string, limit = 8): MunicipalityRow[] {
  const q = foldName(query);
  if (!q) return [];
  const scored: [number, MunicipalityRow][] = [];
  for (const row of rows) {
    const names = [row.name, row.officialName ?? ""].map(foldName);
    const score = names.some(n => n.startsWith(q)) ? 0 : names.some(n => n.split(/[\s-]+/).some(w => w.startsWith(q))) ? 1
      : names.some(n => n.includes(q)) ? 2 : row.number?.startsWith(q) ? 3 : row.county && foldName(row.county).startsWith(q) ? 4 : -1;
    if (score >= 0) scored.push([score, row]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name, "nb")).slice(0, limit).map(([, row]) => row);
}

export const LAST_MUNICIPALITY_KEY = "gc-municipality-v1";
export function readLastMunicipality(): string {
  try { return localStorage.getItem(LAST_MUNICIPALITY_KEY) ?? ""; } catch { return ""; }
}
export function rememberMunicipality(id: string) {
  try { localStorage.setItem(LAST_MUNICIPALITY_KEY, id); } catch { /* a preference only */ }
}
