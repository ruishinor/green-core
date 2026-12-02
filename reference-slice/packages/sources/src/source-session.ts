import { nextPollDelay, retryAfterDelay, type PollOutcome, type PollPolicy } from "./poll-policy.ts";
import { assessSourceState, type SourceAttempt } from "./source-state.ts";
import type { SnapshotCheck } from "./snapshot-guard.ts";

// A single source/profile/scope per instance. A caller must qualify the
// transport, complete-response semantics, limits and retention separately.
export interface SourceSessionPolicy extends PollPolicy {
  scope: string;
  timeoutMs: number;
  maxAgeMs: number;
}
export interface SourceRequest {
  scope: string;
  ifNoneMatch: string | null;
  signal: AbortSignal;
}
export interface SourceResponse {
  status: number;
  body?: unknown;
  etag?: string | null;
  retryAfter?: string | null;
}
export type SourcePollResult = { outcome: PollOutcome; nextDelayMs: number | null } | { outcome: "busy" };
type Snapshot<T> = { items: T[]; retrievedAt: string; checkedAt: string; etag: string | null };

function validEtag(value: string | null | undefined): value is string {
  return typeof value === "string" && /^(?:W\/)?"[\x21\x23-\x7E\x80-\xFF]*"$/.test(value);
}

/** Reference session with injected transport, no live endpoint or persistent store.
 * Timed-out transport remains single-flight until it actually settles; a late
 * response cannot change the cache. A 304 is useful only for the same instance's
 * matching retained complete snapshot and validator.
 */
export function createSourceSession<T>(
  policy: SourceSessionPolicy,
  transport: (request: SourceRequest) => Promise<SourceResponse>,
  decode: (payload: unknown) => SnapshotCheck<T>,
  clock: () => Date = () => new Date(),
) {
  if (!policy.scope.trim() || nextPollDelay(policy, "complete", 0) === null
    || !Number.isSafeInteger(policy.timeoutMs) || policy.timeoutMs <= 0 || policy.timeoutMs > 2147483647
    || !Number.isSafeInteger(policy.maxAgeMs) || policy.maxAgeMs <= 0) throw new Error("invalid source policy");
  const config = { ...policy };
  let cache: Snapshot<T> | null = null;
  let lastAttempt: SourceAttempt | null = null;
  let failures = 0;
  let active = false;

  function record(outcome: PollOutcome, at: string, retryAfterMs: number | null): SourcePollResult {
    const success = outcome === "complete" || outcome === "not_modified";
    failures = success ? 0 : Math.min(Number.MAX_SAFE_INTEGER, failures + 1);
    lastAttempt = { at, outcome: success ? "complete" : outcome === "failed" ? "failed" : "incomplete" };
    return { outcome, nextDelayMs: nextPollDelay(config, outcome, failures, retryAfterMs) };
  }

  async function poll(): Promise<SourcePollResult> {
    if (active) return { outcome: "busy" };
    active = true;
    const controller = new AbortController();
    const validator = cache?.etag ?? null;
    let settled = false, finished = false;
    const release = () => { if (settled && finished) active = false; };
    const request = Promise.resolve().then(() => transport({ scope: config.scope, ifNoneMatch: validator, signal: controller.signal }));
    void request.then(() => { settled = true; release(); }, () => { settled = true; release(); });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await Promise.race([request, new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error("source timeout")); }, config.timeoutMs);
      })]);
      const at = clock().toISOString();
      const retry = retryAfterDelay(response.retryAfter ?? null, Date.parse(at));
      if (response.status === 304) {
        if (!cache || !validator || (response.etag != null && response.etag !== validator))
          return record("failed", at, retry);
        cache = { ...cache, checkedAt: at };
        return record("not_modified", at, retry);
      }
      if (response.status !== 200) return record("failed", at, retry);
      let parsed: SnapshotCheck<T>;
      try { parsed = decode(response.body); }
      catch { return record("contract_drift", at, retry); }
      if (parsed.outcome !== "complete") return record(parsed.outcome, at, retry);
      cache = {
        items: structuredClone(parsed.items), retrievedAt: at, checkedAt: at,
        etag: validEtag(response.etag) ? response.etag : null,
      };
      return record("complete", at, retry);
    } catch {
      return record("failed", clock().toISOString(), null);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      finished = true; release();
    }
  }

  function readback(offline: boolean, now = clock()) {
    const state = assessSourceState({ lastAttempt, lastCompleteAt: cache?.checkedAt ?? null,
      now, maxAgeMs: config.maxAgeMs, offline });
    return {
      scope: config.scope, ...state,
      retrievedAt: state.lastCompleteAt === null ? null : cache?.retrievedAt ?? null,
      items: state.lastCompleteAt === null ? [] : structuredClone(cache?.items ?? []),
    };
  }
  return { poll, readback };
}
