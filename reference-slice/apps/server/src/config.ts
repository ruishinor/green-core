// All runtime configuration comes from environment variables. No defaults for secrets in production.
function need(name: string, devDefault?: string): string {
  const v = process.env[name] ?? (process.env.NODE_ENV === "production" ? undefined : devDefault);
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}
/** A bounded integer setting. Invalid values stop startup instead of silently using a default. */
export function intEnv(name: string, fallback: number, min: number, max: number, env: NodeJS.ProcessEnv = process.env): number {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  if (!/^\d+$/.test(raw.trim())) throw new Error(`${name} must be a whole number`);
  const n = Number(raw.trim());
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`${name} must be between ${min} and ${max}`);
  return n;
}
// GC-M0-R: invitation and permission protocol is not qualified for real users.
// Fail closed before opening any runtime connections. Remove this gate only with
// revision-linked evidence for the pilot access-control acceptance criteria.
if (process.env.NODE_ENV === "production") {
  throw new Error("Green Core research server is not qualified for production");
}
const baseUrl = need("GC_BASE_URL", "http://localhost:8787");
export const config = {
  appDatabaseUrl: need("GC_APP_DATABASE_URL", "postgres://gc_app:gc_app_dev@localhost:5432/greencore"),
  ownerDatabaseUrl: need("GC_OWNER_DATABASE_URL", "postgres://gc_owner:gc_owner_dev@localhost:5432/greencore"),
  authSecret: need("BETTER_AUTH_SECRET", "dev-only-secret-change-me-dev-only-secret"),
  baseUrl,
  trustedOrigins: [new URL(baseUrl).origin, "http://localhost:5173", "http://localhost:4173"],
  port: intEnv("PORT", 8787, 1, 65535),
  enableFaults: process.env.GC_ENABLE_FAULTS === "1", // test-only fault injection
  // Request bodies above this size are refused before parsing (GC-ADR-003).
  // The sync client keeps push batches well below the default.
  maxBodyBytes: intEnv("GC_MAX_BODY_BYTES", 8 * 1024 * 1024, 64 * 1024, 64 * 1024 * 1024),
  // Database guards: a stuck query or abandoned transaction must not hold a
  // connection or the per-workspace writer lock indefinitely.
  db: {
    connectTimeoutMs: intEnv("GC_DB_CONNECT_TIMEOUT_MS", 10_000, 100, 120_000),
    statementTimeoutMs: intEnv("GC_DB_STATEMENT_TIMEOUT_MS", 30_000, 100, 600_000),
    idleInTransactionTimeoutMs: intEnv("GC_DB_IDLE_TX_TIMEOUT_MS", 60_000, 100, 600_000),
    readinessTimeoutMs: intEnv("GC_DB_READINESS_TIMEOUT_MS", 2_000, 100, 60_000),
  },
  // Communication worker and Web Push (GC-ADR-005). Without VAPID keys, push is off and the app relies on
  // what it shows while open.
  commTickMs: intEnv("GC_COMM_TICK_MS", 15_000, 200, 600_000),
  vapid: process.env.GC_VAPID_PUBLIC_KEY && process.env.GC_VAPID_PRIVATE_KEY
    ? { publicKey: process.env.GC_VAPID_PUBLIC_KEY, privateKey: process.env.GC_VAPID_PRIVATE_KEY, subject: process.env.GC_VAPID_SUBJECT ?? "mailto:dev@example.invalid" }
    : null,
  // Test-only: lets integration tests register a loopback push endpoint.
  allowLocalPush: process.env.GC_ALLOW_LOCAL_PUSH === "1",
  shutdownTimeoutMs: intEnv("GC_SHUTDOWN_TIMEOUT_MS", 10_000, 100, 120_000),
};
