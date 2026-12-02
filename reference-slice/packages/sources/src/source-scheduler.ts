import type { SourcePollResult } from "./source-session.ts";

const MAX_TIMER_MS = 2147483647;
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;

/** Explicitly started, single-session scheduler. No provider, default interval,
 * automatic startup or live deployment. Clock is monotonic within this process.
 * Pause retains the due time and does not discard an in-flight result.
 */
export function createSourceScheduler(
  poll: () => Promise<SourcePollResult>,
  minimumMs: number,
  clock: () => number = () => performance.now(),
) {
  if (!positive(minimumMs)) throw new Error("invalid scheduler minimum");
  let running = false, inFlight = false, halted = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let due: number | null = null;
  let lastOutcome: SourcePollResult["outcome"] | null = null;
  let lastDriftAt: number | null = null;
  let fault: "invalid_delay" | "poll_error" | "invalid_clock" | null = null;
  let previousTime = -Infinity;

  function stop() {
    running = false;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }
  function halt(reason: NonNullable<typeof fault>) {
    fault = reason; halted = true; stop();
  }
  function now(): number | null {
    const value = clock();
    if (!Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER || value < previousTime) {
      halt("invalid_clock"); return null;
    }
    previousTime = value;
    return value;
  }
  function defer(at: number, delay: number) {
    if (!positive(delay) || delay > Number.MAX_SAFE_INTEGER - at) {
      halt("invalid_delay"); return;
    }
    due = at + delay;
    arm();
  }
  function arm() {
    if (!running || halted || inFlight || timer !== undefined || due === null) return;
    const at = now();
    if (at === null) return;
    const remaining = due - at;
    if (remaining > 0) {
      // JavaScript overflows long setTimeout delays; wait in bounded chunks.
      timer = setTimeout(() => { timer = undefined; arm(); }, Math.min(MAX_TIMER_MS, Math.ceil(remaining)));
      return;
    }
    inFlight = true;
    void execute();
  }
  async function execute() {
    try {
      const result = await poll();
      const at = now();
      if (at === null) return;
      lastOutcome = result.outcome;
      if (result.outcome === "contract_drift") lastDriftAt = at;
      if (result.outcome === "busy") defer(at, minimumMs);
      else if (result.nextDelayMs === null || !positive(result.nextDelayMs)) halt("invalid_delay");
      else defer(at, Math.max(minimumMs, result.nextDelayMs));
    } catch {
      halt("poll_error");
    } finally {
      inFlight = false; arm();
    }
  }
  function start() {
    if (running || halted) return;
    const at = now();
    if (at === null) return;
    running = true;
    if (due === null) defer(at, minimumMs);
    else arm();
  }
  function status() {
    return { running, inFlight, halted, fault, nextDue: due, lastOutcome, lastDriftAt };
  }
  return { start, stop, status };
}
