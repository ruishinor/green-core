// The local copy of the groups' shared maps lives in one browser database per account
// (account-db.ts), next to, never inside, the personal map. This module removes a group's copy when
// the account is no longer in that group, and remembers which groups this browser may open while
// offline. Leaving, being removed and a deleted group all end in the same place: nothing of that
// group stays on this device, including changes that were not sent yet.
import type { GroupIcon } from "@gc/domain";
import { AccountGreenCoreDB, createAccountDatabase } from "./account-db.ts";
import type { GreenCoreDB } from "./local-db.ts";

/** Everything stored for one group in an account database: items, queued and refused changes,
 * form drafts, the sync position and the replica identity. */
export async function purgeGroup(db: GreenCoreDB, workspaceId: string): Promise<void> {
  await db.transaction("rw", [db.items, db.outbox, db.recovery, db.drafts, db.meta], async () => {
    await db.items.where("workspaceId").equals(workspaceId).delete();
    await db.outbox.where("workspaceId").equals(workspaceId).delete();
    await db.recovery.where("workspaceId").equals(workspaceId).delete();
    await db.drafts.where("workspaceId").equals(workspaceId).delete();
    await db.meta.filter(m => m.key.split(":").includes(workspaceId)).delete();
  });
}

/** Groups that have anything stored in this account database. */
export async function storedGroups(db: GreenCoreDB): Promise<string[]> {
  const ids = new Set<string>();
  for (const table of [db.items, db.outbox, db.recovery, db.drafts] as const)
    for (const key of await table.orderBy("workspaceId").uniqueKeys()) ids.add(String(key));
  return [...ids];
}

/** Remove every stored group the account is no longer in. Call only with a list the server just gave. */
export async function pruneGroups(accountId: string, current: readonly string[], open: (id: string) => AccountGreenCoreDB = createAccountDatabase): Promise<string[]> {
  const db = open(accountId);
  try {
    const keep = new Set(current);
    const gone = (await storedGroups(db)).filter(id => !keep.has(id));
    for (const id of gone) await purgeGroup(db, id);
    return gone;
  } finally { db.close(); }
}

// Which account last opened group maps here, and its groups, so a group map can open without a
// connection. Cleared on sign-out; refreshed whenever the server answers.
const KEY = "gc-group-access-v1";
export interface RememberedAccess { accountId: string; groups: { id: string; name: string; icon: GroupIcon; role: string }[] }
export function rememberAccess(storage: Storage, access: RememberedAccess) {
  try { storage.setItem(KEY, JSON.stringify(access)); } catch { /* best effort */ }
}
export function rememberedAccess(storage: Storage): RememberedAccess | null {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? "null") as RememberedAccess | null;
    return v && typeof v.accountId === "string" && Array.isArray(v.groups) ? v : null;
  } catch { return null; }
}
export function forgetAccess(storage: Storage) { try { storage.removeItem(KEY); } catch { /* best effort */ } }

/** The key prefix for unsaved drawings on one group's map (see App.tsx, drawing-journal.ts). */
export const groupJournal = (accountId: string, workspaceId: string) => `account:${accountId}:${workspaceId}`;
/** Remove unsaved drawings kept in browser storage for a group the account has left. */
export function purgeGroupJournal(storage: Storage, accountId: string, workspaceId: string) {
  try {
    const prefix = "gc-draft-v1:" + groupJournal(accountId, workspaceId) + ":";
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) { const key = storage.key(i); if (key?.startsWith(prefix)) keys.push(key); }
    for (const key of keys) storage.removeItem(key);
  } catch { /* storage unavailable */ }
}
