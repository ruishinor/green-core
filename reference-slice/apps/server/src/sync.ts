// Server-authoritative op log. One op = one transaction. opId is the idempotency key.
import type pg from "pg";
import { isDeepStrictEqual } from "node:util";
import { type Op, type OpResult, FIELD_NAMES, PERSONAL_ONLY_FIELDS, ItemFields, conflictingFields, canWrite, assertWaypointNames, type Role } from "@gc/domain";

export async function applyOp(c: pg.PoolClient, ws: string, actor: string, role: Role, op: Op): Promise<OpResult> {
  // 0. Serialise writers per workspace for the rest of this transaction. Without this, two
  //    concurrent transactions can commit sequence numbers out of order and a client whose
  //    pull cursor already passed the later number would never see the earlier change.
  await c.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [ws]);
  // 1. Idempotency: a retried op returns its original result and changes nothing.
  // Check current authority before returning any cached outcome.
  if (!canWrite(role)) return { opId: op.opId, status: "rejected", reason: "role cannot write" };
  // The personal reference and the personal manual order never enter a group (GC-ADR-005 A20).
  if (op.type !== "delete" && PERSONAL_ONLY_FIELDS.some(key=>Object.hasOwn(op.fields,key)))
    return { opId: op.opId, status: "rejected", reason: "personal-only field" };
  const prior = await c.query("select result, workspace_id, actor, payload from ops where op_id = $1", [op.opId]);
  if (prior.rowCount) {
    const old = prior.rows[0];
    if (old.workspace_id !== ws || old.actor !== actor || !isDeepStrictEqual(old.payload, op)) {
      return { opId: op.opId, status: "rejected", reason: "operation identity mismatch" };
    }
    const r = old.result;
    return r.status === "applied" ? { ...r, status: "duplicate" } : r;
  }

  const cur = await c.query("select version, deleted, fields, field_versions, field_actors, field_replicas from items where workspace_id=$1 and id=$2 for update", [ws, op.itemId]);
  const row = cur.rows[0] as undefined | { version: number; deleted: boolean; fields: any; field_versions: Record<string, number>; field_actors: Record<string, string>; field_replicas: Record<string, string> };

  // Links must name records of this group, so a personal or another group's identifier cannot be
  // stored and a link never points outside what the members can see.
  if (op.type !== "delete" && !(await referencesInWorkspace(c, ws, op.itemId, op.fields)))
    return record(c, ws, actor, op, { opId: op.opId, status: "rejected", reason: "link outside this group" }, false);

  if (op.type === "create") {
    if (row) return record(c, ws, actor, op, { opId: op.opId, status: "rejected", reason: "item already exists" }, false);
    const fields = ItemFields.parse(op.fields);
    if (!planningFits(fields)) return record(c, ws, actor, op, { opId: op.opId, status: "rejected", reason: "planning field does not fit this item" }, false);
    const presentFields = FIELD_NAMES.filter(f => Object.hasOwn(fields, f));
    const fv = Object.fromEntries(presentFields.map((f) => [f, 1]));
    const fa = Object.fromEntries(presentFields.map((f) => [f, actor]));
    const fr = op.replicaId ? Object.fromEntries(presentFields.map(f => [f, op.replicaId])) : {};
    const seq = await nextSeq(c, ws, actor, op);
    await c.query(`insert into items (workspace_id,id,version,fields,field_versions,field_actors,field_replicas,last_seq,created_by,updated_by) values ($1,$2,1,$3,$4,$5,$6,$7,$8,$8)`,
      [ws, op.itemId, fields, fv, fa, fr, seq, actor]);
    return finish(c, seq, { opId: op.opId, status: "applied", version: 1, seq });
  }
  if (!row) return record(c, ws, actor, op, { opId: op.opId, status: "rejected", reason: "unknown item" }, false);

  if (op.baseVersion > row.version) {
    return record(c, ws, actor, op, { opId: op.opId, status: "rejected", reason: "base version ahead of server" }, false);
  }

  if (op.type === "delete") {
    const changedSince = conflictingFields(Object.keys(row.field_versions), op.baseVersion, row.field_versions, row.field_actors, actor, row.field_replicas, op.replicaId);
    if (changedSince.length) return conflict(c, ws, actor, op, ["deleted"], { deleted: true }, { fields: pick(row.fields, changedSince) }, row.version);
    const seq = await nextSeq(c, ws, actor, op);
    await c.query(`update items set deleted=true, version=version+1, last_seq=$3, updated_by=$4, updated_at=now() where workspace_id=$1 and id=$2`, [ws, op.itemId, seq, actor]);
    return finish(c, seq, { opId: op.opId, status: "applied", version: row.version + 1, seq });
  }

  // patch
  const patch = ItemFields.partial().parse(op.fields);
  const keys = Object.keys(patch);
  const clash = row.deleted ? keys : conflictingFields(keys, op.baseVersion, row.field_versions, row.field_actors, actor, row.field_replicas, op.replicaId);
  const clean = keys.filter((k) => !clash.includes(k));
  let version = row.version, seq: number | null = null;
  if (!row.deleted && !planningFits(ItemFields.parse({ ...row.fields, ...patch })))
    return record(c, ws, actor, op, { opId: op.opId, status: "rejected", reason: "planning field does not fit this item" }, false);
  if (clean.length && !row.deleted) {
    version = row.version + 1;
    seq = await nextSeq(c, ws, actor, op);
    const fields = { ...row.fields, ...pick(patch, clean) };
    const fv = { ...row.field_versions, ...Object.fromEntries(clean.map((k) => [k, version])) };
    const fa = { ...row.field_actors, ...Object.fromEntries(clean.map((k) => [k, actor])) };
    const fr = { ...row.field_replicas };
    for (const k of clean) { if (op.replicaId) fr[k] = op.replicaId; else delete fr[k]; }
    await c.query(`update items set fields=$3, field_versions=$4, field_actors=$5, field_replicas=$6, version=$7, last_seq=$8, updated_by=$9, updated_at=now() where workspace_id=$1 and id=$2`,
      [ws, op.itemId, ItemFields.parse(fields), fv, fa, fr, version, seq, actor]);
  }
  if (clash.length) return conflict(c, ws, actor, op, clash, pick(patch, clash), pick(row.fields, clash), version, seq);
  return finish(c, seq!, { opId: op.opId, status: "applied", version, seq: seq! });
}

