// Write path: every user change = (1) update local item, (2) append an op to the outbox,
// in ONE IndexedDB transaction. The UI never waits for the network.
import { type ItemFields, type Op, type Geometry, type Style, newItemFields, PERSONAL_WORKSPACE_ID, ItemFields as ItemFieldsSchema } from "@gc/domain";
import type { GreenCoreDB, LocalItem, OutboxEntry } from "./local-db.ts";

const iso = () => new Date().toISOString();
export function uuid(): string { return crypto.randomUUID(); }

// Same database/workspace shares one identity across tabs and restarts.
// Keep personal archive v1 free of shared collaboration metadata.
async function replica(db: GreenCoreDB, workspaceId: string): Promise<{ replicaId?: string }> {
  if (workspaceId === PERSONAL_WORKSPACE_ID) return {};
  const key = "replica:" + workspaceId;
  const stored = await db.meta.get(key);
  if (stored) {
    if (typeof stored.value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored.value))
      throw new Error("Invalid local replica identity");
    return { replicaId: stored.value };
  }
  const replicaId = uuid();
  await db.meta.add({ key, value: replicaId });
  return { replicaId };
}
function observed(cur: LocalItem): number {
  // Unknown legacy observations are conservative, not inferred from push acks.
  return cur.workspaceId === PERSONAL_WORKSPACE_ID ? cur.version : (cur.observedVersion ?? 0);
}

// The outbox timestamp is a durable ordering key, not the observation time.
// Allocate it inside the same write transaction as the operation, so rapid
// writes and a clock moving backwards cannot invert pending intentions.
// Keep clientTime and the item timestamps as the actual wall-clock values.
function nextQueueTime(pending: OutboxEntry[], now: string): string {
  let next = Date.parse(now);
  for (const entry of pending) {
    const previous = Date.parse(entry.createdAt);
    if (!Number.isFinite(previous)) throw new Error("Invalid pending operation time");
    next = Math.max(next, previous + 1);
  }
  return new Date(next).toISOString();
}
async function queueTime(db: GreenCoreDB, workspaceId: string, now: string): Promise<string> {
  return nextQueueTime(await db.outbox.where("workspaceId").equals(workspaceId).toArray(), now);
}

export async function createItem(db: GreenCoreDB, workspaceId: string, actor: string, kind: ItemFields["kind"], geometry: Geometry | null, style?: Style): Promise<LocalItem> {
  return writeNewItem(db, workspaceId, actor, kind, geometry, style);
}

export const MAX_IMPORT_ITEMS = 500;

/** One personal import = one transaction, with fresh identities and ordered create operations. */
export async function importPersonalItems(db: GreenCoreDB, input: ItemFields[]): Promise<LocalItem[]> {
  if (!input.length || input.length > MAX_IMPORT_ITEMS) throw new Error("Invalid import count");
  const fields = input.map(value => ItemFieldsSchema.parse({ ...value, sourceType: "reported_by_other", verification: "unverified" }));
  const now = iso();
  return db.transaction("rw", db.items, db.outbox, async () => {
    const start = Date.parse(await queueTime(db, PERSONAL_WORKSPACE_ID, now));
    const rows: LocalItem[] = fields.map(value => ({ ...value, id: uuid(), workspaceId: PERSONAL_WORKSPACE_ID, version: 0, deleted: false, createdBy: "local-user", createdAt: now, updatedBy: "local-user", updatedAt: now, syncState: "pending" }));
    const ops: OutboxEntry[] = rows.map((row, index) => {
      const op: Op = { type: "create", opId: uuid(), itemId: row.id, fields: fields[index]!, clientTime: now };
      return { opId: op.opId, workspaceId: PERSONAL_WORKSPACE_ID, op, createdAt: new Date(start + index).toISOString(), attempts: 0 };
    });
    await db.items.bulkAdd(rows);
    await db.outbox.bulkAdd(ops);
    return rows;
  });
}

// A completed personal drawing has an immutable identity before its first save.
// Retrying after a lost acknowledgement never creates a second item.
export function commitPersonalDrawing(db: GreenCoreDB, id: string, kind: "area" | "line" | "point" | "task", geometry: Geometry, style: Style): Promise<LocalItem> {
  return writeNewItem(db, PERSONAL_WORKSPACE_ID, "local-user", kind, geometry, style, id);
}

async function writeNewItem(db: GreenCoreDB, workspaceId: string, actor: string, kind: ItemFields["kind"], geometry: Geometry | null, style?: Style, stableId?: string): Promise<LocalItem> {
  const fields = ItemFieldsSchema.parse(newItemFields(kind, geometry, style));
  const now = iso();
  const item: LocalItem = { ...fields, id: stableId ?? uuid(), workspaceId, version: 0, deleted: false, createdBy: actor, createdAt: now, updatedBy: actor, updatedAt: now, syncState: "pending" };
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    if (stableId) {
      const prior = await db.items.get(stableId);
      if (prior) {
        if (prior.workspaceId !== workspaceId || prior.createdBy !== actor || prior.kind !== kind)
          throw new Error("Drawing identity collision");
        return prior; // Preserve subsequent edits and tombstones.
      }
    }
    const identity = await replica(db, workspaceId);
    const op: Op = { type: "create", opId: uuid(), itemId: item.id, fields, clientTime: now, ...identity };
    await db.items.add(item);
    await db.outbox.add({ opId: op.opId, workspaceId, op, createdAt: await queueTime(db, workspaceId, now), attempts: 0 });
    return item;
  });
}

