import { isExerciseDatabase } from "./workspace-mode.ts";
import { sortItems } from "./ordering.ts";
import { keyBetween, keysAfter } from "./sort-key.ts";
import { isTemplateSeedId } from "./template-identities.ts";
// Write path: every user change = (1) update local item, (2) append an op to the outbox,
// in ONE IndexedDB transaction. The UI never waits for the network.
import { type ItemFields, type Op, type Geometry, type Style, newItemFields, PERSONAL_WORKSPACE_ID, PERSONAL_ONLY_FIELDS, ItemFields as ItemFieldsSchema, assertWaypointNames } from "@gc/domain";
import type { GreenCoreDB, LocalItem, OutboxEntry } from "./local-db.ts";
import {assertTaskGraph,hasSchedule} from "./task-planning.ts";
import { validCoordinatePair, type CoordinatePair } from "./point-coordinates.ts";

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

// Only the local template registry can allocate reserved seed identities.
export async function createPersonalTemplateTask(db: GreenCoreDB, id: string, title: string, style?: Style): Promise<LocalItem> {
  if (!isTemplateSeedId(id)) throw new Error("Unknown template seed");
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    if (await db.items.get(id)) throw new Error("Template seed already exists");
    const item = await writeNewItem(db, PERSONAL_WORKSPACE_ID, "local-user", "task", null, style, id);
    return patchItem(db, item.id, "local-user", { title });
  });
}

export const MAX_IMPORT_ITEMS = 500;

