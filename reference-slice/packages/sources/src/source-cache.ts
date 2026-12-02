// Persistent public-source cache, separate from authored workspace storage.
// No implicit source authorization, storage access or default retention.
export interface SourceSnapshot<T> {
  items: T[];
  retrievedAt: string;
  checkedAt: string;
  etag: string | null;
}
export type SourceCacheStatus = "empty" | "retained" | "expired" | "invalid" | "unavailable";
export interface SourceCache<T> {
  readonly scope: string;
  load(now: Date): { status: SourceCacheStatus; snapshot: SourceSnapshot<T> | null };
  save(snapshot: SourceSnapshot<T>, now: Date): SourceCacheStatus;
  expired(snapshot: SourceSnapshot<T>, now: Date): boolean;
  clear(): boolean;
}
type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export interface SourceCachePolicy {
  scope: string; // qualified public source/profile/version/coverage; never workspace identity
  contractVersion: string;
  retentionMs: number;
  maxBytes: number;
}
const safeId = /^[A-Za-z0-9._/-]{1,160}$/;
const timestamp = (value: unknown) => {
  if (typeof value !== "string") return NaN;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value ? parsed : NaN;
};
const validEtag = (value: unknown) => value === null ||
  (typeof value === "string" && /^(?:W\/)?"[\x21\x23-\x7E\x80-\xFF]*"$/.test(value));

/** Supply a separately authorized storage port and a source-specific
 * validator for normalized public records. Not raw response storage.
 * The intended host owns one writer per scope; this is not a cross-tab lock.
 */
export function createSourceCache<T>(
  policy: SourceCachePolicy, storage: StoragePort,
  validateItems: (input: unknown) => T[],
): SourceCache<T> {
  if (!safeId.test(policy.scope) || !safeId.test(policy.contractVersion)
    || !Number.isSafeInteger(policy.retentionMs) || policy.retentionMs <= 0
    || !Number.isSafeInteger(policy.maxBytes) || policy.maxBytes <= 0 || policy.maxBytes > 2 * 1024 * 1024)
    throw new Error("invalid source cache policy");
  const config = { ...policy };
  const key = "gc:public-source-cache:v1:" + encodeURIComponent(config.scope);
  const bounded = (raw: string) => raw.length <= config.maxBytes && new TextEncoder().encode(raw).length <= config.maxBytes;
  function expired(snapshot: SourceSnapshot<T>, now: Date) {
    const at = timestamp(snapshot.retrievedAt), current = now.getTime();
    return !Number.isFinite(at) || !Number.isFinite(current) || current < at || current - at >= config.retentionMs;
  }
  function decode(raw: string, now: Date): { status: SourceCacheStatus; snapshot: SourceSnapshot<T> | null } {
    const invalid = { status: "invalid" as const, snapshot: null };
    try {
      if (!bounded(raw)) return invalid;
      const v = JSON.parse(raw);
      if (!v || typeof v !== "object" || v.format !== 1 || v.scope !== config.scope
        || v.contractVersion !== config.contractVersion || !validEtag(v.etag)) return invalid;
      const retrieved = timestamp(v.retrievedAt), checked = timestamp(v.checkedAt), at = now.getTime();
      if (![retrieved, checked, at].every(Number.isFinite) || retrieved > checked || checked > at) return invalid;
      const items = validateItems(v.items);
      if (!Array.isArray(items)) return invalid;
      const snapshot = { items, retrievedAt: v.retrievedAt as string, checkedAt: v.checkedAt as string, etag: v.etag as string | null };
      return expired(snapshot, now) ? { status: "expired", snapshot: null } : { status: "retained", snapshot };
    } catch { return invalid; }
  }
  function load(now: Date): ReturnType<SourceCache<T>["load"]> {
    try {
      const raw = storage.getItem(key);
      if (raw === null) return { status: "empty", snapshot: null };
      const result = decode(raw, now);
      if (result.status === "expired") storage.removeItem(key);
      return result;
    } catch { return { status: "unavailable", snapshot: null }; }
  }
  function save(snapshot: SourceSnapshot<T>, now: Date): SourceCacheStatus {
    let raw: string;
    try {
      raw = JSON.stringify({ format: 1, scope: config.scope, contractVersion: config.contractVersion,
        retrievedAt: snapshot.retrievedAt, checkedAt: snapshot.checkedAt, etag: snapshot.etag,
        items: validateItems(snapshot.items) });
      const result = decode(raw, now);
      if (result.status !== "retained") return result.status;
    } catch { return "invalid"; }
    try {
      // A storage exception leaves the prior complete entry intact under the
      // Web Storage setItem contract. No remove-then-write replacement.
      const prior = storage.getItem(key);
      const previous = prior === null ? null : decode(prior, now).snapshot;
      if (previous && timestamp(previous.checkedAt) > timestamp(snapshot.checkedAt)) return "invalid";
      storage.setItem(key, raw);
      return "retained";
    } catch { return "unavailable"; }
  }
  function clear() {
    try { storage.removeItem(key); return true; } catch { return false; }
  }
  return { scope: config.scope, load, save, expired, clear };
}