// `style` may be PARTIAL: it is merged against the stored row inside the transaction.
// (Found by EXP-01 in WebKit: two quick style taps each sent a full style object built from a
// stale React copy, so the second write silently reverted the first. Merging here makes
// rapid independent edits commute regardless of render timing.)
export type ItemPatch = Partial<Omit<ItemFields, "style">> & { style?: Partial<Style> };

export async function patchItem(db: GreenCoreDB, id: string, actor: string, patch: ItemPatch): Promise<LocalItem> {
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const cur = await db.items.get(id);
    if (!cur) throw new Error(`unknown item ${id}`);
    // F-W13: an empty patch is invalid on the server (zod "empty patch") and would poison the whole push batch.
    if (Object.keys(patch).length === 0) return cur;
    const fields: Partial<ItemFields> = patch.style ? { ...patch, style: { ...cur.style, ...patch.style } } : (patch as Partial<ItemFields>);
    // Validate the complete candidate inside the same transaction as the write.
    ItemFieldsSchema.parse({ ...cur, ...fields });
    const now = iso();
    const identity = await replica(db, cur.workspaceId);
    const baseVersion = observed(cur);
    // Coalesce: if the item has never reached the server, fold the patch into the pending create.
    const pendingCreate = (await db.outbox.where("workspaceId").equals(cur.workspaceId).toArray()).find((o) => o.op.type === "create" && o.op.itemId === id);
    if (pendingCreate && pendingCreate.op.type === "create" && pendingCreate.attempts === 0) {
      pendingCreate.op = { ...pendingCreate.op, ...identity, fields: { ...pendingCreate.op.fields, ...fields } };
      await db.outbox.put(pendingCreate);
    } else {
      // Coalesce consecutive unsent patches to the same item (one op per editing burst, not per keystroke).
      // Safe because they come from the same actor and share the same baseVersion.
      const pending = (await db.outbox.where("workspaceId").equals(cur.workspaceId).sortBy("createdAt"));
      const last = pending[pending.length - 1];
      if (last && last.attempts === 0 && last.op.type === "patch" && last.op.itemId === id && last.op.baseVersion === baseVersion && last.op.replicaId === identity.replicaId) {
        last.op = { ...last.op, fields: { ...last.op.fields, ...fields }, clientTime: now };
        await db.outbox.put(last);
        const merged: LocalItem = { ...cur, ...fields, updatedAt: now, updatedBy: actor, syncState: "pending" };
        await db.items.put(merged);
        return merged;
      }
      const op: Op = { type: "patch", opId: uuid(), itemId: id, baseVersion, fields, clientTime: now, ...identity };
      await db.outbox.add({ opId: op.opId, workspaceId: cur.workspaceId, op, createdAt: nextQueueTime(pending, now), attempts: 0 });
    }
    const next: LocalItem = { ...cur, ...fields, updatedAt: now, updatedBy: actor, syncState: "pending" };
    await db.items.put(next);
    return next;
  });
}

export async function deleteItem(db: GreenCoreDB, id: string, actor: string): Promise<void> {
  await db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const cur = await db.items.get(id);
    // The tombstone and its delete operation were written atomically. Repeated
    // deletion must not enqueue another operation or make undo incomplete.
    if (!cur || cur.deleted) return;
    const now = iso();
    const op: Op = { type: "delete", opId: uuid(), itemId: id, baseVersion: observed(cur), clientTime: now, ...await replica(db, cur.workspaceId) };
    await db.outbox.add({ opId: op.opId, workspaceId: cur.workspaceId, op, createdAt: await queueTime(db, cur.workspaceId, now), attempts: 0 });
    await db.items.put({ ...cur, deleted: true, updatedAt: now, updatedBy: actor, syncState: "pending" });
  });
}

/**
 * Undo a delete. Only possible while the delete op has not been sent (attempts === 0):
 * the op is removed and the item restored, so nothing reaches the server.
 * Once sent, the protocol has no undelete op yet (WP-1.5), so this returns false.
 */
export async function restoreDeletedItem(db: GreenCoreDB, id: string): Promise<LocalItem | null> {
  return db.transaction("rw", db.items, db.outbox, async () => {
    const cur = await db.items.get(id);
    if (!cur || !cur.deleted) return null;
    const del = (await db.outbox.where("workspaceId").equals(cur.workspaceId).toArray()).find((o) => o.op.type === "delete" && o.op.itemId === id);
    if (!del || del.attempts !== 0) return null;
    await db.outbox.delete(del.opId);
    const others = (await db.outbox.where("workspaceId").equals(cur.workspaceId).toArray()).some((o) => o.op.itemId === id);
    const restored: LocalItem = { ...cur, deleted: false, syncState: others || cur.version === 0 ? "pending" : "synced" };
    await db.items.put(restored);
    return restored;
  });
}

// Keep the boolean contract for existing callers and tests.
export async function undeleteItem(db: GreenCoreDB, id: string): Promise<boolean> {
  return (await restoreDeletedItem(db, id)) !== null;
}

export function liveItems(db: GreenCoreDB, workspaceId: string) {
  return db.items.where("workspaceId").equals(workspaceId).filter((i) => !i.deleted).toArray();
}
