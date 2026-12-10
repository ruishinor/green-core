import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { auth } from "./auth.ts";
import { asUser, databaseReady } from "./db.ts";
import { applyOp, pull } from "./sync.ts";
import { PushRequest, Role, canManageMembers, ItemFields } from "@gc/domain";
import { config, commAllowed } from "./config.ts";
import { applyCommand, receipt, inbox, one, directory, attention, endArrangementsForDeletion, releaseOnDeletion, deletionReview } from "./comm.ts";
import { allowedEndpoint } from "./webpush.ts";
import { verifyPassword } from "better-auth/crypto";

type Vars = { user: { id: string; email: string } };
export const app = new Hono<{ Variables: Vars }>();

// Private API responses, including denials and session responses, must not be
// stored in the ordinary HTTP cache. This does not erase IndexedDB or exports.
app.use("/api/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

// Every response is data for the app's own client, never a page to frame,
// sniff or render (GC-ADR-003). Set after the handler so errors carry them too.
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Frame-Options", "DENY");
  c.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
});

// Refuse oversized bodies before any parser or authentication handler reads them.
app.use("/api/*", bodyLimit({
  maxSize: config.maxBodyBytes,
  onError: (c) => c.json({ error: "too large" }, 413),
}));

// Liveness: the process answers. Readiness: it can also reach the database.
// Neither reveals connection details; both are uncached.
app.get("/livez", (c) => { c.header("Cache-Control", "no-store"); return c.json({ ok: true }); });
app.get("/healthz", async (c) => {
  c.header("Cache-Control", "no-store");
  const ok = await databaseReady();
  return c.json({ ok }, ok ? 200 : 503);
});
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// Cookie-authenticated workspace writes require an explicit trusted browser origin.
// The authentication handler's own origin policy does not cover these routes.
// This is a request boundary, not a substitute for session and role checks.
app.use("/api/*", async (c, next) => {
  const path = c.req.path;
  const workspace = path === "/api/workspaces" || path.startsWith("/api/workspaces/") || path.startsWith("/api/invitations");
  if (workspace && !["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("origin");
    if (!origin || !config.trustedOrigins.includes(origin)) {
      return c.json({ error: "untrusted origin" }, 403);
    }
  }
  await next();
});

// Everything below requires a session.
app.use("/api/workspaces/*", async (c, next) => {
  const s = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.json({ error: "unauthenticated" }, 401);
  const expectedAccount = c.req.header("x-gc-account-id");
  if (expectedAccount !== undefined && expectedAccount !== s.user.id)
    return c.json({ error: "account changed" }, 409);
  c.set("user", { id: s.user.id, email: s.user.email });
  await next();
});
app.use("/api/workspaces", async (c, next) => {
  const s = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.json({ error: "unauthenticated" }, 401);
  const expectedAccount = c.req.header("x-gc-account-id");
  if (expectedAccount !== undefined && expectedAccount !== s.user.id)
    return c.json({ error: "account changed" }, 409);
  c.set("user", { id: s.user.id, email: s.user.email });
  await next();
});

// Invalid JSON is a client input error, not an internal server error.
async function readJson(c: Context<{ Variables: Vars }>): Promise<unknown> {
  try { return await c.req.json(); }
  catch (err) {
    if (err instanceof SyntaxError) throw new HTTPException(400, { message: "invalid JSON" });
    throw err;
  }
}

const uuid = z.uuid();
async function requireSession(c: Context<{ Variables: Vars }>, next: () => Promise<void>) {
  const s = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.json({ error: "unauthenticated" }, 401);
  const expectedAccount = c.req.header("x-gc-account-id");
  if (expectedAccount !== undefined && expectedAccount !== s.user.id) return c.json({ error: "account changed" }, 409);
  c.set("user", { id: s.user.id, email: s.user.email });
  await next();
}
/** A device's cache belongs to one membership. After removal and a new invitation the member gets a new
 * generation, and changes or reads made for the old one are refused (412) instead of being accepted
 * again under the new membership (GC-ADR-005 A21). Every push and pull names its membership: a request
 * without it cannot show which membership its changes were made under and is refused (428), never
 * treated as the current one (GC-PROD-02, A29). A malformed or earlier generation is refused (412). */
type GenerationCheck = "ok" | "missing" | "changed";
async function sameGeneration(c: import("pg").PoolClient, ws: string, expected: string | undefined): Promise<GenerationCheck> {
  if (expected === undefined || expected === "") return "missing";
  if (!/^[0-9]{1,19}$/.test(expected)) return "changed";
  const r = await c.query("select gc_member_generation($1, gc_current_user())::text as generation", [ws]);
  return r.rows[0]?.generation === expected ? "ok" : "changed";
}
const generationRefusal = (c: Context, check: Exclude<GenerationCheck, "ok">) => check === "missing"
  ? c.json({ error: "membership generation required" }, 428) : c.json({ error: "membership changed" }, 412);
async function roleOf(c: import("pg").PoolClient, ws: string): Promise<Role | null> {
  const r = await c.query("select gc_role($1) as role", [ws]);
  return r.rows[0]?.role ?? null;
}

app.post("/api/workspaces", async (c) => {
  const body = z.object({ name: z.string().trim().min(1).max(120), kind: z.enum(["personal", "shared", "exercise"]), icon: z.enum(["people", "home", "shield"]).optional() }).parse(await readJson(c));
  const u = c.get("user");
  const ws = await asUser(u.id, async (db) => {
    const r = await db.query("insert into workspaces (name, kind, created_by, icon) values ($1,$2,$3,$4) returning id", [body.name, body.kind, u.id, body.icon ?? "people"]);
    await db.query("insert into memberships (workspace_id, user_id, role, added_by) values ($1,$2,'owner',$2)", [r.rows[0].id, u.id]);
    return r.rows[0].id as string;
  });
  return c.json({ id: ws }, 201);
});

app.get("/api/workspaces", async (c) => {
  const u = c.get("user");
  // Members read only the memberships of their own groups (RLS), so the count never reveals other groups.
  const rows = await asUser(u.id, (db) => db.query(`select w.id, w.name, w.kind, w.icon, gc_role(w.id) as role,
    gc_member_generation(w.id, gc_current_user())::text as generation,
    (select count(*)::int from memberships m where m.workspace_id = w.id) as members
    from workspaces w where gc_is_member(w.id) order by w.created_at`));
  return c.json(rows.rows);
});

app.post("/api/workspaces/:ws/invitations", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const body = z.object({ email: z.email(), role: z.enum(["coordinator", "member", "viewer"]) }).parse(await readJson(c));
  const u = c.get("user");
  return asUser(u.id, async (db) => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404); // do not reveal existence
    if (!canManageMembers(role)) return c.json({ error: "forbidden" }, 403);
    // A declined invitation, or an accepted one whose member has since left or been removed, becomes a new
    // open invitation: the person answers again.
    await db.query(`update invitations i set accepted_at = null, declined_at = null, expires_at = now() + interval '14 days', invited_by = $3
      where i.workspace_id = $1 and lower(i.email) = lower($2) and (i.declined_at is not null or (i.accepted_at is not null and not exists
        (select 1 from memberships m join "user" u on u.id = m.user_id where m.workspace_id = i.workspace_id and lower(u.email) = lower(i.email))))`,
      [ws, body.email, u.id]);
    await db.query(`insert into invitations (workspace_id, email, role, invited_by) values ($1,$2,$3,$4)
      on conflict (workspace_id, (lower(email))) do update set role = excluded.role,
      expires_at = case when invitations.accepted_at is null and invitations.expires_at <= now()
        then excluded.expires_at else invitations.expires_at end,
      invited_by = case when invitations.accepted_at is null and invitations.expires_at <= now()
        then excluded.invited_by else invitations.invited_by end`,
      [ws, body.email, body.role, u.id]);
    // An existing account accepts or declines in the app (GET /api/invitations); a new account joins by
    // signing up through the invitation. A declined invitation can be sent again.
    return c.json({ invited: body.email }, 201);
  });
});

