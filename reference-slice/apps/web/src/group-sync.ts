// Keeps one group's map up to date while it is open: sends changes made here and fetches
// changes from the other members. Runs only on a group map (never for the personal map, which
// the sync client refuses anyway). A deletion waits out its Undo window before it is sent.
import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import type { AccountGreenCoreDB } from "./account-db.ts";
import { DELETE_HOLD_MS, lastSynced, syncOnce, type SyncDeps, type SyncReport } from "./sync-client.ts";
export { DELETE_HOLD_MS };
import { readRecoveryReview } from "./recovery-review.ts";

export type GroupSyncPhase = "starting" | "ok" | "offline" | "failed";
export type GroupGone = "removed" | "account" | "generation";
export interface GroupSyncState { phase: GroupSyncPhase; pending: number; review: number; lastSync: string | null }

const QUIET_MS = 1_500, POLL_MS = 15_000;

/** What a finished sync report means for the person. */
export function classifySync(report: SyncReport): GroupSyncPhase | GroupGone | "busy" {
  // A failed exchange can still have committed some acknowledgements (counts) before failing.
  const error = report.error;
  if (!error) return "ok";
  if (error === "sync already in progress") return "busy";
  if (/HTTP 404\b/.test(error)) return "removed";
  if (/HTTP (412|428)\b/.test(error) || error === "membership generation unknown") return "generation";
  if (/HTTP (401|409)\b/.test(error)) return "account";
  if (/fetch|network|load failed/i.test(error) || (typeof navigator !== "undefined" && navigator.onLine === false)) return "offline";
  return "failed";
}

/** Milliseconds until the youngest queued deletion may be sent, or 0. */
export async function deleteHold(db: AccountGreenCoreDB, workspaceId: string, now = Date.now()): Promise<number> {
  const queued = await db.outbox.where("workspaceId").equals(workspaceId).toArray();
  let wait = 0;
  for (const row of queued) if (row.op.type === "delete" && row.attempts === 0)
    wait = Math.max(wait, DELETE_HOLD_MS - (now - Date.parse(row.createdAt)));
  return Math.max(0, wait);
}

export function useGroupSync(db: AccountGreenCoreDB | null, workspaceId: string, deps: SyncDeps | null,
  onChanged: () => void, onGone: (why: GroupGone) => void, onRefused?: () => void): GroupSyncState & { syncNow: () => void } {
  const [phase, setPhase] = useState<GroupSyncPhase>("starting");
  const [counts, setCounts] = useState({ pending: 0, review: 0 });
  const [lastSync, setLastSync] = useState<string | null>(null);
  const callbacks = useRef({ onChanged, onGone, onRefused }); callbacks.current = { onChanged, onGone, onRefused };
  const timer = useRef<number | undefined>(undefined);
  const running = useRef(false), again = useRef(false), gone = useRef(false);
  const run = useRef<() => void>(() => {});

  useEffect(() => {
    if (!db || !deps) return;
    let active = true;
    const schedule = (ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => run.current(), ms); };
    run.current = async () => {
      if (!active || gone.current) return;
      if (running.current) { again.current = true; return; }
      running.current = true;
      try {
        // syncOnce keeps a deletion back while Undo is still possible; come back when it may go.
        const report = await syncOnce(db, workspaceId, deps);
        if (!active) return;
        const outcome = classifySync(report);
        if (outcome === "removed" || outcome === "account" || outcome === "generation") { gone.current = true; callbacks.current.onGone(outcome); return; }
        if (outcome !== "busy") setPhase(outcome);
        if (outcome === "ok") setLastSync(await lastSynced(db, workspaceId));
        if (report.held) { const hold = await deleteHold(db, workspaceId); schedule(hold + 50); }
        // A refused change can mean the role changed elsewhere: ask the server for the current list.
        if (report.rejected) callbacks.current.onRefused?.();
        if (report.pulled || report.pushed || report.conflicts || report.rejected) callbacks.current.onChanged();
      } finally {
        running.current = false;
        if (active && !gone.current) {
          if (again.current) { again.current = false; schedule(QUIET_MS); }
        }
      }
    };
    void lastSynced(db, workspaceId).then(v => { if (active) setLastSync(v); }, () => undefined);
    void run.current();
    const poll = window.setInterval(() => run.current(), POLL_MS);
    const wake = () => { if (document.visibilityState !== "hidden") void run.current(); };
    addEventListener("online", wake); document.addEventListener("visibilitychange", wake);
    const offline = () => setPhase("offline"); addEventListener("offline", offline);
    // A new local change is sent shortly after the person stops editing.
    let first = true;
    const sub = liveQuery(async () => ({
      pending: await db.outbox.where("workspaceId").equals(workspaceId).count(),
      review: (await readRecoveryReview(db, workspaceId)).filter(r => !r.choice).length,
    })).subscribe({
      next: value => {
        if (!active) return;
        setCounts(old => {
          if (!first && value.pending > old.pending) schedule(QUIET_MS);
          return value;
        });
        first = false;
      },
      error: () => undefined,
    });
    // The account list was refreshed and this group is no longer on it.
    const pruned = (event: Event) => {
      const ids = (event as CustomEvent<string[]>).detail;
      if (Array.isArray(ids) && ids.includes(workspaceId) && !gone.current) { gone.current = true; callbacks.current.onGone("removed"); }
    };
    addEventListener("gc-groups-pruned", pruned);
    // The server reported a new membership for this group (removed and added again elsewhere).
    const reset = (event: Event) => {
      const ids = (event as CustomEvent<string[]>).detail;
      if (Array.isArray(ids) && ids.includes(workspaceId) && !gone.current) { gone.current = true; callbacks.current.onGone("generation"); }
    };
    addEventListener("gc-groups-reset", reset);
    return () => {
      active = false; window.clearTimeout(timer.current); window.clearInterval(poll); sub.unsubscribe();
      removeEventListener("online", wake); document.removeEventListener("visibilitychange", wake);
      removeEventListener("offline", offline); removeEventListener("gc-groups-pruned", pruned); removeEventListener("gc-groups-reset", reset);
    };
  }, [db, workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  return { phase, ...counts, lastSync, syncNow: () => void run.current() };
}
