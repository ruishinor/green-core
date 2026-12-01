import pg from "pg";
import { config } from "./config.ts";
export const pool = new pg.Pool({ connectionString: config.appDatabaseUrl, max: 10 });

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
