// Transport-independent policy. No default source interval, network, timer or publication.
export interface PollPolicy {
  minimumMs: number;
  normalMs: number;
  maxBackoffMs: number;
}
export type PollOutcome = "complete" | "not_modified" | "failed" | "incomplete" | "contract_drift";

function positiveMs(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

/** Caller supplies qualified source limits and a measured completion time.
 * Retry-After is a floor, not capped by the client's backoff maximum.
 * An invalid policy fails closed (no scheduling decision).
 */
export function nextPollDelay(
  policy: PollPolicy, outcome: PollOutcome, consecutiveFailures: number,
  retryAfterMs: number | null = null,
): number | null {
  const { minimumMs, normalMs, maxBackoffMs } = policy;
  if (![minimumMs, normalMs, maxBackoffMs].every(positiveMs)
    || minimumMs > normalMs || normalMs > maxBackoffMs
    || !Number.isSafeInteger(consecutiveFailures) || consecutiveFailures < 0
    || (retryAfterMs !== null && (!Number.isSafeInteger(retryAfterMs) || retryAfterMs < 0))) return null;
  let delay: number;
  switch (outcome) {
    case "complete":
    case "not_modified":
      if (consecutiveFailures !== 0) return null;
      delay = normalMs;
      break;
    case "failed":
    case "incomplete":
    case "contract_drift":
      if (consecutiveFailures === 0) return null;
      delay = Math.min(maxBackoffMs, normalMs * 2 ** Math.min(consecutiveFailures - 1, 53));
      break;
    default: return null;
  }
  return Math.max(minimumMs, delay, retryAfterMs ?? 0);
}

/** Accept delay-seconds or canonical HTTP-date. Invalid headers give no
 * server-directed floor; the caller must still apply its normal backoff.
 */
export function retryAfterDelay(value: string | null, nowMs: number): number | null {
  if (value === null || !Number.isSafeInteger(nowMs) || nowMs < 0) return null;
  const header = value.trim();
  if (/^\d+$/.test(header)) {
    const delay = Number(header) * 1000;
    return Number.isSafeInteger(delay) ? delay : null;
  }
  const date = Date.parse(header);
  if (!Number.isFinite(date) || new Date(date).toUTCString() !== header) return null;
  const delay = Math.max(0, date - nowMs);
  return Number.isSafeInteger(delay) ? delay : null;
}
