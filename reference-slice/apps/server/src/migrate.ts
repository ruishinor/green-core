// Forward-only SQL migration runner. Usage: node src/migrate.ts
// Each file in ../migrations runs once, in lexical order, inside a transaction.
import pg from "pg";
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { config } from "./config.ts";
import { auth } from "./auth.ts";
import { getMigrations } from "better-auth/db/migration";

export async function migrate(ownerUrl = config.ownerDatabaseUrl) {
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    await client.query(`create table if not exists schema_migrations (name text primary key, sha256 text not null, applied_at timestamptz not null default now())`);
    const dir = new URL("../migrations/", import.meta.url);
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      const sql = readFileSync(new URL(name, dir), "utf8");
      const sha = createHash("sha256").update(sql).digest("hex");
      const done = await client.query("select sha256 from schema_migrations where name = $1", [name]);
      if (done.rowCount) {
        if (done.rows[0].sha256 !== sha) throw new Error(`Migration ${name} was edited after being applied. Write a new migration instead.`);
        continue;
      }
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into schema_migrations(name, sha256) values ($1,$2)", [name, sha]);
        await client.query("commit");
        console.log(`applied ${name}`);
      } catch (e) { await client.query("rollback"); throw e; }
    }
  } finally { await client.end(); }
  // better-auth owns its own tables (user, session, account, verification). Run as owner, then grant.
  const ownerAuthPool = new pg.Pool({ connectionString: ownerUrl });
  const { runMigrations } = await getMigrations({ ...auth.options, database: ownerAuthPool });
  await runMigrations();
  await ownerAuthPool.query(`grant select, insert, update, delete on "user", "session", "account", "verification" to gc_app`);
  await ownerAuthPool.end();
}

if (import.meta.main) { await migrate(); console.log("migrations complete"); process.exit(0); }
