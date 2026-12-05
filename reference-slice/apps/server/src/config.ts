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
  comm: commConfig(),
  vapid: vapidConfig(),
  // Test-only: lets integration tests register a loopback push endpoint.
  allowLocalPush: process.env.GC_ALLOW_LOCAL_PUSH === "1",
  shutdownTimeoutMs: intEnv("GC_SHUTDOWN_TIMEOUT_MS", 10_000, 100, 120_000),
};

/**
 * Who may use messages, help and check-ins (GC-ADR-005 amendment 1). The server decides, not the web build:
 * - off (default): every communication and push route answers 404 and the worker does no communication work.
 * - synthetic: only accounts whose e-mail domain is in GC_COMM_SYNTHETIC_DOMAINS, and only reserved test
 *   domains are accepted there (RFC 2606 / RFC 6761), so real people cannot be enabled by mistake.
 * Real participants ("on") need a release decision and are refused here.
 */
export function commConfig(env: NodeJS.ProcessEnv = process.env) {
  const mode = (env.GC_COMM ?? "off").trim();
  if (mode === "on") throw new Error("GC_COMM=on is not available: real participants need a release decision (use off or synthetic)");
  if (mode !== "off" && mode !== "synthetic") throw new Error("GC_COMM must be off or synthetic");
  const domains = (env.GC_COMM_SYNTHETIC_DOMAINS ?? "example.test").split(",").map(d => d.trim().toLowerCase()).filter(Boolean);
  const reserved = /^([a-z0-9-]+\.)*(test|example|invalid|localhost)$|^([a-z0-9-]+\.)*example\.(com|net|org)$/;
  for (const d of domains) if (!reserved.test(d)) throw new Error(`GC_COMM_SYNTHETIC_DOMAINS may only list reserved test domains, not ${d}`);
  const days = (name: string, fallback: number, min = 1) => intEnv(name, fallback, min, 3650, env);
  return {
    mode: mode as "off" | "synthetic",
    domains,
    // Retention in days (owner defaults, 5 December 2026). Receipts outlive the longest command validity (24 h).
    retention: {
      messageDays: days("GC_RETAIN_MESSAGE_DAYS", 30), checkDays: days("GC_RETAIN_CHECK_DAYS", 30), planDays: days("GC_RETAIN_PLAN_DAYS", 30),
      helpDays: days("GC_RETAIN_HELP_DAYS", 90), jobDays: days("GC_RETAIN_JOB_DAYS", 7), receiptDays: days("GC_RETAIN_RECEIPT_DAYS", 30, 2),
    },
    purgeEveryMs: intEnv("GC_COMM_PURGE_EVERY_MS", 600_000, 1_000, 86_400_000, env),
  };
}
export type CommConfig = ReturnType<typeof commConfig>;
/** May this account use communication at all? */
export function commAllowed(c: CommConfig, email: string | null | undefined): boolean {
  if (c.mode === "off" || !email) return false;
  const domain = email.toLowerCase().split("@")[1] ?? "";
  return c.domains.some(d => domain === d || domain.endsWith("." + d));
}

/** VAPID keys: both or neither, in the right shape. Half a configuration stops startup. */
export function vapidConfig(env: NodeJS.ProcessEnv = process.env) {
  const pub = env.GC_VAPID_PUBLIC_KEY?.trim(), priv = env.GC_VAPID_PRIVATE_KEY?.trim();
  if (!pub && !priv) return null;
  if (!pub || !priv) throw new Error("Set both GC_VAPID_PUBLIC_KEY and GC_VAPID_PRIVATE_KEY, or neither");
  const bytes = (v: string) => /^[A-Za-z0-9_-]+$/.test(v) ? Buffer.from(v, "base64url").length : -1;
  if (bytes(pub) !== 65 || pub.length < 86) throw new Error("GC_VAPID_PUBLIC_KEY must be an uncompressed P-256 key (base64url, 65 bytes)");
  if (bytes(priv) !== 32) throw new Error("GC_VAPID_PRIVATE_KEY must be a P-256 private key (base64url, 32 bytes)");
  const subject = (env.GC_VAPID_SUBJECT ?? "mailto:dev@example.invalid").trim();
  if (!/^(mailto:[^\s@]+@[^\s@]+|https:\/\/\S+)$/.test(subject)) throw new Error("GC_VAPID_SUBJECT must be a mailto: or https: address");
  return { publicKey: pub, privateKey: priv, subject };
}
