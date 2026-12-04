import pg from "pg";
import { config } from "./config.ts";

/**
 * One construction path for every runtime pool (GC-ADR-003): bounded connect,
 * statement and idle-in-transaction timeouts, and an error listener so a
 * dropped idle connection is logged instead of crashing the process.
 */
export function createPool(connectionString: string, max: number, name: string, limits: typeof config.db = config.db): pg.Pool {
  const p = new pg.Pool({
    connectionString, max,
    connectionTimeoutMillis: limits.connectTimeoutMs,
    statement_timeout: limits.statementTimeoutMs,
    idle_in_transaction_session_timeout: limits.idleInTransactionTimeoutMs,
  });
  p.on("error", (err) => console.error(`database pool ${name}: idle client error`, (err as Error).message));
  return p;
}

export const pool = createPool(config.appDatabaseUrl, 10, "app");

/** Runs fn in a transaction where RLS sees app.user_id = userId. Always use this for workspace data. */
export async function asUser<T>(userId: string, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('app.user_id', $1, true)", [userId]); // true = local to this transaction
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; }
  finally { c.release(); }
}

/** Readiness: the app role can run a trivial query within the readiness budget. */
export async function databaseReady(timeoutMs = config.db.readinessTimeoutMs): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), timeoutMs); });
  const probe = pool.query("select 1 as ok").then((r) => r.rows[0]?.ok === 1, () => false);
  try { return await Promise.race([probe, timeout]); }
  finally { clearTimeout(timer); }
}

export async function closeDatabase() { await pool.end(); }
