// All runtime configuration comes from environment variables. No defaults for secrets in production.
function need(name: string, devDefault?: string): string {
  const v = process.env[name] ?? (process.env.NODE_ENV === "production" ? undefined : devDefault);
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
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
  port: Number(process.env.PORT ?? 8787),
  enableFaults: process.env.GC_ENABLE_FAULTS === "1", // test-only fault injection
};
