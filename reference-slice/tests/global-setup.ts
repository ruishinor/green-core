// Disposable test DB only. No implicit superuser access or production reset.
import pg from "pg";
export default async function setup() {
  const raw = process.env.GC_TEST_ADMIN_URL;
  if (process.env.NODE_ENV === "production" || process.env.GC_ALLOW_TEST_DB_RESET !== "1" || !raw) {
    throw new Error("Set GC_TEST_ADMIN_URL and GC_ALLOW_TEST_DB_RESET=1 for an isolated test server");
  }
  const url = new URL(raw);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.pathname !== "/postgres" || url.search || url.hash || (url.port && url.port !== "5432")) {
    throw new Error("Test admin URL must target postgres on a dedicated loopback server without URL parameters");
  }
  const admin = new pg.Client({ connectionString: raw });
  await admin.connect();
  try {
    await admin.query("drop database if exists greencore_test with (force)");
    await admin.query("create database greencore_test owner gc_owner");
  } finally { await admin.end(); }
  url.pathname = "/greencore_test";
  const db = new pg.Client({ connectionString: url.toString() });
  await db.connect();
  try { await db.query("create extension postgis"); await db.query("create extension pgcrypto"); }
  finally { await db.end(); }
  // These fixed local URLs are also used by vitest.config.ts. For the baseline
  // test server, use exactly the documented disposable roles and port 5432.
  process.env.GC_APP_DATABASE_URL = "postgres://gc_app:gc_app_dev@localhost:5432/greencore_test";
  process.env.GC_OWNER_DATABASE_URL = "postgres://gc_owner:gc_owner_dev@localhost:5432/greencore_test";
  const { migrate } = await import("../apps/server/src/migrate.ts");
  await migrate(process.env.GC_OWNER_DATABASE_URL);
}
