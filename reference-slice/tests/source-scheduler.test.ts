import { afterEach, describe, expect, it, vi } from "vitest";
import { createSourceScheduler } from "../packages/sources/src/source-scheduler.ts";
import type { SourcePollResult } from "../packages/sources/src/source-session.ts";

afterEach(() => vi.useRealTimers());
describe("bounded source scheduler", () => {
  it("starts only explicitly, reports drift and preserves provider retry floors across pause", async () => {
    vi.useFakeTimers(); vi.setSystemTime(0);
    const poll = vi.fn<() => Promise<SourcePollResult>>()
      .mockResolvedValueOnce({ outcome: "contract_drift", nextDelayMs: 2000 })
      .mockResolvedValueOnce({ outcome: "failed", nextDelayMs: 120000 })
      .mockResolvedValue({ outcome: "complete", nextDelayMs: 1000 });
    const scheduler = createSourceScheduler(poll, 1000, Date.now);
    await vi.advanceTimersByTimeAsync(5000);
    expect(poll).not.toHaveBeenCalled();
    scheduler.start(); scheduler.start();
    await vi.advanceTimersByTimeAsync(999);
    expect(poll).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(scheduler.status()).toMatchObject({ lastOutcome: "contract_drift", lastDriftAt: 6000, nextDue: 8000 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(poll).toHaveBeenCalledTimes(2);
    expect(scheduler.status().nextDue).toBe(128000);
    scheduler.stop(); await vi.advanceTimersByTimeAsync(60000);
    scheduler.start(); await vi.advanceTimersByTimeAsync(59999);
    expect(poll).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(poll).toHaveBeenCalledTimes(3);
    expect(scheduler.status().lastDriftAt).toBe(6000);
    scheduler.stop();
  });
  it("does not overlap a pending request after stop/start and schedules from completion", async () => {
    vi.useFakeTimers(); vi.setSystemTime(0);
    let finish: (value: SourcePollResult) => void = () => {};
    const poll = vi.fn<() => Promise<SourcePollResult>>()
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValue({ outcome: "complete", nextDelayMs: 1000 });
    const scheduler = createSourceScheduler(poll, 1000, Date.now);
    scheduler.start(); await vi.advanceTimersByTimeAsync(1000);
    scheduler.stop(); scheduler.start();
    await vi.advanceTimersByTimeAsync(10000);
    expect(poll).toHaveBeenCalledTimes(1);
    finish({ outcome: "complete", nextDelayMs: 2000 });
    await vi.advanceTimersByTimeAsync(0);
    expect(scheduler.status().nextDue).toBe(13000);
    await vi.advanceTimersByTimeAsync(1999);
    expect(poll).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(poll).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });
  it("does not overflow a long retry delay into an immediate timer", async () => {
    vi.useFakeTimers(); vi.setSystemTime(0);
    const poll = vi.fn<() => Promise<SourcePollResult>>()
      .mockResolvedValueOnce({ outcome: "failed", nextDelayMs: 2147484647 })
      .mockResolvedValue({ outcome: "complete", nextDelayMs: 1000 });
    const scheduler = createSourceScheduler(poll, 1000, Date.now);
    scheduler.start(); await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(2147483647);
    expect(poll).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(poll).toHaveBeenCalledTimes(2);
    scheduler.stop();
  });
  it("halts on invalid delay or unexpected poll rejection", async () => {
    vi.useFakeTimers(); vi.setSystemTime(0);
    const bad = createSourceScheduler(async () => ({ outcome: "failed", nextDelayMs: null }), 1000, Date.now);
    const thrown = createSourceScheduler(async () => { throw new Error("fixture"); }, 1000, Date.now);
    bad.start(); thrown.start(); await vi.advanceTimersByTimeAsync(1000);
    expect(bad.status()).toMatchObject({ running: false, halted: true, fault: "invalid_delay" });
    expect(thrown.status()).toMatchObject({ running: false, halted: true, fault: "poll_error" });
    bad.start(); expect(bad.status().running).toBe(false);
  });
});
