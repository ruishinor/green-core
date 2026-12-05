// "Del med gruppe": a deliberate copy of chosen personal map items into one group's map.
// Copy, not move or link: the personal original stays private and unchanged, sharing with two groups
// makes two independent copies, and nothing is sent until the person presses "Del kopi".
// What each copy carries is computed once (sharedCopyFields) and shown in the preview as it will be sent.
import { PERSONAL_ONLY_FIELDS, PERSONAL_WORKSPACE_ID, sharedCopyFields, type ItemFields, type ShareOptionalField } from "@gc/domain";
import type { LocalItem } from "./local-db.ts";
import { createAccountDatabase, type AccountGreenCoreDB } from "./account-db.ts";
import { createSharedCopies, uuid } from "./repo.ts";
import { syncOnce, type SyncDeps, type SyncReport } from "./sync-client.ts";
import { classifySync } from "./group-sync.ts";
import { adoptGeneration, purgeGroup } from "./group-cache.ts";

/** Personal values that never go with a copy (the personal reference; the manual order is not content). */
export function personalValues(item: LocalItem): string[] {
  return PERSONAL_ONLY_FIELDS.filter(key => key !== "sortKey" && isSet((item as Record<string, unknown>)[key]));
}
const isSet = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);

/** Items the person can share: live items on the personal map. */
export const shareable = (items: readonly LocalItem[]) => items.filter(i => !i.deleted && i.workspaceId === PERSONAL_WORKSPACE_ID);

/** What the person left out of each copy in the preview. */
export type Exclusions = ReadonlyMap<string, ReadonlySet<ShareOptionalField>>;

/**
 * The exact fields each copy carries, keyed by the personal item. Links are kept only to items shared in
 * the same go; `copyId` gives the copy's identity (for the preview, the personal id stands in for it).
 */
export function copyFields(items: readonly LocalItem[], exclude: Exclusions = new Map(), copyId?: (personalId: string) => string | undefined): ItemFields[] {
  const chosen = new Set(items.map(i => i.id));
  const translate = copyId ?? ((id: string) => chosen.has(id) ? id : undefined);
  return items.map(item => sharedCopyFields(item, { exclude: exclude.get(item.id), copyId: id => chosen.has(id) ? translate(id) : undefined }));
}

/** Linked items first, so a copy only ever links to a copy already written. A cycle drops the link. */
function linkedOrder(items: readonly LocalItem[]): LocalItem[] {
  const byId = new Map(items.map(i => [i.id, i])), done = new Set<string>(), visiting = new Set<string>(), out: LocalItem[] = [];
  const visit = (item: LocalItem) => {
    if (done.has(item.id) || visiting.has(item.id)) return;
    visiting.add(item.id);
    for (const ref of [item.relatedItemId, ...(item.prerequisiteTaskIds ?? [])]) { const target = ref ? byId.get(ref) : undefined; if (target) visit(target); }
    visiting.delete(item.id); done.add(item.id); out.push(item);
  };
  items.forEach(visit);
  return out;
}

/**
 * What happened to each copy:
 * shared — the group has it (acknowledged by the server);
 * queued — kept on this device and sent with the next update (no connection now);
 * uncertain — sent, but no answer came back; trying again sends the same copy, never a second one;
 * refused — the group did not take it; the copy is removed from this device again.
 */
export type CopyState = "shared" | "queued" | "uncertain" | "refused";
export interface CopyOutcome { sourceId: string; copyId: string; title: string; kind: ItemFields["kind"]; state: CopyState }
export interface ShareOutcome { groupId: string; copies: CopyOutcome[] }
export interface ShareTarget { id: string; generation?: string }

// A copy still waiting to reach the group, remembered per group and personal item. Sharing the same
// item with the same group again (after a restart, or "Del kopi" pressed again) reuses that copy and
// its operation instead of making a second one. The key carries the group id, so leaving removes it.
const pendingKey = (groupId: string, sourceId: string) => `share-pending:${groupId}:${sourceId}`;