// The existing invitation role is unchanged. Only owners may alter or remove
// a current member; owner transfer/removal and account deletion are not supported.
app.get("/api/workspaces/:ws/members", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  return asUser(c.get("user").id, async db => {
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404);
    if (role !== "owner") return c.json({ error: "forbidden" }, 403);
    const rows = await db.query("select user_id, role from memberships where workspace_id=$1 order by user_id", [ws]);
    return c.json(rows.rows);
  });
});

app.patch("/api/workspaces/:ws/members/:member", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const member = z.string().min(1).max(256).parse(c.req.param("member"));
  const body = z.object({ role: z.enum(["coordinator", "member", "viewer"]) }).strict().parse(await readJson(c));
  return asUser(c.get("user").id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404);
    if (role !== "owner") return c.json({ error: "forbidden" }, 403);
    const changed = await db.query("update memberships set role=$3 where workspace_id=$1 and user_id=$2 and role <> 'owner' returning user_id, role", [ws, member, body.role]);
    if (!changed.rowCount) return c.json({ error: "not found or protected owner" }, 404);
    return c.json(changed.rows[0]);
  });
});

app.delete("/api/workspaces/:ws/members/:member", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const member = z.string().min(1).max(256).parse(c.req.param("member"));
  return asUser(c.get("user").id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404);
    if (role !== "owner") return c.json({ error: "forbidden" }, 403);
    const removed = await db.query("delete from memberships where workspace_id=$1 and user_id=$2 and role <> 'owner' returning user_id", [ws, member]);
    if (!removed.rowCount) return c.json({ error: "not found or protected owner" }, 404);
    // Expire any previously outstanding invitation for this existing account.
    // A subsequent explicit invitation is a new grant, not an old retry.
    await db.query(`update invitations set expires_at=least(expires_at, now())
      where workspace_id=$1 and accepted_at is null and lower(email) in
      (select lower(email) from "user" where id=$2)`, [ws, member]);
    return c.body(null, 204);
  });
});

