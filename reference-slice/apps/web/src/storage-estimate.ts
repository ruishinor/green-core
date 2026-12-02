export type StorageEstimateSummary = { usedMiB: number; quotaMiB: number };

// This is an origin-wide browser estimate, never a disk-space measurement.
export function storageEstimateSummary(estimate: StorageEstimate): StorageEstimateSummary | null {
  const { usage, quota } = estimate;
  if (typeof usage !== "number" || typeof quota !== "number" ||
      !Number.isFinite(usage) || !Number.isFinite(quota) || usage < 0 || quota <= 0) return null;
  // Round up so nonzero usage is not reported as zero. Avoid percentages:
  // usage and quota may change asynchronously or even briefly disagree.
  return { usedMiB: Math.ceil(usage / 1048576), quotaMiB: Math.ceil(quota / 1048576) };
}
