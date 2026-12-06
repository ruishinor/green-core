// "Del med gruppe": a deliberate copy of chosen personal map items into one group's map.
// Copy, not move or link: the personal original stays private and unchanged, sharing with two groups
// makes two independent copies, and nothing is sent until the person presses "Del kopi".
// What each copy carries is computed once (sharedCopyFields) and shown in the preview as it will be sent.
import { PERSONAL_ONLY_FIELDS, PERSONAL_WORKSPACE_ID, sharedCopyFields, type ItemFields, type ShareOptionalField } from "@gc/domain";
import type { LocalItem } from "./local-db.ts";
import { createAccountDatabase, type AccountGreenCoreDB } from "./account-db.ts";
import { createSharedCopies, requeueSharedCopy, uuid } from "./repo.ts";
import { syncOnce, type SyncDeps, type SyncReport } from "./sync-client.ts";
import { classifySync } from "./group-sync.ts";
import { adoptGeneration, purgeGroup, storedGeneration } from "./group-cache.ts";

/** Personal values that never go with a copy (the personal reference; the manual order is not content). */
export function personalValues(item: LocalItem): string[] {
  return PERSONAL_ONLY_FIELDS.filter(key => key !== "sortKey" && key !== "copiedFrom" && isSet((item as Record<string, unknown>)[key]));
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
/** `kept`: an earlier share of this item may already have reached the group, so that copy was sent as it
 * was then, not with what was chosen this time (GC-PROD-01). */
export interface CopyOutcome { sourceId: string; copyId: string; title: string; kind: ItemFields["kind"]; state: CopyState; kept?: boolean }
/** `changed`: the waiting copies differ from what the preview showed in a way that changes what would be
 * sent (GC-PROD-04). Nothing was written or sent; the preview is shown again with these. */
export interface ShareOutcome { groupId: string; copies: CopyOutcome[]; changed?: ReadonlyMap<string, PendingCopy> }
export interface ShareTarget { id: string; generation?: string }

// A copy still waiting to reach the group, remembered per group and personal item. Sharing the same
// item with the same group again (after a restart, or "Del kopi" pressed again) reuses that copy instead
// of making a second one. The key carries the group id, so leaving removes it.
const pendingKey = (groupId: string, sourceId: string) => `share-pending:${groupId}:${sourceId}`;

/**
 * A copy of one personal item that is still waiting for the group's answer.
 * sent: false — never handed to the network, so it can still carry a newly reviewed choice;
 * sent: true — sent at least once without a usable answer: the group may have it, so it is only ever
 * retried exactly as it was (same operation), never changed afterwards.
 */
export interface PendingCopy { copyId: string; fields: ItemFields; sent: boolean }
async function pendingCopy(db: AccountGreenCoreDB, groupId: string, sourceId: string): Promise<PendingCopy | undefined> {
  const remembered = (await db.meta.get(pendingKey(groupId, sourceId)))?.value;
  if (typeof remembered !== "string") return undefined;
  const copy = await db.items.get(remembered);
  if (!copy || copy.workspaceId !== groupId || copy.version !== 0 || copy.deleted) return undefined;
  const queued = await db.outbox.where("workspaceId").equals(groupId).filter(e => e.op.itemId === copy.id).toArray();
  const create = queued.find(e => e.op.type === "create");
  if (!create || create.op.type !== "create") return undefined;
  return { copyId: copy.id, fields: create.op.fields, sent: create.attempts > 0 || queued.length > 1 };
}
/** Copies of these items still waiting for this group, for the preview (keyed by personal item). */
export async function pendingShares(db: AccountGreenCoreDB, groupId: string, sourceIds: readonly string[]): Promise<Map<string, PendingCopy>> {
  return db.transaction("r", db.items, db.outbox, db.meta, async () => {
    const out = new Map<string, PendingCopy>();
    for (const id of sourceIds) { const p = await pendingCopy(db, groupId, id); if (p) out.set(id, p); }
    return out;
  });
}
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical((value as Record<string, unknown>)[k])]).filter(([, v]) => v !== undefined))
  : value;