// ---------- Groups (GC-ADR-005 amendment 1) ----------
// Members of a shared group see each other's display names and roles, never e-mail addresses.
app.get("/api/workspaces/:ws/people", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const u = c.get("user");
  return asUser(u.id, async db => {
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404);
    const rows = (await db.query(`select m.user_id, m.role, u.name from memberships m left join "user" u on u.id = m.user_id
      join workspaces w on w.id = m.workspace_id and w.kind = 'shared' where m.workspace_id = $1`, [ws])).rows;
    return c.json({
      self: { id: u.id, role },
      people: rows.map(r => ({ id: r.user_id, name: r.name || "—", role: r.role, me: r.user_id === u.id }))
        .sort((a, b) => Number(b.me) - Number(a.me) || a.name.localeCompare(b.name, "nb") || a.id.localeCompare(b.id)),
    });
  });
});
app.delete("/api/workspaces/:ws/membership", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const r = await asUser(c.get("user").id, db => db.query("select gc_leave_workspace($1) as r", [ws]));
  const out = r.rows[0].r as string;
  return out === "left" ? c.body(null, 204) : out === "owner" ? c.json({ error: "owner" }, 409) : c.json({ error: "not found" }, 404);
});
app.delete("/api/workspaces/:ws", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const r = await asUser(c.get("user").id, db => db.query("select gc_delete_workspace($1) as ok", [ws]));
  return r.rows[0].ok ? c.body(null, 204) : c.json({ error: "not found" }, 404);
});

// Recent committed membership changes only; current owners only.
app.get("/api/workspaces/:ws/membership-audit", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  return asUser(c.get("user").id, async db => {
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404);
    if (role !== "owner") return c.json({ error: "forbidden" }, 403);
    const r = await db.query(`select event_id::text, subject_id, actor_id, action, old_role, new_role, recorded_at
      from membership_audit where workspace_id=$1 order by event_id desc limit 101`, [ws]);
    return c.json({ events: r.rows.slice(0, 100), more: r.rows.length > 100 });
  });
});

