import { serve } from "@hono/node-server";
import { app } from "./app.ts";
import { config } from "./config.ts";
import { closeDatabase, pool } from "./db.ts";
import { startWorker } from "./comm-worker.ts";
import { closeAuth } from "./auth.ts";

const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: config.port }, (i) => console.log(`green-core research server on 127.0.0.1:${i.port}`));

const stopWorker = startWorker(pool, config.vapid, config.commTickMs, config.comm);

// Graceful stop (GC-ADR-003): refuse new connections, let in-flight requests and
// their transactions finish, then close the database pools. A request that
// outlives the budget is cut off; its transaction rolls back in PostgreSQL and
// the client's outbox retries it idempotently.
let stopping = false;
function stop(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`${signal}: stopping`);
  stopWorker();
  const force = setTimeout(() => { console.error("shutdown timed out"); process.exit(1); }, config.shutdownTimeoutMs);
  force.unref();
  server.close(async (err) => {
    try { await Promise.allSettled([closeDatabase(), closeAuth()]); }
    finally { process.exit(err ? 1 : 0); }
  });
  (server as unknown as { closeIdleConnections?: () => void }).closeIdleConnections?.();
}
process.on("SIGTERM", () => stop("SIGTERM"));
process.on("SIGINT", () => stop("SIGINT"));