/** Deadline, priority, dependencies and link belong to tasks; stop names to a route at its own points;
 * a place name to something on the map (the same rules as on the device). */
function planningFits(f: ItemFields): boolean {
  const task = f.kind === "task", set = (v: unknown) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length);
  if (!task && (set(f.priority) || set(f.dueAt) || set(f.prerequisiteTaskIds) || set(f.relatedItemId))) return false;
  if (set(f.locationLabel) && !f.geometry) return false;
  try { assertWaypointNames(f); } catch { return false; }
  return true;
}

async function referencesInWorkspace(c: pg.PoolClient, ws: string, itemId: string, fields: Partial<ItemFields>): Promise<boolean> {
  const related = typeof fields.relatedItemId === "string" ? fields.relatedItemId : null;
  const prerequisites = Array.isArray(fields.prerequisiteTaskIds) ? fields.prerequisiteTaskIds : [];
  if (!related && !prerequisites.length) return true;
  if (related === itemId || prerequisites.includes(itemId)) return false;
  const ids = [...new Set([...(related ? [related] : []), ...prerequisites])];
  const r = await c.query("select id::text, fields->>'kind' as kind from items where workspace_id=$1 and id = any($2::uuid[])", [ws, ids]);
  const kinds = new Map(r.rows.map(x => [String(x.id).toLowerCase(), x.kind as string]));
  if (related && !kinds.has(related.toLowerCase())) return false;
  return prerequisites.every(id => kinds.get(id.toLowerCase()) === "task");
}

function pick(o: Record<string, unknown>, keys: string[]) { return Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]])); }

// The op-log row is written exactly once, with its final result (gc_app has no UPDATE
// right on ops: the log is append-only, and RLS would silently turn an UPDATE into a no-op).
const pending = new WeakMap<pg.PoolClient, { seq: number; ws: string; actor: string; op: Op }>();
async function nextSeq(c: pg.PoolClient, ws: string, actor: string, op: Op): Promise<number> {
  const r = await c.query("select nextval('ops_seq_seq') as seq");
  const seq = Number(r.rows[0].seq);
  pending.set(c, { seq, ws, actor, op });
  return seq;
}
async function finish(c: pg.PoolClient, seq: number, result: OpResult): Promise<OpResult> {
  const p = pending.get(c);
  if (!p || p.seq !== seq) throw new Error("finish() without matching nextSeq()");
  pending.delete(c);
  await c.query(`insert into ops (seq, workspace_id, op_id, item_id, actor, type, payload, result) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [seq, p.ws, p.op.opId, p.op.itemId, p.actor, p.op.type, p.op, result]);
  return result;
}
async function record(c: pg.PoolClient, ws: string, actor: string, op: Op, result: OpResult, _applied: boolean): Promise<OpResult> {
  // Rejected ops are logged too, so a retry returns the same answer.
  const seq = await nextSeq(c, ws, actor, op);
  return finish(c, seq, result);
}
async function conflict(c: pg.PoolClient, ws: string, actor: string, op: Op, fields: string[], proposed: object, serverValues: object, serverVersion: number, seq: number | null = null): Promise<OpResult> {
  const r = await c.query(`insert into conflicts (workspace_id,item_id,op_id,actor,fields,proposed,server_values,server_version) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
    [ws, op.itemId, op.opId, actor, fields, proposed, serverValues, serverVersion]);
  const result: OpResult = { opId: op.opId, status: "conflict", conflictId: r.rows[0].id, conflictingFields: fields, serverVersion };
  return seq === null ? record(c, ws, actor, op, result, false) : finish(c, seq, result);
}

export async function pull(c: pg.PoolClient, ws: string, since: number, limit = 500) {
  const r = await c.query(`select id, version, deleted, fields, last_seq, created_by, created_at, updated_by, updated_at
                           from items where workspace_id=$1 and last_seq > $2 order by last_seq limit $3`, [ws, since, limit]);
  const items = r.rows.map((x) => ({ ...x.fields, id: x.id, workspaceId: ws, version: x.version, deleted: x.deleted,
    createdBy: x.created_by, createdAt: x.created_at.toISOString(), updatedBy: x.updated_by, updatedAt: x.updated_at.toISOString(), seq: Number(x.last_seq) }));
  const cursor = items.length ? items[items.length - 1].seq : since;
  return { items, cursor, more: items.length === limit };
}