app.post("/api/workspaces/:ws/push", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const parsed = PushRequest.safeParse(await readJson(c));
  if (!parsed.success) return c.json({ error: "invalid", detail: parsed.error.issues.slice(0, 5) }, 400);
  const u = c.get("user");
  const generation = c.req.header("x-gc-member-generation");
  const results = [];
  for (const op of parsed.data.ops) {
    // One transaction per op: a failure or disconnect mid-batch keeps earlier ops and the
    // client simply retries the whole batch (duplicates are answered from the op log).
    const r = await asUser(u.id, async (db) => {
      // Reject non-members before taking the lock, then re-read authority after
      // waiting for any preceding writer. A cached duplicate must not bypass
      // a downgrade committed while this request was queued.
      if (!(await roleOf(db, ws))) return null;
      await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
      const role = await roleOf(db, ws);
      if (!role) return null;
      const check = await sameGeneration(db, ws, generation);
      if (check !== "ok") return check;
      return applyOp(db, ws, u.id, role, op);
    });
    if (r === null) return c.json({ error: "not found" }, 404);
    if (r === "missing" || r === "changed") return generationRefusal(c, r);
    results.push(r);
  }
  if (config.enableFaults && c.req.header("x-gc-fault") === "drop-response") {
    // Test-only: simulate a network failure AFTER the server committed.
    (c.env as any)?.incoming?.socket?.destroy();
    return new Response(null, { status: 599 });
  }
  return c.json({ results });
});

// Explicit, bounded snapshot exchange; not a complete shared backup or rights export.
app.post("/api/workspaces/:ws/export", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  z.object({ confirm: z.literal(true) }).strict().parse(await readJson(c));
  const maxRows = 200, maxBytes = 1024 * 1024;
  return asUser(c.get("user").id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404);
    if (role !== "owner") return c.json({ error: "forbidden" }, 403);
    const workspace = (await db.query("select id, name, kind from workspaces where id=$1", [ws])).rows[0];
    if (!workspace) return c.json({ error: "not found" }, 404);
    if (workspace.kind === "personal") return c.json({ error: "shared or exercise workspace required" }, 400);
    const size = await db.query(`select count(*)::int as count, coalesce(sum(octet_length(fields::text)),0)::text as bytes
      from (select fields from items where workspace_id=$1 and not deleted limit $2) as bounded`, [ws, maxRows + 1]);
    if (size.rows[0].count > maxRows || Number(size.rows[0].bytes) > maxBytes)
      return c.json({ error: "snapshot exceeds reference export limit" }, 413);
    const rows = await db.query(`select id, version, fields, created_at, updated_at
      from items where workspace_id=$1 and not deleted order by id limit $2`, [ws, maxRows + 1]);
    if (rows.rows.length > maxRows) return c.json({ error: "snapshot exceeds reference export limit" }, 413);
    const snapshot = {
      format: "green-core-shared-snapshot", version: 1, scope: "live-items-only",
      workspace, exportedAt: new Date().toISOString(),
      items: rows.rows.map(row => ({
        id: row.id, version: row.version, fields: ItemFields.parse(row.fields),
        createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
      })),
    };
    const json = JSON.stringify(snapshot);
    if (Buffer.byteLength(json, "utf8") > maxBytes) return c.json({ error: "snapshot exceeds reference export limit" }, 413);
    return c.body(json, 200, { "Content-Type": "application/json; charset=utf-8" });
  });
});