/** One personal import = one transaction, with fresh identities and ordered create operations. */
export async function importPersonalItems(db: GreenCoreDB, input: ItemFields[]): Promise<LocalItem[]> {
  if (isExerciseDatabase(db.name)) throw new Error("Exercise import is not supported");
  if (!input.length || input.length > MAX_IMPORT_ITEMS) throw new Error("Invalid import count");
  const fields = input.map(value => {
    const {relatedItemId,prerequisiteTaskIds,priority,dueAt,...rest}=value;
    const schedule=value.kind==="task"?{...(priority!==undefined?{priority}:{}),...(dueAt!==undefined?{dueAt}:{})}:{};
    const parsed=ItemFieldsSchema.parse({...rest,...schedule,sourceType:"reported_by_other",verification:"unverified"});
    assertWaypointNames(parsed);return parsed;
  });
  const now = iso();
  return db.transaction("rw", db.items, db.outbox, async () => {
    if(await db.items.count()+fields.length>5000)throw new Error("Workspace record limit for import");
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

/**
 * "Kopier til Mitt kart" (GC-ADR-005 A32): independent personal copies of chosen items from a group's map.
 * Copy, not link: the group's originals are unchanged and later edits on either side stay apart. Each copy
 * carries what the group's item shows (the same fields a share may carry, A20); links are kept only to
 * items copied in the same go and point to their new personal copies. Who added or changed the item in the
 * group (account identifiers), its version and its group identity are never copied. One transaction.
 */
/** origin: where the copies came from, in the person's words ("Vaktlag · 5. des. 2026"); stays on this device (A35). */
export async function copyGroupItemsToPersonal(db: GreenCoreDB, groupId: string, source: readonly LocalItem[], origin?: string): Promise<LocalItem[]> {
  if (isExerciseDatabase(db.name)) throw new Error("Not into an exercise");
  const chosen = source.filter(i => !i.deleted && i.workspaceId === groupId && groupId !== PERSONAL_WORKSPACE_ID);
  if (!chosen.length || chosen.length > MAX_IMPORT_ITEMS) throw new Error("Invalid copy count");
  const ids = new Map(chosen.map(i => [i.id, uuid()]));
  const fields = chosen.map(item => {
    const out: Record<string, unknown> = {};
    for (const key of ["kind", "geometry", "title", "note", "style", "verification", "sourceType", "workStatus", "observedAt", "validUntil",
      "priority", "dueAt", "locationLabel", "waypointNames"] as const) if (item[key] !== undefined) out[key] = structuredClone(item[key]);
    if (item.kind !== "task") { delete out.priority; delete out.dueAt; }
    if (item.kind === "task") {
      const related = item.relatedItemId ? ids.get(item.relatedItemId) : undefined;
      if (related) out.relatedItemId = related;
      const before = (item.prerequisiteTaskIds ?? []).map(id => ids.get(id)).filter((id): id is string => !!id);
      if (before.length) out.prerequisiteTaskIds = [...new Set(before)];
    }
    if (origin?.trim()) out.copiedFrom = origin.trim().slice(0, 200);
    const parsed = ItemFieldsSchema.parse(out);
    assertWaypointNames(parsed);
    return parsed;
  });
  const now = iso();
  return db.transaction("rw", db.items, db.outbox, async () => {
    if (await db.items.count() + fields.length > 5000) throw new Error("Workspace record limit for import");
    const start = Date.parse(await queueTime(db, PERSONAL_WORKSPACE_ID, now));
    const rows: LocalItem[] = chosen.map((item, i) => ({ ...fields[i]!, id: ids.get(item.id)!, workspaceId: PERSONAL_WORKSPACE_ID, version: 0, deleted: false,
      createdBy: "local-user", createdAt: now, updatedBy: "local-user", updatedAt: now, syncState: "pending" }));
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
/** Where a write goes and who makes it: the personal map on this device, or one group's map for the signed-in account. */
export type WriteScope = { workspaceId: string; actor: string };
export const PERSONAL_SCOPE: WriteScope = { workspaceId: PERSONAL_WORKSPACE_ID, actor: "local-user" };

export function commitPersonalDrawing(db: GreenCoreDB, id: string, kind: "area" | "line" | "point" | "task" | "note" | "resource", geometry: Geometry, style: Style, scope: WriteScope = PERSONAL_SCOPE): Promise<LocalItem> {
  return writeNewItem(db, scope.workspaceId, scope.actor, kind, geometry, style, id);
}

/**
 * Share copies with a group: one new record per input, written with its create operation in one
 * transaction to the group's map in the account database. The caller passes fields from
 * `sharedCopyFields()` and may give each copy its identity in advance, so links between copies shared
 * together can name each other; a linked copy must come after the copy it links to. The personal
 * reference and manual order are refused here as on the server. The personal originals are not read
 * or changed.
 */
export async function createSharedCopies(db: GreenCoreDB, scope: WriteScope, input: readonly (ItemFields | { id: string; fields: ItemFields })[]): Promise<LocalItem[]> {
  if (scope.workspaceId === PERSONAL_WORKSPACE_ID) throw new Error("Copies go to a group");
  if (!input.length || input.length > MAX_IMPORT_ITEMS) throw new Error("Invalid share count");
  const rows = input.map(entry => {
    const { id, fields: value } = "fields" in entry && "id" in entry ? entry : { id: uuid(), fields: entry as ItemFields };
    if (PERSONAL_ONLY_FIELDS.some(key => Object.hasOwn(value, key))) throw new Error("Personal fields are not shared");
    const fields = ItemFieldsSchema.parse(value);
    assertWaypointNames(fields);
    return { id, fields };
  });
  const now = iso();
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const identity = await replica(db, scope.workspaceId);
    let queued = await queueTime(db, scope.workspaceId, now);
    const out: LocalItem[] = [];
    const known = new Set<string>();
    for (const { id, fields: f } of rows) {
      if (await db.items.get(id)) throw new Error("Copy identity already used");
      // Links name copies written earlier in this share or records already on the group's map.
      for (const ref of [f.relatedItemId, ...(f.prerequisiteTaskIds ?? [])]) if (ref && !known.has(ref)) {
        const target = await db.items.get(ref);
        if (!target || target.workspaceId !== scope.workspaceId) throw new Error("Link outside this group");
      }
      const item: LocalItem = { ...f, id, workspaceId: scope.workspaceId, version: 0, deleted: false,
        createdBy: scope.actor, createdAt: now, updatedBy: scope.actor, updatedAt: now, syncState: "pending" };
      const op: Op = { type: "create", opId: uuid(), itemId: item.id, fields: f, clientTime: now, ...identity };
      await db.items.add(item);
      await db.outbox.add({ opId: op.opId, workspaceId: scope.workspaceId, op, createdAt: queued, attempts: 0 });
      queued = new Date(Date.parse(queued) + 1).toISOString();
      known.add(id);
      out.push(item);
    }
    return out;
  });
}

/**
 * Replace what a shared copy carries while its creation has never been handed to the network
 * (GC-PROD-01). Only for a copy whose queued create has attempts === 0: the caller checks this inside the
 * same transaction, and the sync client marks an entry attempted in the transaction that reads it, so the
 * server cannot already hold the earlier content. The create goes to the end of the queue with a new
 * operation identity, after any copy it now links to.
 */
export async function requeueSharedCopy(db: GreenCoreDB, scope: WriteScope, id: string, value: ItemFields): Promise<void> {
  if (PERSONAL_ONLY_FIELDS.some(key => Object.hasOwn(value, key))) throw new Error("Personal fields are not shared");
  const fields = ItemFieldsSchema.parse(value);
  assertWaypointNames(fields);
  await db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const cur = await db.items.get(id);
    const queued = await db.outbox.where("workspaceId").equals(scope.workspaceId).filter(e => e.op.itemId === id).toArray();
    const create = queued.find(e => e.op.type === "create");
    if (!cur || cur.workspaceId !== scope.workspaceId || cur.version !== 0 || cur.deleted || !create || queued.length !== 1 || create.attempts !== 0)
      throw new Error("Copy already sent");
    for (const ref of [fields.relatedItemId, ...(fields.prerequisiteTaskIds ?? [])]) if (ref) {
      const target = await db.items.get(ref);
      if (!target || target.workspaceId !== scope.workspaceId) throw new Error("Link outside this group");
    }
    const now = iso(), identity = await replica(db, scope.workspaceId);
    await db.outbox.delete(create.opId);
    const op: Op = { type: "create", opId: uuid(), itemId: id, fields, clientTime: now, ...identity };
    await db.outbox.add({ opId: op.opId, workspaceId: scope.workspaceId, op, createdAt: await queueTime(db, scope.workspaceId, now), attempts: 0 });
    const kept = { id: cur.id, workspaceId: cur.workspaceId, version: 0, deleted: false, createdBy: cur.createdBy, createdAt: cur.createdAt };
    await db.items.put({ ...fields, ...kept, updatedBy: scope.actor, updatedAt: now, syncState: "pending" } as LocalItem);
  });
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
    if (cur.workspaceId === PERSONAL_WORKSPACE_ID && isTemplateSeedId(id) && patch.kind && patch.kind !== "task") throw new Error("Template task cannot change kind");
    // A delayed editor flush must not mutate a tombstone or append a patch
    // after its delete. Keep empty patches as harmless no-ops (F-W13).
    if (cur.deleted && Object.keys(patch).length !== 0)
      throw new Error("Restore the deleted item before editing");
    // WP-D2: a location label belongs to a personal map item. Moving a point elsewhere clears its label,
    // so it never keeps naming a place the point no longer marks.
    if (Object.hasOwn(patch, "locationLabel") && patch.locationLabel != null &&
        !(Object.hasOwn(patch, "geometry") ? patch.geometry : cur.geometry))
      throw new Error("Location label requires a map item");
    if (Object.hasOwn(patch, "geometry") && !Object.hasOwn(patch, "locationLabel") && cur.locationLabel &&
        cur.geometry?.type === "Point" && JSON.stringify(patch.geometry) !== JSON.stringify(cur.geometry))
      patch = { ...patch, locationLabel: null };
    if (Object.hasOwn(patch, "relatedItemId")) {
      if (cur.deleted || (patch.kind ?? cur.kind) !== "task")
        throw new Error("Task links require a live task");
      if (patch.relatedItemId !== null) {
        if (typeof patch.relatedItemId !== "string" || patch.relatedItemId === id)
          throw new Error("Invalid task link");
        const target = await db.items.get(patch.relatedItemId);
        if (!target || target.deleted || target.workspaceId !== cur.workspaceId || target.kind === "task" || !target.geometry)
          throw new Error("Task link requires a live geographic object in the same workspace");
      }
    }
    if (Object.hasOwn(cur, "relatedItemId") && patch.kind && patch.kind !== "task") throw new Error("Task link record cannot change kind");
    if (hasSchedule(patch) && (cur.deleted || (patch.kind ?? cur.kind) !== "task"))
      throw new Error("Planning fields require a live task");
    if (hasSchedule(cur) && patch.kind && patch.kind !== "task") throw new Error("Planning record cannot change kind");
    if (Object.hasOwn(patch,"prerequisiteTaskIds") || (patch.kind && patch.kind!==cur.kind)) {
      const rows=await db.items.where("workspaceId").equals(cur.workspaceId).toArray();
      if (Object.hasOwn(patch,"prerequisiteTaskIds")) {
        if (!Array.isArray(patch.prerequisiteTaskIds)) throw new Error("Invalid prerequisites");
        const old=new Set(cur.prerequisiteTaskIds??[]);
        for(const targetId of patch.prerequisiteTaskIds){
          // Existing unresolved links may be retained or removed, never added.
          if(!old.has(targetId)&&!rows.some(row=>row.id===targetId&&row.kind==="task"&&!row.deleted))
            throw new Error("Prerequisite requires a live task in the same workspace");
        }
      }
      const next={...cur,...patch} as LocalItem;
      assertTaskGraph(rows.map(row=>row.id===id?next:row));
    }
    // F-W13: an empty patch is invalid on the server (zod "empty patch") and would poison the whole push batch.
    if (Object.keys(patch).length === 0) return cur;
    const fields: Partial<ItemFields> = patch.style ? { ...patch, style: { ...cur.style, ...patch.style } } : (patch as Partial<ItemFields>);
    // Validate the complete candidate inside the same transaction as the write.
    const candidate=ItemFieldsSchema.parse({ ...cur, ...fields });
    if(candidate.referenceName!==undefined&&cur.workspaceId!==PERSONAL_WORKSPACE_ID)throw Error("Reference names require a local workspace");
    if(candidate.copiedFrom!==undefined&&cur.workspaceId!==PERSONAL_WORKSPACE_ID)throw Error("Copy origins require a local workspace");
    assertWaypointNames(candidate);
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

// Compare the original geometry in the same transaction as the existing patch
// path. A second tab may have changed or deleted the selected record.
export async function movePersonalPoint(db: GreenCoreDB, id: string, expected: CoordinatePair, next: CoordinatePair, scope: WriteScope = PERSONAL_SCOPE): Promise<LocalItem> {
  if (!validCoordinatePair(expected) || !validCoordinatePair(next)) throw new Error("Invalid point");
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const cur = await db.items.get(id);
    if (!cur || cur.deleted || cur.workspaceId !== scope.workspaceId ||
        cur.geometry?.type !== "Point" || cur.geometry.coordinates.length !== 2 ||
        cur.geometry.coordinates[0] !== expected[0] || cur.geometry.coordinates[1] !== expected[1])
      throw new Error("Point is unavailable or changed");
    if (expected[0] === next[0] && expected[1] === next[1]) return cur;
    return patchItem(db, id, scope.actor, { geometry: { type: "Point", coordinates: next } });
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

/** Read a consistent snapshot of personal tombstones and whether their delete
 * can still be undone. Shared-workspace records must never enter this view. */
export async function personalDeletedItems(db: GreenCoreDB): Promise<{ item: LocalItem; recoverable: boolean }[]> {
  return db.transaction("r", db.items, db.outbox, async () => {
    const pending = await db.outbox.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray();
    const deletions = new Map(pending.filter(o => o.op.type === "delete").map(o => [o.op.itemId, o]));
    const items = await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).filter(i => i.deleted).toArray();
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(item => ({
      item, recoverable: deletions.get(item.id)?.attempts === 0,
    }));
  });
}

// Sorted by compareItems so lists keep their order across reloads (GC-UX-302).
export async function liveItems(db: GreenCoreDB, workspaceId: string) {
  return sortItems(await db.items.where("workspaceId").equals(workspaceId).filter((i) => !i.deleted).toArray());
}

// ---- WP-B1: commit a whole form at once (handbook Part 4) ----
export class FormCommitError extends Error {
  constructor(readonly reason: "gone" | "stale", readonly fields: string[] = []) { super(reason === "gone" ? "Item no longer exists" : "Item changed since editing began"); }
}
export type FormCommit = {
  workspaceId: string; actor: string; recordId: string; isNew: boolean; kind: ItemFields["kind"]; style?: Style;
  changed: Partial<ItemFields>;     // only fields the person changed
  base: Partial<ItemFields>;        // stored values of those fields when editing began
  draftKey: string;
};
/**
 * One Save = one item write + one outbox operation, and the draft is removed in
 * the same transaction. A new record is created with all its fields in one
 * `create` op; an existing record gets one `patch`. If another tab, an import or
 * a restore changed a field the form also changed, nothing is written.
 */
export async function commitItemForm(db: GreenCoreDB, input: FormCommit): Promise<LocalItem> {
  return db.transaction("rw", [db.items, db.outbox, db.meta, db.drafts], async () => {
    let saved: LocalItem;
    if (input.isNew) {
      if (await db.items.get(input.recordId)) throw new FormCommitError("stale");
      const created = await writeNewItem(db, input.workspaceId, input.actor, input.kind, null, input.style, input.recordId);
      saved = Object.keys(input.changed).length ? await patchItem(db, created.id, input.actor, input.changed) : created;
    } else {
      const current = await db.items.get(input.recordId);
      if (!current || current.deleted || current.workspaceId !== input.workspaceId) throw new FormCommitError("gone");
      const clash = Object.keys(input.changed).filter(field =>
        JSON.stringify((current as Record<string, unknown>)[field] ?? null) !== JSON.stringify((input.base as Record<string, unknown>)[field] ?? null));
      if (clash.length) throw new FormCommitError("stale", clash);
      saved = await patchItem(db, input.recordId, input.actor, input.changed);
    }
    await db.drafts.delete(input.draftKey);
    return saved;
  });
}

/**
 * Move one task to a new position in the person's manual order (WP-C3, D-05).
 * `order` is the full current order of the list's tasks. On the first move,
 * every task gets a key in its current order, in the same transaction.
 * Returns every changed row.
 */
export async function moveInOrder(db: GreenCoreDB, actor: string, order: readonly string[], id: string, toIndex: number): Promise<LocalItem[]> {
  const from = order.indexOf(id);
  if (from < 0 || toIndex < 0 || toIndex >= order.length) throw new Error("Invalid move");
  if (from === toIndex) return [];
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const rows = await Promise.all(order.map(rowId => db.items.get(rowId)));
    if (rows.some(row => !row || row.deleted)) throw new Error("List changed; try again");
    const changed = new Map<string, LocalItem>();
    let keys = rows.map(row => row!.sortKey ?? null);
    if (keys.some(key => key === null) || keys.some((key, i) => i > 0 && !(keys[i - 1]! < key!))) {
      keys = keysAfter(null, order.length);
      for (const [i, rowId] of order.entries()) changed.set(rowId, await patchItem(db, rowId, actor, { sortKey: keys[i]! }));
    }
    const restKeys = keys.filter((_, i) => i !== from);
    const key = keyBetween(restKeys[toIndex - 1] ?? null, restKeys[toIndex] ?? null);
    changed.set(id, await patchItem(db, id, actor, { sortKey: key }));
    return [...changed.values()];
  });
}
