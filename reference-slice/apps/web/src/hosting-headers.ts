// Host-neutral static header policy (GC-ADR-003). Shared by the preview
// server, the Vercel consistency test and the generator for other hosts.
export interface HeaderRule { source: string; headers: { key: string; value: string }[] }

/** Supports the subset of Vercel source syntax the policy uses: literal paths and "(.*)". */
export function sourcePattern(source: string): RegExp {
  if (!source.startsWith("/")) throw new Error(`header source must start with /: ${source}`);
  const parts = source.split("(.*)").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${parts.join(".*")}$`);
}

/** Headers for one request path; later matching rules override earlier ones. */
export function headersFor(rules: HeaderRule[], path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rule of rules) {
    if (!sourcePattern(rule.source).test(path)) continue;
    for (const h of rule.headers) out[h.key] = h.value;
  }
  return out;
}