// Report retention-review inventory without reading or deleting record contents.
// Counts and oldest dates are for this workspace only, not a full data inventory.
app.get("/api/workspaces/:ws/retention-review", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  return asUser(c.get("user").id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
    const role = await roleOf(db, ws);
    if (!role) return c.json({ error: "not found" }, 404);
    if (role !== "owner") return c.json({ error: "forbidden" }, 403);
    const workspace = (await db.query("select kind from workspaces where id=$1", [ws])).rows[0];
    if (!workspace) return c.json({ error: "not found" }, 404);
    if (workspace.kind === "personal") return c.json({ error: "shared or exercise workspace required" }, 400);
    const { rows } = await db.query(`
      select 'liveItems' as category, count(*)::int as count, min(created_at) as oldest from items where workspace_id=$1 and not deleted
      union all select 'deletedItems', count(*)::int, min(updated_at) from items where workspace_id=$1 and deleted
      union all select 'operations', count(*)::int, min(received_at) from ops where workspace_id=$1
      union all select 'openConflicts', count(*)::int, min(created_at) from conflicts where workspace_id=$1 and resolved_at is null
      union all select 'resolvedConflicts', count(*)::int, min(resolved_at) from conflicts where workspace_id=$1 and resolved_at is not null
      union all select 'pendingInvitations', count(*)::int, min(created_at) from invitations where workspace_id=$1 and accepted_at is null and expires_at > now()
      union all select 'expiredInvitations', count(*)::int, min(expires_at) from invitations where workspace_id=$1 and accepted_at is null and expires_at <= now()
      union all select 'acceptedInvitations', count(*)::int, min(accepted_at) from invitations where workspace_id=$1 and accepted_at is not null
      union all select 'memberships', count(*)::int, min(added_at) from memberships where workspace_id=$1
      union all select 'membershipAudit', count(*)::int, min(recorded_at) from membership_audit where workspace_id=$1
    `, [ws]);
    return c.json({
      version: 1, scope: "workspace-server-records", policy: "not-configured",
      checkedAt: new Date().toISOString(),
      categories: rows.map(row => ({ category: row.category, count: row.count, oldest: row.oldest?.toISOString() ?? null })),
      automaticDeletion: false,
    });
  });
});

app.get("/api/workspaces/:ws/pull", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const since = z.coerce.number().int().min(0).parse(c.req.query("since") ?? "0");
  const u = c.get("user");
  return asUser(u.id, async (db) => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    const check = await sameGeneration(db, ws, c.req.header("x-gc-member-generation"));
    if (check !== "ok") return generationRefusal(c, check);
    return c.json(await pull(db, ws, since));
  });
});

app.get("/api/workspaces/:ws/conflicts", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const u = c.get("user");
  return asUser(u.id, async (db) => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    const r = await db.query("select id, item_id, actor, fields, proposed, server_values, server_version, created_at from conflicts where workspace_id=$1 and resolved_at is null order by created_at", [ws]);
    return c.json(r.rows);
  });
});

// Account self-access is a limited reference snapshot, not a complete rights export.
// Never accept an account ID from the caller or expose auth/session table contents.
app.get("/api/account/access", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "unauthenticated" }, 401);
  const expectedAccount = c.req.header("x-gc-account-id");
  if (expectedAccount !== undefined && expectedAccount !== session.user.id)
    return c.json({ error: "account changed" }, 409);
  const memberships = await asUser(session.user.id, async db => {
    const r = await db.query("select workspace_id, role from memberships where user_id=$1 order by workspace_id", [session.user.id]);
    return r.rows;
  });
  return c.json({
    version: 1,
    scope: "account-and-current-memberships",
    account: { id: session.user.id, email: session.user.email, name: session.user.name, emailVerified: session.user.emailVerified },
    memberships,
  });
});

