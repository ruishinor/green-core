// "Del med gruppe": a deliberate copy of chosen personal map items into one group's map.
// Copy, not move or link: the personal original stays private and unchanged, sharing with two groups
// makes two independent copies, and nothing is sent until the person presses "Del kopi".
import { PERSONAL_PLANNING_FIELDS, PERSONAL_WORKSPACE_ID, shareableFields, type ItemFields } from "@gc/domain";
import type { LocalItem } from "./local-db.ts";
import { createAccountDatabase, type AccountGreenCoreDB } from "./account-db.ts";
import { createSharedCopies } from "./repo.ts";
import { syncOnce, type SyncDeps } from "./sync-client.ts";
import { classifySync } from "./group-sync.ts";

/** Personal values the item has that a shared copy will not carry (shown in the preview). */
export function personalValues(item: LocalItem): string[] {
  return PERSONAL_PLANNING_FIELDS.filter(key => {
    const v = (item as Record<string, unknown>)[key];
    return v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0) &&
      // The manual list order is not something the person thinks of as content.
      key !== "sortKey";
  });
}

/** Items the person can share: live items on the personal map. */
export const shareable = (items: readonly LocalItem[]) => items.filter(i => !i.deleted && i.workspaceId === PERSONAL_WORKSPACE_ID);

/** The exact fields each copy will carry. */
export function copyFields(items: readonly LocalItem[]): ItemFields[] {
  return items.map(item => shareableFields(item) as ItemFields);
}

export type ShareOutcome = { state: "shared" | "queued" | "failed"; count: number };

/**
 * Write the copies to the group's map in the account database, then try to send them right away.
 * "shared" means the server confirmed every copy; "queued" means they are stored on this device and
 * go out with the next update of the group's map; "failed" means the group did not take them, and the
 * refused copies are removed again (the personal originals were never touched).
 */
export async function shareToGroup(db: AccountGreenCoreDB, groupId: string, items: readonly LocalItem[], deps: SyncDeps): Promise<ShareOutcome> {
  let created: LocalItem[];
  try { created = await createSharedCopies(db, { workspaceId: groupId, actor: db.accountId }, copyFields(shareable(items))); }
  catch { return { state: "failed", count: 0 }; }
  const ids = new Set(created.map(i => i.id));
  const report = await syncOnce(db, groupId, deps);
  const outcome = classifySync(report);
  if (outcome === "removed" || outcome === "account") {
    // No longer allowed to write here: nothing of this attempt stays queued.
    await discardCopies(db, groupId, ids);
    return { state: "failed", count: 0 };
  }
  const refused = new Set((await db.recovery.where("workspaceId").equals(groupId).toArray()).filter(e => ids.has(e.op.itemId)).map(e => e.op.itemId));
  if (refused.size) {
    await discardCopies(db, groupId, refused);
    return { state: "failed", count: created.length - refused.size };
  }
  const waiting = (await db.outbox.where("workspaceId").equals(groupId).toArray()).some(e => ids.has(e.op.itemId));
  return { state: waiting ? "queued" : "shared", count: created.length };
}

/** Remove copies the group never accepted, with their queued and refused operations. */
async function discardCopies(db: AccountGreenCoreDB, groupId: string, ids: ReadonlySet<string>) {
  await db.transaction("rw", db.items, db.outbox, db.recovery, async () => {
    for (const id of ids) {
      const item = await db.items.get(id);
      if (item && item.workspaceId === groupId && item.version === 0) await db.items.delete(id);
    }
    await db.outbox.where("workspaceId").equals(groupId).filter(e => ids.has(e.op.itemId)).delete();
    await db.recovery.where("workspaceId").equals(groupId).filter(e => ids.has(e.op.itemId)).delete();
  });
}

export const browserSync = (): SyncDeps => ({ baseUrl: location.origin, fetch: (input, init) => fetch(input, { ...init, credentials: "include" }) });

/** Send copies that were shared while offline, for each group that has something waiting. */
export async function flushShares(accountId: string, groupIds: readonly string[], deps: SyncDeps = browserSync()): Promise<void> {
  const db = createAccountDatabase(accountId);
  try {
    for (const id of groupIds)
      if (await db.outbox.where("workspaceId").equals(id).count()) await syncOnce(db, id, deps);
  } finally { db.close(); }
}
