// Timed communication work. Jobs live in PostgreSQL (comm_jobs), so a restart loses nothing: the next
// tick picks up whatever is due. Database-only jobs run in one transaction; push delivery claims a lease,
// sends with no transaction open, then settles with the lease's fence so a stalled worker cannot overwrite
// a newer attempt.
import type pg from "pg";
import { sendPush, type VapidKeys, type PushOutcome } from "./webpush.ts";
import type { CommConfig } from "./config.ts";

const URGENT = new Set(["help", "answer_help", "missed", "offer", "confirmed"]);

export async function runDueJobs(pool: pg.Pool, limit = 100): Promise<number> {
  const r = await pool.query("select gc_comm_run_jobs($1) as n", [limit]);
  return Number(r.rows[0].n);
}

type Send = (endpoint: string, ttl: number, urgency: "high" | "normal") => Promise<PushOutcome>;

export async function deliverPushes(pool: pg.Pool, send: Send, limit = 50, leaseSeconds = 30): Promise<{ jobs: number; sent: number }> {
  const claimed = (await pool.query("select * from gc_comm_claim_push($1, $2)", [limit, leaseSeconds])).rows;
  const jobs = new Map<string, { fence: number; topic: string; ttl: number; subs: string[] }>();
  for (const row of claimed) {
    const key = String(row.job_id);
    const j = jobs.get(key) ?? { fence: Number(row.fence), topic: String(row.topic), ttl: Number(row.ttl), subs: [] as string[] };
    j.subs.push(String(row.endpoint));
    jobs.set(key, j);
  }
  let sent = 0;
  for (const [id, j] of jobs) {
    const results = await Promise.all(j.subs.map(async e => [e, await send(e, j.ttl, URGENT.has(j.topic) ? "high" : "normal")] as const));
    const ok = results.filter(([, o]) => o === "sent").map(([e]) => e);
    const gone = results.filter(([, o]) => o === "gone").map(([e]) => e);
    const outcome = ok.length ? "sent" : results.some(([, o]) => o === "retry") ? "retry" : "failed";
    sent += ok.length;
    await pool.query("select gc_comm_settle_push($1, $2, $3, $4, $5)", [id, j.fence, outcome, gone, ok]);
  }
  return { jobs: jobs.size, sent };
}

/** Retention (owner defaults, configurable server-side). Bounded: at most `limit` rows per table per call. */
export async function purge(pool: pg.Pool, r: CommConfig["retention"], limit = 500): Promise<number> {
  const q = await pool.query("select gc_comm_purge($1,$2,$3,$4,$5,$6,$7) as n",
    [limit, r.messageDays, r.checkDays, r.planDays, r.helpDays, r.jobDays, r.receiptDays]);
  return Number(q.rows[0].n);
}

export function startWorker(pool: pg.Pool, vapid: VapidKeys | null, intervalMs: number, comm: CommConfig): () => void {
  if (comm.mode === "off") return () => undefined;
  let running = false, lastPurge = 0;
  const send: Send = vapid ? (e, ttl, u) => sendPush(e, vapid, ttl, u) : async () => "failed";
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runDueJobs(pool);
      await deliverPushes(pool, send); // without keys there are no subscriptions, so jobs are skipped
      if (Date.now() - lastPurge >= comm.purgeEveryMs) {
        lastPurge = Date.now();
        // Repeat while a batch comes back full, so a backlog clears without one long transaction.
        for (let i = 0; i < 20 && (await purge(pool, comm.retention)) >= 500; i++);
      }
    } catch (e) { console.error("communication worker:", (e as Error).message); }
    finally { running = false; }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
