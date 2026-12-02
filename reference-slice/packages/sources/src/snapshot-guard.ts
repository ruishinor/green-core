// A decode result is not a qualified complete snapshot. This seam detects
// observable contract breakage and refuses partial replacement. It has no I/O.
export type SnapshotCheck<T> =
  | { outcome: "complete"; items: T[] }
  | { outcome: "incomplete"; reason: "coverage_unverified" }
  | { outcome: "contract_drift"; reason: "decode_failed" | "rejected_records" | "identity_invalid" };

export function checkSnapshot<T>(
  payload: unknown,
  parse: (payload: unknown) => { items: T[]; rejected: { index: number; error: string }[] },
  identity: (item: T) => string,
  coverageVerified: boolean,
): SnapshotCheck<T> {
  try {
    const report = parse(payload);
    if (!Array.isArray(report.items) || !Array.isArray(report.rejected))
      return { outcome: "contract_drift", reason: "decode_failed" };
    if (report.rejected.length)
      return { outcome: "contract_drift", reason: "rejected_records" };
    const ids = new Set<string>();
    for (const item of report.items) {
      const id = identity(item);
      if (typeof id !== "string" || !id.trim() || ids.has(id))
        return { outcome: "contract_drift", reason: "identity_invalid" };
      ids.add(id);
    }
    if (coverageVerified !== true) return { outcome: "incomplete", reason: "coverage_unverified" };
    return { outcome: "complete", items: report.items };
  } catch {
    // No raw provider text or exception in a health signal. Investigate the
    // decoder/contract before classifying the cause as an upstream change.
    return { outcome: "contract_drift", reason: "decode_failed" };
  }
}