// ---------- Deleting one's own account (GC-ADR-005 A30) ----------
// GET says what stands in the way (groups the account owns, open help requests and check-ins); POST, with
// the current password, deletes the sign-in, sessions, notification subscriptions and memberships in one
// transaction (gc_delete_account). Shared contributions stay with each group under its retention rules.
// The personal map on the device is never touched by the server; the client clears only account data.
app.use("/api/account/deletion", requireSession);
app.get("/api/account/deletion", async (c) => {
  const r = await asUser(c.get("user").id, db => deletionReview(db));
  return c.json(r);
});
/** Undoes the whole deletion transaction when the account is not deleted after all (GC-PROD-09). */
class NotDeleted { readonly out: Record<string, unknown>; constructor(out: Record<string, unknown>) { this.out = out; } }
app.post("/api/account/deletion", async (c) => {
  if (!trusted(c)) return c.json({ error: "untrusted origin" }, 403);
  // endArrangements with reviewed: the person saw these active arrangements listed and chose to end them
  // (A33). The consent covers exactly what was shown: if one was added or changed since, nothing is ended
  // and the current list comes back for a new look (GC-PROD-09).
  const body = z.object({ password: z.string().min(1).max(256), endArrangements: z.boolean().optional(), reviewed: z.string().max(128).optional() })
    .strict().refine(b => !b.endArrangements || !!b.reviewed, "reviewed is required with endArrangements").parse(await readJson(c));
  const u = c.get("user");
  const cred = await asUser(u.id, db => db.query(`select password from "account" where "userId" = $1 and "providerId" = 'credential' and password is not null`, [u.id]));
  const hash = cred.rows[0]?.password as string | undefined;
  if (!hash || !(await verifyPassword({ hash, password: body.password }))) return c.json({ error: "wrong password" }, 403);
  try {
    await asUser(u.id, async db => {
      // The same lock order as gc_delete_account and membership changes, held to the end of the transaction.
      for (const row of (await db.query("select workspace_id from memberships where user_id=$1 order by workspace_id", [u.id])).rows)
        await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [row.workspace_id]);
      const review = await deletionReview(db);
      if (body.endArrangements && !review.ownedGroups.length) {
        if (review.reviewed !== body.reviewed) throw new NotDeleted({ result: "changed", ...review });
        await endArrangementsForDeletion(db, u.id);
      }
      // Offers of help not yet taken up, and check-ins proposed to the account and never answered, end with it.
      await releaseOnDeletion(db, u.id);
      const out = (await db.query("select gc_delete_account() as r")).rows[0].r as { result: string };
      // Blocked or gone: nothing above is kept, so a refused deletion never ends an arrangement.
      if (out.result !== "deleted") throw new NotDeleted(out.result === "blocked" ? { ...out, ...(await deletionReview(db)) } : out);
    });
  } catch (e) {
    if (!(e instanceof NotDeleted)) throw e;
    const out = e.out;
    if (out.result === "blocked" || out.result === "changed") return c.json(out, 409);
    return c.json({ error: "not found" }, 404);
  }
  // Every session row is gone, so the browser's cookie no longer signs anyone in.
  return c.json({ result: "deleted" });
});

// Handing a group to another person (GC-ADR-005 A34): the owner offers it to a coordinator, who accepts or
// declines. One owner at all times; the former owner becomes a coordinator.
app.post("/api/workspaces/:ws/ownership", async (c) => {
  if (!trusted(c)) return c.json({ error: "untrusted origin" }, 403);
  const ws = uuid.parse(c.req.param("ws"));
  const body = z.object({ to: z.string().min(1).max(256) }).strict().parse(await readJson(c));
  const r = await asUser(c.get("user").id, db => db.query("select gc_offer_ownership($1, $2) as r", [ws, body.to]));
  const out = r.rows[0].r as string;
  return out === "offered" ? c.json({ result: out }) : c.json({ error: out }, out === "forbidden" ? 403 : 409);
});
app.delete("/api/workspaces/:ws/ownership", async (c) => {
  if (!trusted(c)) return c.json({ error: "untrusted origin" }, 403);
  const ws = uuid.parse(c.req.param("ws"));
  const body = z.object({ offer: uuid }).strict().parse(await readJson(c));
  const r = await asUser(c.get("user").id, db => db.query("select gc_withdraw_ownership($1, $2) as r", [ws, body.offer]));
  const out = r.rows[0].r as string;
  return out === "none" ? c.json({ error: "not found" }, 404) : out === "stale" ? c.json({ error: "stale" }, 409) : c.json({ result: out });
});
app.use("/api/ownership", requireSession);
app.use("/api/ownership/*", requireSession);
app.get("/api/ownership", async (c) => {
  const me = c.get("user").id;
  const r = await asUser(me, db => db.query("select * from gc_my_ownership_offers()"));
  return c.json(r.rows.map(o => ({ id: o.id, workspace: { id: o.workspace_id, name: o.name, icon: o.icon }, mine: o.from_user === me,
    from: o.from_name, to: { id: o.to_user, name: o.to_name }, at: o.created_at })));
});
app.post("/api/ownership/:ws/:answer{accept|decline}", async (c) => {
  if (!trusted(c)) return c.json({ error: "untrusted origin" }, 403);
  const ws = uuid.parse(c.req.param("ws"));
  // The answer names the offer that was shown (GC-PROD-10): a withdrawn, replaced or renewed offer is out of date.
  const body = z.object({ offer: uuid }).strict().parse(await readJson(c));
  const r = await asUser(c.get("user").id, db => db.query("select gc_answer_ownership($1, $2, $3) as r", [ws, body.offer, c.req.param("answer") === "accept"]));
  const out = r.rows[0].r as string;
  return out === "none" ? c.json({ error: "not found" }, 404) : out === "stale" ? c.json({ error: "stale" }, 409) : c.json({ result: out });
});