const sameFields = (a: ItemFields, b: ItemFields) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/**
 * Would the copy of this item be sent differently from what the preview showed? The preview showed an
 * earlier copy that may already be with the group exactly as it was (`reviewed.sent`), or else the new
 * values. `fields` are the new values with the copies' real identities.
 */
function consequential(reviewed: PendingCopy | undefined, actual: PendingCopy | undefined, fields: ItemFields): boolean {
  if (reviewed?.sent) return !actual?.sent || actual.copyId !== reviewed.copyId || !sameFields(actual.fields, reviewed.fields);
  return !!actual?.sent && !sameFields(actual.fields, fields);
}

export async function shareToGroup(db: AccountGreenCoreDB, target: ShareTarget | string, items: readonly LocalItem[], deps: SyncDeps,
  exclude: Exclusions = new Map(), reviewed?: ReadonlyMap<string, PendingCopy>): Promise<ShareOutcome> {
  const group = typeof target === "string" ? { id: target } : target;
  const chosen = shareable(items);
  const empty = (state: CopyState): ShareOutcome => ({ groupId: group.id, copies: chosen.map(i => ({ sourceId: i.id, copyId: "", title: i.title, kind: i.kind, state })) });
  let copies: Map<string, string>, kept: Set<string>, changed: Map<string, PendingCopy> | null;
  try {
    await adoptGeneration(db, group.id, group.generation);
    // Without a known membership nothing is written: the copy could not be sent anyway (GC-PROD-02).
    if (!(await storedGeneration(db, group.id))) return empty("refused");
    const ordered = linkedOrder(chosen), all = new Set(chosen.map(i => i.id));
    // Reading what is already waiting, choosing identities and writing the copies is ONE transaction
    // (GC-PROD-01b). Two tabs, or a double press, sharing the same item with the same group are
    // serialised by IndexedDB: the second sees the first's copy and reuses it instead of making another.
    ({ copies, kept, changed } = await db.transaction("rw", db.items, db.outbox, db.meta, async () => {
      const ids = new Map<string, string>(), waiting = new Map<string, PendingCopy>(), held = new Set<string>();
      for (const item of chosen) {
        const p = await pendingCopy(db, group.id, item.id);
        if (p) waiting.set(item.id, p);
        ids.set(item.id, p?.copyId ?? uuid());
      }
      const fields = copyFields(ordered, exclude, id => all.has(id) ? ids.get(id) : undefined);
      // The person confirmed what the preview showed. If an earlier copy was sent meanwhile (background
      // update, another tab) or the preview had not seen it yet, what would go now can differ: write nothing
      // and show the preview again with what is actually waiting (GC-PROD-04).
      if (reviewed && ordered.some((item, i) => consequential(reviewed.get(item.id), waiting.get(item.id), fields[i]!)))
        return { copies: ids, kept: new Set<string>(), changed: waiting };
      const scope = { workspaceId: group.id, actor: db.accountId };
      // In link order, so a copy is always queued after the copies it links to.
      for (const [i, item] of ordered.entries()) {
        const p = waiting.get(item.id), f = fields[i]!;
        if (!p) {
          await createSharedCopies(db, scope, [{ id: ids.get(item.id)!, fields: f }]);
          await db.meta.put({ key: pendingKey(group.id, item.id), value: ids.get(item.id)! });
        } else if (sameFields(p.fields, f)) continue;          // the same copy again: retried as it is
        else if (p.sent) held.add(item.id);                     // may already be with the group: never changed
        else await requeueSharedCopy(db, scope, p.copyId, f);   // never sent: carries what was just reviewed
      }
      return { copies: ids, kept: held, changed: null };
    }));
  } catch { return empty("refused"); }
  if (changed) return { groupId: group.id, copies: [], changed };
  const outcome: ShareOutcome = { groupId: group.id, copies: chosen.map(i => ({ sourceId: i.id, copyId: copies.get(i.id)!, title: i.title, kind: i.kind,
    state: "queued" as CopyState, ...(kept.has(i.id) ? { kept: true } : {}) })) };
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