export async function shareToGroup(db: AccountGreenCoreDB, target: ShareTarget | string, items: readonly LocalItem[], deps: SyncDeps,
  exclude: Exclusions = new Map()): Promise<ShareOutcome> {
  const group = typeof target === "string" ? { id: target } : target;
  const chosen = shareable(items);
  const empty = (state: CopyState): ShareOutcome => ({ groupId: group.id, copies: chosen.map(i => ({ sourceId: i.id, copyId: "", title: i.title, kind: i.kind, state })) });
  const copies = new Map<string, string>();
  try {
    await adoptGeneration(db, group.id, group.generation);
    const fresh: LocalItem[] = [];
    for (const item of chosen) {
      const remembered = (await db.meta.get(pendingKey(group.id, item.id)))?.value;
      const earlier = typeof remembered === "string" ? await db.items.get(remembered) : undefined;
      const queued = earlier && await db.outbox.where("workspaceId").equals(group.id).filter(e => e.op.itemId === earlier.id && e.op.type === "create").count();
      if (earlier && earlier.workspaceId === group.id && earlier.version === 0 && !earlier.deleted && queued) copies.set(item.id, earlier.id);
      else { copies.set(item.id, uuid()); fresh.push(item); }
    }
    if (fresh.length) {
      const ordered = linkedOrder(fresh), all = new Set(chosen.map(i => i.id));
      const fields = copyFields(ordered, exclude, id => all.has(id) ? copies.get(id) : undefined);
      await db.transaction("rw", db.items, db.outbox, db.meta, async () => {
        await createSharedCopies(db, { workspaceId: group.id, actor: db.accountId }, ordered.map((item, i) => ({ id: copies.get(item.id)!, fields: fields[i]! })));
        for (const item of ordered) await db.meta.put({ key: pendingKey(group.id, item.id), value: copies.get(item.id)! });
      });
    }
  } catch { return empty("refused"); }
  const outcome: ShareOutcome = { groupId: group.id, copies: chosen.map(i => ({ sourceId: i.id, copyId: copies.get(i.id)!, title: i.title, kind: i.kind, state: "queued" as CopyState })) };
  return settle(db, outcome, await syncOnce(db, group.id, deps));
}

/** Try again: sends what is still waiting (the same operations), never makes new copies. */
export async function retryShare(db: AccountGreenCoreDB, outcome: ShareOutcome, deps: SyncDeps): Promise<ShareOutcome> {
  const report = await syncOnce(db, outcome.groupId, deps);
  return settle(db, outcome, report);
}

async function settle(db: AccountGreenCoreDB, outcome: ShareOutcome, report: SyncReport): Promise<ShareOutcome> {
  const groupId = outcome.groupId, kind = classifySync(report);
  const open = outcome.copies.filter(c => c.state !== "shared" && c.state !== "refused");
  if (kind === "removed" || kind === "account" || kind === "generation") {
    // No longer allowed to write here with this membership: nothing of this attempt stays queued.
    if (kind === "generation") await purgeGroup(db, groupId);
    else await discardCopies(db, groupId, new Set(open.map(c => c.copyId)));
    await forget(db, groupId, open.map(c => c.sourceId));
    return { groupId, copies: outcome.copies.map(c => open.includes(c) ? { ...c, state: "refused" } : c) };
  }
  const refused = new Set((await db.recovery.where("workspaceId").equals(groupId).toArray()).map(e => e.op.itemId));
  const queue = await db.outbox.where("workspaceId").equals(groupId).toArray();
  const next: CopyOutcome[] = [];
  for (const c of outcome.copies) {
    if (!open.includes(c)) { next.push(c); continue; }
    const item = await db.items.get(c.copyId);
    const create = queue.find(e => e.op.itemId === c.copyId && e.op.type === "create");
    let state: CopyState;
    if (refused.has(c.copyId)) state = "refused";
    else if (item && item.version > 0 && !create) state = "shared";
    else if (!item) state = "refused";
    // Sent at least once without a usable answer while the device is online: the group may already have it.
    else if (create && create.attempts > 0 && !offlineNow()) state = "uncertain";
    else state = "queued";
    next.push({ ...c, state });
  }
  const gone = next.filter(c => c.state === "refused" && open.includes(outcome.copies.find(o => o.sourceId === c.sourceId)!));
  if (gone.length) await discardCopies(db, groupId, new Set(gone.map(c => c.copyId)));
  await forget(db, groupId, next.filter(c => c.state === "shared" || c.state === "refused").map(c => c.sourceId));
  return { groupId, copies: next };
}

const offlineNow = () => typeof navigator !== "undefined" && navigator.onLine === false;

async function forget(db: AccountGreenCoreDB, groupId: string, sourceIds: readonly string[]) {
  if (sourceIds.length) await db.meta.bulkDelete(sourceIds.map(id => pendingKey(groupId, id)));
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

/** Counts for the result: how many copies are in each state. */
export function tally(outcome: ShareOutcome): Record<CopyState, number> {
  const out: Record<CopyState, number> = { shared: 0, queued: 0, uncertain: 0, refused: 0 };
  for (const c of outcome.copies) out[c.state]++;
  return out;
}

export const browserSync = (): SyncDeps => ({ baseUrl: location.origin, fetch: (input, init) => fetch(input, { ...init, credentials: "include" }) });

/** Send copies that were shared while offline, for each group that has something waiting. */
export async function flushShares(accountId: string, groups: readonly (string | ShareTarget)[], deps: SyncDeps = browserSync()): Promise<void> {
  const db = createAccountDatabase(accountId);
  try {
    for (const entry of groups) {
      const g = typeof entry === "string" ? { id: entry } : entry;
      if (!(await db.outbox.where("workspaceId").equals(g.id).count())) continue;
      // Waiting changes from an earlier membership are dropped, not sent under the current one.
      if ((await adoptGeneration(db, g.id, g.generation)).reset) continue;
      const report = await syncOnce(db, g.id, deps);
      if (classifySync(report) === "generation") await purgeGroup(db, g.id);
    }
  } finally { db.close(); }
}