// Invitations addressed to the signed-in account: accept or decline.
app.use("/api/invitations", requireSession);
app.use("/api/invitations/*", requireSession);
app.get("/api/invitations", async (c) => {
  const r = await asUser(c.get("user").id, db => db.query("select * from gc_my_invitations()"));
  return c.json(r.rows.map(i => ({ id: i.id, workspace: { id: i.workspace_id, name: i.workspace_name, icon: i.workspace_icon }, from: i.invited_by_name, expiresAt: i.expires_at })));
});
app.post("/api/invitations/:id/:answer{accept|decline}", async (c) => {
  const id = uuid.parse(c.req.param("id"));
  const accept = c.req.param("answer") === "accept";
  const r = await asUser(c.get("user").id, db => db.query("select gc_answer_invitation($1, $2) as ws", [id, accept]));
  const ws = r.rows[0].ws as string | null;
  return ws ? c.json({ workspace: ws }) : c.json({ error: "not found" }, 404);
});

// ---------- Communication (GC-ADR-005) ----------
// The server decides who may use it (config.comm): off answers 404 everywhere, synthetic admits only
// reserved test domains. The web build's VITE_COMM only decides whether the envelope is drawn.
const commGate = async (c: Context<{ Variables: Vars }>, next: () => Promise<void>) => {
  if (!commAllowed(config.comm, c.get("user")?.email)) return c.json({ error: "not found" }, 404);
  await next();
};
app.use("/api/workspaces/:ws/comm", commGate);
app.use("/api/workspaces/:ws/comm/*", commGate);
app.use("/api/comm/*", requireSession, commGate);
app.get("/api/comm/attention", async (c) => {
  const u = c.get("user");
  return c.json(await asUser(u.id, db => attention(db, u.id)));
});
// Whether this account can use messages here; never an error, so the app can quietly hide the envelope.
app.get("/api/comm-status", async (c) => {
  const user = await sessionUser(c);
  const enabled = commAllowed(config.comm, user?.email);
  return c.json({ enabled, push: enabled && !!config.vapid, signedIn: !!user });
});
// Every route is scoped to one workspace the account belongs to. A record that is not addressed to the
// account answers exactly like one that does not exist.
app.get("/api/workspaces/:ws/comm/people", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const u = c.get("user");
  return asUser(u.id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    return c.json(await directory(db, ws, u.id));
  });
});
app.get("/api/workspaces/:ws/comm", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const before = z.string().max(80).optional().parse(c.req.query("before"));
  const u = c.get("user");
  return asUser(u.id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    return c.json(await inbox(db, ws, u.id, before ?? null));
  });
});
app.get("/api/workspaces/:ws/comm/records/:id", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const id = uuid.parse(c.req.param("id"));
  const u = c.get("user");
  return asUser(u.id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    const v = await one(db, ws, u.id, id);
    return v ? c.json(v) : c.json({ error: "not found" }, 404);
  });
});
app.post("/api/workspaces/:ws/comm/commands", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const body = await readJson(c);
  const u = c.get("user");
  const r = await asUser(u.id, db => applyCommand(db, ws, u.id, body));
  if (!r) return c.json({ error: "not found" }, 404);
  return c.json(r, r.status === "accepted" ? 200 : r.code === "invalid" ? 400 : 409);
});
app.get("/api/workspaces/:ws/comm/receipts/:op", async (c) => {
  const ws = uuid.parse(c.req.param("ws"));
  const op = uuid.parse(c.req.param("op"));
  const u = c.get("user");
  return asUser(u.id, async db => {
    if (!(await roleOf(db, ws))) return c.json({ error: "not found" }, 404);
    const r = await receipt(db, ws, u.id, op);
    return r ? c.json(r) : c.json({ error: "not found" }, 404);
  });
});

