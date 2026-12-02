import { z } from "zod";

// Retrieval health, freshness and notice validity are independent. A complete
// result means the caller has qualified the source's scoped completeness;
// a successfully decoded HTTP body alone is not enough.
export type SourceAttempt = { at: string; outcome: "complete" | "incomplete" | "failed" };
export interface SourceReadback {
  lastAttempt: SourceAttempt | null;
  lastCompleteAt: string | null;
  now: Date;
  maxAgeMs: number; // caller supplies a qualified provider-specific limit
  offline: boolean;
}
export interface SourceState {
  retrieval: "not_checked" | "complete" | "incomplete" | "unavailable" | "unknown";
  freshness: "unknown" | "fresh" | "stale";
  lastCompleteAt: string | null;
  presentation: "current" | "last_known" | "unknown";
}

const dateSchema = z.iso.datetime({ offset: true });
function timestamp(value: string | null): number {
  return value !== null && dateSchema.safeParse(value).success ? Date.parse(value) : NaN;
}

/** Never derives availability or impact from report count, geography or connectivity. */
export function assessSourceState(input: SourceReadback): SourceState {
  const now = input.now.getTime();
  const complete = timestamp(input.lastCompleteAt);
  const validComplete = Number.isFinite(now) && Number.isFinite(complete) && complete <= now;
  const validLimit = Number.isSafeInteger(input.maxAgeMs) && input.maxAgeMs > 0;
  const lastCompleteAt = validComplete ? input.lastCompleteAt : null;
  const freshness = !validComplete || !validLimit ? "unknown"
    : now - complete >= input.maxAgeMs ? "stale" : "fresh";
  const unknown = (): SourceState => ({
    retrieval: "unknown", freshness, lastCompleteAt,
    presentation: validComplete ? "last_known" : "unknown",
  });

  if (!Number.isFinite(now) || !validLimit || (input.lastCompleteAt !== null && !validComplete)) return unknown();
  if (!input.lastAttempt) {
    if (validComplete) return unknown(); // restored cache, no verified latest attempt
    return { retrieval: "not_checked", freshness: "unknown", lastCompleteAt: null, presentation: "unknown" };
  }
  const attempt = timestamp(input.lastAttempt.at);
  if (!Number.isFinite(attempt) || attempt > now || (validComplete && attempt < complete)) return unknown();

  switch (input.lastAttempt.outcome) {
    case "complete":
      if (!validComplete || attempt !== complete) return unknown();
      return { retrieval: "complete", freshness, lastCompleteAt,
        presentation: !input.offline && freshness === "fresh" ? "current" : "last_known" };
    case "incomplete":
    case "failed":
      return {
        retrieval: input.lastAttempt.outcome === "incomplete" ? "incomplete" : "unavailable",
        freshness, lastCompleteAt, presentation: validComplete ? "last_known" : "unknown",
      };
    default:
      return unknown();
  }
}