// Web Push: the public key is not secret. Subscriptions belong to the signed-in account only.
async function sessionUser(c: Context<{ Variables: Vars }>) {
  const s = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!s) return null;
  const expected = c.req.header("x-gc-account-id");
  if (expected !== undefined && expected !== s.user.id) return null;
  return s.user;
}
const trusted = (c: Context<{ Variables: Vars }>) => { const o = c.req.header("origin"); return !!o && config.trustedOrigins.includes(o); };
app.get("/api/push/key", (c) => config.vapid && config.comm.mode !== "off" ? c.json({ publicKey: config.vapid.publicKey }) : c.json({ error: "not configured" }, 404));
app.post("/api/push/subscriptions", async (c) => {
  if (!trusted(c)) return c.json({ error: "untrusted origin" }, 403);
  const user = await sessionUser(c);
  if (!user) return c.json({ error: "unauthenticated" }, 401);
  if (!config.vapid || !commAllowed(config.comm, user.email)) return c.json({ error: "not configured" }, 404);
  const sub = z.object({ endpoint: z.string().max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }).parse(await readJson(c));
  if (!allowedEndpoint(sub.endpoint, config.allowLocalPush)) return c.json({ error: "invalid" }, 400);
  // One device subscription belongs to one account: signing in as someone else on the device moves it.
  await asUser(user.id, async db => {
    await db.query("select pg_advisory_xact_lock(hashtextextended($1::text, 1))", [sub.endpoint]);
    await db.query("select gc_push_claim_endpoint($1)", [sub.endpoint]);
    await db.query(`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1,$2,$3,$4)
      on conflict (endpoint) do update set p256dh=excluded.p256dh, auth=excluded.auth, failures=0`, [user.id, sub.endpoint, sub.keys.p256dh, sub.keys.auth]);
  });
  return c.json({ ok: true }, 201);
});
app.delete("/api/push/subscriptions", async (c) => {
  if (!trusted(c)) return c.json({ error: "untrusted origin" }, 403);
  const user = await sessionUser(c);
  if (!user) return c.json({ error: "unauthenticated" }, 401);
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await readJson(c));
  await asUser(user.id, db => db.query("delete from push_subscriptions where endpoint=$1", [endpoint]));
  return c.body(null, 204);
});
app.get("/api/push/summary", async (c) => {
  const user = await sessionUser(c);
  if (!user) return c.json({ error: "unauthenticated" }, 401);
  if (!commAllowed(config.comm, user.email)) return c.json({ error: "not found" }, 404);
  const r = await asUser(user.id, db => db.query("select * from gc_comm_push_summary()"));
  return c.json({ help: r.rows[0]?.help ?? 0, other: r.rows[0]?.other ?? 0 });
});

app.onError((err, c) => {
  if (err instanceof HTTPException && err.status === 400) return c.json({ error: "invalid" }, 400);
  if (err instanceof z.ZodError) return c.json({ error: "invalid", detail: err.issues.slice(0, 5) }, 400);
  // Route, error name, code and stack only: never request bodies or database detail, which can hold message text.
  const e = err as Error & { code?: string };
  console.error(`${c.req.method} ${c.req.routePath}: ${e.name}${e.code ? " " + e.code : ""}`, e.stack?.split("\n").slice(1, 6).join("\n") ?? "");
  return c.json({ error: "internal" }, 500);
});
